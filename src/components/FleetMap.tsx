import { useEffect } from "react";
import { Circle, CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLngBoundsExpression, LatLngExpression } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Area, Vehicle } from "../types";

const colour = (s: Vehicle["status"]) => (s === "Moving" ? "#1d4f91" : s === "Idle" ? "#b8861b" : "#6b7a90");
const areaColour = (t: Area["type"]) => (t === "Restricted" ? "#a52a22" : t === "Fuel station" ? "#1d4f91" : "#4a5a70");

function Fit({ points, focus }: { points: LatLngExpression[]; focus?: LatLngExpression }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (focus) map.flyTo(focus, Math.max(map.getZoom(), 11), { duration: 0.6 });
    else if (points.length > 1) map.fitBounds(points as LatLngBoundsExpression, { padding: [40, 40], maxZoom: 13 });
    else if (points.length === 1) map.setView(points[0], 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, focus ? JSON.stringify(focus) : ""]);
  return null;
}

function Clicks({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

interface Props {
  vehicles?: Vehicle[]; areas?: Area[]; selected?: string; onSelect?: (id: string) => void;
  route?: { lat: number; lng: number }[]; picked?: { lat: number; lng: number } | null; onPick?: (lat: number, lng: number) => void;
  /** Re-centre on the selected vehicle when it changes */
  followSelected?: boolean;
}

/** Real map (OpenStreetMap tiles) with vehicle positions, approved areas, a route line and an optional click-to-pick point. */
export default function FleetMap({ vehicles = [], areas = [], selected, onSelect, route, picked, onPick, followSelected }: Props) {
  const placed = vehicles.filter((v) => v.lat != null && v.lng != null);
  const pts: LatLngExpression[] = [...placed.map((v) => [v.lat!, v.lng!] as LatLngExpression), ...(placed.length ? [] : areas.map((a) => [a.lat, a.lng] as LatLngExpression))];
  const sel = placed.find((v) => v.id === selected);
  const routePts = (route ?? []).map((p) => [p.lat, p.lng] as LatLngExpression);

  return (
    <div className="map">
      <MapContainer center={[-1.2921, 36.8219]} zoom={7} scrollWheelZoom style={{ height: "100%", width: "100%", minHeight: 440 }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Fit points={routePts.length > 1 ? routePts : pts} focus={followSelected && sel && !routePts.length ? [sel.lat!, sel.lng!] : undefined} />
        {onPick && <Clicks onClick={onPick} />}
        {areas.map((a) => (
          <Circle key={a.id} center={[a.lat, a.lng]} radius={a.radius} pathOptions={{ color: areaColour(a.type), weight: 1.5, fillOpacity: 0.12 }}>
            <Tooltip sticky>{a.name} · {a.type}</Tooltip>
          </Circle>
        ))}
        {routePts.length > 1 && <Polyline positions={routePts} pathOptions={{ color: "#1d4f91", weight: 4, opacity: 0.8 }} />}
        {placed.map((v) => (
          <CircleMarker key={v.id} center={[v.lat!, v.lng!]} radius={selected === v.id ? 12 : 9}
            pathOptions={{ color: "#fff", weight: 3, fillColor: colour(v.status), fillOpacity: 1 }} eventHandlers={{ click: () => onSelect?.(v.id) }}>
            <Tooltip>{v.id} · {v.status}</Tooltip>
          </CircleMarker>
        ))}
        {picked && <CircleMarker center={[picked.lat, picked.lng]} radius={8} pathOptions={{ color: "#a52a22", weight: 3, fillColor: "#fff", fillOpacity: 1 }} />}
      </MapContainer>
      <div className="maplabel legend">
        {(["Moving", "Idle", "Parked"] as const).map((s) => <span key={s}><i style={{ background: colour(s) }} />{s}</span>)}
      </div>
    </div>
  );
}
