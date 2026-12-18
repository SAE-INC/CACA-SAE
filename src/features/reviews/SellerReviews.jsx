import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import StarRating from "../../components/StarRating";
import { formatRating } from "../../lib/reviews";
import { subscribeReviewsAbout } from "../../services/reviews";
import { observeProfile } from "../../services/users";

const SHOWN = 3;

// UC-C2 on the listing page: the seller's average rating and newest reviews,
// both live. Profiles and reviews are only readable when signed in.
export default function SellerReviews({ sellerId, sellerName }) {
  const { user } = useAuth();
  const signedIn = Boolean(user);
  const [rating, setRating] = useState({ uid: null, avg: 0, count: 0 });
  const [list, setList] = useState({ uid: null, reviews: [], error: null });

  useEffect(() => {
    if (!signedIn || !sellerId) return undefined;
    return observeProfile(
      sellerId,
      (p) => setRating({ uid: sellerId, avg: p?.ratingAvg ?? 0, count: p?.ratingCount ?? 0 }),
      () => {}
    );
  }, [signedIn, sellerId]);

  useEffect(() => {
    if (!signedIn || !sellerId) return undefined;
    return subscribeReviewsAbout(
      sellerId,
      SHOWN,
      (reviews) => setList({ uid: sellerId, reviews, error: null }),
      (error) => setList({ uid: sellerId, reviews: [], error })
    );
  }, [signedIn, sellerId]);

  if (!signedIn) {
    return <p className="text-sm text-slate-500">Sign in to see reviews of {sellerName}.</p>;
  }

  const mineRating = rating.uid === sellerId ? rating : { avg: 0, count: 0 };
  const mineList = list.uid === sellerId ? list : { reviews: [], error: null };
  const avgText = formatRating(mineRating.avg, mineRating.count);

  return (
    <section aria-label={`Reviews of ${sellerName}`} className="space-y-3">
      <div>
        <h3 className="font-semibold text-slate-900">Reviews of {sellerName}</h3>
        {avgText ? (
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <StarRating value={mineRating.avg} size="text-base" />
            <span className="tabular-nums">
              {avgText} · {mineRating.count} review{mineRating.count === 1 ? "" : "s"}
            </span>
          </p>
        ) : (
          <p className="text-sm text-slate-500">No reviews yet.</p>
        )}
      </div>

      {mineList.error && <p className="text-sm text-rose-700">Couldn't load reviews. Try reloading the page.</p>}

      {mineList.reviews.length > 0 && (
        <ul className="space-y-3">
          {mineList.reviews.map((r) => (
            <li key={r.id} className="text-sm space-y-0.5">
              <StarRating value={r.rating} size="text-sm" />
              {r.text && <p className="text-slate-700 whitespace-pre-line">{r.text}</p>}
              <p className="text-xs text-slate-500">
                {r.reviewerName} · {r.listingTitle}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
