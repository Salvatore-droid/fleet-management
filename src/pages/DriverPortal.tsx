import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi, useSubmit } from "../hooks";
import { Card, ErrorNote, Loading, PageHeader, Progress } from "../components/ui";
import { cur, fmtDate, isoToday } from "../utils";
import type { AlcoholTest, Portal } from "../types";
import { useQueryClient } from "@tanstack/react-query";

const CHECKS = ["Tyres in good condition", "Lights and indicators working", "Brakes responsive", "Oil and coolant levels", "No visible damage", "Documents on board"];

export default function DriverPortal() {
  const { user } = useAuth();
  const { drivers } = useData();
  const qc = useQueryClient();
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const isDriver = user?.role === "Driver";
  const [preview, setPreview] = useState("");
  const portal = useApi<Portal>(["portal", preview], "/portal/", { query: { driver: isDriver ? undefined : preview || drivers[0]?.id } , enabled: isDriver || !!(preview || drivers.length) });
  const lastTest = useApi<AlcoholTest[]>(["alcohol-mine"], "/alcohol/tests/", { enabled: isDriver, query: { limit: 1 } });
  const [tab, setTab] = useState<"fuel" | "check" | "me">("fuel");
  const [fv, setFv] = useState({ litres: "", cost: "", odo: "", station: "" });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  if (portal.isLoading) return <Loading />;
  const p = portal.data;
  const v = p?.vehicle;

  const submitFuel = async (e: FormEvent) => {
    e.preventDefault();
    if (!v) return;
    const ok = await run(async () => {
      const fields = { vehicle: v.id, litres: fv.litres, cost: fv.cost, odo: fv.odo || String(v.odo), station: fv.station, date: isoToday(), source: "Manual" };
      if (receipt) { const fd = new FormData(); Object.entries(fields).forEach(([k, x]) => fd.append(k, x)); fd.append("receipt", receipt); await api("/fuel/entries/", { method: "POST", body: fd }); }
      else await api("/fuel/entries/", { method: "POST", body: { ...fields, litres: +fv.litres, cost: +fv.cost, odo: +(fv.odo || v.odo) } });
    }, "Fuel purchase submitted");
    if (ok) { setFv({ litres: "", cost: "", odo: "", station: "" }); setReceipt(null); }
  };
  const submitCheck = () => act(async () => {
    await api("/daily-checks/", { method: "POST", body: { vehicle: v!.id, items: CHECKS.map((label) => ({ label, ok: true })) } });
    setTicked([]); await qc.invalidateQueries({ queryKey: ["portal"] });
  }, "Daily check submitted");

  return (
    <>
      <PageHeader title="Driver portal" description={isDriver ? "Record fuel purchases and complete your daily vehicle check." : "A preview of what drivers see on their phones. Submissions are real and appear in the fuel log."}
        actions={!isDriver && <select className="select" style={{ width: 220 }} value={preview || String(drivers[0]?.id ?? "")} onChange={(e) => setPreview(e.target.value)} aria-label="Preview as driver">{drivers.map((d) => <option key={d.id} value={d.id}>Preview as {d.name}</option>)}</select>} />
      <div className="grid c2" style={{ alignItems: "start" }}>
        <Card title={isDriver ? "My phone view" : "Phone preview"}>
          {!p?.driver || !v ? <p className="sub">{isDriver ? "Your account is not linked to a driver profile with an assigned vehicle yet. Ask your manager." : "This driver has no assigned vehicle."}</p> : (
            <div className="phone">
              <div className="ph-top"><small style={{ color: "#aebbd0" }}>Signed in as</small><div style={{ fontWeight: 650, fontSize: 17 }}>{p.driver.name}</div><small style={{ color: "#aebbd0" }}>{v.id} · {v.make} {v.model}</small></div>
              <div className="ph-body">
                {tab === "fuel" && (
                  <form onSubmit={submitFuel}>
                    <h3 style={{ fontSize: 15, marginBottom: 12 }}>Record fuel purchase</h3>
                    {error && <ErrorNote>{error}</ErrorNote>}
                    <label className="field"><span>Litres</span><input className="input" type="number" min="0.1" step="0.1" required value={fv.litres} onChange={(e) => { setFv({ ...fv, litres: e.target.value }); reset(); }} /></label>
                    <label className="field"><span>Total cost ({cur()})</span><input className="input" type="number" min="0" required value={fv.cost} onChange={(e) => setFv({ ...fv, cost: e.target.value })} /></label>
                    <label className="field"><span>Odometer (km)</span><input className="input" type="number" required placeholder={String(v.odo)} value={fv.odo} onChange={(e) => setFv({ ...fv, odo: e.target.value })} /></label>
                    <label className="field"><span>Station</span><input className="input" value={fv.station} onChange={(e) => setFv({ ...fv, station: e.target.value })} /></label>
                    <label className="field"><span>Receipt photo</span><input className="input" type="file" accept="image/*,.pdf" style={{ height: "auto", padding: 8 }} onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} /></label>
                    <button className="btn primary" style={{ width: "100%", justifyContent: "center", height: 42 }} type="submit" disabled={busy}>{busy ? "Submitting..." : "Submit"}</button>
                  </form>
                )}
                {tab === "check" && (
                  <div>
                    <h3 style={{ fontSize: 15, marginBottom: 4 }}>Daily vehicle check</h3>
                    {p.checkedToday ? <p className="sub" style={{ marginTop: 8 }}>Today’s check has been submitted. Thank you.</p> : <>
                      <p className="sub" style={{ marginBottom: 8 }}>Confirm each item before starting your trip.</p>
                      {CHECKS.map((c) => <label key={c} className="check"><input type="checkbox" checked={ticked.includes(c)} onChange={() => setTicked((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c]))} />{c}</label>)}
                      <button className="btn primary" disabled={ticked.length < CHECKS.length} style={{ width: "100%", justifyContent: "center", height: 42, marginTop: 16 }} onClick={submitCheck}>Submit check</button></>}
                  </div>
                )}
                {tab === "me" && (
                  <div>
                    <h3 style={{ fontSize: 15, marginBottom: 12 }}>My vehicle and score</h3>
                    <dl className="dl" style={{ gridTemplateColumns: "110px 1fr", marginBottom: 18 }}><dt>Vehicle</dt><dd>{v.id}</dd><dt>Fuel level</dt><dd>{v.lastSeen ? `${Math.round(v.fuelPct)}%` : "No sensor"}</dd><dt>Next service</dt><dd>{fmtDate(v.nextService)}</dd>{isDriver && <><dt>Last alcohol test</dt><dd>{lastTest.data?.[0] ? `${lastTest.data[0].result} · ${fmtDate(lastTest.data[0].testedAt)}` : "None yet"}</dd></>}</dl>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><span>Safety score</span><b>{p.score}/100</b></div><Progress value={p.score} />
                  </div>
                )}
              </div>
              <div className="ph-nav">{([["fuel", "Fuel"], ["check", "Daily check"], ["me", "My vehicle"]] as const).map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
            </div>
          )}
        </Card>
        <Card title="What drivers can do">
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10 }}>
            <li>Record fuel purchases with a receipt photo. Each purchase is checked automatically.</li><li>Complete a short daily vehicle check before each trip.</li>
            <li>See their assigned vehicle, fuel level and next service.</li><li>View their own safety score. Drivers cannot see other drivers, fleet costs or reports.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
