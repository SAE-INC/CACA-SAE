import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { WalletContext } from "../../hooks/useWallet";
import { ensureWallet, observeWallet } from "../../services/wallet";

// One live wallet subscription for the whole app (Observer pattern), so the
// navbar, the wallet page and B's bid box share it instead of each opening
// their own listener. On sign-in it also creates the wallet with the 100-token
// bonus if this account doesn't have one yet.
export default function WalletProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  // Remember whose wallet the state belongs to, so switching accounts never
  // shows the previous student's balance for a moment.
  const [state, setState] = useState({ uid: null, wallet: null, error: null });

  useEffect(() => {
    if (!uid) return undefined;
    let active = true;
    ensureWallet(uid).catch((error) => {
      console.error("[wallet] could not create the wallet", error);
      if (active) setState({ uid, wallet: null, error });
    });
    const unsubscribe = observeWallet(
      uid,
      (wallet) => {
        if (wallet) setState({ uid, wallet, error: null });
      },
      (error) => setState({ uid, wallet: null, error })
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [uid]);

  const mine = state.uid === uid ? state : { wallet: null, error: null };
  const value = useMemo(
    () => ({ wallet: uid ? mine.wallet : null, loading: Boolean(uid) && !mine.wallet && !mine.error, error: mine.error }),
    [uid, mine.wallet, mine.error]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
