import { describe, expect, test } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { FakeFirestore } from "./fakeFirestore.js";
import {
  answerOffer,
  cancelReservation,
  expireDueReservations,
  rejectIfDuplicateOffer,
  reserveListing,
  settleReservationAfterListingChange,
} from "../src/offers/handlers.js";

const NOW = Date.parse("2026-11-30T12:00:00Z");
const HOUR = 3600e3;
const ts = (ms) => Timestamp.fromMillis(ms);

const listing = (over = {}) => ({
  sellerId: "sam",
  sellerName: "Sam Seller",
  type: "fixed",
  title: "TI-84 calculator",
  price: 220,
  status: "active",
  ...over,
});
const offer = (over = {}) => ({
  listingId: "l1",
  listingTitle: "TI-84 calculator",
  sellerId: "sam",
  sellerName: "Sam Seller",
  buyerId: "ana",
  buyerName: "Ana",
  kind: "price",
  amount: 200,
  status: "pending",
  rejectReason: null,
  createdAt: ts(NOW - HOUR),
  ...over,
});
const code = (promise) => promise.then(() => "resolved", (err) => err.code);

describe("answerOffer — accept (UC-B2)", () => {
  test("sells the listing, accepts the offer and rejects the other pending offers", async () => {
    const db = new FakeFirestore({
      "listings/l1": listing(),
      "offers/o1": offer(),
      "offers/o2": offer({ buyerId: "bob", buyerName: "Bob", amount: 180 }),
      "offers/o3": offer({ buyerId: "cris", status: "rejected", rejectReason: "no" }),
      "offers/x1": offer({ listingId: "l2" }),
    });
    const result = await answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW);

    expect(result.autoRejected).toEqual(["o2"]);
    expect(db.read("offers/o1").status).toBe("accepted");
    expect(db.read("listings/l1")).toMatchObject({ status: "sold", buyerId: "ana", soldViaOfferId: "o1" });
    expect(db.read("offers/o2")).toMatchObject({ status: "rejected", rejectReason: "Another offer was accepted." });
    expect(db.read("offers/o3").rejectReason).toBe("no"); // already answered: untouched
    expect(db.read("offers/x1").status).toBe("pending"); // other listing: untouched
  });

  test("a double-click accepts only once", async () => {
    const db = new FakeFirestore({ "listings/l1": listing(), "offers/o1": offer() });
    await answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW);
    expect(await code(answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW))).toBe("offer-not-pending");
  });

  test("only the seller can answer", async () => {
    const db = new FakeFirestore({ "listings/l1": listing(), "offers/o1": offer() });
    expect(await code(answerOffer(db, "ana", { offerId: "o1", decision: "accept" }, NOW))).toBe("not-seller");
    expect(await code(answerOffer(db, null, { offerId: "o1", decision: "accept" }, NOW))).toBe("unauthenticated");
    expect(db.read("offers/o1").status).toBe("pending");
  });

  test("a listing that is already sold can't be sold again", async () => {
    const db = new FakeFirestore({ "listings/l1": listing({ status: "sold" }), "offers/o1": offer() });
    expect(await code(answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW))).toBe("listing-unavailable");
    expect(db.read("offers/o1").status).toBe("pending");
  });

  test("a listing reserved by someone else can't be sold to this buyer", async () => {
    const db = new FakeFirestore({ "listings/l1": listing({ status: "reserved", reservedBy: "bob" }), "offers/o1": offer() });
    expect(await code(answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW))).toBe("listing-unavailable");
  });

  test("accepting the reserving buyer's offer completes their reservation", async () => {
    const db = new FakeFirestore({
      "listings/l1": listing({ status: "reserved", reservedBy: "ana", reservationId: "r1" }),
      "reservations/r1": { listingId: "l1", buyerId: "ana", status: "active", expiresAt: ts(NOW + HOUR) },
      "reservationCounters/ana": { active: 2 },
      "offers/o1": offer(),
    });
    await answerOffer(db, "sam", { offerId: "o1", decision: "accept" }, NOW);
    expect(db.read("reservations/r1").status).toBe("completed");
    expect(db.read("reservationCounters/ana").active).toBe(1);
    expect(db.read("listings/l1")).toMatchObject({ status: "sold", reservedBy: null, reservationId: null });
  });
});

describe("answerOffer — reject (UC-B2)", () => {
  test("stores the optional reason", async () => {
    const db = new FakeFirestore({ "listings/l1": listing(), "offers/o1": offer() });
    await answerOffer(db, "sam", { offerId: "o1", decision: "reject", reason: "  Already promised  " }, NOW);
    expect(db.read("offers/o1")).toMatchObject({ status: "rejected", rejectReason: "Already promised" });
    expect(db.read("listings/l1").status).toBe("active");
  });
  test("an empty reason is stored as null", async () => {
    const db = new FakeFirestore({ "listings/l1": listing(), "offers/o1": offer() });
    await answerOffer(db, "sam", { offerId: "o1", decision: "reject" }, NOW);
    expect(db.read("offers/o1").rejectReason).toBeNull();
  });
});

