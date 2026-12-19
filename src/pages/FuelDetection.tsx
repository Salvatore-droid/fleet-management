import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi } from "../hooks";
import { Card, Empty, PageHeader, Stat, Status, Tabs, Toggle } from "../components/ui";
import { CaseDrawer, CaseTable } from "../components/FuelCases";
import { CustomRulesCard } from "../components/CustomRules";
import { fmtDateTime, ago } from "../utils";
import type { FuelCase, Integrity, Rule } from "../types";

type Tab = "open" | "confirmed" | "cleared" | "dismissed";
const FILTER: Record<Tab, string> = { open: "Verifying,Provisional,Needs review", confirmed: "Confirmed", cleared: "Cleared", dismissed: "Dismissed" };

export default function FuelDetection() {
  const { rules, alerts, refresh } = useData();
  const { can } = useAuth();
  const write = can("rules", "w");
  const act = useAction();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("open");
  const [openId, setOpenId] = useState<number | null>(null);
  const integrity = useApi<Integrity>(["fuel-integrity"], "/fuel/integrity/", { every: 60_000 });
  const cases = useApi<FuelCase[]>(["fuel-cases", tab], "/fuel/events/", { every: 30_000, query: { status: FILTER[tab], days: 30 } });
  const fuelAlerts = alerts.filter((a) => a.category === "fuel");
  const i = integrity.data;

  const patch = (id: string, body: object, msg: string) => act(async () => { await api(`/fuel/rules/${id}/`, { method: "PATCH", body }); await refresh("rules"); }, msg);
  const commit = async (id: string, current: number) => {
    const raw = draft[id];
    if (raw === undefined || raw === "" || +raw === current) { setDraft(({ [id]: _, ...rest }) => rest); return; }
    await patch(id, { threshold: +raw }, "Threshold saved");
    setDraft(({ [id]: _, ...rest }) => rest);
  };

  const ruleTable = (list: Rule[]) => (
    <div className="tw"><table><thead><tr><th>Rule</th><th>Severity</th><th style={{ width: 230 }}>Setting</th><th>Enabled</th></tr></thead><tbody>
      {list.map((r) => (
        <tr key={r.id}><td style={{ whiteSpace: "normal", minWidth: 280 }}><b>{r.name}</b><span className="sub">{r.description}</span></td>
          <td>{r.group !== "detection" ? <span className="sub">-</span> : write ? (
            <select className="select" style={{ width: 104 }} aria-label={`${r.name} severity`} value={r.severity} onChange={(e) => patch(r.id, { severity: e.target.value }, "Severity saved")}>{["High", "Medium", "Low"].map((x) => <option key={x}>{x}</option>)}</select>
          ) : <Status value={r.severity} />}</td>
          <td><div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input className="input" type="number" min="0" step="any" style={{ width: 86 }} disabled={!r.enabled || !write} value={draft[r.id] ?? r.threshold} aria-label={`${r.name} setting`}
              onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })} onBlur={() => commit(r.id, r.threshold)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            <span className="sub">{r.unit}</span></div></td>
          <td><Toggle checked={r.enabled} label={`Enable ${r.name}`} onChange={(v) => write && patch(r.id, { enabled: v }, v ? `${r.name} turned on` : `${r.name} turned off`)} /></td></tr>
      ))}
    </tbody></table></div>
  );
  const maxCause = Math.max(1, ...(i?.causes.map((c) => c.n) ?? [1]));

  return (
    <>
      <PageHeader title="Theft detection" description="Every change in a tank level is judged against what the vehicle was doing, so slopes, sloshing, spikes and refuels are not mistaken for theft." />
      <div className="grid c4">
        <Stat label="Confirmed losses" value={String(i?.confirmed ?? 0)} tone={i?.confirmed ? "er" : "ok"} hint={`Last ${i?.days ?? 30} days · the only cases counted against drivers`} />
        <Stat label="Waiting for a decision" value={String(i?.open ?? 0)} tone={i?.open ? "wa" : "ok"} hint={i?.verifying ? `${i.verifying} still being verified` : "Nothing is being held"} />
        <Stat label="False alarms stopped" value={String(i?.cleared ?? 0)} tone="ok" hint={`${i?.tiltRecognised ?? 0} parking-tilt shifts recognised`} />
        <Stat label="Sensors needing attention" value={String(i?.sensorIssues ?? 0)} tone={i?.sensorIssues ? "er" : "ok"} hint={`${i?.stopsChecked ?? 0} stops checked`} />
      </div>

      <Card className="mt" title="How a case is judged" description="Why a driver is never blamed for what the gauge does on a slope.">
        <ul className="evid">
          <li className="n"><i>1</i><span>The level the vehicle had <b>just before it stopped</b> becomes the baseline. Changes while parked are measured against it, never against the previous reading.</span></li>
          <li className="n"><i>2</i><span>A rise or dip that fits a <b>sloping parking spot</b> is held, not alerted. The vehicle's inclination, repeat spots and sensor noise are taken into account.</span></li>
          <li className="n"><i>3</i><span>When the vehicle drives off and the gauge settles, the level is checked against the baseline again. If it came back, the case <b>clears itself</b> and any alert is resolved.</span></li>
          <li className="n"><i>4</i><span>Only a loss that is <b>still there after the departure check</b>, with enough confidence, is confirmed and counted against a driver. Everything else waits for a manager.</span></li>
        </ul>
      </Card>

      <div className="mt">
        <Tabs value={tab} onChange={setTab} tabs={[
          { id: "open", label: `Waiting (${i?.open ?? 0})` }, { id: "confirmed", label: `Confirmed (${i?.confirmed ?? 0})` },
          { id: "cleared", label: `Cleared automatically (${i?.cleared ?? 0})` }, { id: "dismissed", label: `Dismissed (${i?.dismissed ?? 0})` }]} />
        <Card flush title="Fuel cases" description="Select a case to see the tank chart and exactly how it was judged.">
          <CaseTable cases={cases.data ?? []} onOpen={setOpenId} />
        </Card>
      </div>

      <div className="grid c2 mt">
        <Card title="Why cases were cleared" description="Causes of false alarms, automatic and manual, in the last 30 days.">
          {i?.causes.length ? <div style={{ display: "grid", gap: 14 }}>{i.causes.map((c) => (
            <div key={c.cause}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><span>{c.cause}</span><b>{c.n}</b></div><div className="bar"><b style={{ width: `${(c.n / maxCause) * 100}%` }} /></div></div>
          ))}</div> : <Empty text="No false alarms have been cleared yet." />}
        </Card>
        <Card title="Fuel sensor health" description="A noisy or frozen sensor lowers the confidence of its vehicle's cases." flush>
          <div className="tw"><table><thead><tr><th>Vehicle</th><th>Sensor</th><th className="r">Noise</th><th className="r">Readings (24 h)</th><th>Last reading</th></tr></thead><tbody>
            {(i?.vehicles ?? []).map((v) => <tr key={v.plate}><td><Link to={`/vehicles/${encodeURIComponent(v.plate)}`}>{v.plate}</Link></td><td><Status value={v.sensor} /></td>
              <td className="r">±{v.noise} L</td><td className="r">{v.readings24h}</td><td>{ago(v.lastReading)}</td></tr>)}
          </tbody></table>{!i?.vehicles.length && <Empty text="No vehicles yet." />}</div>
        </Card>
      </div>

      <Card className="mt" title="Detection rules" description="What counts as suspicious. Thresholds can be adjusted to suit your operation." flush>{ruleTable(rules.filter((r) => r.group !== "protection"))}</Card>
      <Card className="mt" title="False-alarm protection" description={write ? "How patient and careful the system is before it accuses anyone. Changes save automatically." : "How patient and careful the system is before it accuses anyone."} flush>{ruleTable(rules.filter((r) => r.group === "protection"))}</Card>

      <CustomRulesCard />

      <Card className="mt" title="Recent incidents" flush action={<Link to="/alerts">All alerts</Link>}>
        <div className="list">
          {fuelAlerts.slice(0, 8).map((a) => <div key={a.id}><span className={`sev ${a.severity}`} /><div className="grow"><b>{a.type}</b> · {a.vehicle}<span className="sub">{a.message}</span><span className="sub">{fmtDateTime(a.time)}</span></div><Status value={a.status} /></div>)}
        </div>
        {fuelAlerts.length === 0 && <Empty text="No fuel incidents recorded." />}
      </Card>
      {openId !== null && <CaseDrawer id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}
