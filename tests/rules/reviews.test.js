// Security rules tests for reviews and ratings (UC-C2) — Student C.
// One transaction writes the review, the reviewed student's rating and the
// reviewer's +10 tokens; these tests act as honest and dishonest students.
// Run: npm run test:rules
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

let env;

const profile = (name, over = {}) => ({ displayName: name, ratingAvg: 0, ratingCount: 0, ...over });
const wallet = (uid) => ({ balance: 100, locked: 0, lastEntryId: `signup_${uid}` });
const listing = (over = {}) => ({
  sellerId: "sam",
  sellerName: "Sam",
  type: "fixed",
  title: "Desk",
  price: 50,
  flagCount: 0,
  status: "sold",
  buyerId: "ana",
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-caca-rules-reviews",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed({
    "users/sam": profile("Sam"),
    "users/ana": profile("Ana"),
    "users/eve": profile("Eve"),
    "wallets/sam": wallet("sam"),
    "wallets/ana": wallet("ana"),
    "wallets/eve": wallet("eve"),
    "listings/desk": listing(),
    "listings/lamp": listing({ title: "Lamp", buyerId: "eve" }),
    "listings/forSale": listing({ title: "Chair", status: "active", buyerId: null }),
    "listings/soldByHand": listing({ title: "Bike", buyerId: null }),
  });
});
afterAll(() => env.cleanup());

const db = (uid) => env.authenticatedContext(uid).firestore();
const seed = (docs) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
  });
// withSecurityRulesDisabled() doesn't pass the callback's result back, so keep it here.
async function read(path) {
  let data;
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), path))).data();
  });
  return data;
}

/**
 * The batch the app writes: review + rating + reward. Options leave a part out
 * or override fields, to imitate a modified browser.
 */
