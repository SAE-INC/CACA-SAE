# C.A.C.A — Campus Auction & Claim App

A real-time campus marketplace, token auction house, and geolocated Lost & Found platform built for **Universitatea Politehnica Timișoara (UPT)** students.

![C.A.C.A Sprint 1 Prototype](./UI%20-%20prototype.png)

---

## 1. Team & Scrum Roles

| Student | Name | Owned Modules & Use Cases |
| :--- | :--- | :--- |
| **Student A** | **Bărbatu Alex** | Marketplace listings (`UC-A1`, `UC-A2`), inverted-index keyword search (`UC-A3`), Lost & Found reports (`UC-A4`), live Leaflet map (`UC-A5`), 24h token boosts (`UC-A6`), public profiles (`UC-S3`), Seed script, GitHub Actions CI & Firebase Hosting deploys |
| **Student B** | **Magu Emanuel-Ionel** | Firebase Auth & route guards (`UC-S1`, `UC-S2`), price/swap offers (`UC-B1`, `UC-B2`), 24h item reservations (`UC-B3`), live token-escrow auctions with anti-sniping & sweeper closing (`UC-B4`, `UC-B5`), 1km geohash report matcher (`UC-B6`) |
| **Student C** | **Pop-Pavalean Spiridon** | Cloud Functions (2nd Gen), Outbox email queue (`mail/{id}`), real-time 1-on-1 chat (`UC-C1`), reviews + 10-token reward (`UC-C2`), Lost & Found claims & bounty handover (`UC-C3`), flagging & auto-hide (`UC-C4`), admin moderation (`UC-C5`), wallet & append-only ledger (`UC-C6`), Stripe Checkout sandbox (`UC-C7`) |

---

## 2. Tech Stack & Pinned Versions (Nov 2026)

* **Runtime & Build**: Node.js `24 LTS` (required for 2nd-gen Cloud Functions), Vite `8.x`, React `19.x`
* **Routing**: React Router `8.x` (**Important**: import everything from `"react-router"`, never `"react-router-dom"`)
* **Styling**: Tailwind CSS `4.x` (`@tailwindcss/vite`)
* **Backend & Emulators**: Firebase JS SDK `13.x`, Firebase CLI `15.x` (requires **Temurin JDK 21**), Firestore Standard (`us-central1`), Cloud Storage, Cloud Functions v2
* **Maps & Geolocation**: Leaflet `1.9.4`, `react-leaflet` `5.x`, `react-leaflet-cluster` `4.x`, `geofire-common`
* **Testing & CI**: Vitest, React Testing Library, `@firebase/rules-unit-testing`, Playwright, GitHub Actions

---

## 3. Repository & Folder Structure

Screens **never** import `firebase/*` directly. All UI components talk to `src/services/*` (Service / Repository pattern), which swaps cleanly from `src/mocks/data.js` in Sprint 1 to Firestore `onSnapshot` listeners in Sprint 2.

