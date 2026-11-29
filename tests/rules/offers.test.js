// Security rules tests for offers/, reservations/ and reservationCounters/ (Student B).
// Run: npm run test:rules
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where, serverTimestamp } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-caca-rules-offers",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "listings/l1"), { sellerId: "sam", sellerName: "Sam", type: "fixed", title: "TI-84", status: "active", price: 220, flagCount: 0 });
    await setDoc(doc(db, "listings/auction"), { sellerId: "sam", sellerName: "Sam", type: "auction", title: "Headphones", status: "active", price: 0, flagCount: 0 });
    await setDoc(doc(db, "listings/sold"), { sellerId: "sam", sellerName: "Sam", type: "fixed", title: "Lamp", status: "sold", price: 40, flagCount: 0 });
    await setDoc(doc(db, "listings/anaBook"), { sellerId: "ana", sellerName: "Ana", type: "swap", title: "Tanenbaum", status: "active", price: 85, flagCount: 0 });
    await setDoc(doc(db, "listings/bobBook"), { sellerId: "bob", sellerName: "Bob", type: "fixed", title: "OS book", status: "active", price: 60, flagCount: 0 });
    await setDoc(doc(db, "offers/existing"), { ...priceOffer(), createdAt: new Date() });
    await setDoc(doc(db, "reservations/r1"), { listingId: "l1", buyerId: "ana", sellerId: "sam", status: "active" });
    await setDoc(doc(db, "reservationCounters/ana"), { active: 1 });
  });
});
afterAll(() => env.cleanup());

const db = (uid) => env.authenticatedContext(uid).firestore();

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
const swapOffer = (over = {}) =>
  priceOffer({ kind: "swap", amount: null, swapListingId: "anaBook", swapListingTitle: "Tanenbaum", ...over });
const create = (uid, data) => setDoc(doc(collection(db(uid), "offers")), data);

describe("creating offers (UC-B1)", () => {
  test("a buyer makes a price offer", () => assertSucceeds(create("ana", priceOffer())));
  test("a buyer offers one of their own listings as a swap", () => assertSucceeds(create("ana", swapOffer())));

  test("guests and impostors can't create offers", async () => {
    await assertFails(setDoc(doc(collection(env.unauthenticatedContext().firestore(), "offers")), priceOffer()));
    await assertFails(create("mallory", priceOffer()));
  });
  test("no offers on your own listing", () => assertFails(create("sam", priceOffer({ buyerId: "sam", buyerName: "Sam" }))));
  test("no offers on auctions or sold listings", async () => {
    await assertFails(create("ana", priceOffer({ listingId: "auction", listingTitle: "Headphones" })));
    await assertFails(create("ana", priceOffer({ listingId: "sold", listingTitle: "Lamp" })));
  });
  test("while reserved, only the reserving buyer can make offers", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "listings/l1"), { sellerId: "sam", sellerName: "Sam", type: "fixed", title: "TI-84", status: "reserved", reservedBy: "ana", price: 220, flagCount: 0 })
    );
    await assertSucceeds(create("ana", priceOffer()));
    await assertFails(create("bob", priceOffer({ buyerId: "bob", buyerName: "Bob" })));
  });
  test("seller, title and seller name must match the listing", async () => {
    await assertFails(create("ana", priceOffer({ sellerId: "bob" })));
    await assertFails(create("ana", priceOffer({ listingTitle: "Something else" })));
    await assertFails(create("ana", priceOffer({ sellerName: "Fake" })));
  });
  test("offers must start pending, with no reject reason", async () => {
    await assertFails(create("ana", priceOffer({ status: "accepted" })));
    await assertFails(create("ana", priceOffer({ rejectReason: "x" })));
  });
  test("price must be a positive whole number", async () => {
    await assertFails(create("ana", priceOffer({ amount: 0 })));
    await assertFails(create("ana", priceOffer({ amount: 12.5 })));
    await assertFails(create("ana", priceOffer({ amount: "200" })));
  });
  test("you can only swap your own active listing", async () => {
    await assertFails(create("ana", swapOffer({ swapListingId: "bobBook", swapListingTitle: "OS book" })));
    await assertFails(create("ana", swapOffer({ swapListingTitle: "Wrong title" })));
  });
  test("extra fields and long messages are refused", async () => {
    await assertFails(create("ana", priceOffer({ hacked: true })));
    await assertFails(create("ana", priceOffer({ message: "x".repeat(501) })));
  });
});

describe("reading and changing offers", () => {
  test("buyer and seller read it, others don't", async () => {
    await assertSucceeds(getDoc(doc(db("ana"), "offers/existing")));
    await assertSucceeds(getDoc(doc(db("sam"), "offers/existing")));
    await assertFails(getDoc(doc(db("bob"), "offers/existing")));
  });
  test("My offers queries are allowed when filtered by your uid", async () => {
    await assertSucceeds(getDocs(query(collection(db("ana"), "offers"), where("buyerId", "==", "ana"))));
    await assertSucceeds(getDocs(query(collection(db("sam"), "offers"), where("sellerId", "==", "sam"))));
    await assertFails(getDocs(collection(db("ana"), "offers")));
  });
  test("nobody accepts, rejects or deletes from the browser", async () => {
    await assertFails(updateDoc(doc(db("sam"), "offers/existing"), { status: "accepted" }));
    await assertFails(updateDoc(doc(db("ana"), "offers/existing"), { amount: 1 }));
    await assertFails(deleteDoc(doc(db("ana"), "offers/existing")));
  });
});

describe("reservations (UC-B3)", () => {
  test("buyer and seller read a reservation, others don't", async () => {
    await assertSucceeds(getDoc(doc(db("ana"), "reservations/r1")));
    await assertSucceeds(getDoc(doc(db("sam"), "reservations/r1")));
    await assertFails(getDoc(doc(db("bob"), "reservations/r1")));
  });
  test("the browser can never write reservations or counters", async () => {
    await assertFails(setDoc(doc(db("ana"), "reservations/r2"), { listingId: "l1", buyerId: "ana", sellerId: "sam", status: "active" }));
    await assertFails(updateDoc(doc(db("ana"), "reservations/r1"), { status: "cancelled" }));
    await assertFails(setDoc(doc(db("ana"), "reservationCounters/ana"), { active: 0 }));
  });
  test("you can read only your own counter", async () => {
    await assertSucceeds(getDoc(doc(db("ana"), "reservationCounters/ana")));
    await assertFails(getDoc(doc(db("bob"), "reservationCounters/ana")));
  });
});