function reviewBatch(
  fs,
  {
    reviewer = "ana",
    target = "sam",
    listingId = "desk",
    title = "Desk",
    rating = 5,
    before = { ratingSum: 0, ratingCount: 0 },
    review = {},
    rating_ = {},
    entry = {},
    skipRating = false,
    skipReview = false,
    skipReward = false,
  } = {}
) {
  const id = `${listingId}_${reviewer}`;
  const batch = writeBatch(fs);
  if (!skipReview) {
    batch.set(doc(fs, "reviews", review.id ?? id), {
      listingId,
      listingTitle: title,
      reviewerId: reviewer,
      reviewerName: "Someone",
      targetId: target,
      rating,
      text: "Smooth handover.",
      createdAt: serverTimestamp(),
      ...review.data,
    });
  }
  if (!skipRating) {
    const sum = before.ratingSum + rating;
    const count = before.ratingCount + 1;
    batch.update(doc(fs, "users", target), { ratingSum: sum, ratingCount: count, ratingAvg: sum / count, lastReviewId: id, ...rating_ });
  }
  if (!skipReward) {
    const entryId = entry.id ?? `review_${id}`;
    const amount = entry.amount ?? 10;
    batch.update(doc(fs, "wallets", entry.uid ?? reviewer), {
      balance: 100 + amount,
      locked: 0,
      lastEntryId: entryId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(fs, "transactions", entryId), {
      uid: entry.uid ?? reviewer,
      type: "REVIEW_REWARD",
      amount,
      lockedChange: 0,
      balanceAfter: 100 + amount,
      lockedAfter: 0,
      refId: listingId,
      createdAt: serverTimestamp(),
    });
  }
  return batch;
}

describe("leaving a review", () => {
  test("the buyer reviews the seller: review, rating and +10 tokens together", async () => {
    await assertSucceeds(reviewBatch(db("ana")).commit());
    const sam = await read("users/sam");
    expect([sam.ratingSum, sam.ratingCount, sam.ratingAvg]).toEqual([5, 1, 5]);
    expect((await read("wallets/ana")).balance).toBe(110);
  });

  test("the seller reviews the buyer", async () => {
    await assertSucceeds(reviewBatch(db("sam"), { reviewer: "sam", target: "ana", rating: 4 }).commit());
  });

  test("the reward is optional: review and rating alone are fine", async () => {
    await assertSucceeds(reviewBatch(db("ana"), { skipReward: true }).commit());
  });

  test("the average stays exact across reviews (4.5 after a 5 and a 4)", async () => {
    await assertSucceeds(reviewBatch(db("ana")).commit());
    await assertSucceeds(
      reviewBatch(db("eve"), { reviewer: "eve", listingId: "lamp", title: "Lamp", rating: 4, before: { ratingSum: 5, ratingCount: 1 } }).commit()
    );
    const sam = await read("users/sam");
    expect([sam.ratingSum, sam.ratingCount, sam.ratingAvg]).toEqual([9, 2, 4.5]);
  });
});

describe("who can review what", () => {
  test("once per sale: a second review of the same sale is refused", async () => {
    await assertSucceeds(reviewBatch(db("ana"), { skipReward: true }).commit());
    await assertFails(reviewBatch(db("ana"), { skipReward: true, before: { ratingSum: 5, ratingCount: 1 } }).commit());
  });

  test("a student who wasn't part of the sale can't review it", async () => {
    await assertFails(reviewBatch(db("eve"), { reviewer: "eve" }).commit());
  });

  test("a listing that is still for sale can't be reviewed", async () => {
    await assertFails(reviewBatch(db("ana"), { listingId: "forSale", title: "Chair" }).commit());
  });

  test("a listing marked sold by hand (no buyer recorded) can't be reviewed", async () => {
    await assertFails(reviewBatch(db("ana"), { listingId: "soldByHand", title: "Bike" }).commit());
  });

  test("the buyer can only review the seller, not a third student", async () => {
    await assertFails(reviewBatch(db("ana"), { target: "eve" }).commit());
  });

  test("nobody writes a review in someone else's name", async () => {
    await assertFails(reviewBatch(db("eve"), { reviewer: "ana" }).commit());
  });
});

describe("what a review may contain", () => {
  test.each([0, 6, 4.5])("a rating of %s is refused", async (rating) => {
    await assertFails(reviewBatch(db("ana"), { rating, skipReward: true }).commit());
  });

  test("text longer than 500 characters is refused", async () => {
    await assertFails(reviewBatch(db("ana"), { review: { data: { text: "x".repeat(501) } } }).commit());
  });

  test("the review must use the ID <listingId>_<reviewerUid>", async () => {
    await assertFails(reviewBatch(db("ana"), { review: { id: "desk_ana_2" } }).commit());
  });

  test("reviews are final: no edits, no deletes", async () => {
    await assertSucceeds(reviewBatch(db("ana")).commit());
    await assertFails(updateDoc(doc(db("ana"), "reviews", "desk_ana"), { rating: 1 }));
    await assertFails(deleteDoc(doc(db("ana"), "reviews", "desk_ana")));
  });
});

describe("ratings can't be faked", () => {
  test("a review without the rating update is refused", async () => {
    await assertFails(reviewBatch(db("ana"), { skipRating: true }).commit());
  });

  test("a rating update without a review is refused", async () => {
    await assertFails(reviewBatch(db("ana"), { skipReview: true, skipReward: true }).commit());
  });

  test("the rating must add exactly the review's stars", async () => {
    await assertFails(reviewBatch(db("ana"), { rating: 1, rating_: { ratingSum: 5, ratingAvg: 5 } }).commit());
  });

  test("the average must be the exact quotient, not rounded", async () => {
    await assertSucceeds(reviewBatch(db("ana"), { skipReward: true }).commit());
    // 9 / 2 = 4.5; an integer-rounded 4 is refused.
    await assertFails(
      reviewBatch(db("eve"), {
        reviewer: "eve",
        listingId: "lamp",
        title: "Lamp",
        rating: 4,
        before: { ratingSum: 5, ratingCount: 1 },
        rating_: { ratingAvg: 4 },
        skipReward: true,
      }).commit()
    );
  });

  test("a reviewer can't change anything else on the profile", async () => {
    await assertFails(reviewBatch(db("ana"), { rating_: { displayName: "Scammer" } }).commit());
  });

  test("a student can't edit their own rating", async () => {
    await assertFails(updateDoc(doc(db("sam"), "users", "sam"), { ratingAvg: 5, ratingCount: 1, ratingSum: 5 }));
  });
});

describe("the +10 REVIEW_REWARD", () => {
  test("is refused without a review in the same write", async () => {
    await assertFails(reviewBatch(db("ana"), { skipReview: true, skipRating: true }).commit());
  });

  test("must be exactly 10 tokens", async () => {
    await assertFails(reviewBatch(db("ana"), { entry: { amount: 50 } }).commit());
  });

  test("goes only to the reviewer", async () => {
    await assertFails(reviewBatch(db("ana"), { entry: { uid: "sam" } }).commit());
  });

  test("is paid once: a second reward for the same review is refused", async () => {
    await assertSucceeds(reviewBatch(db("ana")).commit());
    const fs = db("ana");
    const batch = writeBatch(fs);
    batch.update(doc(fs, "wallets", "ana"), { balance: 120, locked: 0, lastEntryId: "review_desk_ana_again", updatedAt: serverTimestamp() });
    batch.set(doc(fs, "transactions", "review_desk_ana_again"), {
      uid: "ana",
      type: "REVIEW_REWARD",
      amount: 10,
      lockedChange: 0,
      balanceAfter: 120,
      lockedAfter: 0,
      refId: "desk",
      createdAt: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });
});

describe("reading reviews", () => {
  test("signed-in students read and list reviews about a seller; visitors can't", async () => {
    await assertSucceeds(reviewBatch(db("ana")).commit());
    await assertSucceeds(getDoc(doc(db("eve"), "reviews", "desk_ana")));
    await assertSucceeds(getDocs(query(collection(db("eve"), "reviews"), where("targetId", "==", "sam"))));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "reviews", "desk_ana")));
  });
});
