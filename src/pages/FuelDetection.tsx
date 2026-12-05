import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction } from "../hooks";
import { Card, Empty, PageHeader, Stat, Status, Toggle } from "../components/ui";
import { fmtDateTime } from "../utils";

export default function FuelDetection() {
  const { rules, fuel, alerts, refresh } = useData();
  const { can } = useAuth();
  const write = can("rules", "w");
  const act = useAction();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const fuelAlerts = alerts.filter((a) => a.category === "fuel");
  const open = fuelAlerts.filter((a) => a.status === "Open");

  const patch = (id: string, body: object, msg: string) => act(async () => { await api(`/fuel/rules/${id}/`, { method: "PATCH", body }); await refresh("rules"); }, msg);
  const commit = async (id: string, current: number) => {
    const raw = draft[id];
    if (raw === undefined || raw === "" || +raw === current) { setDraft(({ [id]: _, ...rest }) => rest); return; }
    await patch(id, { threshold: +raw }, "Threshold saved");
    setDraft(({ [id]: _, ...rest }) => rest);
  };

  return (
    <>
      <PageHeader title="Theft detection" description={write ? "Rules that check fuel data automatically and raise an alert when something looks wrong. Changes save automatically." : "Rules that check fuel data automatically and raise an alert when something looks wrong."} />
      <div className="grid c3">
        <Stat label="Active rules" value={`${rules.filter((r) => r.enabled).length} of ${rules.length}`} />
        <Stat label="Open fuel alerts" value={String(open.length)} tone={open.length ? "er" : "ok"} hint="Review in Alerts" />
        <Stat label="Flagged purchases" value={String(fuel.filter((f) => f.status === "Flagged").length)} />
      </div>
      <Card className="mt" title="Detection rules" description="Thresholds can be adjusted to suit your operation." flush>
        <div className="tw"><table><thead><tr><th>Rule</th><th>Severity</th><th style={{ width: 230 }}>Threshold</th><th>Enabled</th></tr></thead><tbody>
          {rules.map((r) => (
            <tr key={r.id}><td style={{ whiteSpace: "normal", minWidth: 280 }}><b>{r.name}</b><span className="sub">{r.description}</span></td>
              <td><Status value={r.severity} /></td>
              <td><div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input className="input" type="number" min="0" style={{ width: 86 }} disabled={!r.enabled || !write} value={draft[r.id] ?? r.threshold} aria-label={`${r.name} threshold`}
                  onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })} onBlur={() => commit(r.id, r.threshold)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                <span className="sub">{r.unit}</span></div></td>
              <td><Toggle checked={r.enabled} label={`Enable ${r.name}`} onChange={(v) => write && patch(r.id, { enabled: v }, v ? `${r.name} turned on` : `${r.name} turned off`)} /></td></tr>
          ))}
        </tbody></table></div>
      </Card>
      <Card className="mt" title="Recent incidents" flush action={<Link to="/alerts">All alerts</Link>}>
        <div className="list">
          {fuelAlerts.slice(0, 8).map((a) => <div key={a.id}><span className={`sev ${a.severity}`} /><div className="grow"><b>{a.type}</b> · {a.vehicle}<span className="sub">{a.message}</span><span className="sub">{fmtDateTime(a.time)}</span></div><Status value={a.status} /></div>)}
        </div>
        {fuelAlerts.length === 0 && <Empty text="No fuel incidents recorded." />}
      </Card>
    </>
  );
}
