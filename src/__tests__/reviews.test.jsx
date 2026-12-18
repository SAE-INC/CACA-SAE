import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import StarRating from "../components/StarRating";
import {
  addRating,
  formatRating,
  reviewErrorMessage,
  reviewIdFor,
  reviewTargetFor,
  validateReview,
} from "../lib/reviews";

const sold = { id: "desk", status: "sold", sellerId: "sam", buyerId: "ana" };

describe("who reviews whom (UC-C2)", () => {
  test("the buyer reviews the seller and the seller reviews the buyer", () => {
    expect(reviewTargetFor(sold, "ana")).toEqual({ targetId: "sam", role: "buyer" });
    expect(reviewTargetFor(sold, "sam")).toEqual({ targetId: "ana", role: "seller" });
  });

  test("nobody else, and nothing that isn't sold to a buyer", () => {
    expect(reviewTargetFor(sold, "eve")).toBeNull();
    expect(reviewTargetFor(sold, null)).toBeNull();
    expect(reviewTargetFor({ ...sold, status: "active" }, "ana")).toBeNull();
    expect(reviewTargetFor({ ...sold, buyerId: null }, "ana")).toBeNull();
  });

  test("one review ID per sale per reviewer", () => {
    expect(reviewIdFor("desk", "ana")).toBe("desk_ana");
  });
});

describe("validating the form", () => {
  test("ratings are whole stars from 1 to 5", () => {
    expect(validateReview({ rating: 5 })).toBeNull();
    expect(validateReview({ rating: 0 })).toBe("invalid-rating");
    expect(validateReview({ rating: 6 })).toBe("invalid-rating");
    expect(validateReview({ rating: 4.5 })).toBe("invalid-rating");
  });

  test("text is optional and at most 500 characters", () => {
    expect(validateReview({ rating: 3, text: "" })).toBeNull();
    expect(validateReview({ rating: 3, text: "x".repeat(500) })).toBeNull();
    expect(validateReview({ rating: 3, text: "x".repeat(501) })).toBe("text-too-long");
  });

  test("errors become friendly messages", () => {
    expect(reviewErrorMessage({ code: "already-reviewed" })).toMatch(/already reviewed/);
    expect(reviewErrorMessage({ code: "permission-denied" })).toMatch(/refused/);
  });
});

describe("rating arithmetic", () => {
  test("the first rating starts from a profile with no ratingSum yet", () => {
    expect(addRating({ ratingAvg: 0, ratingCount: 0 }, 5)).toEqual({ ratingSum: 5, ratingCount: 1, ratingAvg: 5 });
  });

  test("the average is the exact sum / count", () => {
    expect(addRating({ ratingSum: 5, ratingCount: 1 }, 4)).toEqual({ ratingSum: 9, ratingCount: 2, ratingAvg: 4.5 });
    expect(addRating({ ratingSum: 9, ratingCount: 2 }, 4).ratingAvg).toBe(13 / 3);
  });

  test("display rounds to one decimal, and shows nothing before the first review", () => {
    expect(formatRating(13 / 3, 3)).toBe("4.3");
    expect(formatRating(5, 1)).toBe("5.0");
    expect(formatRating(0, 0)).toBeNull();
  });
});

describe("<StarRating>", () => {
  afterEach(cleanup);

  test("read-only mode describes the value for screen readers", () => {
    render(<StarRating value={4.5} />);
    expect(screen.getByRole("img", { name: "4.5 out of 5 stars" })).toBeTruthy();
  });

  test("input mode reports the clicked star", () => {
    const onChange = vi.fn();
    render(<StarRating value={2} onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "2 stars" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    expect(onChange).toHaveBeenCalledWith(4);
  });
});