```text
SSD_Project/
├── .github/workflows/
│   └── ci.yml                  # Lint, build, unit tests & Firestore rules tests (Student A)
├── .vscode/                    # Shared Prettier format-on-save & extension recommendations
├── functions/src/              # 2nd-Gen Cloud Functions (Node 24)
│   ├── index.js                # Re-exports only (1 line per function)
│   ├── lib/                    # Admin init, wallet/ledger helper, queueEmail() (Student C)
│   ├── users/                  # Welcome email & 100-token signup bonus trigger (Student C)
│   ├── mail/                   # Outbox SMTP sender via Nodemailer (Student C)
│   ├── marketplace/            # Listing boosts (-20 tokens) & bounty locking (Student A)
│   ├── offers/                 # Offer accept/reject & 24h reservations (Student B)
│   ├── auctions/               # Escrow bidding, anti-sniping & auction closing (Student B)
│   ├── lostfound/              # 1km geohash matcher (B) & claim bounty payout (C)
│   ├── payments/               # Stripe Checkout session & signed webhook (Student C)
│   ├── reviews/                # Review rating aggregation & +10 token reward (Student C)
│   ├── moderation/             # 3-flag auto-hide trigger & admin removal (Student C)
│   └── sweeper.js              # Single 2-min scheduled job (auctions, reservations, boosts) (Student B)
├── src/
│   ├── lib/firebase.js         # The ONLY file that initializes Firebase & connects Emulators
│   ├── app/
│   │   ├── Layout.jsx          # Sticky navbar + <Outlet/> shell (Student A)
│   │   └── routes.jsx          # Declarative route table (Student A + B auth guards)
│   ├── components/             # Shared UI primitives: StarRating (done), Button, Modal, Spinner, EmptyState (Student C)
│   ├── hooks/                  # useAuth (B), useWallet (C), useCountdown (B)
│   ├── mocks/data.js           # Sprint 1 fake dataset matching exact Firestore collection fields
│   ├── services/               # Service (Repository) layer — the ONLY browser code importing firebase/*
│   │   ├── listings.js         # Marketplace CRUD, keyword builder & live observer (Student A)
│   │   └── reports.js          # Lost & Found CRUD, geohash generation & live observer (Student A)
│   └── features/               # Isolated feature screens (zero cross-team merge conflicts)
│       ├── marketplace/        # FeedPage, ListingDetailPage, NewListingPage (Student A)
│       ├── map/                # LostFoundMapPage (Student A)
│       ├── lostfound/          # NewReportPage (Student A)
│       ├── profile/            # ProfilePage (Student A)
│       ├── auth/               # Login, Register, RequireAuth, RequireAdmin (Student B)
│       ├── offers/             # OfferDialog, MyOffersPage, ReserveButton (Student B)
│       ├── auctions/           # AuctionPanel, BidBox (Student B)
│       ├── matches/            # PossibleMatchesPanel (Student B)
│       ├── chat/               # ChatList, ConversationPanel (Student C)
│       ├── wallet/             # WalletPage, LedgerTable, BuyTokens (Student C)
│       ├── reviews/            # ReviewPanel, SellerReviews (Student C)
│       ├── claims/             # ClaimModal, VerifyClaim (Student C)
│       └── admin/              # AdminQueuePage (Student C)
└── .env.example                # Public VITE_FIREBASE_* variable template
```

---

## 4. Architecture & State Diagrams

### 4.1 Service Layer & Observer Pattern
```mermaid
flowchart LR
    subgraph UI ["1. React Screens (src/features/*)"]
        Feed["FeedPage.jsx"]
        Detail["ListingDetailPage.jsx"]
        Map["LostFoundMapPage.jsx"]
    end

    subgraph Services ["2. Service Layer (src/services/*)"]
        LServ["listings.js<br/>subscribeListings()"]
        RServ["reports.js<br/>subscribeReports()"]
    end

    subgraph Data ["3. Data Source"]
        Mocks[("Sprint 1: src/mocks/data.js")]
        Firestore[("Sprint 2+: Cloud Firestore & Storage")]
    end

    Feed <-->|"onData callback + unsubscribe()"| LServ
    Detail -->|"createListing / markListingSold"| LServ
    Map <-->|"onData callback + unsubscribe()"| RServ

    LServ -.->|"Sprint 1"| Mocks
    RServ -.->|"Sprint 1"| Mocks
    LServ ===>|"Sprint 2+"| Firestore
    RServ ===>|"Sprint 2+"| Firestore
```

### 4.2 Live Auction Bidding & Token Escrow Sequence (UC-B4)
```mermaid
sequenceDiagram
    actor Bidder as Buyer (Browser)
    participant Fn as Cloud Function (placeBid)
    participant FS as Firestore Transaction
    participant Mail as mail/{id} Outbox

    Bidder->>Fn: httpsCallable("placeBid")({ listingId, amount })
    Fn->>FS: runTransaction() — Read listing, bidder wallet, prevBidder wallet
    alt Bid valid & before endsAt & available >= amount
        FS->>FS: Lock new bidder tokens (BID_LOCK)
        FS->>FS: Unlock previous bidder tokens (BID_UNLOCK)
        FS->>FS: Update listing.auction (highestBid, highestBidderId)
        opt Bid placed within last 2 minutes (Anti-Sniping)
            FS->>FS: Extend listing.auction.endsAt by +2 minutes
        end
        FS->>FS: Create listings/{id}/bids/{bidId} & notifications/{prevUid}
        FS->>Mail: Queue outbid_<bidId> email
        FS-->>Fn: Commit atomic transaction
        Fn-->>Bidder: { ok: true } (All open browsers update via onSnapshot)
    else Contention / Outbid / Insufficient tokens
        FS-->>Fn: Throw HttpsError("failed-precondition")
        Fn-->>Bidder: Display friendly error message
    end
```

### 4.3 Contested Object State Machines
```mermaid
stateDiagram-v2
    direction LR
    state "Listing Status" as L {
        [*] --> active
        active --> reserved : Buyer reserves (24h max 2)
        reserved --> active : 24h sweeper expires / cancelled
        reserved --> sold : Seller completes deal
        active --> sold : Offer accepted / Auction won / Marked sold
        active --> hidden : Flag count >= 3
        hidden --> active : Admin restores
        hidden --> removed : Admin removes
    }
```

