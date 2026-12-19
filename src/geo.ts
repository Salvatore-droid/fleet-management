/** Geometry helpers plus optional road services (OSRM routing and map matching, Nominatim place search).
 *  The public demo servers are fine for development and light use. For production, point the VITE_* variables
 *  at your own OSRM instance or a commercial provider. */
const OSRM = ((import.meta.env.VITE_OSRM_URL as string | undefined) || "https://router.project-osrm.org").replace(/\/$/, "");
const NOMINATIM = ((import.meta.env.VITE_NOMINATIM_URL as string | undefined) || "https://nominatim.openstreetmap.org").replace(/\/$/, "");
const COUNTRIES = (import.meta.env.VITE_GEOCODE_COUNTRIES as string | undefined) || "ke,ug,tz,rw,et";

export interface RoutePoint { lat: number; lng: number; speed: number; at: string }
export interface Stop { lat: number; lng: number; from: string; to: string; minutes: number }
export type LatLng = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
export function haversineKm(a: LatLng, b: LatLng) {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}
export function bearing(a: LatLng, b: LatLng) {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
export const pathKm = (pts: LatLng[]) => pts.slice(1).reduce((s, p, i) => s + haversineKm(pts[i], p), 0);

/** Periods where the vehicle stayed (almost) still for at least `minMinutes`. */
export function detectStops(points: RoutePoint[], minMinutes = 5, maxSpeed = 3): Stop[] {
  const stops: Stop[] = [];
  let start = -1;
  const close = (end: number) => {
    const minutes = Math.round((new Date(points[end].at).getTime() - new Date(points[start].at).getTime()) / 60000);
    if (minutes >= minMinutes) stops.push({ lat: points[start].lat, lng: points[start].lng, from: points[start].at, to: points[end].at, minutes });
  };
  points.forEach((p, i) => {
    if (p.speed <= maxSpeed) { if (start < 0) start = i; }
    else if (start >= 0) { close(i - 1); start = -1; }
  });
  if (start >= 0 && points.length - 1 > start) close(points.length - 1);
  return stops;
}

export function routeStats(points: RoutePoint[], serverKm?: number) {
  if (points.length < 2) return null;
  const km = serverKm ?? pathKm(points.map((p) => [p.lat, p.lng]));
  const ms = new Date(points[points.length - 1].at).getTime() - new Date(points[0].at).getTime();
  const stops = detectStops(points);
  return { km, minutes: Math.round(ms / 60000), maxSpeed: Math.round(Math.max(...points.map((p) => p.speed))), stops, stoppedMinutes: stops.reduce((s, x) => s + x.minutes, 0) };
}
export const fmtDuration = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`);

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json() as Promise<T>;
}
const lonlat = (p: LatLng) => `${p[1].toFixed(6)},${p[0].toFixed(6)}`;
const flip = (cs: number[][]): LatLng[] => cs.map((c) => [c[1], c[0]]);

/** Driving route between two points along real roads. */
export async function planRoute(from: LatLng, to: LatLng) {
  const d = await getJson<{ code: string; routes: { distance: number; duration: number; geometry: { coordinates: number[][] } }[] }>(
    `${OSRM}/route/v1/driving/${lonlat(from)};${lonlat(to)}?overview=full&geometries=geojson`);
  if (d.code !== "Ok" || !d.routes[0]) throw new Error("No road route found");
  const r = d.routes[0];
  return { coords: flip(r.geometry.coordinates), km: r.distance / 1000, minutes: Math.round(r.duration / 60) };
}

/** Snaps recorded GPS points to the road network (map matching). Falls back to the raw path for chunks that cannot be matched. */
export async function snapToRoads(points: LatLng[]): Promise<{ line: LatLng[]; matched: boolean }> {
  const step = Math.max(1, Math.ceil(points.length / 400));
  const pts = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  const out: LatLng[] = [];
  let matched = false;
  const size = 90;
  for (let i = 0; i < pts.length - 1; i += size - 1) {
    const chunk = pts.slice(i, i + size);
    if (chunk.length < 2) break;
    try {
      const d = await getJson<{ code: string; matchings?: { geometry: { coordinates: number[][] } }[] }>(
        `${OSRM}/match/v1/driving/${chunk.map(lonlat).join(";")}?geometries=geojson&overview=full&gaps=ignore&radiuses=${chunk.map(() => 35).join(";")}`);
      if (d.code === "Ok" && d.matchings?.length) { matched = true; d.matchings.forEach((m) => out.push(...flip(m.geometry.coordinates))); continue; }
    } catch { /* fall through to the raw segment */ }
    out.push(...chunk);
  }
  return { line: out.length > 1 && matched ? out : pts, matched };
}

export interface Place { name: string; lat: number; lng: number }
export async function searchPlaces(q: string): Promise<Place[]> {
  const d = await getJson<{ display_name: string; lat: string; lon: string }[]>(
    `${NOMINATIM}/search?format=jsonv2&limit=6&countrycodes=${COUNTRIES}&q=${encodeURIComponent(q)}`);
  return d.map((x) => ({ name: x.display_name, lat: +x.lat, lng: +x.lon }));
}
