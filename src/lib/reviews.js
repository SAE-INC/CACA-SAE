// Pure rules for reviews and ratings (UC-C2) — Student C. No Firebase imports,
// so everything here is unit-tested. src/services/reviews.js uses it inside the
// review transaction, and firestore.rules checks the same things again.
//
// Who may review: the buyer and the seller of a listing sold through an
// accepted offer (status "sold" with a buyerId), each reviewing the other once.

// The +10 lives in the wallet code with the other token amounts; re-exported
// here so review screens import everything from one place.
export { REVIEW_REWARD_TOKENS } from "./ledger";
export const REVIEW_TEXT_MAX = 500;

export const REVIEW_ERRORS = {
  "not-a-party": "Only the buyer and the seller of a sold item can review each other.",
  "invalid-rating": "Pick between 1 and 5 stars.",
  "text-too-long": `Keep the review under ${REVIEW_TEXT_MAX} characters.`,
  "already-reviewed": "You've already reviewed this sale.",
  "no-profile": "That student's profile can't be found.",
};

export function reviewError(code) {
  const err = new Error(REVIEW_ERRORS[code] ?? code);
  err.code = code;
  return err;
}

export function reviewErrorMessage(err) {
  if (err?.code === "permission-denied") return "The server refused this review. Reload the page and try again.";
  return REVIEW_ERRORS[err?.code] ?? err?.message ?? "Something went wrong. Please try again.";
}

/** The review's document ID: one per sale per reviewer, so it can only be written once. */
export function reviewIdFor(listingId, reviewerUid) {
  return `${listingId}_${reviewerUid}`;
}

/**
 * Who `uid` would review on this listing, or null if they can't.
 * Returns { targetId, role } where role is the reviewer's side of the sale.
 */
export function reviewTargetFor(listing, uid) {
  if (!listing || !uid || listing.status !== "sold" || !listing.buyerId) return null;
  if (uid === listing.buyerId) return { targetId: listing.sellerId, role: "buyer" };
  if (uid === listing.sellerId) return { targetId: listing.buyerId, role: "seller" };
  return null;
}

/** null if the form is fine, otherwise an error code from REVIEW_ERRORS. */
export function validateReview({ rating, text = "" }) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return "invalid-rating";
  if (text.length > REVIEW_TEXT_MAX) return "text-too-long";
  return null;
}

/**
 * The profile's rating fields after adding one rating. Keeping the exact sum
 * (not just the average) means the average never drifts from rounding:
 * average = sum / count, which is exactly what firestore.rules recomputes.
 */
export function addRating(profile, rating) {
  const ratingSum = (profile?.ratingSum ?? 0) + rating;
  const ratingCount = (profile?.ratingCount ?? 0) + 1;
  return { ratingSum, ratingCount, ratingAvg: ratingSum / ratingCount };
}

/** "4.5" for display, or null when nobody has rated yet. */
export function formatRating(avg, count) {
  if (!count) return null;
  return (Math.round(avg * 10) / 10).toFixed(1);
}
