import { useState, type FormEvent } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader } from "../components/ui";
import FleetMap from "../components/FleetMap";
import { searchPlaces, type Place } from "../geo";
import type { Area, AreaType } from "../types";

const blank = { name: "", type: "Depot" as AreaType, radius: "300", alerts: "Entry and exit", lat: "", lng: "" };
const valid = (v: string, lim: number) => v !== "" && Math.abs(+v) <= lim && !Number.isNaN(+v);

export default function Areas() {
  const { areas, vehicles, refresh } = useData();
  const { can } = useAuth();
  const write = can("areas", "w");
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [show, setShow] = useState(false);
  const [f, setF] = useState(blank);
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");
  const tone = (t: Area["type"]) => (t === "Restricted" ? "danger" : t === "Fuel station" ? "info" : "neutral");

  const point = valid(f.lat, 90) && valid(f.lng, 180) ? { lat: +f.lat, lng: +f.lng } : null;
  const setPoint = (lat: number, lng: number) => setF((x) => ({ ...x, lat: lat.toFixed(6), lng: lng.toFixed(6) }));
  const openForm = () => { reset(); setResults(null); setQuery(""); setSearchErr(""); setF({ ...blank, lat: picked ? picked.lat.toFixed(6) : "", lng: picked ? picked.lng.toFixed(6) : "" }); setShow(true); };
  const find = async () => {
    if (!query.trim()) return;
    setSearching(true); setSearchErr(""); setResults(null);
    try { const r = await searchPlaces(query.trim()); setResults(r); if (!r.length) setSearchErr("No places found. Try a more specific name."); }
    catch { setSearchErr("Place search is unavailable right now. Click the map or type the coordinates instead."); }
    finally { setSearching(false); }
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!point) return;
    const ok = await run(async () => { await api("/areas/", { method: "POST", body: { name: f.name, type: f.type, radius: +f.radius, alerts: f.alerts, lat: point.lat, lng: point.lng } }); await refresh("areas"); }, `Area “${f.name}” added`);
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
        <Card flush title="Map" description={write ? "Click the map to mark a spot, then press Add area." : "Hover an area for details."}>
          <FleetMap vehicles={vehicles} areas={areas} picked={picked} onPick={write ? (lat, lng) => setPicked({ lat, lng }) : undefined} height={420} />
        </Card>
      </div>
      {show && (
        <Drawer wide title="Add approved area" subtitle="Search for a place or click the map to set the exact spot" onClose={() => setShow(false)}
          footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy || !point} onClick={() => (document.getElementById("aform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save area"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="aform" onSubmit={save}>
            <Field label="Find a place">
              <div style={{ display: "flex", gap: 8 }}>
                <input className="input" value={query} placeholder="e.g. Shell Nakuru, Gilgil, Mombasa Road" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void find(); } }} />
                <Button type="button" disabled={searching} onClick={find}><Search size={15} />{searching ? "Searching..." : "Search"}</Button>
              </div>
            </Field>
            {searchErr && <p className="sub" style={{ margin: "-8px 0 14px" }}>{searchErr}</p>}
            {results && results.length > 0 && <div className="results">{results.map((r) => <button type="button" key={`${r.lat},${r.lng}`} onClick={() => { setPoint(r.lat, r.lng); setResults(null); if (!f.name) setF((x) => ({ ...x, name: r.name.split(",")[0], lat: r.lat.toFixed(6), lng: r.lng.toFixed(6) })); }}>{r.name}</button>)}</div>}
            <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
              <FleetMap areas={areas} picked={point} pickedRadius={+f.radius || undefined} onPick={setPoint} height={260} fitVehicles={false} />
            </div>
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
