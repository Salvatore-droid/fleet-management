import { useState } from "react";
import { useData } from "../context/DataContext";
import { Badge, Card, Empty, PageHeader, Stat } from "../components/ui";
import { fmtDate } from "../utils";

export default function Trips() {
  const { trips, vehicles } = useData();
  const [v, setV] = useState("All");
  const list = trips.filter((t) => v === "All" || t.vehicle === v);
  const dist = list.reduce((a, t) => a + t.distance, 0);
  const fuel = list.reduce((a, t) => a + t.fuel, 0);
  const idle = list.reduce((a, t) => a + t.idle, 0);
  return (
    <>
      <PageHeader title="Trips" description="Journeys recorded automatically from vehicle trackers: distance, fuel used and idle time." />
      <div className="grid c4">
        <Stat label="Trips" value={String(list.length)} /><Stat label="Distance" value={`${Math.round(dist).toLocaleString()} km`} />
        <Stat label="Fuel used" value={`${fuel.toFixed(0)} L`} /><Stat label="Idle time" value={`${Math.floor(idle / 60)} h ${idle % 60} min`} />
      </div>
      <Card className="mt" flush>
        <div className="filters"><select className="select" value={v} onChange={(e) => setV(e.target.value)} aria-label="Vehicle">
          <option value="All">All vehicles</option>{vehicles.map((x) => <option key={x.id}>{x.id}</option>)}</select></div>
        <div className="tw"><table><thead><tr><th>Date</th><th>Vehicle</th><th>Driver</th><th>Route</th><th className="r">Distance</th><th className="r">Fuel used</th><th className="r">Idle</th><th>Duration</th></tr></thead><tbody>
          {list.map((t) => <tr key={t.id}><td>{fmtDate(t.date)}</td><td><b>{t.vehicle}</b></td><td>{t.driver}</td>
            <td>{t.from || "-"} to {t.inProgress ? <Badge tone="info">In progress</Badge> : t.to || "-"}</td>
            <td className="r">{t.distance} km</td><td className="r">{t.fuel} L</td><td className="r">{t.idle} min</td><td>{t.duration}</td></tr>)}
        </tbody></table>{list.length === 0 && <Empty text="No trips recorded yet. Trips appear once a tracker reports ignition on and off." />}</div>
      </Card>
    </>
  );
}
