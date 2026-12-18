// Wallets and the append-only ledger (UC-C6) — Student C. Runs entirely on
// Firestore (free Spark plan). firestore.rules is the bank: a wallet can only
// change together with one new ledger entry whose numbers match, so a modified
// browser can't mint or move tokens.
//
// For Students A and B, the token helper is two steps inside YOUR transaction,
// because Firestore transactions must do every read before any write:
//
//   await runTransaction(db, async (tx) => {
//     const wallet = await readWallet(tx, uid);           // 1. all reads first
//     // ...read anything else you need, check your own conditions...
//     writeLedgerEntry(tx, wallet, {                     // 2. then the writes
//       entryId: `boost_${listingId}_${Date.now()}`,      //    unique, predictable
//       type: LEDGER_TYPES.BOOST, amount: -20, refId: listingId,
//     });
//     // ...your other writes...
//   });
//
// One wallet takes one entry per transaction. A move between two people is two
// wallets, two entries (for example AUCTION_PAY and AUCTION_EARN). Each entry
// type also needs its own rule in firestore.rules (see ledgerEntryAllowed).
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { LEDGER_TYPES, SIGNUP_BONUS_TOKENS, applyChange, walletError } from "../lib/ledger";

export const WALLETS = "wallets";
// The spec calls the ledger "transactions"; in code it's LEDGER, so it isn't
// confused with Firestore transactions (the concurrency feature).
export const LEDGER = "transactions";
export const LEDGER_PAGE_SIZE = 20;

const walletRef = (uid) => doc(db, WALLETS, uid);
const entryRef = (entryId) => doc(db, LEDGER, entryId);

/**
 * Creates the wallet with the 100-token welcome bonus, once per account.
 * Safe to call on every sign-in: if the wallet exists it does nothing. The
 * entry ID signup_<uid> can only be created once, so two tabs racing can't pay
 * the bonus twice. Resolves to true if it created the wallet.
 */
export async function ensureWallet(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(walletRef(uid));
    if (snap.exists()) return false;

    const entryId = `signup_${uid}`;
    tx.set(walletRef(uid), {
      balance: SIGNUP_BONUS_TOKENS,
      locked: 0,
      lastEntryId: entryId,
      updatedAt: serverTimestamp(),
    });
    tx.set(entryRef(entryId), {
      uid,
      type: LEDGER_TYPES.SIGNUP_BONUS,
      amount: SIGNUP_BONUS_TOKENS,
      lockedChange: 0,
      balanceAfter: SIGNUP_BONUS_TOKENS,
      lockedAfter: 0,
      refId: uid,
      createdAt: serverTimestamp(),
    });
    return true;
  });
}

/** Live wallet { balance, locked, available }. Calls onData(null) while it doesn't exist yet. */
export function observeWallet(uid, onData, onError) {
  return onSnapshot(
    walletRef(uid),
    (snap) => {
      if (!snap.exists()) return onData(null);
      const { balance, locked } = snap.data();
      onData({ balance, locked, available: balance - locked });
    },
    (err) => {
      console.error("[wallet] listener stopped", err);
      onError?.(err);
    }
  );
}

const toEntries = (snap) =>
  snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));

const historyQuery = (uid, ...extra) =>
  query(collection(db, LEDGER), where("uid", "==", uid), orderBy("createdAt", "desc"), ...extra, limit(LEDGER_PAGE_SIZE));

/**
 * The newest ledger entries, live. Needs the composite index
 * transactions(uid asc, createdAt desc) in firestore.indexes.json.
 */
export function subscribeLedger(uid, onData, onError) {
  return onSnapshot(
    historyQuery(uid),
    (snap) => onData(toEntries(snap)),
    (err) => {
      console.error("[wallet] history listener stopped", err);
      onError?.(err);
    }
  );
}

/** The page of entries older than `oldest` (an entry from the list), for "Load more". */
export async function fetchOlderEntries(uid, oldest) {
  const snap = await getDocs(historyQuery(uid, startAfter(oldest.createdAt)));
  return toEntries(snap);
}

/**
 * Step 1 of a token change, inside runTransaction: read one wallet. Read every
 * wallet you will change before writing anything.
 */
export async function readWallet(tx, uid) {
  const snap = await tx.get(walletRef(uid));
  if (!snap.exists()) throw walletError("no-wallet");
  const { balance, locked, lastEntryId } = snap.data();
  return { uid, balance, locked, lastEntryId };
}

/**
 * Step 2: apply one change to a wallet read in step 1 and append its ledger
 * entry, in the same transaction. Throws, which cancels the whole transaction,
 * if the change would make balance negative or lock more than the balance.
 * Returns the wallet as it will be once the transaction commits.
 *
 * entryId must be unique and predictable (for example `bidlock_<bidId>`), so a
 * retried or repeated action can't write a second entry for the same thing.
 */
export function writeLedgerEntry(tx, wallet, { entryId, type, amount = 0, lockedChange = 0, refId }) {
  if (!entryId || !type || !refId) throw new Error("writeLedgerEntry needs entryId, type and refId");
  const next = applyChange(wallet, { amount, lockedChange });

  tx.update(walletRef(wallet.uid), {
    balance: next.balance,
    locked: next.locked,
    lastEntryId: entryId,
    updatedAt: serverTimestamp(),
  });
  tx.set(entryRef(entryId), {
    uid: wallet.uid,
    type,
    amount,
    lockedChange,
    balanceAfter: next.balance,
    lockedAfter: next.locked,
    refId,
    createdAt: serverTimestamp(),
  });
  return { ...wallet, ...next, lastEntryId: entryId };
}
