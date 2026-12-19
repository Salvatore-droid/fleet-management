import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AttributionControl, Circle, CircleMarker, LayersControl, MapContainer, Marker, Polyline, Popup, ScaleControl, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L, { type LatLngBoundsExpression } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import type { Area, Vehicle } from "../types";
import { bearing, type LatLng, type RoutePoint, type Stop } from "../geo";
import { ago, fmtTime } from "../utils";

const colour = (s: Vehicle["status"]) => (s === "Moving" ? "#1d4f91" : s === "Idle" ? "#b8861b" : s === "Offline" ? "#a52a22" : "#6b7a90");
const areaColour = (t: Area["type"]) => (t === "Restricted" ? "#a52a22" : t === "Fuel station" ? "#1d4f91" : "#4a5a70");
const KENYA: LatLng = [-0.0236, 37.9062];

function vehicleIcon(v: Vehicle, selected: boolean) {
  const c = colour(v.status);
  const size = selected ? 38 : 30;
  const html = v.status === "Moving" && v.heading != null
    ? `<div class="vm ${selected ? "sel" : ""}" style="transform:rotate(${v.heading}deg)"><svg viewBox="0 0 24 24"><path d="M12 1.5 L20.5 21.5 L12 17 L3.5 21.5 Z" fill="${c}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div>`
    : `<div class="vm dot ${selected ? "sel" : ""}"><i style="background:${c}"></i></div>`;
  return L.divIcon({ html, className: "vm-wrap", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}
const letterIcon = (letter: string, bg: string) =>
  L.divIcon({ html: `<div class="ab" style="background:${bg}">${letter}</div>`, className: "vm-wrap", iconSize: [26, 26], iconAnchor: [13, 13] });
const arrowIcon = (deg: number) =>
  L.divIcon({ html: `<div class="arrow" style="transform:rotate(${deg}deg)"></div>`, className: "vm-wrap", iconSize: [14, 14], iconAnchor: [7, 7] });

/** Moves the view when the target changes, but never fights the user's own panning on routine data refreshes. */
function View({ target, bounds, signal }: { target?: LatLng | null; bounds?: LatLng[]; signal: number }) {
  const map = useMap();
  const bKey = bounds ? `${bounds.length}:${bounds[0]}:${bounds[bounds.length - 1]}` : "";
  useEffect(() => {
    if (bounds && bounds.length > 1) map.fitBounds(bounds as LatLngBoundsExpression, { padding: [48, 48], maxZoom: 16 });
    else if (bounds?.length === 1) map.setView(bounds[0], 14);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bKey, signal]);
  const tKey = target ? target.join(",") : "";
  useEffect(() => { if (target) map.flyTo(target, Math.max(map.getZoom(), 14), { duration: 0.7 }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tKey]);
  return null;
}
function Clicks({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export interface MapProps {
  vehicles?: Vehicle[]; areas?: Area[]; selected?: string; onSelect?: (id: string) => void;
  /** Recorded path (history). Drawn with direction arrows, start and end markers and hover details */
  route?: RoutePoint[]; routeLine?: LatLng[]; stops?: Stop[]; cursor?: RoutePoint | null;
  /** Short live trail behind the selected vehicle */
  trail?: RoutePoint[];
  /** Planned driving route */
  plan?: LatLng[] | null; planTo?: LatLng | null;
  picked?: { lat: number; lng: number } | null; pickedRadius?: number; onPick?: (lat: number, lng: number) => void;
  follow?: boolean; height?: number | string; fitVehicles?: boolean;
}

/** Interactive map: street and satellite layers, live vehicle markers with heading, route history, planned routes and area circles. */
export default function FleetMap({ vehicles = [], areas = [], selected, onSelect, route, routeLine, stops, cursor, trail, plan, planTo, picked, pickedRadius, onPick, follow, height = 460, fitVehicles = true }: MapProps) {
  const [signal, setSignal] = useState(0);
  const placed = useMemo(() => vehicles.filter((v) => v.lat != null && v.lng != null), [vehicles]);
  const sel = placed.find((v) => v.id === selected);
  const routePts: LatLng[] = routeLine ?? (route ?? []).map((p) => [p.lat, p.lng]);

  const bounds = routePts.length > 1 ? routePts
    : plan && plan.length > 1 ? plan
    : picked ? [[picked.lat, picked.lng] as LatLng]
    : fitVehicles && placed.length ? placed.map((v) => [v.lat!, v.lng!] as LatLng)
    : areas.length ? areas.map((a) => [a.lat, a.lng] as LatLng) : undefined;
  const target = follow && sel && !routePts.length && !plan ? ([sel.lat!, sel.lng!] as LatLng) : null;

  // Direction arrows along the history line, roughly every 1/14th of the path
  const arrows = useMemo(() => {
    if (routePts.length < 8) return [];
    const every = Math.max(4, Math.floor(routePts.length / 14));
    const out: { at: LatLng; deg: number }[] = [];
    for (let i = every; i < routePts.length - 1; i += every) out.push({ at: routePts[i], deg: bearing(routePts[i - 1], routePts[i + 1]) });
    return out;
  }, [routePts]);
  const dots = route && route.length > 1 ? route.filter((_, i, a) => i % Math.max(1, Math.ceil(a.length / 160)) === 0) : [];

  return (
    <div className="map" style={{ height }}>
      <MapContainer center={KENYA} zoom={6} scrollWheelZoom attributionControl={false} style={{ height: "100%", width: "100%" }} maxZoom={19}>
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Streets">
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Satellite">
            <TileLayer attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics" url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
          </LayersControl.BaseLayer>
        </LayersControl>
        <AttributionControl position="bottomright" prefix={'<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>'} />
        <ScaleControl position="bottomright" />
        <View bounds={bounds} target={target} signal={signal} />
        {onPick && <Clicks onClick={onPick} />}

        {areas.map((a) => (
          <Circle key={a.id} center={[a.lat, a.lng]} radius={a.radius} pathOptions={{ color: areaColour(a.type), weight: 1.5, fillOpacity: 0.12 }}>
            <Tooltip sticky>{a.name} · {a.type} · {a.radius.toLocaleString()} m</Tooltip>
          </Circle>
        ))}

        {trail && trail.length > 1 && !routePts.length && <Polyline positions={trail.map((p) => [p.lat, p.lng] as LatLng)} pathOptions={{ color: "#1d4f91", weight: 4, opacity: 0.55, dashArray: "1 8", lineCap: "round" }} />}
        {plan && plan.length > 1 && <Polyline positions={plan} pathOptions={{ color: "#0f6b5b", weight: 6, opacity: 0.85 }} />}
        {planTo && <Marker position={planTo} icon={letterIcon("B", "#0f6b5b")} />}

        {routePts.length > 1 && (
          <>
            <Polyline positions={routePts} pathOptions={{ color: "#fff", weight: 8, opacity: 0.9 }} />
            <Polyline positions={routePts} pathOptions={{ color: "#1d4f91", weight: 5, opacity: 0.95 }} />
            {arrows.map((a, i) => <Marker key={i} position={a.at} icon={arrowIcon(a.deg)} interactive={false} />)}
            {dots.map((p, i) => (
              <CircleMarker key={i} center={[p.lat, p.lng]} radius={4} pathOptions={{ color: "#1d4f91", weight: 1, fillColor: "#fff", fillOpacity: 1 }}>
                <Tooltip>{fmtTime(p.at)} · {Math.round(p.speed)} km/h</Tooltip>
              </CircleMarker>
            ))}
            <Marker position={routePts[0]} icon={letterIcon("A", "#1b6b47")} />
            <Marker position={routePts[routePts.length - 1]} icon={letterIcon("B", "#a52a22")} />
          </>
        )}
        {stops?.map((s, i) => (
          <CircleMarker key={i} center={[s.lat, s.lng]} radius={9} pathOptions={{ color: "#fff", weight: 2, fillColor: "#b8861b", fillOpacity: 1 }}>
            <Tooltip>Stopped {s.minutes} min · {fmtTime(s.from)} to {fmtTime(s.to)}</Tooltip>
          </CircleMarker>
        ))}
        {cursor && (
          <CircleMarker center={[cursor.lat, cursor.lng]} radius={10} pathOptions={{ color: "#fff", weight: 3, fillColor: "#a52a22", fillOpacity: 1 }}>
            <Tooltip permanent direction="top" offset={[0, -10]}>{fmtTime(cursor.at)} · {Math.round(cursor.speed)} km/h</Tooltip>
          </CircleMarker>
        )}

        {placed.map((v) => (
          <Marker key={v.id} position={[v.lat!, v.lng!]} icon={vehicleIcon(v, selected === v.id)} zIndexOffset={selected === v.id ? 1000 : 0} eventHandlers={{ click: () => onSelect?.(v.id) }}>
            <Popup>
              <div className="pop">
                <b>{v.id}</b><span>{v.make} {v.model}</span>
                <dl>
                  <dt>Driver</dt><dd>{v.driver}</dd><dt>Status</dt><dd>{v.status}{v.status === "Moving" ? ` · ${Math.round(v.speed)} km/h` : ""}{v.status === "Offline" ? " · position may be out of date" : ""}</dd>
                  <dt>Fuel</dt><dd>{v.lastSeen ? `${Math.round(v.fuelPct)}%` : "No sensor"}</dd><dt>Near</dt><dd>{v.location || "-"}</dd><dt>Updated</dt><dd>{ago(v.lastSeen)}</dd>
                </dl>
                <Link to={`/vehicles/${encodeURIComponent(v.id)}`}>Open vehicle</Link>
              </div>
            </Popup>
          </Marker>
        ))}
        {picked && <>
          <CircleMarker center={[picked.lat, picked.lng]} radius={7} pathOptions={{ color: "#fff", weight: 3, fillColor: "#a52a22", fillOpacity: 1 }} />
          {pickedRadius ? <Circle center={[picked.lat, picked.lng]} radius={pickedRadius} pathOptions={{ color: "#a52a22", weight: 1.5, dashArray: "5 5", fillOpacity: 0.08 }} /> : null}
        </>}
      </MapContainer>
      <button type="button" className="mapbtn" title="Fit everything in view" aria-label="Fit everything in view" onClick={() => setSignal((s) => s + 1)}><Maximize2 size={16} /></button>
      <div className="maplabel legend">
        {(["Moving", "Idle", "Parked", "Offline"] as const).map((s) => <span key={s}><i style={{ background: colour(s) }} />{s}</span>)}
      </div>
    </div>
  );
}
