import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import StarRating from "../../components/StarRating";
import { REVIEW_REWARD_TOKENS, REVIEW_TEXT_MAX, reviewErrorMessage, reviewTargetFor } from "../../lib/reviews";
import { getMyReview, submitReview } from "../../services/reviews";
import { observeProfile } from "../../services/users";

// UC-C2 on the listing page: after a sale, the buyer rates the seller and the
// seller rates the buyer, once each. Shows nothing to anyone else.
export default function ReviewPanel({ listing }) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? null;
  const target = reviewTargetFor(listing, uid);
  const targetId = target?.targetId ?? null;
  const role = target?.role ?? null;
  const key = target ? `${listing.id}_${uid}` : null;

  // Each piece of loaded state remembers which listing/user it belongs to, so
  // stale data never shows after navigating (and no setState runs in an effect body).
  const [mine, setMine] = useState({ key: null, review: null });
  const [buyerName, setBuyerName] = useState({ uid: null, name: null });
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    getMyReview(listing.id, uid)
      .then((review) => active && setMine({ key, review }))
      .catch(() => active && setMine({ key, review: null }));
    return () => {
      active = false;
    };
  }, [key, listing.id, uid]);

  // The listing only stores the seller's name, so a seller looks up the buyer's.
  useEffect(() => {
    if (role !== "seller") return undefined;
    return observeProfile(
      targetId,
      (p) => setBuyerName({ uid: targetId, name: p?.displayName ?? null }),
      () => {}
    );
  }, [role, targetId]);

  if (!target) return null;
  const name =
    role === "buyer" ? listing.sellerName : (buyerName.uid === targetId && buyerName.name) || "the buyer";
  const review = mine.key === key ? mine.review : undefined;

  if (review === undefined) return <p className="text-sm text-slate-500">Loading your review…</p>;

  if (review) {
    return (
      <section aria-label="Your review" className="space-y-1.5">
        <h3 className="font-semibold text-slate-900">Your review of {name}</h3>
        <StarRating value={review.rating} />
        {review.text && <p className="text-sm text-slate-700 whitespace-pre-line">{review.text}</p>}
        <p className="text-xs text-slate-500">Reviews can't be changed. You earned +{REVIEW_REWARD_TOKENS} tokens for it.</p>
      </section>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await submitReview({
        listing,
        reviewer: user,
        reviewerName: profile?.displayName ?? user.displayName,
        rating: stars,
        text,
      });
      setMine({ key, review: { rating: stars, text: text.trim() } });
    } catch (err) {
      setError(reviewErrorMessage(err));
      if (err.code === "already-reviewed") getMyReview(listing.id, uid).then((r) => setMine({ key, review: r }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" aria-label={`Review ${name}`}>
      <div>
        <h3 className="font-semibold text-slate-900">
          How was {role === "buyer" ? "buying from" : "selling to"} {name}?
        </h3>
        <p className="text-xs text-slate-500">
          You get +{REVIEW_REWARD_TOKENS} tokens for reviewing. Reviews are public and final.
        </p>
      </div>
      <StarRating value={stars} onChange={setStars} size="text-2xl" label={`Rate ${name}`} />
      <textarea
        rows={3}
        maxLength={REVIEW_TEXT_MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Optional: what went well, what didn't?"
        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500 tabular-nums">
          {text.length}/{REVIEW_TEXT_MAX}
        </span>
        <button
          type="submit"
          disabled={busy || stars === 0}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Sending…" : "Submit review"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </form>
  );
}
