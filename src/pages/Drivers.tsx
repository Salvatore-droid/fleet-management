import { useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Progress } from "../components/ui";
import { daysUntil, expiryLabel, fmtDate, toneFor } from "../utils";
import type { Driver } from "../types";

const blank = { name: "", phone: "", licence: "", licenceExpiry: "", badge: "", assignVehicle: "" };

export default function Drivers() {
  const { drivers, vehicles, refresh } = useData();
  const { can } = useAuth();
  const write = can("drivers", "w");
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [sel, setSel] = useState<Driver | null>(null);
  const [form, setForm] = useState<{ id?: number } | null>(null);
  const [f, setF] = useState(blank);
  const avg = drivers.length ? Math.round(drivers.reduce((a, d) => a + d.score, 0) / drivers.length) : 0;

  const openForm = (d?: Driver) => {
    setSel(null); reset(); setForm({ id: d?.id });
    setF(d ? { name: d.name, phone: d.phone, licence: d.licence, licenceExpiry: d.licenceExpiry ?? "", badge: d.badge ?? "", assignVehicle: d.vehicle === "Unassigned" ? "" : d.vehicle } : blank);
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body = { name: f.name, phone: f.phone, licence: f.licence, licenceExpiry: f.licenceExpiry || null, badge: f.badge, assignVehicle: f.assignVehicle || "Unassigned" };
    const ok = await run(async () => {
      await api(form?.id ? `/drivers/${form.id}/` : "/drivers/", { method: form?.id ? "PATCH" : "POST", body });
      await refresh("drivers", "vehicles");
    }, form?.id ? "Driver updated" : `Driver ${f.name} added`);
    if (ok) setForm(null);
  };
  const remove = async (d: Driver) => {
    if (!window.confirm(`Remove ${d.name}? Their history is kept.`)) return;
    if (await act(async () => { await api(`/drivers/${d.id}/`, { method: "DELETE" }); await refresh("drivers", "vehicles"); }, "Driver removed")) setSel(null);
  };

  return (
    <>
      <PageHeader title="Drivers" description={`${drivers.length} drivers${drivers.length ? ` · fleet average safety score ${avg}/100` : ""}`} actions={write ? <Button variant="primary" onClick={() => openForm()}><Plus size={16} />Add driver</Button> : undefined} />
      <Card flush><div className="tw"><table>
        <thead><tr><th>Driver</th><th>Vehicle</th><th>Licence expiry</th><th style={{ width: 220 }}>Safety score</th><th className="r">Trips (30 days)</th><th className="r" title="Only confirmed cases count; cleared, dismissed and unconfirmed ones never do">Confirmed fuel cases</th></tr></thead>
        <tbody>
          {drivers.map((d) => (
            <tr key={d.id} className="link" onClick={() => setSel(d)}>
              <td><b>{d.name}</b><span className="sub">{d.phone}</span></td><td>{d.vehicle}</td>
              <td>{fmtDate(d.licenceExpiry)} {d.licenceExpiry && <Badge tone={toneFor(expiryLabel(d.licenceExpiry))}>{expiryLabel(d.licenceExpiry)}</Badge>}</td>
              <td><div style={{ display: "flex", gap: 10, alignItems: "center" }}><Progress value={d.score} tone={d.score < 70 ? "bad" : d.score < 80 ? "warn" : undefined} /><b>{d.score}</b></div></td>
              <td className="r">{d.trips30d}</td><td className="r">{d.fuelCases}</td>
            </tr>
          ))}
        </tbody></table>{drivers.length === 0 && <Empty text="No drivers yet." />}</div></Card>

      {sel && (
        <Drawer title={sel.name} subtitle={`Driver profile · ${sel.vehicle}`} onClose={() => setSel(null)}
          footer={<>{write && <Button variant="danger" onClick={() => remove(sel)}>Remove</Button>}{write && <Button onClick={() => openForm(sel)}><Pencil size={15} />Edit</Button>}<Button onClick={() => setSel(null)}>Close</Button></>}>
          <dl className="dl">
            <dt>Phone</dt><dd>{sel.phone || "-"}</dd><dt>Licence number</dt><dd>{sel.licence || "-"}</dd>
            <dt>Licence expiry</dt><dd>{sel.licenceExpiry ? `${fmtDate(sel.licenceExpiry)} (${daysUntil(sel.licenceExpiry)} days)` : "-"}</dd>
            <dt>Assigned vehicle</dt><dd>{sel.vehicle}</dd><dt>Safety score</dt><dd>{sel.score} / 100</dd><dt>Trips, last 30 days</dt><dd>{sel.trips30d}</dd><dt>Confirmed fuel cases</dt><dd>{sel.fuelCases} <span className="sub">Only confirmed cases count</span></dd>
          </dl>
          <h3 style={{ fontSize: 14, margin: "24px 0 8px" }}>How the score works</h3>
          <p className="sub">Every driver starts at 100. Two points are deducted for each harsh braking event, one for each speeding event, and one for every 30 minutes of idling, over the last 30 days. Events come from vehicle trackers.</p>
        </Drawer>
      )}
      {form && (
        <Drawer title={form.id ? "Edit driver" : "Add driver"} onClose={() => setForm(null)} footer={<><Button onClick={() => setForm(null)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("dform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save driver"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="dform" onSubmit={save}>
            <Field label="Full name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Phone number"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <div className="row2">
              <Field label="Licence number"><input className="input" value={f.licence} onChange={(e) => setF({ ...f, licence: e.target.value })} /></Field>
              <Field label="Licence expiry"><input className="input" type="date" value={f.licenceExpiry} onChange={(e) => setF({ ...f, licenceExpiry: e.target.value })} /></Field>
            </div>
            <Field label="Badge or PIN" hint="Optional. The RFID card, iButton or PIN this driver uses on in-vehicle devices such as alcohol testers."><input className="input" value={f.badge} onChange={(e) => setF({ ...f, badge: e.target.value })} /></Field>
            <Field label="Assigned vehicle"><select className="select" value={f.assignVehicle} onChange={(e) => setF({ ...f, assignVehicle: e.target.value })}><option value="">Unassigned</option>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}