describe("reserveListing (UC-B3)", () => {
  test("creates a 24h reservation, marks the listing reserved and counts it", async () => {
    const db = new FakeFirestore({ "listings/l1": listing() });
    const r = await reserveListing(db, "ana", { listingId: "l1" }, NOW);
    expect(r.expiresAt.toMillis()).toBe(NOW + 24 * HOUR);
    expect(db.read(`reservations/${r.id}`)).toMatchObject({ listingId: "l1", buyerId: "ana", status: "active" });
    expect(db.read("listings/l1")).toMatchObject({ status: "reserved", reservedBy: "ana", reservationId: r.id });
    expect(db.read("reservationCounters/ana").active).toBe(1);
  });

  test("a third active reservation is refused", async () => {
    const db = new FakeFirestore({ "listings/l1": listing(), "listings/l2": listing(), "listings/l3": listing() });
    await reserveListing(db, "ana", { listingId: "l1" }, NOW);
    await reserveListing(db, "ana", { listingId: "l2" }, NOW);
    expect(await code(reserveListing(db, "ana", { listingId: "l3" }, NOW))).toBe("reservation-limit");
    expect(db.read("listings/l3").status).toBe("active");
    expect(db.read("reservationCounters/ana").active).toBe(2);
  });

  test("own listings, auctions, swaps and reserved listings are refused", async () => {
    const db = new FakeFirestore({
      "listings/own": listing({ sellerId: "ana" }),
      "listings/auc": listing({ type: "auction" }),
      "listings/swp": listing({ type: "swap" }),
      "listings/res": listing({ status: "reserved", reservedBy: "bob" }),
    });
    expect(await code(reserveListing(db, "ana", { listingId: "own" }, NOW))).toBe("own-listing");
    expect(await code(reserveListing(db, "ana", { listingId: "auc" }, NOW))).toBe("not-reservable");
    expect(await code(reserveListing(db, "ana", { listingId: "swp" }, NOW))).toBe("not-reservable");
    expect(await code(reserveListing(db, "ana", { listingId: "res" }, NOW))).toBe("already-reserved");
    expect(await code(reserveListing(db, "ana", { listingId: "nope" }, NOW))).toBe("listing-not-found");
  });
});

describe("cancel and expiry (UC-B3)", () => {
  async function reserved() {
    const db = new FakeFirestore({ "listings/l1": listing() });
    const r = await reserveListing(db, "ana", { listingId: "l1" }, NOW);
    return { db, id: r.id };
  }

  test("the buyer cancels: listing back on sale, counter decremented", async () => {
    const { db, id } = await reserved();
    await cancelReservation(db, "ana", { reservationId: id }, NOW + HOUR);
    expect(db.read(`reservations/${id}`).status).toBe("cancelled");
    expect(db.read("listings/l1")).toMatchObject({ status: "active", reservedBy: null, reservationId: null });
    expect(db.read("reservationCounters/ana").active).toBe(0);
  });

  test("someone else can't cancel it, and it can't be cancelled twice", async () => {
    const { db, id } = await reserved();
    expect(await code(cancelReservation(db, "bob", { reservationId: id }, NOW))).toBe("reservation-not-active");
    await cancelReservation(db, "ana", { reservationId: id }, NOW);
    expect(await code(cancelReservation(db, "ana", { reservationId: id }, NOW))).toBe("reservation-not-active");
  });

  test("the sweeper expires only due reservations, and running twice is harmless", async () => {
    const { db, id } = await reserved();
    expect(await expireDueReservations(db, NOW + 23 * HOUR)).toBe(0);
    expect(await expireDueReservations(db, NOW + 24 * HOUR)).toBe(1);
    expect(await expireDueReservations(db, NOW + 25 * HOUR)).toBe(0);
    expect(db.read(`reservations/${id}`).status).toBe("expired");
    expect(db.read("listings/l1").status).toBe("active");
    expect(db.read("reservationCounters/ana").active).toBe(0);
  });

  test("the seller marking a reserved listing sold completes the reservation once", async () => {
    const { db, id } = await reserved();
    const before = db.read("listings/l1");
    const after = { ...before, status: "sold" };
    expect(await settleReservationAfterListingChange(db, before, after, NOW)).toBe(true);
    expect(await settleReservationAfterListingChange(db, before, after, NOW)).toBe(false);
    expect(db.read(`reservations/${id}`).status).toBe("completed");
    expect(db.read("reservationCounters/ana").active).toBe(0);
  });

  test("deleting a reserved listing cancels the reservation", async () => {
    const { db, id } = await reserved();
    await settleReservationAfterListingChange(db, db.read("listings/l1"), null, NOW);
    expect(db.read(`reservations/${id}`).status).toBe("cancelled");
  });
});

describe("duplicate offers (UC-B1 rule: one pending offer per listing)", () => {
  test("the newer duplicate is rejected, the older one stays pending", async () => {
    const db = new FakeFirestore({
      "offers/old": offer({ createdAt: ts(NOW - 2 * HOUR) }),
      "offers/new": offer({ createdAt: ts(NOW - HOUR) }),
    });
    expect(await rejectIfDuplicateOffer(db, "old", NOW)).toBe(false);
    expect(await rejectIfDuplicateOffer(db, "new", NOW)).toBe(true);
    expect(db.read("offers/old").status).toBe("pending");
    expect(db.read("offers/new").status).toBe("rejected");
  });

  test("a new offer after a rejected one is fine", async () => {
    const db = new FakeFirestore({
      "offers/old": offer({ status: "rejected", createdAt: ts(NOW - 2 * HOUR) }),
      "offers/new": offer(),
    });
    expect(await rejectIfDuplicateOffer(db, "new", NOW)).toBe(false);
  });
});
