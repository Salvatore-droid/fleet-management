import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, Plus, ShieldAlert } from "lucide-react";
import { api, fileUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useApi, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, Loading, PageHeader, Stat, Status, Tabs, Toggle } from "../components/ui";
import { AlcoholBars } from "../components/charts";
import { fmtDateTime } from "../utils";
import type { AlcoholPolicy, AlcoholSummary, AlcoholTest } from "../types";
import { useQueryClient } from "@tanstack/react-query";

const BAC = 0.0021; // % BAC per µg/100 ml of breath (2100:1 breath-to-blood ratio)
const UNITS: [string, string][] = [["ug100", "µg per 100 ml of breath"], ["mgl", "mg per litre of breath"], ["bac", "% BAC"], ["permille", "‰ (g/L)"]];
const TYPES = ["Pre-trip", "Random", "Post-incident", "Interlock start", "Retest"];
const reading = (t: AlcoholTest) => (t.reading == null ? "-" : `${t.reading} µg/100 ml`);
const bacText = (t: AlcoholTest) => (t.bac == null ? "" : `≈ ${t.bac.toFixed(3)}% BAC`);

export default function Alcohol() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState<"overview" | "log" | "policy">("overview");
  const tabs = [{ id: "overview" as const, label: "Overview" }, { id: "log" as const, label: "Test log" }, ...(user?.role === "Driver" ? [] : [{ id: "policy" as const, label: "Policy" }])];
  const [recording, setRecording] = useState(false);
  return (
    <>
      <PageHeader title="Alcohol tests" description="Breath tests from alcohol testers and supervisors, with alerts for positive results, refusals and trips that start untested."
        actions={can("alcohol", "w") ? <Button variant="primary" onClick={() => setRecording(true)}><Plus size={16} />Record test</Button> : undefined} />
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === "overview" && <Overview goLog={() => setTab("log")} />}
      {tab === "log" && <Log />}
      {tab === "policy" && <Policy />}
      {recording && <RecordDrawer onClose={() => setRecording(false)} />}
      <p className="sub" style={{ marginTop: 22 }}>Alcohol results are sensitive personal data. Only administrators and fleet managers can see all results; drivers see their own. Records cannot be edited or deleted from the app.</p>
    </>
  );
}

function Overview({ goLog }: { goLog: () => void }) {
  const { data: s, isLoading } = useApi<AlcoholSummary>(["alcohol-summary"], "/alcohol/summary/", { query: { days: 30 }, every: 60_000 });
  const { data: pending = [] } = useApi<AlcoholTest[]>(["alcohol-pending"], "/alcohol/tests/", { query: { needs_review: 1, limit: 5 }, every: 60_000 });
  const [review, setReview] = useState<AlcoholTest | null>(null);
  if (isLoading || !s) return <Loading />;
  return (
    <>
      <div className="grid c4">
        <Stat label="Tests, last 30 days" value={String(s.total)} />
        <Stat label="Pass rate" value={s.passRate == null ? "-" : `${s.passRate}%`} tone={s.passRate == null || s.passRate === 100 ? "ok" : undefined} hint={s.total ? "Share of tests passed" : "No tests yet"} />
        <Stat label="Alcohol detected" value={String(s.fail + s.caution)} tone={s.fail ? "er" : s.caution ? "wa" : "ok"} hint={`${s.fail} failed, ${s.caution} caution`} />
        <Stat label="Refused" value={String(s.refused)} tone={s.refused ? "er" : "ok"} hint={s.needReview ? `${s.needReview} awaiting review` : "Nothing awaiting review"} />
      </div>
      <div className="grid c21 mt">
        <Card title="Tests per day" description="Last 14 days. Red is a caution, a fail or a refusal."><AlcoholBars data={s.series} /></Card>
        <Card title="Awaiting review" flush action={<Button size="sm" variant="ghost" onClick={goLog}>Open log</Button>}>
          <div className="list">
            {pending.map((t) => (
              <div key={t.id}><span className={`sev ${t.result === "Caution" ? "Medium" : "High"}`} /><div className="grow"><b>{t.driver}</b> · <Status value={t.result} /><span className="sub">{fmtDateTime(t.testedAt)} · {t.testType}</span></div>
                <Button size="sm" onClick={() => setReview(t)}>Review</Button></div>
            ))}
          </div>
          {pending.length === 0 && <Empty text="Every flagged test has been reviewed." />}
        </Card>
      </div>
      <Card className="mt" title="By driver" description="Last 30 days, flagged drivers first" flush>
        <div className="tw"><table><thead><tr><th>Driver</th><th className="r">Tests</th><th className="r">Flagged</th><th className="r">Pass rate</th><th>Last test</th></tr></thead><tbody>
          {s.drivers.map((d) => (
            <tr key={d.id}><td><b>{d.name}</b></td><td className="r">{d.tests}</td><td className="r">{d.flagged ? <b style={{ color: "var(--er)" }}>{d.flagged}</b> : 0}</td><td className="r">{d.passRate == null ? "-" : `${d.passRate}%`}</td>
              <td>{d.lastTest ? <>{fmtDateTime(d.lastTest)} {d.lastResult && <Status value={d.lastResult} />}</> : "No tests yet"}</td></tr>
          ))}
        </tbody></table>{s.drivers.length === 0 && <Empty text="No drivers yet." />}</div>
      </Card>
      {review && <ReviewDrawer test={review} onClose={() => setReview(null)} />}
    </>
  );
}

