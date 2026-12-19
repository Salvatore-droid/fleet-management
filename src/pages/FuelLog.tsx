import { useState, type FormEvent } from "react";
import { Download, Paperclip, Plus } from "lucide-react";
import { api, fileUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useSubmit } from "../hooks";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Status } from "../components/ui";
import { cur, downloadCsv, fmtDate, isoToday, kes } from "../utils";
import type { FuelEntry, FuelSource } from "../types";

export default function FuelLog() {
  const { fuel, vehicles, cards, refresh } = useData();
  const { can } = useAuth();
  const write = can("fuel", "w");
  const { run, busy, error, reset } = useSubmit();
  const [q, setQ] = useState(""); const [src, setSrc] = useState("All"); const [st, setSt] = useState("All");
  const [show, setShow] = useState(false);
  const [review, setReview] = useState<FuelEntry | null>(null);
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const blank = { vehicle: vehicles[0]?.id ?? "", litres: "", cost: "", station: "", odo: "", date: isoToday(), source: "Manual" as FuelSource, card: "" };
  const [f, setF] = useState(blank);

  const list = fuel.filter((x) => (src === "All" || x.source === src) && (st === "All" || x.status === st) && `${x.vehicle} ${x.driver} ${x.station}`.toLowerCase().includes(q.toLowerCase()));
  const vehicleVal = f.vehicle || vehicles[0]?.id || "";
  const vehCards = cards.filter((c) => c.vehicle === vehicleVal);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      const fields: Record<string, string> = { vehicle: vehicleVal, litres: f.litres, cost: f.cost, station: f.station, odo: f.odo, date: f.date, source: f.source };
      if (f.source === "Fuel card" && f.card) fields.card = f.card;
      if (receipt) {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        fd.append("receipt", receipt);
        await api("/fuel/entries/", { method: "POST", body: fd });
      } else await api("/fuel/entries/", { method: "POST", body: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, ["litres", "cost", "odo"].includes(k) ? +v : v])) });
      await refresh("fuel", "alerts", "vehicles");
    }, "Fuel purchase recorded");
    if (ok) { setShow(false); setF({ ...blank, vehicle: vehicleVal }); setReceipt(null); }
  };
  const markReviewed = async () => {
    if (!review) return;
    if (await run(async () => { await api(`/fuel/entries/${review.id}/review/`, { method: "POST", body: { note } }); await refresh("fuel"); }, "Purchase marked as reviewed")) { setReview(null); setNote(""); }
  };

  return (
    <>
      <PageHeader title="Fuel log" description="Every fuel purchase, checked automatically against tank capacity, efficiency, card use and sensor data."
        actions={<>
          <Button onClick={() => downloadCsv("fuel-log.csv", ["Date", "Vehicle", "Driver", "Station", "Source", "Litres", `Cost (${cur()})`, "Status"], list.map((x) => [x.date, x.vehicle, x.driver, x.station, x.source, x.litres, x.cost, x.status]))}><Download size={16} />Export CSV</Button>
          {write && <Button variant="primary" onClick={() => { reset(); setShow(true); }}><Plus size={16} />Add purchase</Button>}</>} />
      <Card flush>
        <div className="filters">
          <input className="input" placeholder="Search vehicle, driver or station" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <select className="select" value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Source">{["All", "Manual", "Fuel card", "Sensor"].map((s) => <option key={s} value={s}>{s === "All" ? "All sources" : s}</option>)}</select>
          <select className="select" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Status">{["All", "Verified", "Flagged", "Reviewed"].map((s) => <option key={s} value={s}>{s === "All" ? "All statuses" : s}</option>)}</select>
        </div>
        <div className="tw"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Station</th><th>Source</th><th className="r">Litres</th><th className="r">Cost</th><th className="r">km/L</th><th>Status</th><th /></tr></thead><tbody>
          {list.map((x) => (
            <tr key={x.id}><td>{fmtDate(x.date)}</td><td><b>{x.vehicle}</b></td><td>{x.driver}</td>
              <td style={{ whiteSpace: "normal", minWidth: 200 }}>{x.station}{x.reason && <span className="sub">{x.reason}</span>}{x.reviewNote && <span className="sub">Review note: {x.reviewNote}</span>}</td>
              <td>{x.source}{x.receipt && <> <a href={fileUrl(x.receipt)!} target="_blank" rel="noreferrer" aria-label="Open receipt"><Paperclip size={13} /></a></>}</td>
              <td className="r">{x.litres}</td><td className="r">{kes(x.cost)}</td><td className="r">{x.kml ?? "-"}</td><td><Status value={x.status} /></td>
              <td className="r">{write && x.status === "Flagged" && <Button size="sm" onClick={() => { setReview(x); setNote(""); reset(); }}>Review</Button>}</td></tr>
          ))}
        </tbody></table>{list.length === 0 && <Empty text={fuel.length ? "No purchases match your filters." : "No fuel purchases recorded yet."} />}</div>
      </Card>

      {show && (
        <Drawer title="Record fuel purchase" subtitle="Purchases are checked automatically and flagged if something looks wrong" onClose={() => setShow(false)}
          footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("fform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save purchase"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="fform" onSubmit={save}>
            <Field label="Vehicle"><select className="select" value={vehicleVal} onChange={(e) => setF({ ...f, vehicle: e.target.value, card: "" })}>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.make} {v.model}</option>)}</select></Field>
            <div className="row2">
              <Field label="Date"><input className="input" type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label="Paid with"><select className="select" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as FuelSource })}><option value="Manual">Cash or other</option><option value="Fuel card">Fuel card</option></select></Field>
              <Field label="Litres"><input className="input" type="number" min="0.1" step="0.1" required value={f.litres} onChange={(e) => setF({ ...f, litres: e.target.value })} /></Field>
              <Field label={`Total cost (${cur()})`}><input className="input" type="number" min="0" required value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
            </div>
            {f.source === "Fuel card" && <Field label="Fuel card"><select className="select" value={f.card} onChange={(e) => setF({ ...f, card: e.target.value })}><option value="">Select card</option>{(vehCards.length ? vehCards : cards).map((c) => <option key={c.id} value={c.id}>{c.provider} ••••{c.last4}</option>)}</select></Field>}
            <Field label="Station"><input className="input" value={f.station} onChange={(e) => setF({ ...f, station: e.target.value })} placeholder="e.g. Shell Nakuru" /></Field>
            <Field label="Odometer reading (km)" hint="Used to calculate efficiency."><input className="input" type="number" min="0" required value={f.odo} onChange={(e) => setF({ ...f, odo: e.target.value })} /></Field>
            <Field label="Receipt (optional)" hint="PDF or image, up to 10 MB."><input className="input" type="file" accept=".pdf,image/*" style={{ height: "auto", padding: 10 }} onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} /></Field>
          </form>
        </Drawer>
      )}
      {review && (
        <Drawer title="Review flagged purchase" subtitle={`${review.vehicle} · ${fmtDate(review.date)} · ${review.litres} L`} onClose={() => setReview(null)}
          footer={<><Button onClick={() => setReview(null)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={markReviewed}>Mark as reviewed</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <p style={{ marginBottom: 16 }}>{review.reason || "This purchase was flagged for review."}</p>
          <Field label="Outcome of your review" hint="Saved with the purchase and in the activity log."><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Confirmed with driver; second vehicle was refuelled" /></Field>
        </Drawer>
      )}
    </>
  );
}
