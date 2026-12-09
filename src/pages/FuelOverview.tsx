import { Link } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useApi } from "../hooks";
import { Card, Empty, Loading, PageHeader, Progress, Stat, Status } from "../components/ui";
import { EfficiencyLine, MonthlyBars } from "../components/charts";
import { fmtDate, kes } from "../utils";
import type { FuelOverview as Overview } from "../types";

export default function FuelOverview() {
  const { fuel } = useData();
  const { data: o, isLoading } = useApi<Overview>(["fuel-overview"], "/fuel/overview/");
  if (isLoading || !o) return <Loading />;
  const flagged = fuel.filter((f) => f.status === "Flagged");
  const max = Math.max(...o.byVehicle.map((b) => b.cost), 1);
  const ch = o.monthChangePct;

  return (
    <>
      <PageHeader title="Fuel overview" description="Fuel cost, consumption and efficiency across the fleet." />
      <div className="grid c4">
        <Stat label="Cost this month" value={kes(o.monthCost)} hint={ch == null ? undefined : `${Math.abs(ch)}% ${ch <= 0 ? "lower" : "higher"} than the same days last month`} tone={ch == null ? undefined : ch <= 0 ? "ok" : "er"} />
        <Stat label="Litres this month" value={Math.round(o.monthLitres).toLocaleString()} />
        <Stat label="Average price per litre" value={kes(o.avgPrice)} hint="Last 30 days" />
        <Stat label="Flagged purchases" value={String(o.flagged)} hint={o.flagged ? "Needs review" : "All clear"} tone={o.flagged ? "er" : "ok"} />
      </div>
      <div className="grid c2 mt">
        <Card title="Monthly fuel cost" description="Last six months. The current month is month-to-date."><MonthlyBars data={o.monthly} /></Card>
        <Card title="Fleet efficiency" description="Kilometres per litre, monthly average"><EfficiencyLine data={o.monthly} /></Card>
      </div>
      <div className="grid c2 mt">
        <Card title="Cost by vehicle" description="Last 30 days">
          <div style={{ display: "grid", gap: 14 }}>
            {o.byVehicle.map((b) => <div key={b.id}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><b>{b.id}</b><span>{kes(b.cost)}</span></div><Progress value={(b.cost / max) * 100} /></div>)}
            {o.byVehicle.length === 0 && <Empty text="No purchases in the last 30 days." />}
          </div>
        </Card>
        <Card title="Purchases needing review" flush action={<Link to="/fuel/log">Open fuel log</Link>}>
          <div className="list">
            {flagged.slice(0, 6).map((f) => <div key={f.id}><span className="sev High" /><div className="grow"><b>{f.vehicle}</b> · {fmtDate(f.date)}<span className="sub">{f.reason}</span></div><Status value={f.status} /></div>)}
          </div>
          {flagged.length === 0 && <Empty text="No flagged purchases." />}
        </Card>
      </div>
    </>
  );
}
