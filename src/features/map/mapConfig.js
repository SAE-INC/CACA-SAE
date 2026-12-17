// Shared Leaflet settings for the Lost & Found map and the pin picker (Student A).
// Kept out of the page component so React fast refresh keeps working (lint rule
// react-refresh/only-export-components).
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const UPT_CENTER = [45.7475, 21.2262];
export const MAP_BOUNDS = [
  [45.68, 21.1],
  [45.82, 21.35],
];
export const MAP_MIN_ZOOM = 13;
export const MAP_MAX_ZOOM = 19;
