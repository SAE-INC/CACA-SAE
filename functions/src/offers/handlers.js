// UC-B2 and UC-B3 server logic — Student B.
// Each handler takes (db, uid, data, nowMs) so tests can pass a fake database
// and a fixed clock. Every handler is one transaction: all reads first, then the
// checks, then the writes. Checking the state inside the transaction makes each
// one safe to repeat (double-clicks, retries, two sweeper runs).
import { Timestamp } from "firebase-admin/firestore";
import {
  OFFER_STATUS,
  RESERVATION_MS,
  RESERVATION_STATUS,
  TRADE_ERRORS,
  toMillis,
  validateAcceptListing,
  validateOfferAnswer,
  validateReservation,
} from "../shared/trading.js";

/** A rule violation the browser can translate (err.code / HttpsError details.code). */
export class TradeRuleError extends Error {
  constructor(code) {
    super(TRADE_ERRORS[code] ?? code);
    this.code = code;
  }
}

const fail = (code) => {
  throw new TradeRuleError(code);
};

const counterRef = (db, uid) => db.doc(`reservationCounters/${uid}`);

/** Reads needed to release a listing's reservation later in the same transaction. */
async function readReservationForRelease(tx, db, listing) {
  if (listing?.status !== "reserved" || !listing.reservationId) return null;
  const ref = db.doc(`reservations/${listing.reservationId}`);
  const snap = await tx.get(ref);
  if (!snap.exists || snap.get("status") !== RESERVATION_STATUS.ACTIVE) return null;
  const counter = await tx.get(counterRef(db, snap.get("buyerId")));
  return { ref, buyerId: snap.get("buyerId"), active: counter.exists ? counter.get("active") ?? 0 : 0 };
}

function writeReservationRelease(tx, db, release, status, now) {
  tx.update(release.ref, { status, endedAt: now });
  tx.set(counterRef(db, release.buyerId), { active: Math.max(0, release.active - 1) }, { merge: true });
}

/**
 * UC-B2. data = { offerId, decision: "accept" | "reject", reason? }
 * Accept: offer accepted, listing sold to the buyer, other pending offers
 * rejected, a reservation on the listing completed. Reject: offer rejected.
 * Returns what happened so the caller can queue the emails afterwards.
 */
export async function answerOffer(db, uid, { offerId, decision, reason = "" }, nowMs = Date.now()) {
  if (!uid) fail("unauthenticated");
  if (typeof offerId !== "string" || !["accept", "reject"].includes(decision)) fail("offer-not-pending");
  const now = Timestamp.fromMillis(nowMs);
  const offerRef = db.doc(`offers/${offerId}`);

  return db.runTransaction(async (tx) => {
    const offerSnap = await tx.get(offerRef);
    if (!offerSnap.exists) fail("listing-not-found");
    const offer = { id: offerSnap.id, ...offerSnap.data() };

    const code = validateOfferAnswer({ offer, callerId: uid });
    if (code) fail(code);

    if (decision === "reject") {
      const rejectReason = String(reason).trim().slice(0, 200) || null;
      tx.update(offerRef, { status: OFFER_STATUS.REJECTED, rejectReason, answeredAt: now });
      return { decision, offer };
    }

    const listingRef = db.doc(`listings/${offer.listingId}`);
    const listingSnap = await tx.get(listingRef);
    const listing = listingSnap.exists ? listingSnap.data() : null;
    const listingCode = validateAcceptListing({ listing, offer });
    if (listingCode) fail(listingCode);

    const others = await tx.get(
      db.collection("offers").where("listingId", "==", offer.listingId).where("status", "==", OFFER_STATUS.PENDING)
    );
    const release = await readReservationForRelease(tx, db, listing);

    // Writes
    tx.update(offerRef, { status: OFFER_STATUS.ACCEPTED, answeredAt: now });
    tx.update(listingRef, {
      status: "sold",
      buyerId: offer.buyerId,
      soldAt: now,
      soldViaOfferId: offer.id,
      reservedBy: null,
      reservedUntil: null,
      reservationId: null,
    });
    const autoRejected = [];
    for (const d of others.docs) {
      if (d.id === offer.id) continue;
      tx.update(d.ref, { status: OFFER_STATUS.REJECTED, rejectReason: "Another offer was accepted.", answeredAt: now });
      autoRejected.push(d.id);
    }
    if (release) writeReservationRelease(tx, db, release, RESERVATION_STATUS.COMPLETED, now);

    return { decision, offer, autoRejected };
  });
}

/** UC-B3. data = { listingId }. At most 2 active reservations per buyer (counter document). */
export async function reserveListing(db, uid, { listingId }, nowMs = Date.now()) {
  if (!uid) fail("unauthenticated");
  if (typeof listingId !== "string") fail("listing-not-found");
  const listingRef = db.doc(`listings/${listingId}`);
  const reservationRef = db.collection("reservations").doc();
  const expiresAt = Timestamp.fromMillis(nowMs + RESERVATION_MS);
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const listingSnap = await tx.get(listingRef);
    const counterSnap = await tx.get(counterRef(db, uid));
    const listing = listingSnap.exists ? { id: listingSnap.id, ...listingSnap.data() } : null;
    const activeCount = counterSnap.exists ? counterSnap.get("active") ?? 0 : 0;

    const code = validateReservation({
      listing,
      buyerId: uid,
      activeCount,
      listingHasActiveReservation: listing?.status === "reserved",
    });
    if (code) fail(code);

    const reservation = {
      listingId,
      listingTitle: listing.title ?? "",
      sellerId: listing.sellerId,
      sellerName: listing.sellerName ?? "",
      buyerId: uid,
      status: RESERVATION_STATUS.ACTIVE,
      expiresAt,
      createdAt: now,
    };
    tx.create(reservationRef, reservation);
    tx.update(listingRef, { status: "reserved", reservedBy: uid, reservedUntil: expiresAt, reservationId: reservationRef.id });
    tx.set(counterRef(db, uid), { active: activeCount + 1 }, { merge: true });
    return { id: reservationRef.id, ...reservation };
  });
}

