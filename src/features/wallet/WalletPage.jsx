import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useWallet } from "../../hooks/useWallet";
import { describeEntry, formatTokenChange, walletErrorMessage } from "../../lib/ledger";
import { LEDGER_PAGE_SIZE, fetchOlderEntries, subscribeLedger } from "../../services/wallet";
import Spinner from "../auth/Spinner";

// UC-C6: balance, locked and available tokens, and every change, newest first.
export default function WalletPage() {
  const { wallet, loading, error } = useWallet();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Wallet</h1>
        <p className="text-sm text-slate-500">
          Tokens pay for bids, boosts and bounties. Locked tokens are held by a bid or a bounty until it ends.
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-rose-700">
          {walletErrorMessage(error)}
        </p>
      ) : loading || !wallet ? (
        <Spinner label="Loading your wallet…" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Available" value={wallet.available} hint="What you can spend or bid now" strong />
          <Stat label="Locked" value={wallet.locked} hint="Held by bids and bounties" />
          <Stat label="Balance" value={wallet.balance} hint="Available plus locked" />
        </div>
      )}

      <History />
    </div>
  );
}

function Stat({ label, value, hint, strong = false }) {
  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 tabular-nums ${strong ? "text-3xl font-bold text-amber-700" : "text-2xl font-semibold text-slate-900"}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

const when = (ts) =>
  ts?.toDate
    ? ts.toDate().toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

function History() {
  const { user } = useAuth();
  const uid = user.uid;
  const [live, setLive] = useState({ uid: null, entries: null, error: null });
  const [older, setOlder] = useState({ uid: null, entries: [], done: false });
  const [busy, setBusy] = useState(false);

  // The newest page stays live; older pages are fetched once on demand.
  useEffect(
    () =>
      subscribeLedger(
        uid,
        (entries) => setLive({ uid, entries, error: null }),
        (error) => setLive({ uid, entries: null, error })
      ),
    [uid]
  );

  const newest = live.uid === uid ? live : { entries: null, error: null };
  const extra = older.uid === uid ? older : { entries: [], done: false };
  const entries = newest.entries ? [...newest.entries, ...extra.entries] : null;
  const canLoadMore = Boolean(newest.entries) && newest.entries.length === LEDGER_PAGE_SIZE && !extra.done;

  const loadMore = async () => {
    setBusy(true);
    try {
      const page = await fetchOlderEntries(uid, entries.at(-1));
      setOlder({ uid, entries: [...extra.entries, ...page], done: page.length < LEDGER_PAGE_SIZE });
    } catch (error) {
      console.error("[wallet] could not load older entries", error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900">History</h2>
      {newest.error ? (
        <p role="alert" className="text-sm text-rose-700">
          Couldn't load your history. Try reloading the page.
        </p>
      ) : !entries ? (
        <Spinner label="Loading history…" />
      ) : entries.length === 0 ? (
        <p className="text-sm text-slate-500">No token changes yet.</p>
      ) : (
        <ul className="divide-y divide-white/10 rounded-xl bg-white border border-slate-200">
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
      {canLoadMore && (
        <button
          type="button"
          onClick={loadMore}
          disabled={busy}
          className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {busy ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );
}

function EntryRow({ entry }) {
  const { label, link } = describeEntry(entry);
  const lockedNote =
    entry.lockedChange !== 0 ? `${entry.lockedChange > 0 ? "locked" : "unlocked"} ${Math.abs(entry.lockedChange)}` : null;

  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900">
          {link ? (
            <Link to={link} className="hover:underline">
              {label}
            </Link>
          ) : (
            label
          )}
        </p>
        <p className="text-xs text-slate-500">
          {when(entry.createdAt)}
          {lockedNote && ` · ${lockedNote}`}
        </p>
      </div>
      <div className="text-right shrink-0 tabular-nums">
        <p className={`text-sm font-semibold ${entry.amount > 0 ? "text-emerald-700" : entry.amount < 0 ? "text-rose-700" : "text-slate-600"}`}>
          {formatTokenChange(entry.amount)}
        </p>
        <p className="text-xs text-slate-500">balance {entry.balanceAfter}</p>
      </div>
    </li>
  );
}
