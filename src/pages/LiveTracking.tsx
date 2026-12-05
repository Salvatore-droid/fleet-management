import { useState } from "react";
import { useData } from "../context/DataContext";
import { useApi } from "../hooks";
import { Button, Card, Empty, PageHeader, Progress, Status } from "../components/ui";
import FleetMap from "../components/FleetMap";
import { ago } from "../utils";

const days = () => Array.from({ length: 4 }, (_, i) => {
  const d = new Date(Date.now() - i * 86_400_000);
  return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, label: i === 0 ? "Today" : i === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) };
});

export default function LiveTracking() {
  const { vehicles, areas } = useData();
  const [sel, setSel] = useState<string>("");
  const [filter, setFilter] = useState("All");
  const options = days();
  const [day, setDay] = useState(options[0].value);
  const [showRoute, setShowRoute] = useState(false);
  const list = vehicles.filter((v) => filter === "All" || v.status === filter);
  const v = vehicles.find((x) => x.id === sel) ?? vehicles[0];
  const route = useApi<{ points: { lat: number; lng: number }[] }>(["route", v?.id, day], `/vehicles/${encodeURIComponent(v?.id ?? "")}/route/`, { enabled: showRoute && !!v, query: { date: day } });

  if (!v) return <><PageHeader title="Live tracking" description="Current position and status of every vehicle." /><Card><Empty text="No vehicles yet. Add a vehicle to start tracking." /></Card></>;
  return (
    <>
      <PageHeader title="Live tracking" description="Positions update automatically as trackers report in." />
      <div className="grid" style={{ gridTemplateColumns: "340px 1fr", alignItems: "stretch" }}>
        <Card flush title="Vehicles" action={
          <select className="select" style={{ width: "auto", height: 30 }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
            {["All", "Moving", "Idle", "Parked"].map((s) => <option key={s}>{s}</option>)}</select>}>
          <div className="vlist">
            {list.map((x) => (
              <button key={x.id} className={v.id === x.id ? "on" : ""} onClick={() => { setSel(x.id); setShowRoute(false); }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{x.id}</b><Status value={x.status} /></div>
                <span className="sub">{x.driver} · {x.lat == null ? "No position yet" : x.location}</span>
              </button>
            ))}
          </div>
        </Card>
        <div style={{ display: "grid", gap: 18, gridTemplateRows: "auto 1fr" }}>
          <Card title={v.id} description={`${v.make} ${v.model} · ${v.driver}`} action={
            <div className="acts">
              <select className="select" style={{ width: "auto", height: 30 }} value={day} onChange={(e) => setDay(e.target.value)} aria-label="Route history day">
                {options.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select>
              <Button size="sm" variant={showRoute ? "primary" : undefined} onClick={() => setShowRoute((s) => !s)}>{showRoute ? "Hide route" : "Show route"}</Button>
            </div>}>
            <div className="grid c4" style={{ gap: 12 }}>
              <div><span className="sub">Status</span><Status value={v.status} /></div>
              <div><span className="sub">Fuel level</span><b>{v.fuelPct}%</b><Progress value={v.fuelPct} tone={v.fuelPct < 25 ? "bad" : undefined} /></div>
              <div><span className="sub">Last position</span><b>{v.lat == null ? "-" : v.location}</b></div>
              <div><span className="sub">Last update</span><b>{ago(v.lastSeen)}</b></div>
            </div>
            {showRoute && route.isSuccess && <p className="sub" style={{ marginTop: 12 }}>{route.data.points.length ? `${route.data.points.length} recorded positions on this day.` : "No positions were recorded for this vehicle on the selected day."}</p>}
          </Card>
          <Card flush><FleetMap vehicles={list} areas={areas} selected={v.id} onSelect={(id) => { setSel(id); setShowRoute(false); }} route={showRoute ? route.data?.points : undefined} followSelected /></Card>
        </div>
      </div>
    </>
  );
}
