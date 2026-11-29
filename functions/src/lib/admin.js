// Admin SDK initialisation. Student C owns lib/; this is the minimal version so
// Student B's functions can run before C's setup lands. Replace freely.
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

if (!getApps().length) initializeApp();

export const db = () => getFirestore();
