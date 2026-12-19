import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

export function TankLine({ data }: { data: { t: string; l: number; v?: number | null }[] }) {
  const stopped = (v?: number | null) => v != null && v <= 3;
  return (
    <>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="t" tick={AX} tickLine={false} axisLine={false} />
          <YAxis tick={AX} tickLine={false} axisLine={false} width={40} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
          <Tooltip {...tip} formatter={(v, _n, p) => [`${v}%`, stopped((p.payload as { v?: number | null }).v) ? "Tank level (stopped)" : "Tank level"]} />
          <Line type="stepAfter" dataKey="l" stroke={P} strokeWidth={2} isAnimationActive={false}
            dot={(p: { cx?: number; cy?: number; payload?: { v?: number | null }; index?: number }) => <circle key={p.index} cx={p.cx} cy={p.cy} r={3} fill={stopped(p.payload?.v) ? "#b4bfd0" : P} />} />
        </LineChart>
      </ResponsiveContainer>
      {data.some((d) => d.v != null) && <div className="legend"><span><i style={{ background: P }} />Driving</span><span><i style={{ background: "#b4bfd0" }} />Stopped</span></div>}
    </>
  );
}

/** Case file chart: litres over time, the level before the vehicle stopped, and the stopped period shaded. */
export function CaseChart({ readings, baseline, stopFrom, stopTo, tank }: {
  readings: { t: string; l: number; v: number | null }[]; baseline: number; stopFrom?: string | null; stopTo?: string | null; tank: number;
}) {
  const data = readings.map((r) => ({ x: new Date(r.t).getTime(), l: r.l, v: r.v }));
  if (!data.length) return null;
  const ls = [...data.map((d) => d.l), baseline];
  const pad = Math.max(3, (Math.max(...ls) - Math.min(...ls)) * 0.15);
  const lo = Math.max(0, Math.floor(Math.min(...ls) - pad)), hi = Math.min(tank || 1e9, Math.ceil(Math.max(...ls) + pad));
  const hhmm = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const x1 = stopFrom ? new Date(stopFrom).getTime() : undefined;
  const x2 = stopTo ? new Date(stopTo).getTime() : data[data.length - 1].x;
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          {x1 !== undefined && <ReferenceArea x1={x1} x2={x2} fill="#e9eef6" fillOpacity={0.9} />}
          <XAxis dataKey="x" type="number" scale="time" domain={["dataMin", "dataMax"]} tick={AX} tickLine={false} axisLine={false} tickFormatter={hhmm} />
          <YAxis tick={AX} tickLine={false} axisLine={false} width={44} domain={[lo, hi]} tickFormatter={(v) => `${v} L`} />
          <ReferenceLine y={baseline} stroke="#1d7a52" strokeDasharray="5 4" label={{ value: "Before stopping", position: "insideTopRight", fill: "#1d7a52", fontSize: 12 }} />
          <Tooltip {...tip} labelFormatter={(v) => hhmm(Number(v))} formatter={(v, _n, p) => [`${v} L`, (p.payload as { v: number | null }).v != null && (p.payload as { v: number }).v <= 3 ? "Stopped" : "Driving"]} />
          <Line type="linear" dataKey="l" stroke={P} strokeWidth={2} isAnimationActive={false}
            dot={(p: { cx?: number; cy?: number; payload?: { v: number | null }; index?: number }) => <circle key={p.index} cx={p.cx} cy={p.cy} r={3.5} fill={p.payload?.v != null && p.payload.v <= 3 ? "#9aa8bd" : P} />} />
        </LineChart>
      </ResponsiveContainer>
      <div className="legend"><span><i style={{ background: P }} />Driving</span><span><i style={{ background: "#9aa8bd" }} />Stopped (shaded)</span><span><i style={{ background: "#1d7a52" }} />Level before stopping</span></div>
    </>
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
