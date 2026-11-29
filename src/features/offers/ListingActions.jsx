import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { OFFER_STATUS } from "../../lib/trading";
import { subscribeMyOffersOnListing } from "../../services/offers";
import { subscribeListingState } from "../../services/reservations";
import AuctionPanel from "../auctions/AuctionPanel";
import OfferDialog from "./OfferDialog";
import ReserveButton from "./ReserveButton";

// Fills A's "student-b-action-slot" on the listing page.
export default function ListingActions({ listing }) {
  if (listing.type === "auction") return <AuctionPanel listing={listing} />;
  return <OfferActions initialListing={listing} />;
}

function OfferActions({ initialListing }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [myOffers, setMyOffers] = useState([]);
  // Live listing document: status changes (sold, reserved) show up instantly.
  const [state, setState] = useState({ listing: initialListing, reservation: null });

  const listingId = initialListing.id;
  const uid = user?.uid;
  useEffect(() => subscribeListingState(listingId, setState), [listingId]);
  useEffect(() => (uid ? subscribeMyOffersOnListing(listingId, uid, setMyOffers) : undefined), [listingId, uid]);

  const listing = state.listing ?? initialListing;
  const { reservation } = state;
  const pending = myOffers.find((o) => o.status === OFFER_STATUS.PENDING);
  const accepted = myOffers.find((o) => o.status === OFFER_STATUS.ACCEPTED);
  const reservedByOther = reservation && reservation.buyerId !== uid;
  const forSale = state.listing !== null && (listing.status === "active" || listing.status === "reserved");

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xs font-semibold uppercase text-slate-500">
          {listing.type === "swap" ? "Swap or buy" : "Fixed price"}
        </div>
        <div className="text-2xl font-bold">{listing.price} RON</div>
        {reservation && (
          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">Reserved</span>
        )}
        {listing.status === "sold" && (
          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">Sold</span>
        )}
      </div>

      {accepted ? (
        <p className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          The seller accepted your offer. Message them to arrange the handover.
        </p>
      ) : !forSale ? (
        <p className="text-sm text-slate-600">This listing is no longer available.</p>
      ) : !user ? (
        <Link
          to="/login"
          state={{ from: { pathname: `/listings/${listing.id}` } }}
          className="block w-full text-center py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
        >
          Sign in to make an offer
        </Link>
      ) : user.uid === listing.sellerId ? (
        <Link to="/offers" className="block w-full text-center py-2.5 rounded-lg bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200">
          See offers on your listing
        </Link>
      ) : (
        <>
          {pending ? (
            <div className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-sm text-indigo-900">
              Your offer ({pending.kind === "price" ? `${pending.amount} RON` : `swap: ${pending.swapListingTitle}`}) is waiting
              for the seller.{" "}
              <Link to="/offers" className="font-semibold underline">
                My offers
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              disabled={reservedByOther}
              className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {reservedByOther ? "Reserved by someone else" : "Make offer"}
            </button>
          )}
          {listing.type === "fixed" && <ReserveButton listing={listing} reservation={reservation} />}
        </>
      )}

      {open && <OfferDialog listing={listing} hasPendingOffer={Boolean(pending)} onClose={() => setOpen(false)} />}
    </div>
  );
}