function Log() {
  const { drivers } = useData();
  const { can } = useAuth();
  const [result, setResult] = useState("");
  const [driver, setDriver] = useState("");
  const { data: tests = [], isLoading } = useApi<AlcoholTest[]>(["alcohol-tests", result, driver], "/alcohol/tests/", { query: { result, driver } });
  const [review, setReview] = useState<AlcoholTest | null>(null);
  return (
    <>
      <Card flush>
        <div className="filters">
          <select className="select" value={result} onChange={(e) => setResult(e.target.value)} aria-label="Result">{[["", "All results"], ["Pass", "Pass"], ["Caution", "Caution"], ["Fail", "Fail"], ["Refused", "Refused"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {can("alcohol", "w") && <select className="select" value={driver} onChange={(e) => setDriver(e.target.value)} aria-label="Driver"><option value="">All drivers</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
        </div>
        {isLoading ? <Loading /> : (
          <div className="tw"><table><thead><tr><th>When</th><th>Driver</th><th>Vehicle</th><th>Result</th><th>Reading</th><th>Type</th><th>How identified</th><th>Review</th></tr></thead><tbody>
            {tests.map((t) => (
              <tr key={t.id}><td>{fmtDateTime(t.testedAt)}</td><td><b>{t.driver}</b></td><td>{t.vehicle || "-"}</td>
                <td><Status value={t.result} /> {t.ignitionBlocked && <Badge tone="danger">Ignition blocked</Badge>}</td>
                <td>{reading(t)}<span className="sub">{bacText(t)}</span></td><td>{t.testType}</td>
                <td>{t.identity || "-"}<span className="sub">{t.method}{t.photo && <> · <a href={fileUrl(t.photo)!} target="_blank" rel="noreferrer">photo</a></>}</span></td>
                <td style={{ whiteSpace: "normal", minWidth: 180 }}>{t.needsReview ? (can("alcohol", "w") ? <Button size="sm" onClick={() => setReview(t)}>Review</Button> : <span className="sub">Awaiting review</span>) : t.reviewedAt ? <><span className="sub" style={{ color: "var(--tx)" }}>{t.reviewedBy}</span><span className="sub">{t.reviewNote}</span></> : "-"}</td></tr>
            ))}
          </tbody></table>{tests.length === 0 && <Empty text="No tests match your filters." />}</div>
        )}
      </Card>
      {review && <ReviewDrawer test={review} onClose={() => setReview(null)} />}
    </>
  );
}

function ReviewDrawer({ test, onClose }: { test: AlcoholTest; onClose: () => void }) {
  const qc = useQueryClient();
  const { refresh } = useData();
  const { run, busy, error } = useSubmit();
  const [note, setNote] = useState("");
  const save = async () => {
    if (await run(async () => { await api(`/alcohol/tests/${test.id}/review/`, { method: "POST", body: { note } }); await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("alcohol") }); await refresh("alerts", "audit"); }, "Review saved")) onClose();
  };
  return (
    <Drawer title="Review test" subtitle={`${test.driver} · ${fmtDateTime(test.testedAt)}`} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={busy || !note.trim()} onClick={save}>{busy ? "Saving..." : "Save review"}</Button></>}>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="metrics" style={{ marginBottom: 18 }}>
        <div><span>Result</span><Status value={test.result} /></div><div><span>Reading</span><b>{reading(test)}</b><span>{bacText(test)}</span></div>
        <div><span>Vehicle</span><b>{test.vehicle || "-"}</b></div><div><span>Identified by</span><b>{test.identity || "-"}</b></div>
      </div>
      {test.identity.includes("unverified") && <p className="sub" style={{ marginBottom: 16 }}>This test was not tied to the driver by a badge or PIN, so it was assigned to the vehicle’s driver. Confirm who actually blew into the device.</p>}
      <Field label="Action taken" hint="For example: driver sent home, retest passed after 30 minutes, disciplinary process started. Saved with the test and in the activity log."><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Drawer>
  );
}

function RecordDrawer({ onClose }: { onClose: () => void }) {
  const { drivers, vehicles, refresh } = useData();
  const qc = useQueryClient();
  const { run, busy, error } = useSubmit();
  const [f, setF] = useState({ driverId: "", vehicle: "", testType: "Random", reading: "", unit: "ug100", refused: false, notes: "", testedAt: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const driverId = f.driverId || String(drivers[0]?.id ?? "");
  const eq = f.unit === "ug100" && f.reading !== "" && !Number.isNaN(+f.reading) ? `≈ ${(+f.reading * BAC).toFixed(3)}% BAC` : "";

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      const fields: Record<string, string> = { driver_id: driverId, test_type: f.testType, unit: f.unit, refused: String(f.refused), notes: f.notes };
      if (!f.refused) fields.reading = f.reading;
      if (f.vehicle) fields.vehicle = f.vehicle;
      if (f.testedAt) fields.tested_at = new Date(f.testedAt).toISOString();
      if (photo) { const fd = new FormData(); Object.entries(fields).forEach(([k, v]) => fd.append(k, v)); fd.append("photo", photo); await api("/alcohol/tests/", { method: "POST", body: fd }); }
      else await api("/alcohol/tests/", { method: "POST", body: { driverId: +driverId, testType: f.testType, unit: f.unit, refused: f.refused, notes: f.notes, ...(f.refused ? {} : { reading: +f.reading }), ...(f.vehicle ? { vehicle: f.vehicle } : {}), ...(f.testedAt ? { testedAt: new Date(f.testedAt).toISOString() } : {}) } });
      await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("alcohol") });
      await refresh("alerts", "audit");
    }, "Test recorded");
    if (ok) onClose();
  };
  return (
    <Drawer title="Record alcohol test" subtitle="For tests done by a supervisor, for example with a handheld breathalyser" onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("alcform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save test"}</Button></>}>
      {error && <ErrorNote>{error}</ErrorNote>}
      <form id="alcform" onSubmit={save}>
        <Field label="Driver"><select className="select" value={driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })}>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <div className="row2">
          <Field label="Test type"><select className="select" value={f.testType} onChange={(e) => setF({ ...f, testType: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Vehicle" hint="Defaults to the driver’s vehicle"><select className="select" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })}><option value="">Driver’s vehicle</option>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></Field>
        </div>
        <label className="seg" style={{ gap: 8, marginBottom: 16 }}><input type="checkbox" checked={f.refused} onChange={(e) => setF({ ...f, refused: e.target.checked })} />The driver refused or did not complete the test</label>
        {!f.refused && (
          <div className="row2">
            <Field label="Reading" hint={eq}><input className="input" type="number" min="0" step="any" required value={f.reading} onChange={(e) => setF({ ...f, reading: e.target.value })} /></Field>
            <Field label="Unit"><select className="select" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          </div>
        )}
        <Field label="Time of test" hint="Leave empty for now"><input className="input" type="datetime-local" value={f.testedAt} onChange={(e) => setF({ ...f, testedAt: e.target.value })} /></Field>
        <Field label="Notes (optional)"><input className="input" maxLength={300} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <Field label="Photo of the device display or the driver (optional)" hint="Strengthens the record if the result is disputed."><input className="input" type="file" accept="image/*" style={{ height: "auto", padding: 10 }} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></Field>
      </form>
    </Drawer>
  );
}

function Policy() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const write = can("settings", "w");
  const { data } = useApi<AlcoholPolicy>(["alcohol-policy"], "/alcohol/policy/");
  const { run, busy, error } = useSubmit();
  const [f, setF] = useState<{ warn: string; fail: string; pre: boolean } | null>(null);
  if (!data) return <Loading />;
  const v = f ?? { warn: String(data.warnUg), fail: String(data.failUg), pre: data.requirePretrip };
  const bac = (x: string) => (x !== "" && !Number.isNaN(+x) ? `≈ ${(+x * BAC).toFixed(3)}% BAC` : "");
  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => { await api("/alcohol/policy/", { method: "PUT", body: { warnUg: +v.warn, failUg: +v.fail, requirePretrip: v.pre } }); await qc.invalidateQueries({ queryKey: ["alcohol-policy"] }); setF(null); }, "Alcohol policy saved");
  };
  return (
    <div className="grid c2" style={{ alignItems: "start" }}>
      <Card title="Company policy" description="Readings are in micrograms of alcohol per 100 ml of breath, the unit used in Kenya’s rules.">
        <form onSubmit={save} style={{ maxWidth: 460 }}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="row2">
            <Field label="Caution at or above" hint={bac(v.warn)}><input className="input" type="number" min="0" step="any" disabled={!write} value={v.warn} onChange={(e) => setF({ ...v, warn: e.target.value })} /></Field>
            <Field label="Fail at or above" hint={bac(v.fail)}><input className="input" type="number" min="0" step="any" disabled={!write} value={v.fail} onChange={(e) => setF({ ...v, fail: e.target.value })} /></Field>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "4px 0 18px" }}>
            <Toggle checked={v.pre} disabled={!write} label="Require a pre-trip test" onChange={(x) => setF({ ...v, pre: x })} />
            <span><b>Require a pre-trip test</b><span className="sub">Raise an alert when a trip starts without a passing test in the previous 2 hours.</span></span>
          </div>
          {write ? <Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving..." : "Save policy"}</Button> : <p className="sub">Only administrators can change the policy.</p>}
        </form>
      </Card>
      <div style={{ display: "grid", gap: 18 }}>
        <Card title="Choosing the limits">
          <p style={{ marginBottom: 10 }}>Kenya’s drink-driving rules are reported to set the limit at <b>35 µg per 100 ml of breath</b> for private drivers and <b>zero</b> for commercial, public service and school-transport drivers. Confirm the current position with NTSA or your lawyer.</p>
          <p style={{ marginBottom: 10 }}>Breath sensors cannot reliably tell a true zero from a trace (mouthwash, some foods), so a practical zero-tolerance policy uses a small fail level such as 5 to 10. A low caution level records traces without failing the driver. The defaults are 2 and 10.</p>
          <p className="sub">Company tests do not replace police testing, and a workplace result is not the same kind of evidence. Agree the policy, the consequences and the retest rules with your drivers in writing.</p>
        </Card>
        <Card title="Connect an alcohol tester">
          <p style={{ marginBottom: 12 }}>Alcohol testers send results with a device key, and identify the driver with the badge or PIN saved on the driver’s profile.</p>
          <div className="acts"><Link to="/settings/integrations"><Button size="sm"><ShieldAlert size={14} />Create a device key</Button></Link><Link to="/drivers"><Button size="sm"><ClipboardCheck size={14} />Set driver badges</Button></Link></div>
        </Card>
      </div>
    </div>
  );
}
