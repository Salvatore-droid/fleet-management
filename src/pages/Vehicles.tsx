import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useSubmit } from "../hooks";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Progress, Status } from "../components/ui";
import { fmtDate, num } from "../utils";
import type { Vehicle } from "../types";

const blank = { id: "", make: "", model: "", type: "Truck" as Vehicle["type"], year: String(new Date().getFullYear()), tank: "", odo: "", driverId: "" };

export default function Vehicles() {
  const { vehicles, drivers, refresh } = useData();
  const { can } = useAuth();
  const nav = useNavigate();
  const { run, busy, error, reset } = useSubmit();
  const [q, setQ] = useState(""); const [status, setStatus] = useState("All"); const [type, setType] = useState("All");
  const [show, setShow] = useState(false);
  const [f, setF] = useState(blank);

  const list = vehicles.filter((v) =>
    (status === "All" || v.status === status) && (type === "All" || v.type === type) &&
    `${v.id} ${v.make} ${v.model} ${v.driver}`.toLowerCase().includes(q.toLowerCase()));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await api("/vehicles/", { method: "POST", body: { id: f.id, make: f.make, model: f.model, type: f.type, year: +f.year, tank: +f.tank, odo: +f.odo, driverId: f.driverId ? +f.driverId : null } });
      await refresh("vehicles", "drivers");
    }, `Vehicle ${f.id.toUpperCase()} added`);
    if (ok) { setShow(false); setF(blank); }
  };
  const close = () => { setShow(false); reset(); };

  return (
    <>
      <PageHeader title="Vehicles" description={`${vehicles.length} vehicles registered`} actions={can("vehicles", "w") ? <Button variant="primary" onClick={() => setShow(true)}><Plus size={16} />Add vehicle</Button> : undefined} />
      <Card flush>
        <div className="filters">
          <input className="input" placeholder="Search by plate, model or driver" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search vehicles" />
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">{["All", "Moving", "Idle", "Parked", "Offline"].map((s) => <option key={s} value={s}>{s === "All" ? "All statuses" : s}</option>)}</select>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">{["All", "Truck", "Pickup", "Van"].map((s) => <option key={s} value={s}>{s === "All" ? "All types" : s}</option>)}</select>
        </div>
        <div className="tw"><table>
          <thead><tr><th>Vehicle</th><th>Driver</th><th>Status</th><th>Fuel level</th><th className="r">Efficiency</th><th className="r">Odometer</th><th>Next service</th></tr></thead>
          <tbody>
            {list.map((v) => (
              <tr key={v.id} className="link" onClick={() => nav(`/vehicles/${encodeURIComponent(v.id)}`)}>
                <td><Link to={`/vehicles/${encodeURIComponent(v.id)}`} onClick={(e) => e.stopPropagation()}><b>{v.id}</b></Link><span className="sub">{v.make} {v.model} · {v.type}</span></td>
                <td>{v.driver}</td><td><Status value={v.status} /></td>
                <td style={{ minWidth: 150 }}><Progress value={v.fuelPct} tone={v.fuelPct < 25 ? "bad" : undefined} /><span className="sub">{v.lastSeen ? `${Math.round(v.fuelPct)}% of ${v.tank} L` : `Tank ${v.tank} L, no sensor data`}</span></td>
                <td className="r">{v.kml ? `${v.kml} km/L` : "-"}</td><td className="r">{num(v.odo)} km</td><td>{fmtDate(v.nextService)}</td>
              </tr>
            ))}
          </tbody></table>{list.length === 0 && <Empty text={vehicles.length ? "No vehicles match your search or filters." : "No vehicles yet. Add your first vehicle to get started."} />}</div>
      </Card>
      {show && (
        <Drawer title="Add vehicle" subtitle="Register a new vehicle in the fleet" onClose={close}
          footer={<><Button onClick={close}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("vform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save vehicle"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="vform" onSubmit={save}>
            <Field label="Plate number"><input className="input" required value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} placeholder="e.g. KDA 123A" /></Field>
            <div className="row2">
              <Field label="Make"><input className="input" required value={f.make} onChange={(e) => setF({ ...f, make: e.target.value })} /></Field>
              <Field label="Model"><input className="input" required value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /></Field>
              <Field label="Type"><select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Vehicle["type"] })}>{["Truck", "Pickup", "Van"].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Year"><input className="input" type="number" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} /></Field>
              <Field label="Tank capacity (litres)"><input className="input" type="number" min="1" required value={f.tank} onChange={(e) => setF({ ...f, tank: e.target.value })} /></Field>
              <Field label="Odometer (km)"><input className="input" type="number" min="0" required value={f.odo} onChange={(e) => setF({ ...f, odo: e.target.value })} /></Field>
            </div>
            <Field label="Assigned driver"><select className="select" value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })}><option value="">Unassigned</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}
