import { Link } from "react-router";
import { useWallet } from "../../hooks/useWallet";

// The navbar pill: available tokens, with locked ones in brackets and on hover.
export default function WalletBadge() {
  const { wallet, loading } = useWallet();
  if (!wallet && !loading) return null;

  const text = !wallet
    ? "… tokens"
    : `${wallet.available} tokens${wallet.locked > 0 ? ` (${wallet.locked} locked)` : ""}`;
  const title = wallet
    ? `${wallet.balance} tokens in total, ${wallet.locked} locked in bids or bounties`
    : "Loading your wallet";

  return (
    <Link
      to="/wallet"
      className="px-3 py-1.5 rounded-full bg-[#241e1b] border border-[#e3c28d]/30 text-[#e3c28d] text-xs font-medium whitespace-nowrap tabular-nums hover:border-[#e3c28d]/55 transition-colors"
      title={title}
    >
      {text}
    </Link>
  );
}
