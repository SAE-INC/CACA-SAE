// Cloud Functions wrappers for UC-B1, UC-B2, UC-B3 — Student B.
// The logic lives in handlers.js; these only adapt auth, errors and emails.
import { APP_URL } from "../lib/options.js";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions";
import { db } from "../lib/admin.js";
import { queueEmail } from "../lib/mail.js";
import {
  TradeRuleError,
  answerOffer as answerOfferTx,
  cancelReservation as cancelReservationTx,
  rejectIfDuplicateOffer,
  reserveListing as reserveListingTx,
  settleReservationAfterListingChange,
} from "./handlers.js";

const appUrl = () => APP_URL.value().replace(/\/$/, "");

/** Rule violations become failed-precondition with details.code for the screen. */
async function callable(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof TradeRuleError) {
      throw new HttpsError(err.code === "unauthenticated" ? "unauthenticated" : "failed-precondition", err.message, {
        code: err.code,
      });
    }
    logger.error(err);
    throw new HttpsError("internal", "Something went wrong. Please try again.");
  }
}

// Emails are queued after the transaction commits, never inside it (it can retry).
async function safeQueue(email) {
  try {
    await queueEmail(email);
  } catch (err) {
    logger.error("queueEmail failed", email.dedupeKey, err);
  }
}

const describe = (o) => (o.kind === "price" ? `${o.amount} RON` : `a swap for “${o.swapListingTitle}”`);

/** UC-B1: email the seller when a new offer arrives (key offer_<id>, safe to repeat). */
export const onOfferCreated = onDocumentCreated("offers/{offerId}", async (event) => {
  const offer = event.data?.data();
  if (!offer) return;
  const { offerId } = event.params;
  if (await rejectIfDuplicateOffer(db(), offerId)) return;
  await safeQueue({
    uid: offer.sellerId,
    subject: "Someone sent you an offer",
    text: `${offer.buyerName} offered ${describe(offer)} for “${offer.listingTitle}”.${
      offer.message ? `\n\nMessage: ${offer.message}` : ""
    }\n\nAnswer it here: ${appUrl()}/offers`,
    dedupeKey: `offer_${offerId}`,
  });
});

/** UC-B2: only the seller can call. { offerId, decision: "accept" | "reject", reason? } */
export const answerOffer = onCall(async (request) =>
  callable(async () => {
    const result = await answerOfferTx(db(), request.auth?.uid, request.data ?? {});
    const { offer } = result;
    if (result.decision === "accept") {
      await Promise.all([
        safeQueue({
          uid: offer.sellerId,
          subject: "Your item sold",
          text: `You accepted ${offer.buyerName}'s offer of ${describe(offer)} for “${offer.listingTitle}”. Message them to arrange the handover.`,
          dedupeKey: `offer_sold_${offer.id}`,
        }),
        safeQueue({
          uid: offer.buyerId,
          subject: "Offer accepted",
          text: `${offer.sellerName} accepted your offer of ${describe(offer)} for “${offer.listingTitle}”. Message them to arrange the handover.\n\n${appUrl()}/offers`,
          dedupeKey: `offer_accepted_${offer.id}`,
        }),
      ]);
    } else {
      await safeQueue({
        uid: offer.buyerId,
        subject: "Your offer was declined",
        text: `${offer.sellerName} declined your offer for “${offer.listingTitle}”.${
          request.data?.reason ? `\n\nReason: ${request.data.reason}` : ""
        }\n\n${appUrl()}/offers`,
        dedupeKey: `offer_rejected_${offer.id}`,
      });
    }
    return { ok: true, decision: result.decision };
  })
);

/** UC-B3: { listingId } */
export const reserveListing = onCall(async (request) =>
  callable(async () => {
    const r = await reserveListingTx(db(), request.auth?.uid, request.data ?? {});
    return { id: r.id, expiresAt: r.expiresAt.toMillis() };
  })
);

/** UC-B3: { reservationId } */
export const cancelReservation = onCall(async (request) =>
  callable(async () => {
    await cancelReservationTx(db(), request.auth?.uid, request.data ?? {});
    return { ok: true };
  })
);

/** A reserved listing that the seller marks sold or deletes ends its reservation. */
export const onListingWritten = onDocumentWritten("listings/{listingId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  // Only react to real status changes, never to our own field writes (no loops).
  if (!before || before.status === after?.status) return;
  await settleReservationAfterListingChange(db(), before, after ?? null);
});
