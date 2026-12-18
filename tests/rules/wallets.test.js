// Security rules tests for wallets and the ledger (Student C, UC-C6).
// There is no server, so these rules are the only thing stopping a student
// from minting tokens. Run: npm run test:rules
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
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-caca-rules-wallets",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

const db = (uid) => env.authenticatedContext(uid).firestore();
const seed = (docs) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
  });

// What ensureWallet() in src/services/wallet.js writes, with overrides to break it.
function signupBatch(firestore, uid, { wallet = {}, entry = {}, skipWallet = false, skipEntry = false } = {}) {
  const entryId = `signup_${uid}`;
  const batch = writeBatch(firestore);
  if (!skipWallet) {
    batch.set(doc(firestore, "wallets", uid), {
      balance: 100,
      locked: 0,
      lastEntryId: entryId,
      updatedAt: serverTimestamp(),
      ...wallet,
    });
  }
  if (!skipEntry) {
    batch.set(doc(firestore, "transactions", entry.id ?? entryId), {
      uid,
      type: "SIGNUP_BONUS",
      amount: 100,
      lockedChange: 0,
      balanceAfter: 100,
      lockedAfter: 0,
      refId: uid,
      createdAt: serverTimestamp(),
      ...Object.fromEntries(Object.entries(entry).filter(([k]) => k !== "id")),
    });
  }
  return batch;
}

// A wallet that already exists, as the signup batch left it.
async function seedWallet(uid, over = {}) {
  await seed({
    [`wallets/${uid}`]: { balance: 100, locked: 0, lastEntryId: `signup_${uid}`, updatedAt: new Date(), ...over },
    [`transactions/signup_${uid}`]: {
      uid,
      type: "SIGNUP_BONUS",
      amount: 100,
      lockedChange: 0,
      balanceAfter: 100,
      lockedAfter: 0,
      refId: uid,
      createdAt: new Date(),
    },
  });
}

describe("creating a wallet with the signup bonus", () => {
  test("a student creates their own wallet and its SIGNUP_BONUS entry together", async () => {
    await assertSucceeds(signupBatch(db("ana"), "ana").commit());
  });

  test("the bonus is paid once: a second signup batch is refused", async () => {
    await assertSucceeds(signupBatch(db("ana"), "ana").commit());
    await assertFails(signupBatch(db("ana"), "ana").commit());
  });

  test("nobody creates a wallet for someone else", async () => {
    await assertFails(signupBatch(db("mallory"), "ana").commit());
  });

  test("the bonus is exactly 100 tokens", async () => {
    await assertFails(
      signupBatch(db("ana"), "ana", {
        wallet: { balance: 1000 },
        entry: { amount: 1000, balanceAfter: 1000 },
      }).commit()
    );
  });

  test("a wallet can't be created without its ledger entry", async () => {
    await assertFails(signupBatch(db("ana"), "ana", { skipEntry: true }).commit());
  });

  test("a ledger entry can't be created without its wallet change", async () => {
    await assertFails(signupBatch(db("ana"), "ana", { skipWallet: true }).commit());
  });

  test("the entry must use the fixed ID signup_<uid>", async () => {
    await assertFails(
      signupBatch(db("ana"), "ana", { wallet: { lastEntryId: "bonus2" }, entry: { id: "bonus2" } }).commit()
    );
  });

  test("a new wallet can't start with locked tokens", async () => {
    await assertFails(
      signupBatch(db("ana"), "ana", { wallet: { locked: 150 }, entry: { lockedChange: 150, lockedAfter: 150 } }).commit()
    );
  });

  test("entries can't carry extra fields", async () => {
    await assertFails(signupBatch(db("ana"), "ana", { entry: { note: "free money" } }).commit());
  });
});

describe("changing a wallet", () => {
  beforeEach(() => seedWallet("ana"));

  test("the owner can't just edit the balance", async () => {
    await assertFails(updateDoc(doc(db("ana"), "wallets/ana"), { balance: 5000, updatedAt: serverTimestamp() }));
  });

  test("a change needs a new entry of an allowed type", async () => {
    const firestore = db("ana");
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, "wallets/ana"), { balance: 600, lastEntryId: "gift_1", updatedAt: serverTimestamp() });
    batch.set(doc(firestore, "transactions/gift_1"), {
      uid: "ana",
      type: "GIFT",
      amount: 500,
      lockedChange: 0,
      balanceAfter: 600,
      lockedAfter: 0,
      refId: "ana",
      createdAt: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });

  test("a second SIGNUP_BONUS on an existing wallet is refused", async () => {
    const firestore = db("ana");
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, "wallets/ana"), { balance: 200, lastEntryId: "signup_ana_again", updatedAt: serverTimestamp() });
    batch.set(doc(firestore, "transactions/signup_ana_again"), {
      uid: "ana",
      type: "SIGNUP_BONUS",
      amount: 100,
      lockedChange: 0,
      balanceAfter: 200,
      lockedAfter: 0,
      refId: "ana",
      createdAt: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });

  test("a wallet can't point at an entry that already existed", async () => {
    await seed({ "wallets/ana": { balance: 100, locked: 0, lastEntryId: "old", updatedAt: new Date() } });
    await assertFails(
      updateDoc(doc(db("ana"), "wallets/ana"), { lastEntryId: "signup_ana", updatedAt: serverTimestamp() })
    );
  });

  test("wallets are never deleted", async () => {
    await assertFails(deleteDoc(doc(db("ana"), "wallets/ana")));
  });
});

describe("the ledger is append-only", () => {
  beforeEach(() => seedWallet("ana"));

  test("the owner can't edit an entry", async () => {
    await assertFails(updateDoc(doc(db("ana"), "transactions/signup_ana"), { amount: 1000 }));
  });

  test("the owner can't delete an entry", async () => {
    await assertFails(deleteDoc(doc(db("ana"), "transactions/signup_ana")));
  });
});

describe("reading wallets and history", () => {
  beforeEach(async () => {
    await seedWallet("ana");
    await seedWallet("bob");
  });

  test("the owner reads their wallet, and so can another signed-in student", async () => {
    await assertSucceeds(getDoc(doc(db("ana"), "wallets/ana")));
    await assertSucceeds(getDoc(doc(db("bob"), "wallets/ana")));
  });

  test("signed-out visitors can't read wallets, and nobody lists them", async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "wallets/ana")));
    await assertFails(getDocs(collection(db("ana"), "wallets")));
  });

  test("the owner lists their own history", async () => {
    await assertSucceeds(getDocs(query(collection(db("ana"), "transactions"), where("uid", "==", "ana"))));
    await assertSucceeds(getDoc(doc(db("ana"), "transactions/signup_ana")));
  });

  test("nobody reads someone else's history", async () => {
    await assertFails(getDocs(query(collection(db("bob"), "transactions"), where("uid", "==", "ana"))));
    await assertFails(getDoc(doc(db("bob"), "transactions/signup_ana")));
    await assertFails(getDocs(collection(db("ana"), "transactions")));
  });

  test("an admin can read anyone's history", async () => {
    const admin = env.authenticatedContext("root", { admin: true }).firestore();
    await assertSucceeds(getDoc(doc(admin, "transactions/signup_ana")));
  });
});
