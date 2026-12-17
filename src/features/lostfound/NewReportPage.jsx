import { useState } from "react";
import { useNavigate } from "react-router";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { createReport } from "../../services/reports";
import { CATEGORIES } from "../../mocks/data";
import {
  TILE_URL,
  UPT_CENTER,
  MAP_BOUNDS,
  MAP_MIN_ZOOM,
  MAP_MAX_ZOOM,
} from "../map/LostFoundMapPage";

const lostPinIcon = L.divIcon({
  className: "",
  html: '<div style="width:20px;height:20px;background:#e11d48;border-radius:9999px;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const foundPinIcon = L.divIcon({
  className: "",
  html: '<div style="width:20px;height:20px;background:#059669;border-radius:9999px;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function LocationPicker({ position, onChange, kind }) {
  useMapEvents({
    click(e) {
      onChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  if (!position) return null;

  return (
    <Marker
      position={position}
      icon={kind === "lost" ? lostPinIcon : foundPinIcon}
      draggable={true}
      eventHandlers={{
        dragend(e) {
          const { lat, lng } = e.target.getLatLng();
          onChange([lat, lng]);
        },
      }}
    />
  );
}

export default function NewReportPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState("lost");
  const [category, setCategory] = useState("keys_ids");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [bounty, setBounty] = useState("0");
  const [position, setPosition] = useState(null);
  const [locationError, setLocationError] = useState("");

  const handlePositionChange = (coords) => {
    setPosition(coords);
    setLocationError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!position) {
      setLocationError("Click on the map to place a pin for the item's location.");
      return;
    }

    createReport({
      kind,
      category,
      title,
      description,
      bounty: kind === "lost" ? bounty : 0,
      lat: position[0],
      lng: position[1],
    });
    navigate("/map");
  };

  return (
    <div className="max-w-xl mx-auto bg-white p-6 rounded-xl border border-slate-200 space-y-6">
      <h1 className="text-2xl font-bold">Report a Lost or Found Item</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {["lost", "found"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`py-2 rounded-lg text-sm font-semibold uppercase border ${
                kind === k
                  ? k === "lost"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-slate-700 border-slate-300"
              }`}
            >
              I {k} Something
            </button>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Item Summary</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Black Leather Wallet near Electro"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace("_", " ").toUpperCase()}</option>
              ))}
            </select>
          </div>

          {kind === "lost" && (
            <div>
              <label className="block text-sm font-medium mb-1">Optional Bounty (Tokens)</label>
              <input
                type="number"
                min="0"
                value={bounty}
                onChange={(e) => setBounty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium">Pin Location</label>
            <span className="text-xs text-slate-500">
              {position
                ? "Pin placed — click elsewhere or drag to adjust"
                : "Click anywhere on the map to drop a pin"}
            </span>
          </div>
          <div
            className={`rounded-lg overflow-hidden border ${
              locationError ? "border-rose-500" : "border-slate-300"
            }`}
          >
            <MapContainer
              center={UPT_CENTER}
              zoom={16}
              minZoom={MAP_MIN_ZOOM}
              maxZoom={MAP_MAX_ZOOM}
              maxBounds={MAP_BOUNDS}
              maxBoundsViscosity={1.0}
              style={{ height: 300, width: "100%", cursor: "crosshair" }}
            >
              <TileLayer
                url={TILE_URL}
                noWrap={true}
                bounds={MAP_BOUNDS}
                maxZoom={MAP_MAX_ZOOM}
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <LocationPicker
                position={position}
                onChange={handlePositionChange}
                kind={kind}
              />
            </MapContainer>
          </div>
          {locationError && (
            <p className="mt-1 text-xs text-rose-600">{locationError}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Distinguishing marks, approximate time..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <button
          type="submit"
          className={`w-full py-2.5 rounded-lg text-white font-semibold text-sm ${
            kind === "lost"
              ? "bg-rose-600 hover:bg-rose-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          Pin Report on Map
        </button>
      </form>
    </div>
  );
}