// UC-B3 reservations — Student B. Firestore + Cloud Functions (Sprint 3).
// The browser only reads; reserving and cancelling are callable functions
// (the "max 2" limit lives in a counter document on the server).
import { collection, doc, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../lib/firebase";
import { RESERVATION_STATUS, isReservationActive, toMillis } from "../lib/trading";
import { toTradeError } from "./offers";

// Until the sweeper runs (every 2 minutes), a reservation past expiresAt may
// still say "active"; show it as expired straight away.
function withExpiry(r, nowMs = Date.now()) {
  return r.status === RESERVATION_STATUS.ACTIVE && toMillis(r.expiresAt) <= nowMs
    ? { ...r, status: RESERVATION_STATUS.EXPIRED }
    : r;
}

/** The buyer's reservations, newest first, plus how many are active. */
export function subscribeMyReservations(uid, onData, onError) {
  const q = query(collection(db, "reservations"), where("buyerId", "==", uid), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => withExpiry({ id: d.id, ...d.data() }));
      onData({ items, activeCount: items.filter((r) => r.status === RESERVATION_STATUS.ACTIVE).length });
    },
    (err) => {
      console.error("[reservations] listener stopped", err);
      onError?.(err);
    }
  );
}

/**
 * Live state of one listing: status plus who holds a reservation on it.
 * Everyone can read listings, so this works for buyers who can't read other
 * people's reservations. Calls onData({ listing, reservation }) where
 * reservation is { id, buyerId, expiresAt } or null.
 */
export function subscribeListingState(listingId, onData) {
  return onSnapshot(
    doc(db, "listings", listingId),
    (snap) => {
      if (!snap.exists()) return onData({ listing: null, reservation: null });
      const listing = { id: snap.id, ...snap.data() };
      const reservation =
        listing.status === "reserved"
          ? { id: listing.reservationId, buyerId: listing.reservedBy, expiresAt: listing.reservedUntil, status: "active" }
          : null;
      onData({ listing, reservation: isReservationActive(reservation) ? reservation : null });
    },
    (err) => console.error("[reservations] listing listener stopped", err)
  );
}

const reserveFn = httpsCallable(functions, "reserveListing");
const cancelFn = httpsCallable(functions, "cancelReservation");

export async function reserveListing({ listing }) {
  try {
    const { data } = await reserveFn({ listingId: listing.id });
    return data;
  } catch (err) {
    throw toTradeError(err);
  }
}

export async function cancelReservation(reservationId) {
  try {
    await cancelFn({ reservationId });
  } catch (err) {
    throw toTradeError(err);
  }
}
