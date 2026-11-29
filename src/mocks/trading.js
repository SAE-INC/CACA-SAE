// Fake auction data (Student B). Offers and reservations moved to Firestore in
// Sprint 3; delete this file when services/auctions.js switches in Sprint 4.

const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

export const MOCK_BIDS = {
  lst_2: [
    { id: "bid_1", bidderId: "user_alex", bidderName: "Alex Bărbatu", amount: 300, createdAt: iso(now - 90 * 60 * 1000) },
    { id: "bid_2", bidderId: "user_spiridon", bidderName: "Spiridon Pop-Pavalean", amount: 340, createdAt: iso(now - 40 * 60 * 1000) },
  ],
};

/** Fake wallet balance for the bid box until C's useWallet() exists. */
export const MOCK_AVAILABLE_TOKENS = 500;
