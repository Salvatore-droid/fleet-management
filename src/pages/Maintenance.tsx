import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useSubmit } from "../hooks";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Stat, Status, Tabs } from "../components/ui";
import { cur, daysUntil, fmtDate, kes } from "../utils";
import type { Task } from "../types";

export default function Maintenance() {
  const { tasks, vehicles, refresh } = useData();
  const { can } = useAuth();
  const write = can("maintenance", "w");
  const { run, busy, error, reset } = useSubmit();
  const [tab, setTab] = useState<"open" | "history">("open");
  const [show, setShow] = useState(false);
  const [done, setDone] = useState<Task | null>(null);
  const [cost, setCost] = useState("");
  const [f, setF] = useState({ vehicle: vehicles[0]?.id ?? "", job: "", due: "", dueOdometer: "" });
  const open = tasks.filter((t) => t.status !== "Completed").sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const history = tasks.filter((t) => t.status === "Completed").sort((a, b) => (b.completedOn ?? "").localeCompare(a.completedOn ?? ""));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await api("/maintenance/tasks/", { method: "POST", body: { vehicle: f.vehicle || vehicles[0]?.id, job: f.job, due: f.due || null, dueOdometer: f.dueOdometer ? +f.dueOdometer : null } });
      await refresh("tasks", "vehicles", "alerts");
    }, "Task scheduled");
    if (ok) { setShow(false); setF({ ...f, job: "", due: "", dueOdometer: "" }); }
  };
  const finish = async (e: FormEvent) => {
    e.preventDefault();
    if (!done) return;
    if (await run(async () => { await api(`/maintenance/tasks/${done.id}/complete/`, { method: "POST", body: { cost: +cost || 0 } }); await refresh("tasks", "vehicles", "alerts"); }, `${done.job} marked as completed`)) { setDone(null); setCost(""); }
  };
  const dueText = (t: Task) => {
    if (!t.due) return <>At {t.dueOdometer?.toLocaleString()} km</>;
    const d = daysUntil(t.due);
    return <>{fmtDate(t.due)}<span className="sub">{d < 0 ? `${-d} days overdue` : d === 0 ? "Due today" : `in ${d} days`}</span></>;
  };

  return (
    <>
      <PageHeader title="Maintenance" description="Scheduled services and renewals, by date or distance travelled, with a full service history."
        actions={write ? <Button variant="primary" onClick={() => { reset(); setShow(true); }}><Plus size={16} />Schedule task</Button> : undefined} />
      <div className="grid c4">
        <Stat label="Overdue" value={String(open.filter((t) => t.status === "Overdue").length)} tone="er" hint="Needs action now" />
        <Stat label="Due soon" value={String(open.filter((t) => t.status === "Due soon").length)} tone="wa" hint="Within 14 days or 500 km" />
        <Stat label="Completed" value={String(history.length)} />
        <Stat label="Maintenance cost" value={kes(history.reduce((a, t) => a + (t.cost ?? 0), 0))} hint="Completed tasks" />
      </div>
      <div className="mt"><Tabs value={tab} onChange={setTab} tabs={[{ id: "open", label: `Schedule (${open.length})` }, { id: "history", label: "Service history" }]} />
        {tab === "open" ? (
          <Card flush><div className="tw"><table><thead><tr><th>Vehicle</th><th>Task</th><th>Due</th><th>Status</th><th /></tr></thead><tbody>
            {open.map((t) => (
              <tr key={t.id}><td><b>{t.vehicle}</b></td><td>{t.job}</td><td>{dueText(t)}</td><td><Status value={t.status} /></td>
                <td className="r">{write && <Button size="sm" onClick={() => { setDone(t); reset(); }}>Mark complete</Button>}</td></tr>))}
          </tbody></table>{open.length === 0 && <Empty text="Everything is up to date." />}</div></Card>
        ) : (
          <Card flush><div className="tw"><table><thead><tr><th>Vehicle</th><th>Task</th><th>Completed</th><th className="r">Cost</th></tr></thead><tbody>
            {history.map((t) => <tr key={t.id}><td><b>{t.vehicle}</b></td><td>{t.job}</td><td>{fmtDate(t.completedOn)}</td><td className="r">{kes(t.cost ?? 0)}</td></tr>)}
          </tbody></table>{history.length === 0 && <Empty text="No completed work yet." />}</div></Card>
        )}
      </div>
      {show && (
        <Drawer title="Schedule maintenance task" onClose={() => setShow(false)} footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("tform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save task"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="tform" onSubmit={save}>
            <Field label="Vehicle"><select className="select" value={f.vehicle || vehicles[0]?.id || ""} onChange={(e) => setF({ ...f, vehicle: e.target.value })}>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></Field>
            <Field label="Task"><input className="input" required value={f.job} onChange={(e) => setF({ ...f, job: e.target.value })} placeholder="e.g. Oil and filter change" /></Field>
            <div className="row2">
              <Field label="Due date"><input className="input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
              <Field label="Or due at odometer (km)"><input className="input" type="number" min="0" value={f.dueOdometer} onChange={(e) => setF({ ...f, dueOdometer: e.target.value })} /></Field>
            </div>
            <p className="sub">Set a date, a distance, or both. The task is overdue when either is reached.</p>
          </form>
        </Drawer>
      )}
      {done && (
        <Drawer title="Complete task" subtitle={`${done.vehicle} · ${done.job}`} onClose={() => setDone(null)} footer={<><Button onClick={() => setDone(null)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("cform") as HTMLFormElement).requestSubmit()}>Mark complete</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="cform" onSubmit={finish}><Field label={`Cost of work (${cur()})`} hint="Optional. Recorded in the service history."><input className="input" type="number" min="0" value={cost} onChange={(e) => setCost(e.target.value)} /></Field></form>
        </Drawer>
      )}
    </>
  );
}
