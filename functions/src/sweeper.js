// The one scheduled job for everything with a deadline — Student B.
// Sprint 3: reservation expiry. Sprint 4 adds closeDueAuctions() (B) and
// clearExpiredBoosts() (A). Each handler is safe to repeat, because scheduled
// functions can occasionally run twice.
import "./lib/options.js";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions";
import { db } from "./lib/admin.js";
import { expireDueReservations } from "./offers/handlers.js";

export async function runSweep(nowMs = Date.now()) {
  const expiredReservations = await expireDueReservations(db(), nowMs);
  return { expiredReservations };
}

export const sweep = onSchedule({ schedule: "every 2 minutes", timeZone: "Europe/Bucharest" }, async () => {
  const result = await runSweep();
  if (result.expiredReservations) logger.info("sweep", result);
});