/**
 * Ends one active reservation and puts the listing back on sale. Used for
 * buyer cancellation (UC-B3) and by the sweeper for expiry. Safe to repeat.
 * Returns true when it changed something.
 */
export async function endReservation(db, reservationId, { status, callerId = null, nowMs = Date.now() }) {
  const ref = db.doc(`reservations/${reservationId}`);
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      if (callerId) fail("reservation-not-active");
      return false;
    }
    const r = snap.data();
    if (callerId && r.buyerId !== callerId) fail("reservation-not-active");
    const stillActive = r.status === RESERVATION_STATUS.ACTIVE;
    const due = status !== RESERVATION_STATUS.EXPIRED || toMillis(r.expiresAt) <= nowMs;
    if (!stillActive || !due) {
      if (callerId) fail("reservation-not-active");
      return false;
    }

    const listingRef = db.doc(`listings/${r.listingId}`);
    const listingSnap = await tx.get(listingRef);
    const counter = await tx.get(counterRef(db, r.buyerId));

    tx.update(ref, { status, endedAt: now });
    tx.set(counterRef(db, r.buyerId), { active: Math.max(0, (counter.exists ? counter.get("active") ?? 0 : 0) - 1) }, { merge: true });
    if (listingSnap.exists && listingSnap.get("status") === "reserved" && listingSnap.get("reservationId") === reservationId) {
      tx.update(listingRef, { status: "active", reservedBy: null, reservedUntil: null, reservationId: null });
    }
    return true;
  });
}

export function cancelReservation(db, uid, { reservationId }, nowMs = Date.now()) {
  if (!uid) fail("unauthenticated");
  if (typeof reservationId !== "string") fail("reservation-not-active");
  return endReservation(db, reservationId, { status: RESERVATION_STATUS.CANCELLED, callerId: uid, nowMs });
}

/**
 * Sweeper entry point (Sprint 4 contract): expires reservations whose 24 hours
 * are up. Needs the composite index reservations(status, expiresAt).
 */
export async function expireDueReservations(db, nowMs = Date.now(), batchLimit = 100) {
  const due = await db
    .collection("reservations")
    .where("status", "==", RESERVATION_STATUS.ACTIVE)
    .where("expiresAt", "<=", Timestamp.fromMillis(nowMs))
    .limit(batchLimit)
    .get();
  let expired = 0;
  for (const d of due.docs) {
    if (await endReservation(db, d.id, { status: RESERVATION_STATUS.EXPIRED, nowMs })) expired += 1;
  }
  return expired;
}

/**
 * When the seller marks a reserved listing sold (UC-A2) or deletes it, the
 * reservation ends too. Called from the listings trigger. Safe to repeat.
 */
export async function settleReservationAfterListingChange(db, before, after, nowMs = Date.now()) {
  const reservationId = before?.reservationId;
  if (!reservationId || before.status !== "reserved") return false;
  if (after && after.status === "reserved") return false;
  const status = after?.status === "sold" ? RESERVATION_STATUS.COMPLETED : RESERVATION_STATUS.CANCELLED;
  const ref = db.doc(`reservations/${reservationId}`);
  const now = Timestamp.fromMillis(nowMs);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("status") !== RESERVATION_STATUS.ACTIVE) return false;
    const counter = await tx.get(counterRef(db, snap.get("buyerId")));
    writeReservationRelease(tx, db, { ref, buyerId: snap.get("buyerId"), active: counter.exists ? counter.get("active") ?? 0 : 0 }, status, now);
    return true;
  });
}

/**
 * UC-B1 safety net: rules can't count, so if a buyer manages to create a second
 * pending offer on the same listing (two tabs), the newer one is rejected.
 * Returns true when the offer is a duplicate.
 */
export async function rejectIfDuplicateOffer(db, offerId, nowMs = Date.now()) {
  const ref = db.doc(`offers/${offerId}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("status") !== OFFER_STATUS.PENDING) return false;
    const pending = await tx.get(
      db
        .collection("offers")
        .where("listingId", "==", snap.get("listingId"))
        .where("buyerId", "==", snap.get("buyerId"))
        .where("status", "==", OFFER_STATUS.PENDING)
    );
    const mine = toMillis(snap.get("createdAt"));
    const older = pending.docs.some((d) => {
      if (d.id === offerId) return false;
      const t = toMillis(d.get("createdAt"));
      return t < mine || (t === mine && d.id < offerId);
    });
    if (!older) return false;
    tx.update(ref, {
      status: OFFER_STATUS.REJECTED,
      rejectReason: "You already have a pending offer on this listing.",
      answeredAt: Timestamp.fromMillis(nowMs),
    });
    return true;
  });
}
