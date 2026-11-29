// queueEmail() — Student C owns this. Minimal version matching the agreed
// contract so B's triggers can queue emails now; C's mail/ trigger sends them.
//   queueEmail({ uid, subject, text, html, dedupeKey })
// Creates mail/{dedupeKey} exactly once (create() fails if it exists), so a
// trigger that runs twice never sends twice (Outbox pattern).
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "./admin.js";

const ALREADY_EXISTS = 6;

export async function queueEmail({ uid, subject, text, html = null, dedupeKey }) {
  const { email } = await getAuth().getUser(uid);
  if (!email) return false;
  try {
    await db()
      .doc(`mail/${dedupeKey}`)
      .create({ to: email, message: { subject, text, html }, createdAt: FieldValue.serverTimestamp() });
    return true;
  } catch (err) {
    if (err.code === ALREADY_EXISTS) return false;
    throw err;
  }
}
