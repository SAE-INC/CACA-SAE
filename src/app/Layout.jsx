import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { AccountMenu, VerifyEmailBanner } from "../features/auth/AccountMenu";
import AdSlot from "../features/ads/AdSlot";
import { AD_SLOTS } from "../features/ads/adInventory";

export default function Layout() {
  const { isAdmin } = useAuth();
  const navClass = ({ isActive }) =>
    `shrink-0 px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? "bg-white/10 text-[#f6f2fa] border border-white/12 shadow-xs"
        : "text-[#a99fb8] hover:text-[#f6f2fa] hover:bg-white/5 border border-transparent"
    }`;

  return (
    <div className="min-h-screen flex flex-col text-[#efebf4]">
      <header className="w-full bg-[#121018] border-b border-white/[0.08] sticky top-0 z-30">
        <div className="max-w-7xl w-full mx-auto px-6 h-16 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
          <Link
            to="/"
            style={{ fontFamily: "var(--font-display)" }}
            className="relative z-20 pr-2 bg-[#121018] text-lg font-semibold italic tracking-wide text-[#f4eef8] hover:text-[#d9a7b8] transition-colors whitespace-nowrap"
          >
            Campus Auctioning and Claim App
          </Link>

          <nav className="relative z-0 min-w-0 overflow-hidden flex items-center gap-1">
            <NavLink to="/" end className={navClass}>Marketplace</NavLink>
            <NavLink to="/map" className={navClass}>Lost &amp; Found Map</NavLink>
            <NavLink to="/offers" className={navClass}>My Offers</NavLink>
            <NavLink to="/chat" className={navClass}>Chat</NavLink>
            {isAdmin && <NavLink to="/admin" className={navClass}>Admin</NavLink>}
          </nav>

          <div className="relative z-10 flex items-center gap-2 pl-2 bg-[#121018] whitespace-nowrap">
            <Link
              to="/wallet"
              className="px-3 py-1.5 rounded-full bg-[#241e1b] border border-[#e3c28d]/30 text-[#e3c28d] text-xs font-medium whitespace-nowrap hover:border-[#e3c28d]/55 transition-colors"
              title="50 tokens locked in escrow"
            >
              100 Tokens (50 locked)
            </Link>
            <Link
              to="/listings/new"
              className="px-3 py-1.5 rounded-lg bg-[#6e508c] border border-white/10 text-[#faf7fc] text-sm font-medium whitespace-nowrap hover:bg-[#7d5c9e] transition-colors"
            >
              + Post Listing
            </Link>
            <Link
              to="/reports/new"
              className="px-3 py-1.5 rounded-lg bg-[#993f58] border border-white/10 text-[#faf7fc] text-sm font-medium whitespace-nowrap hover:bg-[#ad4965] transition-colors"
            >
              + Report Lost/Found
            </Link>
            <AccountMenu />
          </div>
        </div>
      </header>
      <VerifyEmailBanner />

      {/* Ads on every page: a slim strip under the menu, a banner at the bottom. */}
      <div className="max-w-7xl w-full mx-auto px-6 pt-4">
        <AdSlot format="leaderboard" slot={AD_SLOTS.top} />
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        <Outlet />
      </main>

      <div className="max-w-7xl w-full mx-auto px-6 pb-8">
        <AdSlot format="banner" slot={AD_SLOTS.bottom} />
      </div>

      <footer className="border-t border-white/[0.08] bg-[#121018]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#847b94]">
          <span>Campus Auctioning and Claim App · UPT</span>
          <Link to="/advertise" className="font-medium text-[#a99fb8] hover:text-[#f6f2fa] transition-colors">
            Advertise with us
          </Link>
        </div>
      </footer>
    </div>
  );
}