import { useState } from "react";
import { useData } from "../context/DataContext";
import { useApi, useSnapped, type RouteResp } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, PageHeader, Stat } from "../components/ui";
import FleetMap from "../components/FleetMap";
import { fmtDuration, routeStats } from "../geo";
import { fmtDate } from "../utils";
import type { Trip } from "../types";

export default function Trips() {
  const { trips, vehicles, areas } = useData();
  const [v, setV] = useState("All");
  const [sel, setSel] = useState<Trip | null>(null);
  const [snap, setSnap] = useState(true);
  const list = trips.filter((t) => v === "All" || t.vehicle === v);
  const dist = list.reduce((a, t) => a + t.distance, 0);
  const fuel = list.reduce((a, t) => a + t.fuel, 0);
  const idle = list.reduce((a, t) => a + t.idle, 0);
  const route = useApi<RouteResp>(["trip-route", sel?.id], `/trips/${sel?.id}/route/`, { enabled: !!sel });
  const pts = route.data?.points ?? [];
  const snapped = useSnapped(pts, !!sel && snap);
  const stats = routeStats(pts, route.data?.distanceKm);
  const vehicle = vehicles.find((x) => x.id === sel?.vehicle);

  return (
    <>
      <PageHeader title="Trips" description="Journeys recorded automatically from vehicle trackers. Select a trip to see the path that was followed." />
      <div className="grid c4">
        <Stat label="Trips" value={String(list.length)} /><Stat label="Distance" value={`${Math.round(dist).toLocaleString()} km`} />
        <Stat label="Fuel used" value={`${fuel.toFixed(0)} L`} /><Stat label="Idle time" value={`${Math.floor(idle / 60)} h ${idle % 60} min`} />
      </div>
      <Card className="mt" flush>
        <div className="filters"><select className="select" value={v} onChange={(e) => setV(e.target.value)} aria-label="Vehicle">
          <option value="All">All vehicles</option>{vehicles.map((x) => <option key={x.id}>{x.id}</option>)}</select></div>
        <div className="tw"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Route</th><th className="r">Distance</th><th className="r">Fuel used</th><th className="r">Idle</th><th>Duration</th></tr></thead><tbody>
          {list.map((t) => <tr key={t.id} className="link" onClick={() => { setSel(t); setSnap(true); }}><td>{fmtDate(t.date)}</td><td><b>{t.vehicle}</b></td><td>{t.driver}</td>
            <td>{t.from || "-"} to {t.inProgress ? <Badge tone="info">In progress</Badge> : t.to || "-"}</td>
            <td className="r">{t.distance} km</td><td className="r">{t.fuel} L</td><td className="r">{t.idle} min</td><td>{t.duration}</td></tr>)}
        </tbody></table>{list.length === 0 && <Empty text="No trips recorded yet. Trips appear once a tracker reports ignition on and off." />}</div>
      </Card>
      {sel && (
        <Drawer wide title={`${sel.vehicle} · ${fmtDate(sel.date)}`} subtitle={`${sel.from || "-"} to ${sel.inProgress ? "in progress" : sel.to || "-"}`} onClose={() => setSel(null)} footer={<Button onClick={() => setSel(null)}>Close</Button>}>
          {route.isLoading ? <p className="sub">Loading the recorded path...</p> : !pts.length ? <Empty text="No GPS positions were recorded for this trip." /> : (
            <>
              <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
                <FleetMap vehicles={sel.inProgress && vehicle ? [vehicle] : []} selected={sel.vehicle} areas={areas} route={pts} routeLine={snap && snapped.data?.matched ? snapped.data.line : undefined} stops={stats?.stops} height={360} fitVehicles={false} />
              </div>
              <label className="seg" style={{ gap: 6, marginBottom: 12 }}><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />Snap path to roads{snap && !snapped.isLoading && !snapped.data?.matched ? " (unavailable, showing GPS path)" : ""}</label>
              {stats && <div className="metrics">
                <div><span>GPS distance</span><b>{stats.km.toFixed(1)} km</b></div><div><span>Time covered</span><b>{fmtDuration(stats.minutes)}</b></div>
                <div><span>Top speed</span><b>{stats.maxSpeed} km/h</b></div><div><span>Stops (5 min+)</span><b>{stats.stops.length}</b></div>
                <div><span>Fuel used</span><b>{sel.fuel} L</b></div><div><span>Idle time</span><b>{sel.idle} min</b></div></div>}
            </>
          )}
        </Drawer>
      )}
    </>
  );
}
