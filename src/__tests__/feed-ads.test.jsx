import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";

let fakeListings = [];
vi.mock("../services/listings", () => ({
  subscribeListings: (_filters, onData) => {
    onData(fakeListings);
    return () => {};
  },
}));

const { default: FeedPage } = await import("../features/marketplace/FeedPage");

const listing = (i) => ({
  id: `l${i}`,
  title: `Item ${i}`,
  type: "fixed",
  price: 10,
  category: "books",
  sellerName: "Ana",
  description: "",
});

function renderFeed(count) {
  fakeListings = Array.from({ length: count }, (_, i) => listing(i + 1));
  render(
    <MemoryRouter>
      <FeedPage />
    </MemoryRouter>
  );
  return screen.queryAllByRole("complementary", { name: "Advertisement" });
}

describe("ads in the marketplace feed", () => {
  afterEach(cleanup);

  test("no listings: no ad", () => expect(renderFeed(0)).toHaveLength(0));
  test("a short list gets one ad at the end", () => expect(renderFeed(3)).toHaveLength(1));
  test("exactly 6 listings: one ad after the 6th", () => expect(renderFeed(6)).toHaveLength(1));
  test("13 listings: ads after the 6th and the 12th", () => expect(renderFeed(13)).toHaveLength(2));
  test("ads never replace listings", () => {
    renderFeed(13);
    expect(screen.getAllByRole("link", { name: /Item \d+/ })).toHaveLength(13);
  });
});
