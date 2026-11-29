// Shared settings for every function. Import this first in each module that
// defines functions. maxInstances caps how many copies can run at once, so a
// bug or a burst of traffic on the live site can't run up a bill.
import { setGlobalOptions } from "firebase-functions/v2";
import { defineString } from "firebase-functions/params";

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

// Public URL of the site, used in email links. `firebase deploy` asks for it the
// first time and saves it in functions/.env.<projectId>.
export const APP_URL = defineString("APP_URL", {
  default: "http://localhost:5173",
  description: "Public URL of the C.A.C.A site, used in email links (e.g. https://caca-sae.web.app)",
});
