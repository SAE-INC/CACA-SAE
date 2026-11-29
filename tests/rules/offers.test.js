// Security rules tests for Student B (offers, offerLocks, reservations) — no
// Cloud Functions, so these rules are the only protection. Run: npm run test:rules
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

let env;
const HOUR = 3600e3;

const listing = (over = {}) => ({
  sellerId: "sam",
  sellerName: "Sam",
  type: "fixed",
  title: "TI-84",
  status: "active",
  price: 220,
  flagCount: 0,
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-caca-rules-offers",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed({
    "listings/l1": listing(),
    "listings/l2": listing({ title: "Lamp" }),
    "listings/l3": listing({ title: "Chair" }),
    "listings/auction": listing({ type: "auction", title: "Headphones" }),
    "listings/sold": listing({ status: "sold", title: "Desk" }),
    "listings/swapOnly": listing({ type: "swap", title: "Book swap" }),
    "listings/anaBook": listing({ sellerId: "ana", sellerName: "Ana", type: "swap", title: "Tanenbaum" }),
    "listings/bobBook": listing({ sellerId: "bob", sellerName: "Bob", title: "OS book" }),
  });
});
afterAll(() => env.cleanup());

const db = (uid) => env.authenticatedContext(uid).firestore();
const seed = (docs) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
  });

function priceOffer(over = {}) {
  return {
    listingId: "l1",
    listingTitle: "TI-84",
    sellerId: "sam",
    sellerName: "Sam",
    buyerId: "ana",
    buyerName: "Ana",
    kind: "price",
    amount: 200,
    swapListingId: null,
    swapListingTitle: null,
    message: "",
    status: "pending",
    rejectReason: null,
    createdAt: serverTimestamp(),
    ...over,
  };
}
const swapOffer = (over = {}) => priceOffer({ kind: "swap", amount: null, swapListingId: "anaBook", swapListingTitle: "Tanenbaum", ...over });

/** What services/offers.js makeOffer() does: offer + lock in one batch. */
function makeOffer(uid, data, offerId = `o_${uid}_${Math.random().toString(36).slice(2, 8)}`, lockOver = {}) {
  const fs = db(uid);
  const batch = writeBatch(fs);
  batch.set(doc(fs, "offers", offerId), data);
  batch.set(doc(fs, "offerLocks", `${data.listingId}_${uid}`), { offerId, buyerId: uid, sellerId: data.sellerId, ...lockOver });
  return batch.commit();
}

/** A pending offer o1 from Ana (and o2 from Bob) on l1, created with rules off. */
async function seedPendingOffers() {
  const at = Timestamp.fromMillis(Date.now() - HOUR);
  await seed({
    "offers/o1": { ...priceOffer(), createdAt: at },
    "offerLocks/l1_ana": { offerId: "o1", buyerId: "ana", sellerId: "sam" },
    "offers/o2": { ...priceOffer({ buyerId: "bob", buyerName: "Bob", amount: 180 }), createdAt: at },
    "offerLocks/l1_bob": { offerId: "o2", buyerId: "bob", sellerId: "sam" },
  });
}

/** What acceptOffer() does, as one batch (the rules see the same writes). */
function acceptO1(uid = "sam", { listingOver = {}, rejectO2 = true } = {}) {
  const fs = db(uid);
  const batch = writeBatch(fs);
  batch.update(doc(fs, "offers/o1"), { status: "accepted", answeredAt: serverTimestamp() });
  batch.update(doc(fs, "listings/l1"), {
    status: "sold",
    buyerId: "ana",
    soldAt: serverTimestamp(),
    soldViaOfferId: "o1",
    reservedBy: null,
    reservedAt: null,
    ...listingOver,
  });
  batch.delete(doc(fs, "offerLocks/l1_ana"));
  if (rejectO2) {
    batch.update(doc(fs, "offers/o2"), { status: "rejected", rejectReason: "Another offer was accepted.", answeredAt: serverTimestamp() });
    batch.delete(doc(fs, "offerLocks/l1_bob"));
  }
  return batch.commit();
}

/** What reserveListing() does: mark the listing and fill a slot. */
function reserve(uid, listingId, title, slotKey = "a") {
  const fs = db(uid);
  const batch = writeBatch(fs);
  batch.update(doc(fs, "listings", listingId), { reservedBy: uid, reservedAt: serverTimestamp() });
  batch.set(doc(fs, "reservationSlots", uid), { [slotKey]: { listingId, listingTitle: title, at: serverTimestamp() } }, { merge: true });
  return batch.commit();
}

