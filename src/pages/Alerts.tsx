import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useSubmit } from "../hooks";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Status, Tabs } from "../components/ui";
import { fmtDateTime } from "../utils";
import type { Alert } from "../types";

export default function Alerts() {
  const { alerts, refresh } = useData();
  const { can } = useAuth();
  const write = can("alerts", "w");
  const { run, busy, error, reset } = useSubmit();
  const [tab, setTab] = useState<"Open" | "Resolved">("Open");
  const [sev, setSev] = useState("All");
  const [sel, setSel] = useState<Alert | null>(null);
  const [note, setNote] = useState("");
  const list = alerts.filter((a) => a.status === tab && (sev === "All" || a.severity === sev));
  const counts = { Open: alerts.filter((a) => a.status === "Open").length, Resolved: alerts.filter((a) => a.status === "Resolved").length };

  const resolve = async () => {
    if (!sel) return;
    if (await run(async () => { await api(`/alerts/${sel.id}/resolve/`, { method: "POST", body: { note } }); await refresh("alerts", "audit"); }, "Alert resolved")) setSel(null);
  };

  return (
    <>
      <PageHeader title="Alerts" description="Issues detected across the fleet. Review each one and record what was done."
        actions={can("settings") ? <Link to="/settings/notifications"><Button>Notification settings</Button></Link> : undefined} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "Open", label: `Open (${counts.Open})` }, { id: "Resolved", label: `Resolved (${counts.Resolved})` }]} />
      <Card flush>
        <div className="filters"><select className="select" value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity">{["All", "High", "Medium", "Low"].map((s) => <option key={s} value={s}>{s === "All" ? "All severities" : `${s} severity`}</option>)}</select></div>
        <div className="list">
          {list.map((a) => (
            <div key={a.id}><span className={`sev ${a.severity}`} />
              <div className="grow"><b>{a.type}</b>{a.vehicle && ` · ${a.vehicle}`}<span className="sub">{a.message}</span>
                <span className="sub">{fmtDateTime(a.time)}{a.status === "Resolved" && ` · Resolved${a.resolvedBy ? ` by ${a.resolvedBy}` : ""}${a.note ? `: ${a.note}` : ""}`}</span></div>
              <Status value={a.severity} />{write && a.status === "Open" && <Button size="sm" onClick={() => { setSel(a); setNote(""); reset(); }}>Resolve</Button>}</div>
          ))}
        </div>
        {list.length === 0 && <Empty text={tab === "Open" ? "No open alerts. The fleet is in good order." : "No resolved alerts to show."} />}
      </Card>
      {sel && (
        <Drawer title="Resolve alert" subtitle={`${sel.type}${sel.vehicle ? ` · ${sel.vehicle}` : ""}`} onClose={() => setSel(null)}
          footer={<><Button onClick={() => setSel(null)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={resolve}>Mark as resolved</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <p style={{ marginBottom: 18 }}>{sel.message}</p>
          <Field label="What was done?" hint="This note is saved with the alert."><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Confirmed with driver and supervisor" /></Field>
        </Drawer>
      )}
    </>
  );
}
