import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileText, Send } from "lucide-react";
import { api, download } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi } from "../hooks";
import { Button, Card, Empty, Loading, PageHeader, Toggle } from "../components/ui";
import type { Report, Schedule } from "../types";

type Id = "fuel" | "maintenance" | "drivers" | "alerts";
const REPORTS: { id: Id; title: string; text: string }[] = [
  { id: "fuel", title: "Fuel report", text: "Litres, cost and average price by vehicle." },
  { id: "maintenance", title: "Maintenance report", text: "Completed work and service costs." },
  { id: "drivers", title: "Driver performance", text: "Safety scores and trip counts." },
  { id: "alerts", title: "Alerts summary", text: "Incidents by type, vehicle and status." },
];
const PERIODS = [["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"], ["ytd", "This year"]];
const ALLOWED: Record<string, Id[]> = { Workshop: ["maintenance"], Finance: ["fuel", "maintenance"] };

export default function Reports() {
  const { vehicles } = useData();
  const { user, can } = useAuth();
  const act = useAction();
  const qc = useQueryClient();
  const available = REPORTS.filter((r) => !ALLOWED[user?.role ?? ""] || ALLOWED[user!.role].includes(r.id));
  const [id, setId] = useState<Id>(available[0]?.id ?? "fuel");
  const [period, setPeriod] = useState("30d");
  const [vehicle, setVehicle] = useState("All");
  const manage = can("vehicles", "w");
  const rep = useApi<Report>(["report", id, period, vehicle], `/reports/${id}/`, { query: { period, vehicle } });
  const sched = useApi<Schedule[]>(["schedules"], "/report-schedules/", { enabled: manage });
  const current = REPORTS.find((r) => r.id === id)!;
  const s = sched.data?.find((x) => x.reportType === id);
  const dl = (fmt: string) => act(() => download(`/reports/${id}/`, { period, vehicle, export: fmt }, `${id}-report.${fmt}`));
  const setSched = (patch: Partial<Schedule>, msg: string) => act(async () => { await api(`/report-schedules/${id}/`, { method: "PATCH", body: patch }); await qc.invalidateQueries({ queryKey: ["schedules"] }); }, msg);
  const head = rep.data?.head ?? [];
  const numeric = (i: number) => typeof rep.data?.rows[0]?.[i] === "number";

  return (
    <>
      <PageHeader title="Reports" description="Preview a report, export it as CSV, Excel or PDF, or schedule it to be emailed automatically." />
      <div className="grid" style={{ gridTemplateColumns: "300px 1fr", alignItems: "start" }}>
        <Card flush><div className="vlist">
          {available.map((r) => <button key={r.id} className={id === r.id ? "on" : ""} onClick={() => setId(r.id)}><b>{r.title}</b><span className="sub">{r.text}</span></button>)}
        </div></Card>
        <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
          <Card title={current.title} action={
            <div className="acts">
              <Button size="sm" onClick={() => dl("csv")}><Download size={15} />CSV</Button>
              <Button size="sm" onClick={() => dl("xlsx")}><FileSpreadsheet size={15} />Excel</Button>
              <Button size="sm" onClick={() => dl("pdf")}><FileText size={15} />PDF</Button>
            </div>}>
            <div className="row2" style={{ maxWidth: 520 }}>
              <label className="field" style={{ marginBottom: 0 }}><span>Period</span><select className="select" value={period} onChange={(e) => setPeriod(e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="field" style={{ marginBottom: 0 }}><span>Vehicle</span><select className="select" value={vehicle} onChange={(e) => setVehicle(e.target.value)}><option value="All">All vehicles</option>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></label>
            </div>
          </Card>
          <Card flush title="Preview" description={rep.data ? `${rep.data.period} · ${rep.data.vehicle}` : undefined}>
            {rep.isLoading ? <Loading /> : (
              <div className="tw"><table><thead><tr>{head.map((h, i) => <th key={h} className={numeric(i) ? "r" : ""}>{h}</th>)}</tr></thead><tbody>
                {rep.data?.rows.map((r, k) => <tr key={k}>{r.map((v, i) => <td key={i} className={typeof v === "number" ? "r" : ""}>{typeof v === "number" ? v.toLocaleString() : v}</td>)}</tr>)}
              </tbody></table>{!rep.data?.rows.length && <Empty text="No data for this selection." />}</div>
            )}
          </Card>
          {manage && (
            <Card title="Scheduled delivery" description="Email this report automatically to administrators and managers.">
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <Toggle checked={!!s?.enabled} onChange={(v) => setSched({ enabled: v }, v ? `${current.title} will be emailed ${(s?.frequency ?? "weekly").toLowerCase()}` : "Scheduled delivery turned off")} label="Scheduled delivery" />
                <span>{s?.enabled ? "On" : "Off"}</span>
                <select className="select" style={{ width: 160 }} value={s?.frequency ?? "Weekly"} onChange={(e) => setSched({ frequency: e.target.value }, "Frequency updated")} aria-label="Frequency">{["Daily", "Weekly", "Monthly"].map((f) => <option key={f}>{f}</option>)}</select>
                <Button size="sm" onClick={() => act(async () => { const r = await api<{ sent: number }>(`/report-schedules/${id}/send-now/`, { method: "POST" }); if (!r.sent) throw new Error(); }, "Report emailed")}><Send size={14} />Send now</Button>
              </div>
              <p className="sub" style={{ marginTop: 10 }}>{s?.lastSent ? `Last sent ${new Date(s.lastSent).toLocaleString("en-GB")}.` : "Not sent yet."}</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