describe("making offers (UC-B1)", () => {
  test("a buyer makes a price offer, or offers their own listing as a swap", async () => {
    await assertSucceeds(makeOffer("ana", priceOffer()));
    await assertSucceeds(makeOffer("ana", swapOffer({ listingId: "swapOnly", listingTitle: "Book swap" })));
  });
  test("guests and impostors can't", async () => {
    const guest = env.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(guest, "offers/x"), priceOffer()));
    await assertFails(makeOffer("mallory", priceOffer()));
  });
  test("no offers on your own listing, auctions or sold listings", async () => {
    await assertFails(makeOffer("sam", priceOffer({ buyerId: "sam", buyerName: "Sam" })));
    await assertFails(makeOffer("ana", priceOffer({ listingId: "auction", listingTitle: "Headphones" })));
    await assertFails(makeOffer("ana", priceOffer({ listingId: "sold", listingTitle: "Desk" })));
  });
  test("seller, title and seller name must match the listing", async () => {
    await assertFails(makeOffer("ana", priceOffer({ sellerId: "bob" })));
    await assertFails(makeOffer("ana", priceOffer({ listingTitle: "Something else" })));
    await assertFails(makeOffer("ana", priceOffer({ sellerName: "Fake" })));
  });
  test("must start pending; price a positive whole number; swap your own active listing", async () => {
    await assertFails(makeOffer("ana", priceOffer({ status: "accepted" })));
    await assertFails(makeOffer("ana", priceOffer({ amount: 0 })));
    await assertFails(makeOffer("ana", priceOffer({ amount: 12.5 })));
    await assertFails(makeOffer("ana", swapOffer({ swapListingId: "bobBook", swapListingTitle: "OS book" })));
  });
  test("an offer without its lock is refused", async () => {
    await assertFails(setDoc(doc(db("ana"), "offers/solo"), priceOffer()));
  });
  test("one pending offer per listing: a second offer is refused", async () => {
    await assertSucceeds(makeOffer("ana", priceOffer(), "first"));
    await assertFails(makeOffer("ana", priceOffer({ amount: 210 }), "second"));
  });
  test("a lock must point at the buyer's own new offer", async () => {
    await assertFails(makeOffer("ana", priceOffer(), "o9", { offerId: "someone-else" }));
    await assertFails(setDoc(doc(db("ana"), "offerLocks/l2_ana"), { offerId: "nothing", buyerId: "ana", sellerId: "sam" }));
  });
  test("while reserved by someone else, nobody else can make offers; the holder can", async () => {
    await seed({ "listings/l1": listing({ reservedBy: "ana", reservedAt: Timestamp.now() }) });
    await assertSucceeds(makeOffer("ana", priceOffer()));
    await assertFails(makeOffer("bob", priceOffer({ buyerId: "bob", buyerName: "Bob" })));
  });
  test("an expired reservation doesn't block offers", async () => {
    await seed({ "listings/l1": listing({ reservedBy: "ana", reservedAt: Timestamp.fromMillis(Date.now() - 25 * HOUR) }) });
    await assertSucceeds(makeOffer("bob", priceOffer({ buyerId: "bob", buyerName: "Bob" })));
  });
});

describe("reading offers", () => {
  test("buyer and seller read it, others don't; list queries need your uid", async () => {
    await seedPendingOffers();
    await assertSucceeds(getDoc(doc(db("ana"), "offers/o1")));
    await assertSucceeds(getDoc(doc(db("sam"), "offers/o1")));
    await assertFails(getDoc(doc(db("bob"), "offers/o1")));
    await assertSucceeds(getDocs(query(collection(db("ana"), "offers"), where("buyerId", "==", "ana"))));
    await assertSucceeds(getDocs(query(collection(db("sam"), "offers"), where("sellerId", "==", "sam"))));
    await assertFails(getDocs(collection(db("ana"), "offers")));
  });
});

describe("accepting and rejecting (UC-B2)", () => {
  test("the seller accepts: offer accepted, listing sold, others rejected, locks removed", async () => {
    await seedPendingOffers();
    await assertSucceeds(acceptO1());
  });
  test("only the seller can accept", async () => {
    await seedPendingOffers();
    await assertFails(acceptO1("ana"));
    await assertFails(acceptO1("bob"));
  });
  test("accepting without selling the listing in the same write is refused", async () => {
    await seedPendingOffers();
    await assertFails(updateDoc(doc(db("sam"), "offers/o1"), { status: "accepted", answeredAt: serverTimestamp() }));
  });
  test("the listing must be sold to the offer's buyer", async () => {
    await seedPendingOffers();
    await assertFails(acceptO1("sam", { listingOver: { buyerId: "bob" } }));
  });
  test("a sold listing can't be sold again (double accept)", async () => {
    await seedPendingOffers();
    await assertSucceeds(acceptO1("sam", { rejectO2: false }));
    const fs = db("sam");
    const batch = writeBatch(fs);
    batch.update(doc(fs, "offers/o2"), { status: "accepted", answeredAt: serverTimestamp() });
    batch.update(doc(fs, "listings/l1"), { buyerId: "bob", soldViaOfferId: "o2", soldAt: serverTimestamp() });
    await assertFails(batch.commit());
  });
  test("can't sell to someone else while another student holds the reservation", async () => {
    await seedPendingOffers();
    await seed({ "listings/l1": listing({ reservedBy: "bob", reservedAt: Timestamp.now() }) });
    await assertFails(acceptO1());
  });
  test("can sell to the student who holds the reservation", async () => {
    await seedPendingOffers();
    await seed({ "listings/l1": listing({ reservedBy: "ana", reservedAt: Timestamp.now() }) });
    await assertSucceeds(acceptO1());
  });
  test("the seller rejects with an optional reason and removes the lock", async () => {
    await seedPendingOffers();
    const fs = db("sam");
    const batch = writeBatch(fs);
    batch.update(doc(fs, "offers/o1"), { status: "rejected", rejectReason: "Promised to a friend", answeredAt: serverTimestamp() });
    batch.delete(doc(fs, "offerLocks/l1_ana"));
    await assertSucceeds(batch.commit());
  });
  test("buyers can't change their offer or answer it themselves", async () => {
    await seedPendingOffers();
    await assertFails(updateDoc(doc(db("ana"), "offers/o1"), { amount: 1 }));
    await assertFails(updateDoc(doc(db("ana"), "offers/o1"), { status: "rejected", answeredAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db("ana"), "offers/o1")));
  });
  test("a lock can't be removed while its offer is still pending", async () => {
    await seedPendingOffers();
    await assertFails(deleteDoc(doc(db("ana"), "offerLocks/l1_ana")));
    await assertFails(deleteDoc(doc(db("sam"), "offerLocks/l1_ana")));
  });
});