### 4.4 Offer, Reservation & Auction State Machines (Student B)
A transition is only legal from the expected state. The project runs on the free Spark plan (no Cloud Functions), so each change is a Firestore transaction in the browser and `firestore.rules` enforces every transition. A double-click on Accept re-reads the offer, sees it is no longer `pending`, and changes nothing.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending : Buyer sends offer (UC-B1)
    pending --> accepted : Seller accepts (UC-B2)
    pending --> rejected : Seller rejects, optional reason
    pending --> rejected : Another offer on the listing accepted
    accepted --> [*]
    rejected --> [*]
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> active : Buyer reserves (fixed price only, max 2 active, 24h)
    active --> completed : Seller completes the deal
    active --> cancelled : Buyer cancels
    active --> expired : 24h after reservedAt (no job needed)
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> open : Seller publishes auction
    open --> open : Valid bid: BID_LOCK new, BID_UNLOCK previous, +2 min if in the last 2 min
    open --> closed : Sweeper after endsAt, with bids (AUCTION_PAY / AUCTION_EARN, chat opens)
    open --> relisted : Sweeper after endsAt, no bids
    closed --> [*]
    relisted --> [*]
```

---

## 5. Frozen Data Contracts

### `listings/{id}` (Owner: Student A)
* `sellerId`: `string` (`uid` from `useAuth()`)
* `sellerName`: `string`
* `type`: `"fixed" | "swap" | "auction"`
* `title`: `string`
* `description`: `string`
* `category`: `"electronics" | "books" | "clothing" | "accessories" | "keys_ids" | "bikes_gear" | "other"`
* `price`: `number` (in RON; `0` for auctions)
* `photoPaths`: `string[]` (Storage paths or URLs)
* `status`: `"active" | "reserved" | "sold" | "hidden" | "removed"`
* `searchKeywords`: `string[]` (normalised NFD lowercase words)
* `boostedUntil`: `Timestamp | ISO string` (initialized to epoch `new Date(0)` sentinel so `orderBy("boostedUntil", "desc")` includes unboosted listings)
* `flagCount`: `number`
* `createdAt`: `Timestamp | ISO string`
* `auction`: `null | { startPrice, minIncrement, endsAt, highestBid, highestBidderId, status: "open" | "closed", winnerId }`

### `reports/{id}` (Owner: Student A)
* `ownerId`: `string`
* `ownerName`: `string`
* `kind`: `"lost" | "found"`
* `category`: exact string from `CATEGORIES` in `src/mocks/data.js`
* `title`, `description`: `string`
* `eventDate`: `Timestamp | ISO string`
* `lat`, `lng`: `number`
* `geohash`: `string` (computed via `geohashForLocation([lat, lng])`)
* `photoPaths`: `string[]`
* `status`: `"open" | "resolved" | "hidden" | "removed"`
* `bounty`: `number` (tokens)
* `bountyStatus`: `"none" | "locked" | "paid"`

### `useAuth()` (Owner: Student B)
Wrap nothing yourself: `<AuthProvider>` is already around the whole app in `App.jsx`.
```js
import { useAuth } from "../../hooks/useAuth";
const { user, profile, isAdmin, loading, refreshClaims } = useAuth();
```
* `loading`: `true` until Firebase reports the first auth state. Show a spinner, never redirect, while it's `true`.
* `user`: Firebase Auth user (`uid`, `email`, `emailVerified`, `displayName`, `photoURL`) or `null`.
* `profile`: live `users/{uid}` document or `null`. It can be `null` for a moment right after signup, so fall back to `user.displayName`.
* `isAdmin`: `true` when the login token has the `admin` custom claim (set with C's `scripts/set-claim.mjs`; the user must sign out and in again).
* Route guards: put protected routes inside `<Route element={<RequireAuth />}>`, admin routes inside `<Route element={<RequireAdmin />}>` (see `src/app/routes.jsx`).

### `users/{uid}` (Created by: Student B · Edited by: Student A · Ratings: Student C)
* `username`: `string | null` (lowercase, unique via `usernames/{username}`; `null` for Google signups)
* `displayName`: `string` (1–60 chars)
* `photoURL`: `string | null`
* `faculty`: `string | null`
* `bio`: `string` (max 300)
* `ratingAvg`, `ratingCount`: `number` (start at `0`)
* `ratingSum`: `number` (sum of all stars received, so the average stays exact) · `lastReviewId`: `string` (the review that last changed the rating)
* The four rating fields change only together with a new review, in the same transaction (see Reviews); the profile owner can't edit them.
* `createdAt`: `Timestamp`
* No email (stays in Firebase Auth) and no `role` (the admin flag is a custom claim). The wallet is created separately by the app on first sign-in (see Wallets and ledger).

### `usernames/{username}` (Owner: Student B)
* `uid`: `string`. Written once, in the same transaction as `users/{uid}`; never updated or deleted.

### `offers/{id}` (Owner: Student B)
* `listingId`, `sellerId`, `buyerId`: `string`
* `listingTitle`, `sellerName`, `buyerName`: `string` (copied for list screens)
* `kind`: `"price" | "swap"`
* `amount`: `number | null` (RON, price offers) · `swapListingId`, `swapListingTitle`: `string | null` (swap offers)
* `message`: `string` (max 500)
* `status`: `"pending" | "accepted" | "rejected"` · `rejectReason`: `string | null`
* `createdAt`: `Timestamp`

### Reservations (Owner: Student B)
No separate collection. A reservation is two fields on the listing, and it ends by itself 24 hours later:
* `listings/{id}.reservedBy`: `string | null` (uid) · `listings/{id}.reservedAt`: `Timestamp | null`
* The listing keeps `status: "active"` while reserved, so it stays in the feed. Show a "Reserved" badge while `reservedAt` is less than 24h old (`reservationHolder()` in `src/lib/trading.js`).
* `reservationSlots/{uid}`: `{ a, b }`, each `null` or `{ listingId, listingTitle, at }`. The rules allow a reservation only while filling a free slot, which is how "at most 2" is enforced without a server.
* `offerLocks/{listingId}_{buyerId}`: `{ offerId, buyerId, sellerId }`, exists while that buyer has a pending offer on that listing ("one pending offer per listing").
* Accepting an offer sets `status: "sold"`, `buyerId`, `soldAt` and `soldViaOfferId` on the listing.

### Notifications `notifications/{uid}/items/{id}` (Owner: Student B, proposed for Mon 30 Nov)
Written only by server code; the owner reads them and may set `read: true`.
* `type`: `"offer" | "offer_answered" | "outbid" | "auction_won" | "auction_sold" | "match"`
* `title`: `string` (short, shown in the bell menu) · `body`: `string`
* `link`: `string` (app path, e.g. `/listings/abc`)
* `read`: `boolean` · `createdAt`: `Timestamp`
* The bell shows a live count of `read == false`, newest 20 first.

### Wallets and ledger (Owner: Student C)
Tokens live in `wallets/{uid}`; every change is explained by exactly one entry in `transactions/{entryId}` (the ledger). Nobody edits a wallet on its own: the rules refuse any wallet write that does not create a new ledger entry in the same transaction.
* `wallets/{uid}`: `balance`, `locked`: `number` (whole tokens, `0 <= locked <= balance`) · `lastEntryId`: `string` · `updatedAt`: `Timestamp`
* Available to spend = `balance - locked`. Locked tokens are held for open bids and bounties.
* `transactions/{entryId}`: `uid`, `type`, `amount` (change to balance), `lockedChange` (change to locked), `balanceAfter`, `lockedAfter`, `refId` (listing, report or user it is about), `createdAt`. Append-only: never updated or deleted. The owner (and admins) can read their own history.
* `type`: `"SIGNUP_BONUS" | "PURCHASE" | "BID_LOCK" | "BID_UNLOCK" | "AUCTION_PAY" | "AUCTION_EARN" | "BOOST" | "BOUNTY_LOCK" | "BOUNTY_UNLOCK" | "BOUNTY_PAY" | "BOUNTY_EARN" | "REVIEW_REWARD"`. Only `SIGNUP_BONUS` and `REVIEW_REWARD` are allowed by the rules so far; each owner adds a rule for their own types in `ledgerEntryAllowed()` in `firestore.rules`.
* The wallet (100 tokens + a `SIGNUP_BONUS` entry `signup_{uid}`) is created by the app on first sign-in, so there is no trigger to wait for.

Reading the balance in a component:
```js
import { useWallet } from "../../hooks/useWallet";
const { wallet, loading, error } = useWallet(); // wallet: { balance, locked, available } | null
```

Changing tokens (inside your own `runTransaction`, one entry per wallet, reads before writes):
```js
import { readWallet, writeLedgerEntry } from "../../services/wallet";
await runTransaction(db, async (tx) => {
  const wallet = await readWallet(tx, uid); // throws walletError("no-wallet") if missing
  // ...your other reads...
  writeLedgerEntry(tx, wallet, {
    entryId: `bidlock_${bidId}`, // unique and predictable: one entry per bid
    type: "BID_LOCK", amount: 0, lockedChange: bid, refId: listingId,
  }); // throws walletError("insufficient-available") etc., see src/lib/ledger.js
  // ...your other writes...
});
```

### Reviews (Owner: Student C)
After a sale, the buyer can review the seller and the seller can review the buyer, once each. Leaving a review pays the reviewer +10 tokens.
* `reviews/{listingId}_{reviewerId}`: `listingId`, `listingTitle`, `reviewerId`, `reviewerName`, `targetId`, `rating` (whole number 1–5), `text` (max 500, may be empty), `createdAt`. The ID makes "one review per sale per person" automatic. Never updated or deleted.
* Allowed only when the listing has `status: "sold"` and a `buyerId`, and the reviewer is that buyer (target = seller) or that seller (target = buyer). Auction winners can review once auction closing sets `buyerId` on the listing.
* In the same transaction: the target's `users/{uid}` gets `ratingSum + rating`, `ratingCount + 1`, `ratingAvg = ratingSum / ratingCount` and `lastReviewId`, and the reviewer's wallet gets a `REVIEW_REWARD` entry `review_{reviewId}` of +10. The rules refuse any of the three on its own.
* Signed-in users can read reviews. Newest reviews about someone: `subscribeReviewsAbout(uid, max, onData, onError)` (needs the `targetId` + `createdAt` index).

```js
import { submitReview } from "../../services/reviews";
await submitReview({ listing, reviewer: user, reviewerName: profile.displayName, rating: 4, text: "Quick and friendly" });
// throws reviewError("already-reviewed" | "not-a-party" | ...); show reviewErrorMessage(err) from src/lib/reviews.js
```
Stars for any screen: `<StarRating value={profile.ratingAvg ?? 0} />` from `src/components/StarRating.jsx`, and the text "4.3" from `formatRating(ratingAvg, ratingCount)` in `src/lib/reviews.js` (returns `null` when there are no reviews).

### Deadlines without a server
The project stays on the free Spark plan, so there are no scheduled jobs. Anything with a deadline stores its start time and is judged by time when read: reservations end 24h after `reservedAt` (done), and auctions will end at `endsAt` (Sprint 4).

---

## 6. Getting Started (All Teammates)

### Prerequisites
1. **Node.js 24 LTS** (`fnm install 24 && fnm default 24`)
2. **Temurin JDK 21** (`java -version` must be 21+ for Firebase CLI 15 emulators)
3. **Firebase CLI 15** (`npm install -g firebase-tools@15`; version 16 needs Java 25 for the emulators)

### Run Locally
```bash
git clone [https://github.com/5pyr0s/SSD_Project.git](https://github.com/5pyr0s/SSD_Project.git)
cd SSD_Project
cp .env.example .env.local   # Fill in VITE_FIREBASE_* keys from shared vault
npm ci
npm run dev                  # Opens http://localhost:5173
```

### Run against the Firebase emulators
Sign-up, login and profile documents need the Auth and Firestore emulators (or the real project).
```bash
echo "VITE_USE_EMULATORS=true" >> .env.local   # leave VITE_FIREBASE_PROJECT_ID empty → "demo-caca"
npm run emulators            # Auth :9099, Firestore :8080, Emulator UI :4000
npm run dev                  # second terminal
```
If you fill `VITE_FIREBASE_PROJECT_ID` with the real project ID, start the emulators with `--project <that id>` instead, so the browser and emulators agree.

### Testing on the live Firebase project
The team tests on the real project and the live site (no important data yet). Everything runs on the free Spark plan. One-time setup per laptop: `firebase login`, then `firebase use --add` and pick the project (this writes `.firebaserc`; commit it once).

After a PR that changes `firestore.rules` or `firestore.indexes.json` is merged into `main`:
```bash
npm run deploy:rules        # security rules + indexes (indexes take a few minutes to build)
```
Then redeploy the site as you normally do.
* Wait until every index shows **Enabled** (Firebase console → Firestore → Indexes) before testing, or the live lists show an error.
* `deploy:rules` replaces whatever rules are in the console with `firestore.rules` from the repo. If someone edited rules in the console, copy those edits into the file first. Answer **No** if the CLI asks to delete indexes you don't recognise.

### Security rules tests
```bash
npm run test:rules           # starts the Firestore emulator, runs tests/rules/*.test.js
```

### Pre-PR Checks (Must pass before merging to `main`)
```bash
npm run lint
npm run build
npm test -- --run
```