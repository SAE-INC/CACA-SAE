import { describe, expect, test } from "vitest";
import { validateAcceptListing } from "../lib/trading";

describe("accepting an offer needs a listing still for sale (UC-B2)", () => {
  const offer = { buyerId: "ana" };
  test("active listings can be sold", () => expect(validateAcceptListing({ listing: { status: "active" }, offer })).toBeNull());
  const reservedAt = new Date().toISOString();
  test("a listing reserved by the same buyer can be sold to them", () =>
    expect(validateAcceptListing({ listing: { status: "active", reservedBy: "ana", reservedAt }, offer })).toBeNull());
  test("reserved by someone else, sold or missing: refused", () => {
    expect(validateAcceptListing({ listing: { status: "active", reservedBy: "bob", reservedAt }, offer })).toBe("listing-reserved");
    expect(validateAcceptListing({ listing: { status: "sold" }, offer })).toBe("listing-unavailable");
    expect(validateAcceptListing({ listing: null, offer })).toBe("listing-not-found");
  });
});
