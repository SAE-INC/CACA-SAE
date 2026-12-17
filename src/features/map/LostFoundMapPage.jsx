import { useEffect, useState } from "react";
import { Link } from "react-router";
import { MapContainer, TileLayer, Marker, Popup, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { subscribeReports } from "../../services/reports";
import { CATEGORIES } from "../../mocks/data";

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const UPT_CENTER = [45.7475, 21.2262];
export const MAP_BOUNDS = [
  [45.68, 21.1],
  [45.82, 21.35],
];
export const MAP_MIN_ZOOM = 13;
export const MAP_MAX_ZOOM = 19;

const lostIcon = L.divIcon({
  className: "",
  html: '<div style="width:20px;height:20px;background:#e11d48;border-radius:9999px;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const foundIcon = L.divIcon({
  className: "",
  html: '<div style="width:20px;height:20px;background:#059669;border-radius:9999px;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export default function LostFoundMapPage() {
  const [reports, setReports] = useState([]);
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    const unsubscribe = subscribeReports({ kind, category }, (items) => setReports(items));
    return unsubscribe;
  }, [kind, category]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Campus Lost &amp; Found Map</h1>
        <Link
          to="/reports/new"
          className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700"
        >
          + Report Lost / Found Item
        </Link>
      </div>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-3">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="all">All Reports (Lost &amp; Found)</option>
          <option value="lost">Lost Only</option>
          <option value="found">Found Only</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c.replace("_", " ").toUpperCase()}</option>
          ))}
        </select>
      </div>

      <div className="rounded-xl overflow-hidden border border-slate-200 shadow-xs">
        <MapContainer
          center={UPT_CENTER}
          zoom={16}
          minZoom={MAP_MIN_ZOOM}
          maxZoom={MAP_MAX_ZOOM}
          maxBounds={MAP_BOUNDS}
          maxBoundsViscosity={1.0}
          style={{ height: 480, width: "100%" }}
        >
          <TileLayer
            url={TILE_URL}
            noWrap={true}
            bounds={MAP_BOUNDS}
            maxZoom={MAP_MAX_ZOOM}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          {reports.map((r) => (
            <Marker
              key={r.id}
              position={[r.lat, r.lng]}
              icon={r.kind === "lost" ? lostIcon : foundIcon}
            >
              <Tooltip direction="top" offset={[0, -12]}>
                <span className="font-medium text-xs text-slate-800">{r.title}</span>
              </Tooltip>
              <Popup>
                <div className="space-y-1 text-xs">
                  <div className="font-bold uppercase text-slate-500">
                    {r.kind} - {r.category}
                  </div>
                  <div className="font-semibold text-sm text-slate-900">{r.title}</div>
                  <p className="text-slate-600">{r.description}</p>
                  {r.bounty > 0 && (
                    <div className="font-bold text-amber-700">
                      Bounty: {r.bounty} Tokens ({r.bountyStatus})
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}