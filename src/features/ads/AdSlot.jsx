import { Link } from "react-router";
import { SESSION_SEED, adsEnabled, pickAd } from "./adInventory";

/**
 * One ad placement. Formats:
 *   "leaderboard" — slim full-width strip, under the menu on every page
 *   "banner"      — taller full-width strip, at the bottom of every page and under the map
 *   "card"        — square ad in the marketplace grid, between listings
 *   "rectangle"   — square ad in a sidebar, e.g. on listing pages
 * Square formats show the ad image; wide formats show a thumbnail plus its text.
 * `slot` gives each placement on a page a different ad (see AD_SLOTS).
 * Set VITE_SHOW_ADS=false to remove every ad from the site.
 */
export default function AdSlot({ format = "rectangle", slot = 0, className = "" }) {
  if (!adsEnabled()) return null;
  const ad = pickAd(SESSION_SEED, slot);
  if (!ad) return null;

  const alt = `${ad.title}. ${ad.subtitle}`;
  const label = (
    <span className="shrink-0 px-1.5 py-0.5 rounded bg-black/55 border border-white/15 text-[10px] font-semibold uppercase tracking-wide text-white/90">
      Ad · Sample
    </span>
  );
  const link = { to: ad.href, "aria-label": `Advertisement: ${ad.title}. ${ad.subtitle}`, "data-ad-id": ad.id };
  const surface = "bg-white rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition";
  const cta = (
    <span className="shrink-0 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-sm font-semibold text-white group-hover:bg-indigo-500 transition-colors">
      {ad.cta} →
    </span>
  );

  if (format === "card" || format === "rectangle") {
    return (
      <aside aria-label="Advertisement" className={className}>
        <Link {...link} className={`group relative block overflow-hidden rounded-xl border border-slate-200 shadow-xs ${format === "card" ? "h-full" : ""}`}>
          <img
            src={ad.image}
            alt={alt}
            width="800"
            height="800"
            loading="lazy"
            className={`w-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ${
              format === "card" ? "h-full min-h-full aspect-square" : "aspect-square"
            }`}
          />
          <div className="absolute bottom-2 right-2">{label}</div>
        </Link>
      </aside>
    );
  }

  if (format === "leaderboard") {
    return (
      <aside aria-label="Advertisement" className={className}>
        <Link {...link} className={`group flex items-center gap-3 px-3 py-2 ${surface}`}>
          <img src={ad.image} alt="" width="800" height="800" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          {label}
          <span className="min-w-0 truncate text-sm">
            <span className="font-semibold text-slate-900">{ad.title}</span>
            <span className="hidden md:inline text-slate-600"> · {ad.subtitle}</span>
          </span>
          <span className="ml-auto hidden sm:inline-flex">{cta}</span>
        </Link>
      </aside>
    );
  }

  // banner
  return (
    <aside aria-label="Advertisement" className={className}>
      <Link {...link} className={`group flex items-center gap-4 p-3 pr-5 ${surface}`}>
        <img src={ad.image} alt="" width="800" height="800" loading="lazy" className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-lg object-cover" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {label}
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 truncate">{ad.tag}</span>
          </div>
          <div className="font-semibold text-slate-900 mt-1">{ad.title}</div>
          <div className="text-sm text-slate-600 line-clamp-1">{ad.subtitle}</div>
        </div>
        <span className="hidden sm:inline-flex">{cta}</span>
      </Link>
    </aside>
  );
}
