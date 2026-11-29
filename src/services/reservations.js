// UC-B3 reservations — Student B. Runs entirely on Firestore (free Spark plan).
//
// A reservation is two fields on the listing: reservedBy and reservedAt. It
// ends by itself 24 hours after reservedAt, so nothing has to expire it.
// "At most 2 at a time" is enforced with reservationSlots/{uid}, a document with
// two slots (a and b). Reserving fills a free slot in the same transaction that
// marks the listing, and firestore.rules only allows that when the slot is free
// (empty, expired, or its listing is no longer reserved by you).
import { doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  RESERVATION_MS,
  RESERVATION_STATUS,
  reservationEndsAt,
  reservationHolder,
  toMillis,
  tradeError,
  validateReservation,
} from "../lib/trading";

const SLOT_KEYS = ["a", "b"];
const slotsRef = (uid) => doc(db, "reservationSlots", uid);
const listingRef = (id) => doc(db, "listings", id);

/** A slot counts while its listing is still for sale and reserved by this buyer. */
function slotIsLive(slot, slotListing, uid, nowMs = Date.now()) {
  return Boolean(slot && slotListing && slotListing.status === "active" && reservationHolder(slotListing, nowMs) === uid);
}

/**
 * Live state of one listing: { listing, reservation } where reservation is
 * { buyerId, expiresAt } while someone holds it, else null. Re-checks at the
 * moment the 24 hours run out, so the "Reserved" badge disappears on time.
 */
export function subscribeListingState(listingId, onData) {
  let timer = null;
  const unsubscribe = onSnapshot(
    listingRef(listingId),
    (snap) => {
      clearTimeout(timer);
      if (!snap.exists()) return onData({ listing: null, reservation: null });
      const listing = { id: snap.id, ...snap.data() };
      const emit = () => {
        const holder = reservationHolder(listing);
        onData({ listing, reservation: holder ? { buyerId: holder, expiresAt: reservationEndsAt(listing) } : null });
      };
      emit();
      const msLeft = reservationEndsAt(listing) - Date.now();
      if (msLeft > 0) timer = setTimeout(emit, Math.min(msLeft + 500, 2 ** 31 - 1));
    },
    (err) => console.error("[reservations] listing listener stopped", err)
  );
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

/**
 * The buyer's reservations (at most two, from their slots), each with the live
 * state of its listing. Calls onData({ items, activeCount }).
 */
export function subscribeMyReservations(uid, onData, onError) {
  let slots = {};
  const listings = new Map(); // listingId → { data, unsubscribe }

  const emit = () => {
    const nowMs = Date.now();
    const items = SLOT_KEYS.map((k) => slots[k])
      .filter(Boolean)
      .map((slot) => {
        const l = listings.get(slot.listingId)?.data;
        let status = RESERVATION_STATUS.CANCELLED;
        if (l === undefined) status = RESERVATION_STATUS.ACTIVE; // still loading
        else if (l?.status === "sold" && l.buyerId === uid) status = RESERVATION_STATUS.COMPLETED;
        else if (slotIsLive(slot, l, uid, nowMs)) status = RESERVATION_STATUS.ACTIVE;
        else if (l?.reservedBy === uid && l.status === "active") status = RESERVATION_STATUS.EXPIRED;
        return {
          id: slot.listingId,
          listingId: slot.listingId,
          listingTitle: slot.listingTitle,
          sellerName: l?.sellerName ?? "",
          createdAt: slot.at,
          expiresAt: (l?.reservedAt ? reservationEndsAt(l) : toMillis(slot.at) + RESERVATION_MS),
          status,
        };
      });
    onData({ items, activeCount: items.filter((r) => r.status === RESERVATION_STATUS.ACTIVE).length });
  };

  const unsubscribeSlots = onSnapshot(
    slotsRef(uid),
    (snap) => {
      slots = snap.exists() ? snap.data() : {};
      const wanted = new Set(SLOT_KEYS.map((k) => slots[k]?.listingId).filter(Boolean));
      for (const [id, entry] of listings) {
        if (!wanted.has(id)) {
          entry.unsubscribe();
          listings.delete(id);
        }
      }
      for (const id of wanted) {
        if (listings.has(id)) continue;
        const entry = { data: undefined, unsubscribe: () => {} };
        listings.set(id, entry);
        entry.unsubscribe = onSnapshot(
          listingRef(id),
          (s) => {
            entry.data = s.exists() ? s.data() : null;
            emit();
          },
          () => {
            entry.data = null;
            emit();
          }
        );
      }
      emit();
    },
    (err) => {
      console.error("[reservations] slots listener stopped", err);
      onError?.(err);
    }
  );
  // Reservations end by time, not by a database change: refresh once a minute.
  const ticker = setInterval(emit, 60_000);

  return () => {
    clearInterval(ticker);
    unsubscribeSlots();
    listings.forEach((entry) => entry.unsubscribe());
  };
}

/** UC-B3: reserve a fixed-price listing for 24 hours. */
export async function reserveListing({ listing, buyer }) {
  const uid = buyer.uid;
  try {
    return await runTransaction(db, async (tx) => {
      // Every read first: the buyer's slots, the listing, and the listings in the slots.
      const slotsSnap = await tx.get(slotsRef(uid));
      const slots = slotsSnap.exists() ? slotsSnap.data() : {};
      const target = await tx.get(listingRef(listing.id));
      const slotListings = {};
      for (const k of SLOT_KEYS) {
        const id = slots[k]?.listingId;
        if (id && id !== listing.id) {
          const s = await tx.get(listingRef(id));
          slotListings[k] = s.exists() ? s.data() : null;
        } else if (id) {
          slotListings[k] = target.exists() ? target.data() : null;
        }
      }

      const live = SLOT_KEYS.filter((k) => slotIsLive(slots[k], slotListings[k], uid));
      const fresh = target.exists() ? { id: target.id, ...target.data() } : null;
      const code = validateReservation({ listing: fresh, buyerId: uid, activeCount: live.length });
      if (code) throw tradeError(code);

      // Reuse a stale slot that already names this listing, else the first free one.
      const freeKey =
        SLOT_KEYS.find((k) => slots[k]?.listingId === listing.id && !live.includes(k)) ??
        SLOT_KEYS.find((k) => !live.includes(k));
      tx.update(listingRef(listing.id), { reservedBy: uid, reservedAt: serverTimestamp() });
      tx.set(
        slotsRef(uid),
        { [freeKey]: { listingId: listing.id, listingTitle: fresh.title, at: serverTimestamp() } },
        { merge: true }
      );
      return { listingId: listing.id, expiresAt: Date.now() + RESERVATION_MS };
    });
  } catch (err) {
    throw err.code === "permission-denied" ? tradeError("already-reserved") : err;
  }
}

/** UC-B3: the buyer gives the reservation up; the listing is immediately free again. */
export async function cancelReservation(listingId, uid) {
  try {
    await runTransaction(db, async (tx) => {
      const slotsSnap = await tx.get(slotsRef(uid));
      const listingSnap = await tx.get(listingRef(listingId));
      if (!listingSnap.exists() || listingSnap.get("reservedBy") !== uid) throw tradeError("reservation-not-active");

      tx.update(listingRef(listingId), { reservedBy: null, reservedAt: null });
      const slots = slotsSnap.exists() ? slotsSnap.data() : {};
      const key = SLOT_KEYS.find((k) => slots[k]?.listingId === listingId);
      if (key) tx.set(slotsRef(uid), { [key]: null }, { merge: true });
    });
  } catch (err) {
    throw err.code === "permission-denied" ? tradeError("reservation-not-active") : err;
  }
}
