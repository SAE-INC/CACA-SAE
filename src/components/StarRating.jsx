// Shared star rating (Student C owns src/components/). Two modes:
//   <StarRating value={4.5} />                       read-only, for averages
//   <StarRating value={stars} onChange={setStars} />  clickable, for the review form
const STARS = [1, 2, 3, 4, 5];

export default function StarRating({ value = 0, onChange, size = "text-lg", label }) {
  if (!onChange) {
    const filled = Math.round(value);
    return (
      <span role="img" aria-label={label ?? `${value} out of 5 stars`} className={`${size} leading-none tracking-tight`}>
        {STARS.map((n) => (
          <span key={n} aria-hidden="true" className={n <= filled ? "text-amber-700" : "text-slate-400"}>
            {n <= filled ? "★" : "☆"}
          </span>
        ))}
      </span>
    );
  }

  return (
    <div role="radiogroup" aria-label={label ?? "Rating"} className={`${size} leading-none flex gap-1`}>
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          onClick={() => onChange(n)}
          className={`px-0.5 transition-transform hover:scale-110 ${n <= value ? "text-amber-700" : "text-slate-400"}`}
        >
          {n <= value ? "★" : "☆"}
        </button>
      ))}
    </div>
  );
}
