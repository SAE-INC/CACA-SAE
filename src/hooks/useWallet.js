import { createContext, useContext } from "react";

/**
 * Contract for everyone (Student C):
 *   const { wallet, loading, error } = useWallet();
 *
 *   wallet   { balance, locked, available } for the signed-in student, live,
 *            or null while loading or when signed out.
 *            available = balance - locked: what they can spend or bid right now.
 *   loading  true until the first wallet snapshot arrives after sign-in.
 *   error    a Firestore error if the wallet couldn't be loaded, else null.
 *
 * <WalletProvider> wraps the whole app in App.jsx, so any screen can call this.
 * For token changes, use readWallet() and writeLedgerEntry() from
 * src/services/wallet.js inside your own transaction.
 */
export const WalletContext = createContext(null);

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet() must be used inside <WalletProvider>");
  return ctx;
}
