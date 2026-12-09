import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { kes } from "../utils";

const P = "#1d4f91", S = "#7d93b2", L = "#cdd6e3", GRID = "#e6ebf2", AX = { fontSize: 12, fill: "#7a889c" };
const tip = { contentStyle: { borderRadius: 8, border: "1px solid #e2e7ee", fontSize: 13, boxShadow: "0 4px 12px rgba(15,32,55,.08)" } };

export function SpendArea({ data }: { data: { d: string; cost: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={P} stopOpacity={0.18} /><stop offset="100%" stopColor={P} stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="d" tick={AX} tickLine={false} axisLine={false} interval={1} />
        <YAxis tick={AX} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
        <Tooltip {...tip} formatter={(v) => [kes(Number(v)), "Fuel cost"]} />
        <Area type="monotone" dataKey="cost" stroke={P} strokeWidth={2} fill="url(#g)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function MonthlyBars({ data, dataKey = "cost", money = true }: { data: Record<string, number | string>[]; dataKey?: string; money?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="m" tick={AX} tickLine={false} axisLine={false} />
        <YAxis tick={AX} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => (money ? `${Math.round(Number(v) / 1000)}k` : String(v))} />
        <Tooltip {...tip} cursor={{ fill: "#f1f4f8" }} formatter={(v) => [money ? kes(Number(v)) : Number(v).toLocaleString(), money ? "Fuel cost" : "Litres"]} />
        <Bar dataKey={dataKey} fill={P} radius={[4, 4, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function EfficiencyLine({ data }: { data: { m: string; kml: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="m" tick={AX} tickLine={false} axisLine={false} />
        <YAxis tick={AX} tickLine={false} axisLine={false} width={36} domain={["auto", "auto"]} />
        <Tooltip {...tip} formatter={(v) => [`${v} km/L`, "Efficiency"]} />
        <Line type="monotone" dataKey="kml" stroke={P} strokeWidth={2} dot={{ r: 3, fill: P }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function TankLine({ data }: { data: { t: string; l: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="t" tick={AX} tickLine={false} axisLine={false} />
        <YAxis tick={AX} tickLine={false} axisLine={false} width={40} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
        <Tooltip {...tip} formatter={(v) => [`${v}%`, "Tank level"]} />
        <Line type="stepAfter" dataKey="l" stroke={P} strokeWidth={2} dot={{ r: 3, fill: P }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({ moving, idle, parked, offline = 0 }: { moving: number; idle: number; parked: number; offline?: number }) {
  const data = [{ n: "Moving", v: moving, c: P }, { n: "Idle", v: idle, c: S }, { n: "Parked", v: parked, c: L }, ...(offline ? [{ n: "Offline", v: offline, c: "#a52a22" }] : [])];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      <div style={{ width: 170, height: 170, position: "relative" }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="v" innerRadius={55} outerRadius={80} paddingAngle={2} stroke="none">{data.map((d) => <Cell key={d.n} fill={d.c} />)}</Pie>
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
          <div><b style={{ fontSize: 24 }}>{moving + idle + parked + offline}</b><span className="sub">vehicles</span></div>
        </div>
      </div>
      <div style={{ display: "grid", gap: 10, width: "100%", maxWidth: 220 }}>
        {data.map((d) => (
          <div key={d.n} style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <i style={{ width: 10, height: 10, borderRadius: 3, background: d.c }} /><span style={{ width: 70 }}>{d.n}</span><b>{d.v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AlcoholBars({ data }: { data: { d: string; pass: number; flagged: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="d" tick={AX} tickLine={false} axisLine={false} interval={1} />
        <YAxis tick={AX} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <Tooltip {...tip} cursor={{ fill: "#f1f4f8" }} />
        <Bar dataKey="pass" name="Passed" stackId="a" fill={P} fillOpacity={0.6} maxBarSize={26} />
        <Bar dataKey="flagged" name="Caution, failed or refused" stackId="a" fill="#a52a22" radius={[4, 4, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}
