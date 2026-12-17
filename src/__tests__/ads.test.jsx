import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test } from "vitest";
import { AD_INVENTORY, adsEnabled, pickAd } from "../features/ads/adInventory";
import AdSlot from "../features/ads/AdSlot";

describe("ad picking", () => {
  test("slots on the same page get different ads", () => {
    const ids = [0, 1, 2, 3].map((slot) => pickAd(7, slot).id);
    expect(new Set(ids).size).toBe(4);
  });
  test("the same seed and slot always give the same ad (no flicker on re-render)", () => {
    expect(pickAd(42, 1)).toBe(pickAd(42, 1));
  });
  test("works for any seed, including negative ones", () => {
    expect(pickAd(-5, 0)).toBeTruthy();
    expect(pickAd(10_000, 3)).toBeTruthy();
  });
  test("every ad has an image, a title and a link inside the app", () => {
    expect(AD_INVENTORY).toHaveLength(40);
    for (const ad of AD_INVENTORY) {
      expect(ad.href.startsWith("/")).toBe(true);
      expect(ad.image).toMatch(/^\/campus-promos\/.+\.webp$/);
      expect(ad.title.length).toBeGreaterThan(0);
    }
  });
  test("every ad image exists in public/", async () => {
    const { existsSync } = await import("node:fs");
    for (const ad of AD_INVENTORY) expect(existsSync(`public${ad.image}`), ad.image).toBe(true);
  });
});

describe("turning ads off", () => {
  test("ads are on by default and off with VITE_SHOW_ADS=false", () => {
    expect(adsEnabled({})).toBe(true);
    expect(adsEnabled({ VITE_SHOW_ADS: "true" })).toBe(true);
    expect(adsEnabled({ VITE_SHOW_ADS: "false" })).toBe(false);
    expect(adsEnabled({ VITE_SHOW_ADS: "FALSE" })).toBe(false);
  });
});

describe("AdSlot", () => {
  afterEach(cleanup);
  test.each(["card", "rectangle", "banner", "leaderboard"])("renders a labelled %s ad", (format) => {
    render(
      <MemoryRouter>
        <AdSlot format={format} slot={0} />
      </MemoryRouter>
    );
    expect(screen.getByRole("complementary", { name: "Advertisement" })).toBeInTheDocument();
    expect(screen.getByText("Ad · Sample")).toBeInTheDocument();
  });
});
