// Pure token rules for the wallet and the append-only ledger (UC-C6) — Student C.
// No Firebase imports, so it is easy to unit-test. src/services/wallet.js runs
// applyChange() inside Firestore transactions for instant, friendly errors;
// firestore.rules checks the same arithmetic again, so a modified browser can't
// skip it.
//
// A wallet is { balance, locked }. Locked tokens are held (a bid, a bounty) and
// can't be spent; available = balance - locked. Every change adds exactly one
// ledger entry, and entries are never edited or deleted.

export const SIGNUP_BONUS_TOKENS = 100;
export const REVIEW_REWARD_TOKENS = 10;

/**
 * Every ledger entry type the team agreed on. Each entry stores two signed
 * numbers: `amount` (the change to balance) and `lockedChange` (the change to
 * locked). For example BID_LOCK is amount 0, lockedChange +bid, and
 * AUCTION_PAY is amount -price, lockedChange -price.
 */
export const LEDGER_TYPES = Object.freeze({
  SIGNUP_BONUS: "SIGNUP_BONUS", // C: +100 once, when the wallet is created
  PURCHASE: "PURCHASE", // C: token packs (needs a server, not built yet)
  BID_LOCK: "BID_LOCK", // B: hold tokens for a bid
  BID_UNLOCK: "BID_UNLOCK", // B: release them when outbid
  AUCTION_PAY: "AUCTION_PAY", // B: the winner pays from locked tokens
  AUCTION_EARN: "AUCTION_EARN", // B: the seller receives them
  BOOST: "BOOST", // A: -20 to boost a listing for 24 hours
  BOUNTY_LOCK: "BOUNTY_LOCK", // A: hold a bounty on a lost report
  BOUNTY_UNLOCK: "BOUNTY_UNLOCK", // A: release it
  BOUNTY_PAY: "BOUNTY_PAY", // C: the owner pays the finder on handover
  BOUNTY_EARN: "BOUNTY_EARN", // C: the finder receives it
  REVIEW_REWARD: "REVIEW_REWARD", // C: +10 for leaving a review
});

export const WALLET_ERRORS = {
  "no-wallet": "This account has no wallet yet. Reload the page and try again.",
  "invalid-change": "Token changes must be whole numbers.",
  "insufficient-tokens": "You don't have enough tokens for this.",
  "insufficient-available": "Some of your tokens are locked in bids or bounties, so there aren't enough available.",
  "invalid-unlock": "You can't unlock more tokens than are locked.",
  "wallet-changed": "Your balance changed while this was happening. Please try again.",
};

export function walletError(code) {
  const err = new Error(WALLET_ERRORS[code] ?? code);
  err.code = code;
  return err;
}

export function walletErrorMessage(err) {
  return WALLET_ERRORS[err?.code] ?? err?.message ?? "Something went wrong with your wallet. Please try again.";
}

/** Tokens that can be spent right now. */
export function availableTokens(wallet) {
  return wallet ? wallet.balance - wallet.locked : 0;
}

/**
 * Applies one change to a wallet and returns the new { balance, locked }, or
 * throws if the result would break an invariant:
 *   balance >= 0,  locked >= 0,  locked <= balance
 * These are the same three checks firestore.rules makes.
 */
export function applyChange(wallet, { amount = 0, lockedChange = 0 }) {
  if (!wallet) throw walletError("no-wallet");
  if (!Number.isInteger(amount) || !Number.isInteger(lockedChange)) throw walletError("invalid-change");

  const balance = wallet.balance + amount;
  const locked = wallet.locked + lockedChange;
  if (balance < 0) throw walletError("insufficient-tokens");
  if (locked < 0) throw walletError("invalid-unlock");
  if (locked > balance) throw walletError("insufficient-available");
  return { balance, locked };
}

// What the wallet history shows for each entry type, and where it links.
const LABELS = {
  SIGNUP_BONUS: "Welcome bonus",
  PURCHASE: "Bought a token pack",
  BID_LOCK: "Tokens held for your bid",
  BID_UNLOCK: "Bid released (you were outbid)",
  AUCTION_PAY: "Won an auction",
  AUCTION_EARN: "Sold in an auction",
  BOOST: "Boosted a listing",
  BOUNTY_LOCK: "Bounty held on a lost item",
  BOUNTY_UNLOCK: "Bounty released",
  BOUNTY_PAY: "Paid a bounty",
  BOUNTY_EARN: "Earned a bounty",
  REVIEW_REWARD: "Reward for a review",
};

const LISTING_TYPES = new Set(["BID_LOCK", "BID_UNLOCK", "AUCTION_PAY", "AUCTION_EARN", "BOOST", "REVIEW_REWARD"]);
const REPORT_TYPES = new Set(["BOUNTY_LOCK", "BOUNTY_UNLOCK", "BOUNTY_PAY", "BOUNTY_EARN"]);

/** { label, link } for one ledger entry. refId is a listing ID or a report ID, depending on the type. */
export function describeEntry(entry) {
  const label = LABELS[entry.type] ?? entry.type;
  if (LISTING_TYPES.has(entry.type) && entry.refId) return { label, link: `/listings/${entry.refId}` };
  if (REPORT_TYPES.has(entry.type)) return { label, link: "/map" };
  return { label, link: null };
}

/** "+100", "−20", "0" for the history list. */
export function formatTokenChange(amount) {
  if (amount > 0) return `+${amount}`;
  if (amount < 0) return `\u2212${Math.abs(amount)}`;
  return "0";
}
