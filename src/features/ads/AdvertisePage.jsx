import AdSlot from "./AdSlot";
import { AD_SLOTS } from "./adInventory";

// Where sample ads link to: explains the ad placements to would-be advertisers.
export default function AdvertisePage() {
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
        <h1 className="text-2xl font-bold text-slate-900">Advertise to UPT students</h1>
        <p className="text-slate-600">
          The ads on this site are <strong>samples</strong>: the offers and businesses in them are fictional and show
          what an ad could look like. Local shops, cafés and services can reach students where they already buy, sell and swap.
        </p>
        <ul className="text-sm text-slate-700 list-disc pl-5 space-y-1">
          <li>
            <strong>Every page:</strong> a slim strip under the menu and a banner at the bottom.
          </li>
          <li>
            <strong>Marketplace feed:</strong> a square ad between listings, after every 6.
          </li>
          <li>
            <strong>Listing pages:</strong> two boxes next to the item details.
          </li>
          <li>
            <strong>Lost &amp; Found map:</strong> a banner under the map.
          </li>
        </ul>
        <p className="text-sm text-slate-600">
          Every ad is clearly labelled, and ads can be switched off for the whole site.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase text-slate-500">The ad formats</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <AdSlot format="card" slot={AD_SLOTS.pageFirst} />
          <AdSlot format="rectangle" slot={AD_SLOTS.pageSecond} />
        </div>
        <AdSlot format="banner" slot={AD_SLOTS.pageThird} />
      </section>
    </div>
  );
}
