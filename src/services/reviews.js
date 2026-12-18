// Reviews and ratings (UC-C2) — Student C. The only code that reads or writes
// reviews/. Free plan, so no server: one browser transaction writes the review,
// the reviewed student's new rating and the reviewer's +10 tokens together,
// and firestore.rules checks that all three match.
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { LEDGER_TYPES } from "../lib/ledger";
import {
  REVIEW_REWARD_TOKENS,
  addRating,
  reviewError,
  reviewIdFor,
  reviewTargetFor,
  validateReview,
} from "../lib/reviews";
import { ensureWallet, readWallet, writeLedgerEntry } from "./wallet";

export const REVIEWS = "reviews";

const reviewRef = (id) => doc(db, REVIEWS, id);
const userRef = (uid) => doc(db, "users", uid);

/**
 * UC-C2: `reviewer` (the signed-in user) rates the other side of a sale.
 * Throws reviewError(...) with a code from REVIEW_ERRORS, or a Firestore error.
 */
export async function submitReview({ listing, reviewer, reviewerName, rating, text = "" }) {
  const target = reviewTargetFor(listing, reviewer?.uid);
  if (!target) throw reviewError("not-a-party");
  const cleanText = text.trim();
  const code = validateReview({ rating, text: cleanText });
  if (code) throw reviewError(code);

  const reviewId = reviewIdFor(listing.id, reviewer.uid);
  // Accounts from before the wallet existed get theirs now, so the reward has
  // somewhere to go. Does nothing if the wallet is already there.
  await ensureWallet(reviewer.uid);

  await runTransaction(db, async (tx) => {
    // Every read first (a Firestore transaction rule), then every write.
    const existing = await tx.get(reviewRef(reviewId));
    if (existing.exists()) throw reviewError("already-reviewed");
    const targetSnap = await tx.get(userRef(target.targetId));
    if (!targetSnap.exists()) throw reviewError("no-profile");
    const wallet = await readWallet(tx, reviewer.uid);

    tx.set(reviewRef(reviewId), {
      listingId: listing.id,
      listingTitle: listing.title,
      reviewerId: reviewer.uid,
      reviewerName: (reviewerName || "A student").slice(0, 60),
      targetId: target.targetId,
      rating,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    tx.update(userRef(target.targetId), { ...addRating(targetSnap.data(), rating), lastReviewId: reviewId });
    writeLedgerEntry(tx, wallet, {
      entryId: `review_${reviewId}`,
      type: LEDGER_TYPES.REVIEW_REWARD,
      amount: REVIEW_REWARD_TOKENS,
      refId: listing.id,
    });
  });
  return reviewId;
}

/** The review `uid` left on this listing, or null. */
export async function getMyReview(listingId, uid) {
  const snap = await getDoc(reviewRef(reviewIdFor(listingId, uid)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * The newest reviews about `uid`, live. Needs the composite index
 * reviews(targetId asc, createdAt desc) in firestore.indexes.json.
 */
export function subscribeReviewsAbout(uid, max, onData, onError) {
  return onSnapshot(
    query(collection(db, REVIEWS), where("targetId", "==", uid), orderBy("createdAt", "desc"), limit(max)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))),
    (err) => {
      console.error("[reviews] listener stopped", err);
      onError?.(err);
    }
  );
}
