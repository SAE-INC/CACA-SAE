import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test } from "vitest";
import { WalletContext } from "../hooks/useWallet";
import WalletBadge from "../features/wallet/WalletBadge";
import {
  LEDGER_TYPES,
  applyChange,
  availableTokens,
  describeEntry,
  formatTokenChange,
  walletErrorMessage,
} from "../lib/ledger";

const wallet = { balance: 100, locked: 30 };
const codeOf = (fn) => {
  try {
    fn();
    return null;
  } catch (err) {
    return err.code;
  }
};

describe("ledger arithmetic (UC-C6)", () => {
  test("available is balance minus locked", () => {
    expect(availableTokens(wallet)).toBe(70);
    expect(availableTokens(null)).toBe(0);
  });

  test("a credit raises the balance and leaves locked alone", () => {
    expect(applyChange(wallet, { amount: 10 })).toEqual({ balance: 110, locked: 30 });
  });

  test("a bid lock moves tokens from available to locked", () => {
    expect(applyChange(wallet, { lockedChange: 50 })).toEqual({ balance: 100, locked: 80 });
  });

  test("paying from locked tokens lowers both", () => {
    expect(applyChange(wallet, { amount: -30, lockedChange: -30 })).toEqual({ balance: 70, locked: 0 });
  });

  test("the balance can't go below zero", () => {
    expect(codeOf(() => applyChange(wallet, { amount: -101 }))).toBe("insufficient-tokens");
  });

  test("you can't lock more than you have available", () => {
    expect(codeOf(() => applyChange(wallet, { lockedChange: 71 }))).toBe("insufficient-available");
    expect(applyChange(wallet, { lockedChange: 70 })).toEqual({ balance: 100, locked: 100 });
  });

  test("spending available tokens can't eat into locked ones", () => {
    expect(codeOf(() => applyChange(wallet, { amount: -71 }))).toBe("insufficient-available");
  });

  test("you can't unlock more than is locked", () => {
    expect(codeOf(() => applyChange(wallet, { lockedChange: -31 }))).toBe("invalid-unlock");
  });

  test("changes must be whole numbers, and need a wallet", () => {
    expect(codeOf(() => applyChange(wallet, { amount: 1.5 }))).toBe("invalid-change");
    expect(codeOf(() => applyChange(null, { amount: 1 }))).toBe("no-wallet");
  });

  test("errors have friendly messages", () => {
    expect(walletErrorMessage({ code: "insufficient-tokens" })).toMatch(/enough tokens/);
  });
});

describe("history labels", () => {
  test("listing-related entries link to the listing", () => {
    expect(describeEntry({ type: LEDGER_TYPES.BOOST, refId: "abc" })).toEqual({ label: "Boosted a listing", link: "/listings/abc" });
  });

  test("the welcome bonus has no link", () => {
    expect(describeEntry({ type: LEDGER_TYPES.SIGNUP_BONUS, refId: "ana" })).toEqual({ label: "Welcome bonus", link: null });
  });

  test("changes show their sign", () => {
    expect(formatTokenChange(100)).toBe("+100");
    expect(formatTokenChange(-20)).toBe("\u221220");
    expect(formatTokenChange(0)).toBe("0");
  });
});

describe("navbar wallet badge", () => {
  afterEach(cleanup);

  const renderBadge = (value) =>
    render(
      <WalletContext.Provider value={{ wallet: null, loading: false, error: null, ...value }}>
        <MemoryRouter>
          <WalletBadge />
        </MemoryRouter>
      </WalletContext.Provider>
    );

  test("shows available tokens and the locked amount", () => {
    renderBadge({ wallet: { balance: 100, locked: 30, available: 70 } });
    expect(screen.getByRole("link")).toHaveTextContent("70 tokens (30 locked)");
  });

  test("hides the locked part when nothing is locked", () => {
    renderBadge({ wallet: { balance: 100, locked: 0, available: 100 } });
    expect(screen.getByRole("link")).toHaveTextContent(/^100 tokens$/);
  });

  test("shows nothing when signed out", () => {
    const { container } = renderBadge({ wallet: null, loading: false });
    expect(container).toBeEmptyDOMElement();
  });
});
