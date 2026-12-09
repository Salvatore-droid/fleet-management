import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crosshair, Navigation, X } from "lucide-react";
import { useData } from "../context/DataContext";
import { useApi, useSnapped, type RouteResp } from "../hooks";
import { Button, Card, Empty, PageHeader, Progress, Status } from "../components/ui";
import FleetMap from "../components/FleetMap";
import { fmtDuration, planRoute, routeStats, type LatLng } from "../geo";
import { ago, fmtTime } from "../utils";

const days = () => Array.from({ length: 7 }, (_, i) => {
  const d = new Date(Date.now() - i * 86_400_000);
  return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, label: i === 0 ? "Today" : i === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) };
});

export default function LiveTracking() {
  const { vehicles, areas } = useData();
  const options = days();
  const [sel, setSel] = useState("");
  const [filter, setFilter] = useState("All");
  const [follow, setFollow] = useState(true);
  const [day, setDay] = useState(options[0].value);
  const [routeOn, setRouteOn] = useState(false);
  const [snap, setSnap] = useState(true);
  const [idx, setIdx] = useState(0);
  const [pickMode, setPickMode] = useState(false);
  const [dest, setDest] = useState<LatLng | null>(null);
  const [destName, setDestName] = useState("");

  const list = vehicles.filter((v) => filter === "All" || v.status === filter);
  const v = vehicles.find((x) => x.id === sel) ?? vehicles[0];
  const enc = encodeURIComponent(v?.id ?? "");
  const trail = useApi<RouteResp>(["trail", v?.id], `/vehicles/${enc}/route/`, { enabled: !!v && !routeOn, every: 20_000, query: { minutes: 90 } });
  const hist = useApi<RouteResp>(["route", v?.id, day], `/vehicles/${enc}/route/`, { enabled: routeOn && !!v, query: { date: day, tz: -new Date().getTimezoneOffset() } });
  const pts = hist.data?.points ?? [];
  const snapped = useSnapped(pts, routeOn && snap);
  const stats = routeStats(pts, hist.data?.distanceKm);
  const cursor = routeOn && pts.length ? pts[Math.min(idx, pts.length - 1)] : null;
  const plan = useQuery({
    queryKey: ["plan", v?.id, v?.lat?.toFixed(2), v?.lng?.toFixed(2), dest?.join(",")], enabled: !!dest && v?.lat != null, retry: false, staleTime: 120_000,
    queryFn: () => planRoute([v!.lat!, v!.lng!], dest!),
  });

  const select = (id: string) => { setSel(id); setRouteOn(false); setDest(null); setIdx(0); };
  const clearPlan = () => { setDest(null); setDestName(""); setPickMode(false); };

  if (!v) return <><PageHeader title="Live tracking" description="Current position and status of every vehicle." /><Card><Empty text="No vehicles yet. Add a vehicle to start tracking." /></Card></>;
  const noPos = v.lat == null;

  return (
    <>
      <PageHeader title="Live tracking" description="Positions refresh automatically every 20 seconds as trackers report in. Click a vehicle for details." />
      <div className="split">
        <Card flush title="Vehicles" action={
          <select className="select" style={{ width: "auto", height: 30 }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
            {["All", "Moving", "Idle", "Parked", "Offline"].map((s) => <option key={s}>{s}</option>)}</select>}>
          <div className="vlist">
            {list.map((x) => (
              <button key={x.id} className={v.id === x.id ? "on" : ""} onClick={() => select(x.id)}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{x.id}</b><Status value={x.status} /></div>
                <span className="sub">{x.driver} · {x.lat == null ? "No position yet" : x.status === "Moving" ? `${Math.round(x.speed)} km/h · ${x.location}` : x.status === "Offline" ? `Last seen ${ago(x.lastSeen)}` : x.location}</span>
              </button>
            ))}
          </div>
        </Card>
        <div style={{ display: "grid", gap: 18, minWidth: 0, alignContent: "start" }}>
          <Card title={v.id} description={`${v.make} ${v.model} · ${v.driver}`}>
            <div className="metrics">
              <div><span>Status</span><Status value={v.status} /></div>
              <div><span>Speed</span><b>{v.status === "Moving" ? `${Math.round(v.speed)} km/h` : "0 km/h"}</b></div>
              <div><span>Fuel level</span><b>{v.lastSeen ? `${Math.round(v.fuelPct)}%` : "No sensor"}</b>{v.lastSeen && <Progress value={v.fuelPct} tone={v.fuelPct < 25 ? "bad" : undefined} />}</div>
              <div><span>Near</span><b>{noPos ? "-" : v.location}</b></div>
              <div><span>Last update</span><b>{ago(v.lastSeen)}</b></div>
            </div>
            <div className="seg" style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
              <label className="seg" style={{ gap: 6 }}><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />Follow vehicle</label>
              <select className="select" style={{ width: "auto", height: 32 }} value={day} onChange={(e) => { setDay(e.target.value); setIdx(0); }} aria-label="Route history day">{options.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select>
              <Button size="sm" variant={routeOn ? "primary" : undefined} onClick={() => { setRouteOn((r) => !r); setIdx(0); }}>{routeOn ? "Hide route history" : "Show route history"}</Button>
              {routeOn && <label className="seg" style={{ gap: 6 }}><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />Snap to roads</label>}
            </div>
            <div className="seg" style={{ marginTop: 10 }}>
              <Navigation size={15} color="var(--tx-3)" />
              <span className="sub" style={{ display: "inline" }}>Plan a route from this vehicle to</span>
              <select className="select" style={{ width: 200, height: 32 }} value="" onChange={(e) => { const a = areas.find((x) => String(x.id) === e.target.value); if (a) { setDest([a.lat, a.lng]); setDestName(a.name); } }} aria-label="Plan route to an approved area" disabled={noPos}>
                <option value="">Approved area...</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              <Button size="sm" variant={pickMode ? "primary" : undefined} disabled={noPos} onClick={() => setPickMode((m) => !m)}><Crosshair size={14} />{pickMode ? "Click the map..." : "Pick on map"}</Button>
              {dest && <Button size="sm" variant="ghost" onClick={clearPlan}><X size={14} />Clear route</Button>}
            </div>
          </Card>

          <Card flush>
            <FleetMap vehicles={list} areas={areas} selected={v.id} onSelect={select} follow={follow && !noPos} height={500}
              trail={!routeOn ? trail.data?.points : undefined} route={routeOn ? pts : undefined} routeLine={routeOn && snap && snapped.data?.matched ? snapped.data.line : undefined}
              stops={routeOn ? stats?.stops : undefined} cursor={cursor} plan={plan.data?.coords} planTo={dest}
              onPick={pickMode ? (lat, lng) => { setDest([lat, lng]); setDestName("Selected point"); setPickMode(false); } : undefined} />
          </Card>

          {routeOn && (
            <Card title="Route history" description={`${v.id} · ${options.find((o) => o.value === day)?.label}`}>
              {hist.isLoading ? <p className="sub">Loading recorded positions...</p> : !stats ? <Empty text="No positions were recorded for this vehicle on the selected day." /> : (
                <>
                  <div className="metrics">
                    <div><span>Distance</span><b>{stats.km.toFixed(1)} km</b></div><div><span>Time covered</span><b>{fmtDuration(stats.minutes)}</b></div>
                    <div><span>Top speed</span><b>{stats.maxSpeed} km/h</b></div><div><span>Stops (5 min+)</span><b>{stats.stops.length} · {fmtDuration(stats.stoppedMinutes)}</b></div>
                  </div>
                  {snap && <p className="sub" style={{ marginTop: 10 }}>{snapped.isLoading ? "Matching the path to roads..." : snapped.data?.matched ? "Path snapped to the road network. Distance is from recorded GPS points." : "Road matching is unavailable right now, so the recorded GPS path is shown."}</p>}
                  <div style={{ marginTop: 14 }}>
                    <label className="sub" htmlFor="play">Replay: {cursor ? `${fmtTime(cursor.at)} · ${Math.round(cursor.speed)} km/h` : ""}</label>
                    <input id="play" className="range" type="range" min={0} max={Math.max(pts.length - 1, 0)} value={Math.min(idx, pts.length - 1)} onChange={(e) => setIdx(+e.target.value)} />
                  </div>
                </>
              )}
            </Card>
          )}
          {dest && (
            <Card title="Planned route" description={`From ${v.id} to ${destName || "selected point"}`}>
              {plan.isLoading ? <p className="sub">Finding the best road route...</p> : plan.isError ? <p className="sub">A road route could not be calculated right now. Check the internet connection or try another destination.</p> : plan.data && (
                <div className="metrics"><div><span>Distance by road</span><b>{plan.data.km.toFixed(1)} km</b></div><div><span>Estimated driving time</span><b>{fmtDuration(plan.data.minutes)}</b></div></div>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
