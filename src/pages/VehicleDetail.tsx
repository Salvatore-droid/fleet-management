import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Archive } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi, type RouteResp } from "../hooks";
import FleetMap from "../components/FleetMap";
import { Link } from "react-router-dom";
import { Button, Card, Empty, Loading, PageHeader, Progress, Stat, Status, Tabs } from "../components/ui";
import { TankLine } from "../components/charts";
import { CaseDrawer, CaseTable } from "../components/FuelCases";
import { ago, fmtDate, fmtDateTime, fmtTime, kes, num } from "../utils";
import type { FuelCase, StopSession } from "../types";

type Tab = "overview" | "fuel" | "integrity" | "maintenance" | "trips";

export default function VehicleDetail() {
  const { id = "" } = useParams();
  const plate = decodeURIComponent(id);
  const { vehicles, drivers, fuel, tasks, trips, areas, refresh } = useData();
  const { can } = useAuth();
  const nav = useNavigate();
  const act = useAction();
  const [tab, setTab] = useState<Tab>("overview");
  const v = vehicles.find((x) => x.id === plate);
  const trail = useApi<RouteResp>(["trail", plate], `/vehicles/${encodeURIComponent(plate)}/route/`, { enabled: !!vehicles.find((x) => x.id === plate), every: 20_000, query: { minutes: 90 } });
  const tank = useApi<{ t: string; l: number; v: number | null }[]>(["tank", plate], `/vehicles/${encodeURIComponent(plate)}/tank-history/`, { enabled: !!v, every: 60_000 });
  const integrityOn = !!v && can("rules");
  const sessions = useApi<StopSession[]>(["fuel-sessions", plate], "/fuel/sessions/", { enabled: integrityOn && tab === "integrity", every: 60_000, query: { vehicle: plate, limit: 15 } });
  const vehicleCases = useApi<FuelCase[]>(["fuel-cases", "vehicle", plate], "/fuel/events/", { enabled: integrityOn && tab === "integrity", every: 60_000, query: { vehicle: plate, days: 90 } });
  const [caseId, setCaseId] = useState<number | null>(null);
  if (!v) return vehicles.length ? <Navigate to="/vehicles" replace /> : <Loading />;
  const vf = fuel.filter((f) => f.vehicle === v.id), vt = tasks.filter((t) => t.vehicle === v.id), vr = trips.filter((t) => t.vehicle === v.id);
  const write = can("vehicles", "w");

  const assign = (driverId: string) => act(async () => {
    await api(`/vehicles/${encodeURIComponent(v.id)}/`, { method: "PATCH", body: { driverId: driverId ? +driverId : null } });
    await refresh("vehicles", "drivers");
  }, "Driver updated");
  const archive = async () => {
    if (!window.confirm(`Archive ${v.id}? It will be removed from the active fleet. Its history is kept.`)) return;
    if (await act(async () => { await api(`/vehicles/${encodeURIComponent(v.id)}/`, { method: "DELETE" }); await refresh("vehicles", "drivers"); }, `${v.id} archived`)) nav("/vehicles");
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Vehicles", to: "/vehicles" }, { label: v.id }]} title={v.id} description={`${v.make} ${v.model} · ${v.year} · ${v.type}`}
        actions={<><Status value={v.status} />{write && <Button variant="danger" onClick={archive}><Archive size={16} />Archive</Button>}</>} />
      <div className="grid c4">
        <Stat label="Fuel level" value={v.lastSeen ? `${Math.round(v.fuelPct)}%` : "-"} hint={v.lastSeen ? `${Math.round((v.fuelPct / 100) * v.tank)} of ${v.tank} L` : "No sensor data yet"} tone={v.lastSeen && v.fuelPct < 25 ? "er" : undefined} />
        <Stat label="Efficiency" value={v.kml ? `${v.kml} km/L` : "-"} hint="Average of recent fills" />
        <Stat label="Odometer" value={`${num(v.odo)} km`} hint={`Updated ${ago(v.lastSeen)}`} />
        <Stat label="Next service" value={fmtDate(v.nextService)} />
      </div>
      <div className="mt">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: "overview", label: "Overview" }, { id: "fuel", label: "Fuel history" }, ...(integrityOn ? [{ id: "integrity" as Tab, label: "Fuel integrity" }] : []), { id: "maintenance", label: "Maintenance" }, { id: "trips", label: "Trips" }]} />
        {tab === "overview" && (
          <div className="grid c2">
            <Card title="Vehicle details">
              <dl className="dl">
                <dt>Plate number</dt><dd>{v.id}</dd><dt>Make and model</dt><dd>{v.make} {v.model}</dd><dt>Year</dt><dd>{v.year}</dd>
                <dt>Assigned driver</dt>
                <dd>{write ? <select className="select" style={{ maxWidth: 240 }} value={v.driverId ?? ""} onChange={(e) => assign(e.target.value)} aria-label="Assigned driver"><option value="">Unassigned</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select> : v.driver}</dd>
                <dt>Tank capacity</dt><dd>{v.tank} litres</dd><dt>Last position</dt><dd>{v.lat == null ? "No position yet" : `${v.location} · ${ago(v.lastSeen)}`}</dd>
              </dl>
              <div style={{ marginTop: 18 }}><span className="sub">Current tank level</span><Progress value={v.fuelPct} tone={v.fuelPct < 25 ? "bad" : undefined} /></div>
            </Card>
            <Card title="Tank level, last 24 hours" description="Sensor readings. A fall while parked is checked against the level before the vehicle stopped before anything is raised.">
              {tank.data?.length ? <TankLine data={tank.data.map((r) => ({ t: fmtTime(r.t), l: r.l, v: r.v }))} /> : <Empty text="No tank sensor readings in the last 24 hours." />}
            </Card>
            <div style={{ gridColumn: "1 / -1" }}>
              <Card title="Live location" description={v.lat == null ? undefined : `${v.location} · updated ${ago(v.lastSeen)}. The dotted line is the last 90 minutes.`} flush action={<Link to="/tracking">Open live tracking</Link>}>
                {v.lat == null ? <Empty text="No position reported yet. Add a tracker in Settings > Devices." /> : <FleetMap vehicles={[v]} areas={areas} selected={v.id} trail={trail.data?.points} height={340} />}
              </Card>
            </div>
          </div>
        )}
        {tab === "fuel" && (
          <Card flush><div className="tw"><table><thead><tr><th>Date</th><th>Station</th><th>Source</th><th className="r">Litres</th><th className="r">Cost</th><th>Check</th></tr></thead><tbody>
            {vf.map((f) => <tr key={f.id}><td>{fmtDate(f.date)}</td><td>{f.station}</td><td>{f.source}</td><td className="r">{f.litres}</td><td className="r">{kes(f.cost)}</td><td><Status value={f.status} /></td></tr>)}
          </tbody></table>{vf.length === 0 && <Empty text="No fuel records yet." />}</div></Card>
        )}
        {tab === "integrity" && (
          <>
            <Card flush title="Recent stops" description="Each stop is measured against the level before it. A rise or dip while parked that is gone after driving off was the parking spot, not fuel.">
              <div className="tw"><table><thead><tr><th>Stopped</th><th className="r">Before</th><th className="r">While stopped</th><th className="r">After driving</th><th>Result</th></tr></thead><tbody>
                {(sessions.data ?? []).map((s) => (
                  <tr key={s.id}><td>{fmtDateTime(s.startedAt)}</td><td className="r">{Math.round(s.baseline)} L</td>
                    <td className="r">{Math.round(s.trough)}{s.peak - s.trough >= 0.5 ? ` to ${Math.round(s.peak)}` : ""} L</td>
                    <td className="r">{s.settled == null ? (s.state === "Closed" ? "-" : "Pending") : `${Math.round(s.settled)} L`}</td>
                    <td style={{ whiteSpace: "normal" }}>{s.state !== "Closed" ? <Status value="Verifying" /> : s.verdict === "Returned to baseline" ? <Status value="Cleared" /> : s.verdict === "Fuel missing" ? <Status value="Needs review" /> : <Status value="Reviewed" />}
                      <span className="sub">{s.state !== "Closed" ? "Waiting for the vehicle to drive off" : `${s.verdict}${s.tiltSuspected ? " · tilt seen while parked" : ""}${s.maxSlope ? ` (${s.maxSlope}°)` : ""}`}</span></td></tr>
                ))}
              </tbody></table>{!sessions.data?.length && <Empty text="No stops analysed yet. They appear as soon as the tank sensor reports." />}</div>
            </Card>
            <Card className="mt" flush title="Fuel cases for this vehicle" description="Last 90 days, including the false alarms that were stopped."><CaseTable cases={vehicleCases.data ?? []} onOpen={setCaseId} showVehicle={false} /></Card>
            {caseId !== null && <CaseDrawer id={caseId} onClose={() => setCaseId(null)} />}
          </>
        )}
        {tab === "maintenance" && (
          <Card flush><div className="tw"><table><thead><tr><th>Task</th><th>Due</th><th>Status</th><th className="r">Cost</th></tr></thead><tbody>
            {vt.map((t) => <tr key={t.id}><td>{t.job}</td><td>{t.due ? fmtDate(t.due) : `${t.dueOdometer?.toLocaleString()} km`}</td><td><Status value={t.status} /></td><td className="r">{t.cost ? kes(t.cost) : "-"}</td></tr>)}
          </tbody></table>{vt.length === 0 && <Empty text="No maintenance records yet." />}</div></Card>
        )}
        {tab === "trips" && (
          <Card flush><div className="tw"><table><thead><tr><th>Date</th><th>Route</th><th className="r">Distance</th><th className="r">Fuel</th><th>Duration</th></tr></thead><tbody>
            {vr.map((t) => <tr key={t.id}><td>{fmtDate(t.date)}</td><td>{t.from || "-"} to {t.to || "-"}</td><td className="r">{t.distance} km</td><td className="r">{t.fuel} L</td><td>{t.duration}</td></tr>)}
          </tbody></table>{vr.length === 0 && <Empty text="No trips recorded yet." />}</div></Card>
        )}
      </div>
    </>
  );
}
