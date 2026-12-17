import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { AccountMenu, VerifyEmailBanner } from "../features/auth/AccountMenu";

export default function Layout() {
  const { isAdmin } = useAuth();
  const navClass = ({ isActive }) =>
    `px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition ${
      isActive ? "bg-indigo-600 text-white" : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        {/* Row 1: name on the left, actions on the right (wraps on phones) */}
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Campus Auction & Claim App, home">
            <img src="/favicon.svg" alt="" className="h-9 w-9" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-indigo-700 whitespace-nowrap">
              Campus Auction &amp; Claim App
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link
              to="/wallet"
              className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold whitespace-nowrap"
              title="50 tokens locked in escrow"
            >
              100 Tokens (50 locked)
            </Link>
            <Link
              to="/listings/new"
              className="px-3 py-1.5 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 whitespace-nowrap"
            >
              + Post Listing
            </Link>
            <Link
              to="/reports/new"
              className="px-3 py-1.5 rounded-md bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 whitespace-nowrap"
            >
              + Report Lost/Found
            </Link>
            <AccountMenu />
          </div>
        </div>

        {/* Row 2: main menu (scrolls sideways on narrow screens instead of wrapping) */}
        <nav className="max-w-6xl mx-auto px-4 pb-2 flex items-center gap-1 overflow-x-auto">
          <NavLink to="/" end className={navClass}>Marketplace</NavLink>
          <NavLink to="/map" className={navClass}>Lost &amp; Found Map</NavLink>
          <NavLink to="/offers" className={navClass}>My Offers</NavLink>
          <NavLink to="/chat" className={navClass}>Chat</NavLink>
          {isAdmin && <NavLink to="/admin" className={navClass}>Admin</NavLink>}
        </nav>
      </header>
      <VerifyEmailBanner />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}