describe("reservations (UC-B3)", () => {
  test("a buyer reserves a free fixed-price listing by filling a slot", async () => {
    await assertSucceeds(reserve("ana", "l1", "TI-84"));
  });
  test("reserving without filling a slot is refused", async () => {
    await assertFails(updateDoc(doc(db("ana"), "listings/l1"), { reservedBy: "ana", reservedAt: serverTimestamp() }));
  });
  test("a third live reservation is refused", async () => {
    await assertSucceeds(reserve("ana", "l1", "TI-84", "a"));
    await assertSucceeds(reserve("ana", "l2", "Lamp", "b"));
    await assertFails(reserve("ana", "l3", "Chair", "a"));
    await assertFails(reserve("ana", "l3", "Chair", "b"));
  });
  test("a slot frees up when its reservation ends (24h passed)", async () => {
    await seed({
      "listings/l1": listing({ reservedBy: "ana", reservedAt: Timestamp.fromMillis(Date.now() - 25 * HOUR) }),
      "reservationSlots/ana": { a: { listingId: "l1", listingTitle: "TI-84", at: Timestamp.fromMillis(Date.now() - 25 * HOUR) } },
    });
    await assertSucceeds(reserve("ana", "l2", "Lamp", "a"));
  });
  test("own listings, swaps, auctions, sold and already-reserved listings are refused", async () => {
    await seed({ "listings/l2": listing({ title: "Lamp", reservedBy: "bob", reservedAt: Timestamp.now() }) });
    await assertFails(reserve("sam", "l1", "TI-84"));
    await assertFails(reserve("ana", "swapOnly", "Book swap"));
    await assertFails(reserve("ana", "auction", "Headphones"));
    await assertFails(reserve("ana", "sold", "Desk"));
    await assertFails(reserve("ana", "l2", "Lamp"));
  });
  test("a buyer can't reserve on someone else's behalf or fake the time", async () => {
    const fs = db("ana");
    const batch = writeBatch(fs);
    batch.update(doc(fs, "listings/l1"), { reservedBy: "bob", reservedAt: serverTimestamp() });
    batch.set(doc(fs, "reservationSlots/ana"), { a: { listingId: "l1", listingTitle: "TI-84", at: serverTimestamp() } });
    await assertFails(batch.commit());
    await assertFails(
      updateDoc(doc(db("ana"), "listings/l1"), { reservedBy: "ana", reservedAt: Timestamp.fromMillis(Date.now() + 99 * HOUR) })
    );
  });
  test("the holder cancels; others can't", async () => {
    await assertSucceeds(reserve("ana", "l1", "TI-84"));
    await assertFails(updateDoc(doc(db("bob"), "listings/l1"), { reservedBy: null, reservedAt: null }));
    const fs = db("ana");
    const batch = writeBatch(fs);
    batch.update(doc(fs, "listings/l1"), { reservedBy: null, reservedAt: null });
    batch.set(doc(fs, "reservationSlots/ana"), { a: null }, { merge: true });
    await assertSucceeds(batch.commit());
  });
  test("a slot can't be emptied while its reservation is still live", async () => {
    await assertSucceeds(reserve("ana", "l1", "TI-84"));
    await assertFails(setDoc(doc(db("ana"), "reservationSlots/ana"), { a: null }, { merge: true }));
  });
  test("slots are private and can't be written for someone else", async () => {
    await assertSucceeds(reserve("ana", "l1", "TI-84"));
    await assertSucceeds(getDoc(doc(db("ana"), "reservationSlots/ana")));
    await assertFails(getDoc(doc(db("bob"), "reservationSlots/ana")));
    await assertFails(setDoc(doc(db("bob"), "reservationSlots/ana"), { a: null }));
  });
  test("buyers can't change anything else on the listing", async () => {
    await assertFails(updateDoc(doc(db("ana"), "listings/l1"), { price: 1 }));
    await assertFails(updateDoc(doc(db("ana"), "listings/l1"), { status: "sold" }));
  });
});
