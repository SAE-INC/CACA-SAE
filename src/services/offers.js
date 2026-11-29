// UC-B1 / UC-B2 offers — Student B. Runs entirely on Firestore (no Cloud
// Functions, so it works on the free Spark plan). firestore.rules is the
// authority: it re-checks every write below, whatever the browser sends.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { OFFER_STATUS, tradeError, validateAcceptListing, validateOffer, validateOfferAnswer } from "../lib/trading";

const OFFERS = "offers";
const LIST_LIMIT = 50;

/**
 * offerLocks/{listingId}_{buyerId} exists while that buyer has a pending offer
 * on that listing. Creating it together with the offer is how the rules enforce
 * "one pending offer per listing"; the seller deletes it when answering.
 */
const lockRef = (listingId, buyerId) => doc(db, "offerLocks", `${listingId}_${buyerId}`);

const toItems = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

function listen(q, onData, onError) {
  return onSnapshot(
    q,
    (snap) => onData(toItems(snap)),
    (err) => {
      console.error("[offers] listener stopped", err);
      onError?.(err);
    }
  );
}

/** "My offers → Sent", newest first. Needs index offers(buyerId, createdAt desc). */
export function subscribeSentOffers(uid, onData, onError) {
  return listen(
    query(collection(db, OFFERS), where("buyerId", "==", uid), orderBy("createdAt", "desc"), limit(LIST_LIMIT)),
    onData,
    onError
  );
}

/** "My offers → Received", newest first. Needs index offers(sellerId, createdAt desc). */
export function subscribeReceivedOffers(uid, onData, onError) {
  return listen(
    query(collection(db, OFFERS), where("sellerId", "==", uid), orderBy("createdAt", "desc"), limit(LIST_LIMIT)),
    onData,
    onError
  );
}

/** The buyer's offers on one listing, so the listing page can show "Offer pending". */
export function subscribeMyOffersOnListing(listingId, uid, onData) {
  return listen(
    query(collection(db, OFFERS), where("listingId", "==", listingId), where("buyerId", "==", uid), limit(10)),
    onData
  );
}

/** The buyer's own active, non-auction listings, for the swap picker. */
export function subscribeMySwapCandidates(uid, excludeListingId, onData) {
  return listen(
    query(collection(db, "listings"), where("sellerId", "==", uid), where("status", "==", "active"), limit(20)),
    (items) => onData(items.filter((l) => l.type !== "auction" && l.id !== excludeListingId)),
    () => onData([])
  );
}

/**
 * UC-B1. Writes the offer and its lock in one batch. swapListing is one of the
 * buyer's own listings ({ id, title }).
 */
export async function makeOffer({ listing, buyer, kind, amount, swapListing, message = "", hasPendingOffer = false }) {
  const code = validateOffer({ listing, buyerId: buyer.uid, kind, amount, swapListingId: swapListing?.id, message, hasPendingOffer });
  if (code) throw tradeError(code);

  const offerRef = doc(collection(db, OFFERS));
  const lock = lockRef(listing.id, buyer.uid);
  const offer = {
    listingId: listing.id,
    listingTitle: listing.title,
    sellerId: listing.sellerId,
    sellerName: listing.sellerName,
    buyerId: buyer.uid,
    buyerName: (buyer.name || "Student").slice(0, 60),
    kind,
    amount: kind === "price" ? amount : null,
    swapListingId: kind === "swap" ? swapListing.id : null,
    swapListingTitle: kind === "swap" ? swapListing.title : null,
    message: message.trim(),
    status: OFFER_STATUS.PENDING,
    rejectReason: null,
    createdAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(offerRef, offer);
  batch.set(lock, { offerId: offerRef.id, buyerId: buyer.uid, sellerId: listing.sellerId });
  try {
    await batch.commit();
    return { id: offerRef.id, ...offer };
  } catch (err) {
    if (err.code !== "permission-denied") throw err;
    // Refused by the rules: either a pending offer already exists (other tab),
    // or the listing changed since the page loaded (sold, reserved, edited).
    const existing = await getDoc(lock).catch(() => null);
    throw tradeError(existing?.exists() ? "duplicate-offer" : "listing-unavailable");
  }
}

function mapRulesError(err) {
  return err.code === "permission-denied" ? tradeError("listing-unavailable") : err;
}

/**
 * UC-B2 accept, as one transaction: the offer is accepted, the listing becomes
 * sold to the buyer (so it vanishes from every feed), every other pending offer
 * on the listing is rejected, and the locks are removed. If anything changed
 * since it was read (a double-click, a new reservation), the transaction
 * retries or fails, so the listing is never sold twice.
 */
export async function acceptOffer(offer, callerId) {
  // Transactions in the browser can't run queries, so find the other pending
  // offers first and re-read each one inside the transaction.
  const othersSnap = await getDocs(
    query(
      collection(db, OFFERS),
      where("sellerId", "==", callerId),
      where("listingId", "==", offer.listingId),
      where("status", "==", OFFER_STATUS.PENDING)
    )
  );
  const otherRefs = othersSnap.docs.filter((d) => d.id !== offer.id).map((d) => d.ref);
  const offerRef = doc(db, OFFERS, offer.id);
  const listingRef = doc(db, "listings", offer.listingId);

  try {
    await runTransaction(db, async (tx) => {
      const offerSnap = await tx.get(offerRef);
      const listingSnap = await tx.get(listingRef);
      const others = await Promise.all(otherRefs.map((r) => tx.get(r)));
      if (!offerSnap.exists()) throw tradeError("listing-not-found");
      const fresh = { id: offerSnap.id, ...offerSnap.data() };

      const code =
        validateOfferAnswer({ offer: fresh, callerId }) ||
        validateAcceptListing({ listing: listingSnap.exists() ? listingSnap.data() : null, offer: fresh });
      if (code) throw tradeError(code);

      const now = serverTimestamp();
      tx.update(offerRef, { status: OFFER_STATUS.ACCEPTED, answeredAt: now });
      tx.update(listingRef, {
        status: "sold",
        buyerId: fresh.buyerId,
        soldAt: now,
        soldViaOfferId: fresh.id,
        reservedBy: null,
        reservedAt: null,
      });
      tx.delete(lockRef(fresh.listingId, fresh.buyerId));
      for (const snap of others) {
        if (!snap.exists() || snap.get("status") !== OFFER_STATUS.PENDING) continue;
        tx.update(snap.ref, { status: OFFER_STATUS.REJECTED, rejectReason: "Another offer was accepted.", answeredAt: now });
        tx.delete(lockRef(fresh.listingId, snap.get("buyerId")));
      }
    });
  } catch (err) {
    throw mapRulesError(err);
  }
}

/** UC-B2 reject, with an optional reason the buyer sees under "My offers". */
export async function rejectOffer(offer, callerId, reason = "") {
  const code = validateOfferAnswer({ offer, callerId });
  if (code) throw tradeError(code);
  const batch = writeBatch(db);
  batch.update(doc(db, OFFERS, offer.id), {
    status: OFFER_STATUS.REJECTED,
    rejectReason: reason.trim().slice(0, 200) || null,
    answeredAt: serverTimestamp(),
  });
  batch.delete(lockRef(offer.listingId, offer.buyerId));
  try {
    await batch.commit();
  } catch (err) {
    throw err.code === "permission-denied" ? tradeError("offer-not-pending") : err;
  }
}
