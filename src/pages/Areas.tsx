import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader } from "../components/ui";
import FleetMap from "../components/FleetMap";
import type { Area, AreaType } from "../types";

const blank = { name: "", type: "Depot" as AreaType, radius: "300", alerts: "Entry and exit", lat: "", lng: "" };

export default function Areas() {
  const { areas, vehicles, refresh } = useData();
  const { can } = useAuth();
  const write = can("areas", "w");
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [show, setShow] = useState(false);
  const [f, setF] = useState(blank);
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);
  const tone = (t: Area["type"]) => (t === "Restricted" ? "danger" : t === "Fuel station" ? "info" : "neutral");

  const openForm = () => { reset(); setF({ ...blank, lat: picked ? picked.lat.toFixed(6) : "", lng: picked ? picked.lng.toFixed(6) : "" }); setShow(true); };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => { await api("/areas/", { method: "POST", body: { name: f.name, type: f.type, radius: +f.radius, alerts: f.alerts, lat: +f.lat, lng: +f.lng } }); await refresh("areas"); }, `Area “${f.name}” added`);
    if (ok) { setShow(false); setPicked(null); }
  };
  const remove = async (a: Area) => { if (window.confirm(`Delete “${a.name}”?`)) await act(async () => { await api(`/areas/${a.id}/`, { method: "DELETE" }); await refresh("areas"); }, "Area deleted"); };

  return (
    <>
      <PageHeader title="Approved areas" description="Depots, approved fuel stations and restricted zones. Alerts are raised when vehicles enter, leave or buy fuel outside them."
        actions={write ? <Button variant="primary" onClick={openForm}><Plus size={16} />Add area</Button> : undefined} />
      <div className="grid c21">
        <Card flush><div className="tw"><table><thead><tr><th>Name</th><th>Type</th><th className="r">Radius</th><th>Alert rule</th>{write && <th />}</tr></thead><tbody>
          {areas.map((a) => <tr key={a.id}><td><b>{a.name}</b></td><td><Badge tone={tone(a.type)}>{a.type}</Badge></td><td className="r">{a.radius.toLocaleString()} m</td><td>{a.alerts}</td>
            {write && <td className="r"><Button size="sm" variant="ghost" aria-label={`Delete ${a.name}`} onClick={() => remove(a)}><Trash2 size={15} /></Button></td>}</tr>)}
        </tbody></table>{areas.length === 0 && <Empty text="No approved areas yet." />}</div></Card>
        <Card flush title="Map" description={write ? "Click the map to choose a location, then press Add area." : undefined}>
          <div style={{ height: 380 }}><FleetMap vehicles={vehicles} areas={areas} picked={picked} onPick={write ? (lat, lng) => setPicked({ lat, lng }) : undefined} /></div>
        </Card>
      </div>
      {show && (
        <Drawer title="Add approved area" onClose={() => setShow(false)} footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("aform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save area"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="aform" onSubmit={save}>
            <Field label="Name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <div className="row2">
              <Field label="Type"><select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as AreaType })}>{["Depot", "Fuel station", "Restricted"].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Radius (metres)"><input className="input" type="number" min="20" required value={f.radius} onChange={(e) => setF({ ...f, radius: e.target.value })} /></Field>
              <Field label="Latitude"><input className="input" type="number" step="any" required value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Field>
              <Field label="Longitude"><input className="input" type="number" step="any" required value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Field>
            </div>
            <Field label="Alert rule" hint="Choose when the system should raise an alert for this area."><select className="select" value={f.alerts} onChange={(e) => setF({ ...f, alerts: e.target.value })}>
              {["Entry and exit", "Alert on entry", "Alert on exit", "Approved for fuel purchases"].map((t) => <option key={t}>{t}</option>)}</select></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}
