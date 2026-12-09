import { useState, type FormEvent } from "react";
import { Plus, Upload } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useSubmit } from "../hooks";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Progress, Stat, Status } from "../components/ui";
import { cur, kes } from "../utils";

interface ImportResult { imported: number; skipped: number; errors: { row: number; message: string }[] }
const PROVIDERS = ["Total Energies", "Shell Fleet", "Rubis", "Other (CSV)"];

export default function FuelCards() {
  const { cards, vehicles, refresh } = useData();
  const { can } = useAuth();
  const write = can("cards", "w");
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [drawer, setDrawer] = useState<"add" | "import" | null>(null);
  const [f, setF] = useState({ last4: "", provider: PROVIDERS[0], vehicle: "", limit: "" });
  const [file, setFile] = useState<File | null>(null);
  const [provider, setProvider] = useState(PROVIDERS[0]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const spent = cards.reduce((a, c) => a + c.spent, 0), limit = cards.reduce((a, c) => a + c.limit, 0);
  const open = (d: "add" | "import") => { reset(); setResult(null); setDrawer(d); };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(async () => { await api("/fuel/cards/", { method: "POST", body: { last4: f.last4, provider: f.provider, vehicle: f.vehicle || null, limit: +f.limit || 0 } }); await refresh("cards"); }, "Fuel card added")) { setDrawer(null); setF({ ...f, last4: "", limit: "" }); }
  };
  const doImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    await run(async () => {
      const fd = new FormData(); fd.append("file", file); fd.append("provider", provider);
      setResult(await api<ImportResult>("/fuel/cards/import/", { method: "POST", body: fd }));
      await refresh("cards", "fuel", "alerts");
    });
  };
  const toggle = (id: number, status: string) => act(async () => { await api(`/fuel/cards/${id}/`, { method: "PATCH", body: { status: status === "Active" ? "Suspended" : "Active" } }); await refresh("cards"); }, "Card updated");

  return (
    <>
      <PageHeader title="Fuel cards" description="Monthly spending against limits. Card transactions are matched to vehicles and checked by the detection rules."
        actions={write ? <><Button onClick={() => open("add")}><Plus size={16} />Add card</Button><Button variant="primary" onClick={() => open("import")}><Upload size={16} />Import transactions</Button></> : undefined} />
      <div className="grid c3">
        <Stat label="Active cards" value={String(cards.filter((c) => c.status === "Active").length)} hint={`${cards.length} cards in total`} />
        <Stat label="Spent this month" value={kes(spent)} /><Stat label="Total monthly limit" value={kes(limit)} hint={limit ? `${Math.round((spent / limit) * 100)}% used` : undefined} />
      </div>
      <Card className="mt" flush><div className="tw"><table><thead><tr><th>Card</th><th>Provider</th><th>Assigned vehicle</th><th style={{ width: 260 }}>Spending against limit</th><th>Status</th>{write && <th />}</tr></thead><tbody>
        {cards.map((c) => { const p = c.limit ? Math.round((c.spent / c.limit) * 100) : 0; return (
          <tr key={c.id}><td><b>•••• {c.last4}</b></td><td>{c.provider}</td><td>{c.vehicle ?? "Unassigned"}</td>
            <td><Progress value={p} tone={p > 90 ? "bad" : p > 75 ? "warn" : undefined} /><span className="sub">{kes(c.spent)} of {kes(c.limit)} ({p}%)</span></td><td><Status value={c.status} /></td>
            {write && <td className="r"><Button size="sm" onClick={() => toggle(c.id, c.status)}>{c.status === "Active" ? "Suspend" : "Activate"}</Button></td>}</tr>); })}
      </tbody></table>{cards.length === 0 && <Empty text="No fuel cards yet." />}</div></Card>

      {drawer === "add" && (
        <Drawer title="Add fuel card" onClose={() => setDrawer(null)} footer={<><Button onClick={() => setDrawer(null)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("cardform") as HTMLFormElement).requestSubmit()}>Save card</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="cardform" onSubmit={add}>
            <div className="row2">
              <Field label="Provider"><select className="select" value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })}>{PROVIDERS.slice(0, 3).map((p) => <option key={p}>{p}</option>)}</select></Field>
              <Field label="Last 4 digits"><input className="input" required maxLength={4} pattern="\d{4}" value={f.last4} onChange={(e) => setF({ ...f, last4: e.target.value })} /></Field>
            </div>
            <Field label="Assigned vehicle"><select className="select" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })}><option value="">Unassigned</option>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></Field>
            <Field label={`Monthly limit (${cur()})`}><input className="input" type="number" min="0" value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} /></Field>
          </form>
        </Drawer>
      )}
      {drawer === "import" && (
        <Drawer title="Import card transactions" subtitle="Upload the statement from your fuel card provider" onClose={() => setDrawer(null)}
          footer={<><Button onClick={() => setDrawer(null)}>Close</Button><Button variant="primary" disabled={busy || !file} onClick={() => (document.getElementById("impform") as HTMLFormElement).requestSubmit()}>{busy ? "Importing..." : "Import"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="impform" onSubmit={doImport}>
            <Field label="Provider"><select className="select" value={provider} onChange={(e) => setProvider(e.target.value)}>{PROVIDERS.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="Statement file (CSV)" hint="Columns: date (YYYY-MM-DD), card (last 4 digits), litres, cost. Optional: station, odometer, lat, lng."><input className="input" type="file" accept=".csv" style={{ height: "auto", padding: 10 }} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
          </form>
          {result && (
            <div style={{ marginTop: 8 }}>
              <p><b>{result.imported}</b> imported, <b>{result.skipped}</b> already existed{result.errors.length ? `, ${result.errors.length} could not be read` : ""}.</p>
              {result.errors.slice(0, 8).map((er) => <p key={er.row} className="sub">Row {er.row}: {er.message}</p>)}
            </div>
          )}
        </Drawer>
      )}
    </>
  );
}
