import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { validateAcceptListing } from "../lib/trading";

describe("shared trading rules", () => {
  test("functions/src/shared/trading.js is an exact copy of src/lib/trading.js", () => {
    // Cloud Functions deploy only the functions/ folder, so the rules are copied.
    // If this fails: cp src/lib/trading.js functions/src/shared/trading.js
    expect(readFileSync("functions/src/shared/trading.js", "utf8")).toBe(readFileSync("src/lib/trading.js", "utf8"));
  });
});

describe("accepting an offer needs a listing still for sale (UC-B2)", () => {
  const offer = { buyerId: "ana" };
  test("active listings can be sold", () => expect(validateAcceptListing({ listing: { status: "active" }, offer })).toBeNull());
  test("a listing reserved by the same buyer can be sold to them", () =>
    expect(validateAcceptListing({ listing: { status: "reserved", reservedBy: "ana" }, offer })).toBeNull());
  test("reserved by someone else, sold or missing: refused", () => {
    expect(validateAcceptListing({ listing: { status: "reserved", reservedBy: "bob" }, offer })).toBe("listing-unavailable");
    expect(validateAcceptListing({ listing: { status: "sold" }, offer })).toBe("listing-unavailable");
    expect(validateAcceptListing({ listing: null, offer })).toBe("listing-not-found");
  });
});
