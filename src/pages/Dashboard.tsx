import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { useData } from "../context/DataContext";
import { useApi } from "../hooks";
import { Button, Card, Empty, Loading, PageHeader, Stat, Status } from "../components/ui";
import { SpendArea, StatusDonut } from "../components/charts";
import FleetMap from "../components/FleetMap";
import { fmtDate, fmtDateTime, kes } from "../utils";
import { useAuth } from "../context/AuthContext";
import type { Dashboard as Dash } from "../types";

export default function Dashboard() {
  const { alerts, tasks, fuel, vehicles, areas } = useData();
  const { can } = useAuth();
  const { data: d, isLoading } = useApi<Dash>(["dashboard"], "/dashboard/", { every: 60_000 });
  if (isLoading || !d) return <Loading text="Loading dashboard..." />;
  const open = alerts.filter((a) => a.status === "Open");
  const upcoming = tasks.filter((t) => t.status !== "Completed").sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9")).slice(0, 5);
  const change = d.fuel.changePct;
  const kmlDelta = +(d.avgKml - d.avgKmlPrev).toFixed(1);

  return (
    <>
      <PageHeader title="Dashboard" description="A summary of fleet activity, fuel use and items that need attention."
        actions={can("reports") ? <Link to="/reports"><Button><Download size={16} />Reports</Button></Link> : undefined} />
      <div className="grid c4">
        <Stat label="Vehicles on the road" value={`${d.vehicles.moving ?? 0} of ${d.vehicles.total}`} hint={`${d.vehicles.idle ?? 0} idle, ${d.vehicles.parked ?? 0} parked${d.vehicles.offline ? `, ${d.vehicles.offline} offline` : ""}`} tone={d.vehicles.offline ? "er" : undefined} />
        <Stat label="Fuel cost, last 14 days" value={kes(d.fuel.cost14d)} hint={change == null ? "No previous period to compare" : `${Math.abs(change)}% ${change <= 0 ? "lower" : "higher"} than previous period`} tone={change == null ? undefined : change <= 0 ? "ok" : "er"} />
        <Stat label="Average efficiency" value={d.avgKml ? `${d.avgKml} km/L` : "-"} hint={d.avgKmlPrev ? `${Math.abs(kmlDelta)} km/L ${kmlDelta >= 0 ? "better" : "worse"} than last month` : "This month"} tone={d.avgKmlPrev ? (kmlDelta >= 0 ? "ok" : "er") : undefined} />
        <Stat label="Open alerts" value={String(d.alerts.open)} hint={`${d.alerts.high} high priority`} tone={d.alerts.high ? "er" : "ok"} />
      </div>
      <div className="grid c21 mt">
        <Card title="Fuel cost" description={`${kes(d.fuel.cost14d)} and ${Math.round(d.fuel.litres14d).toLocaleString()} litres over the last 14 days`}><SpendArea data={d.fuel.series} /></Card>
        <Card title="Fleet status"><StatusDonut moving={d.vehicles.moving ?? 0} idle={d.vehicles.idle ?? 0} parked={d.vehicles.parked ?? 0} offline={d.vehicles.offline ?? 0} /></Card>
      </div>
      {can("vehicles") && (
        <Card className="mt" title="Live fleet map" description="Click a vehicle for details" flush action={<Link to="/tracking">Open live tracking</Link>}>
          <FleetMap vehicles={vehicles} areas={areas} height={380} />
        </Card>
      )}
      <div className="grid c2 mt">
        <Card title="Alerts requiring attention" flush action={<Link to="/alerts">View all</Link>}>
          <div className="list">
            {open.slice(0, 4).map((a) => (
              <div key={a.id}><span className={`sev ${a.severity}`} />
                <div className="grow"><b>{a.type}</b><span className="sub">{a.vehicle && `${a.vehicle} · `}{a.message}</span><span className="sub">{fmtDateTime(a.time)}</span></div><Status value={a.severity} /></div>
            ))}
          </div>
          {open.length === 0 && <Empty text="No open alerts. The fleet is in good order." />}
        </Card>
        <Card title="Upcoming maintenance" flush action={<Link to="/maintenance">View all</Link>}>
          <div className="tw"><table><thead><tr><th>Vehicle</th><th>Task</th><th>Due</th><th>Status</th></tr></thead><tbody>
            {upcoming.map((t) => <tr key={t.id}><td><b>{t.vehicle}</b></td><td>{t.job}</td><td>{t.due ? fmtDate(t.due) : `${t.dueOdometer?.toLocaleString()} km`}</td><td><Status value={t.status} /></td></tr>)}
          </tbody></table>{upcoming.length === 0 && <Empty text="Nothing scheduled." />}</div>
        </Card>
      </div>
      {can("fuel") && (
        <Card className="mt" title="Recent fuel purchases" flush action={<Link to="/fuel/log">Open fuel log</Link>}>
          <div className="tw"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Station</th><th className="r">Litres</th><th className="r">Cost</th><th>Check</th></tr></thead><tbody>
            {fuel.slice(0, 6).map((f) => (
              <tr key={f.id}><td>{fmtDate(f.date)}</td><td><b>{f.vehicle}</b></td><td>{f.driver}</td><td>{f.station}</td>
                <td className="r">{f.litres}</td><td className="r">{kes(f.cost)}</td><td><Status value={f.status} /></td></tr>
            ))}
          </tbody></table>{fuel.length === 0 && <Empty text="No fuel purchases recorded yet." />}</div>
        </Card>
      )}
    </>
  );
}
