// UC-B1 / UC-B2 offers — Student B. Firestore + Cloud Functions (Sprint 3).
// makeOffer is a browser write guarded by security rules; accepting and
// rejecting go through the answerOffer function, which runs one transaction.
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../lib/firebase";
import { OFFER_STATUS, tradeError, validateOffer } from "../lib/trading";

const OFFERS = "offers";
const LIST_LIMIT = 50;

const toItems = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

/** Turns a callable error into a TradeError with a code the screens translate. */
export function toTradeError(err) {
  const code = err?.details?.code ?? (err?.code === "functions/unauthenticated" ? "unauthenticated" : null);
  return code ? tradeError(code) : err;
}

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
 * UC-B1. The rules re-check everything; the client check gives instant feedback.
 * hasPendingOffer comes from the listing page's live list of my offers.
 * swapListing is one of the buyer's own listings ({ id, title }).
 */
export async function makeOffer({ listing, buyer, kind, amount, swapListing, message = "", hasPendingOffer = false }) {
  const code = validateOffer({
    listing,
    buyerId: buyer.uid,
    kind,
    amount,
    swapListingId: swapListing?.id,
    message,
    hasPendingOffer,
    reservedByOther: listing.status === "reserved" && listing.reservedBy !== buyer.uid,
  });
  if (code) throw tradeError(code);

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
  try {
    const ref = await addDoc(collection(db, OFFERS), offer);
    return { id: ref.id, ...offer };
  } catch (err) {
    // The listing changed between loading the page and sending (sold, reserved, edited).
    if (err.code === "permission-denied") throw tradeError("listing-unavailable");
    throw err;
  }
}

const answerOfferFn = httpsCallable(functions, "answerOffer");

/** UC-B2 accept. One server transaction: offer accepted, listing sold, other offers rejected. */
export async function acceptOffer(offerId) {
  try {
    await answerOfferFn({ offerId, decision: "accept" });
  } catch (err) {
    throw toTradeError(err);
  }
}

/** UC-B2 reject, with an optional reason the buyer sees under "My offers". */
export async function rejectOffer(offerId, reason = "") {
  try {
    await answerOfferFn({ offerId, decision: "reject", reason });
  } catch (err) {
    throw toTradeError(err);
  }
}
