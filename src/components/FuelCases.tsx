import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useApi, useSubmit } from "../hooks";
import { Button, Drawer, Empty, ErrorNote, Field, Loading, Progress, Status } from "./ui";
import { CaseChart } from "./charts";
import { fmtDateTime } from "../utils";
import type { CaseDetail, CaseStatus, FuelCase } from "../types";

export const OPEN_STATUSES: CaseStatus[] = ["Verifying", "Provisional", "Needs review"];
const CAUSES = ["Parking tilt", "Sensor glitch", "Unlogged refuel", "Data gap", "Calibration issue", "Other"];
const L = (n: number) => `${Math.abs(n) >= 10 ? Math.round(Math.abs(n)) : Math.abs(n).toFixed(1)} L`;

export function ConfidenceBar({ value }: { value: number }) {
  return <div className="conf"><Progress value={value} tone={value >= 70 ? "bad" : value >= 40 ? "warn" : undefined} /><small>{value}%</small></div>;
}

const hasScore = (c: FuelCase) => c.kind === "loss_parked" || c.kind === "loss_moving";

/** The case in plain words: what it is, and whether anyone is being held to account for it. */
function verdict(c: FuelCase): { tone: "ok" | "bad" | "wa" | ""; title: string; text: string } {
  const who = c.driver && c.driver !== "-" ? c.driver : "the driver";
  switch (c.status) {
    case "Cleared": return { tone: "ok", title: "False alarm stopped automatically", text: `${c.cause || "The level returned to normal"}. No alert stands and nothing is counted against ${who}.` };
    case "Dismissed": return { tone: "ok", title: "Marked as a false alarm", text: `${c.cause}${c.reviewedBy ? `, by ${c.reviewedBy}` : ""}. Nothing is counted against ${who}.` };
    case "Confirmed": return { tone: "bad", title: "Confirmed fuel loss", text: `${L(c.change)} is missing and the evidence holds up${c.reviewedBy ? `; confirmed by ${c.reviewedBy}` : " after the departure check"}. This is counted against ${who}'s record.` };
    case "Provisional": return { tone: "wa", title: "Provisional: waiting for the departure check", text: `An alert was raised so someone can look at the vehicle, but it is not counted against ${who}. If the level returns once the vehicle drives off, it clears itself.` };
    case "Verifying": return { tone: "", title: "Being verified", text: "No alert yet. The level is held for a few minutes so tilt, sloshing or a single bad reading can settle first." };
    default: return { tone: "wa", title: "Needs a manager's decision", text: `The evidence is not strong enough to confirm automatically, so nothing is counted against ${who} until someone decides.` };
  }
}

export function CaseTable({ cases, onOpen, showVehicle = true }: { cases: FuelCase[]; onOpen: (id: number) => void; showVehicle?: boolean }) {
  if (!cases.length) return <Empty text="Nothing to show here." />;
  return (
    <div className="tw"><table><thead><tr><th>When</th><th>Case</th><th className="r">Change</th><th style={{ width: 160 }}>Confidence</th><th>Status</th></tr></thead><tbody>
      {cases.map((c) => (
        <tr key={c.id} className="clk" tabIndex={0} onClick={() => onOpen(c.id)} onKeyDown={(e) => e.key === "Enter" && onOpen(c.id)}>
          <td>{fmtDateTime(c.startedAt)}</td>
          <td style={{ whiteSpace: "normal", minWidth: 220 }}><b>{c.kindLabel}</b>{showVehicle && ` · ${c.vehicle}`}<span className="sub">{c.status === "Cleared" || c.status === "Dismissed" ? c.cause : c.driver !== "-" ? c.driver : ""}</span></td>
          <td className="r">{c.kind === "sensor_frozen" ? "-" : `${c.change > 0 ? "+" : "-"}${L(c.change)}`}</td>
          <td>{hasScore(c) ? <ConfidenceBar value={c.confidence} /> : "-"}</td>
          <td><Status value={c.status} /></td>
        </tr>
      ))}
    </tbody></table></div>
  );
}

export function CaseDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const { can } = useAuth();
  const { vehicles, refresh } = useData();
  const qc = useQueryClient();
  const { run, busy, error } = useSubmit();
  const d = useApi<CaseDetail>(["fuel-case", id], `/fuel/events/${id}/`);
  const [mode, setMode] = useState<"" | "false">("");
  const [cause, setCause] = useState(CAUSES[0]);
  const [note, setNote] = useState("");
  const write = can("rules", "w");
  const c = d.data;

  const send = (body: object) => run(async () => {
    await api(`/fuel/events/${id}/review/`, { method: "POST", body });
    await Promise.all([qc.invalidateQueries({ queryKey: ["fuel-case", id] }), qc.invalidateQueries({ queryKey: ["fuel-cases"] }), qc.invalidateQueries({ queryKey: ["fuel-integrity"] }), refresh("alerts", "drivers", "audit")]);
    setMode(""); setNote("");
  }, "Case updated");

  const v = c ? verdict(c) : null;
  const tank = c ? vehicles.find((x) => x.id === c.vehicle)?.tank ?? 0 : 0;
  const s = c?.sessionInfo;
  const open = c ? OPEN_STATUSES.includes(c.status) : false;

  return (
    <Drawer wide title={c ? c.kindLabel : "Fuel case"} subtitle={c ? `${c.vehicle} · ${fmtDateTime(c.startedAt)}` : undefined} onClose={onClose}
      footer={c && write ? (mode === "false" ? (
        <><Button onClick={() => setMode("")}>Back</Button><Button variant="primary" disabled={busy} onClick={() => send({ outcome: "false_alarm", cause, note })}>Save as false alarm</Button></>
      ) : (
        <>{(open || c.status === "Confirmed") && <Button onClick={() => setMode("false")}>Mark as false alarm</Button>}
          {!open && <Button disabled={busy} onClick={() => send({ outcome: "reopen" })}>Reopen</Button>}
          {c.status !== "Confirmed" && <Button variant="danger" disabled={busy} onClick={() => send({ outcome: "confirm", note })}>Confirm real loss</Button>}</>
      )) : undefined}>
      {!c || !v ? <Loading /> : (
        <>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className={`verdict ${v.tone}`}><b>{v.title}</b><p>{v.text}</p></div>

          {c.readings.length > 1 && (
            <div style={{ marginBottom: 22 }}>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>What the tank did</h3>
              <CaseChart readings={c.readings} baseline={s?.baseline ?? c.before} stopFrom={s?.startedAt} stopTo={s?.resumeAt} tank={tank} />
            </div>
          )}

          {c.evidence.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>How it was judged{hasScore(c) && c.confidence > 0 ? ` · ${c.confidence}% confidence` : ""}</h3>
              <ul className="evid">{c.evidence.map((e, i) => <li key={i} className={e.s === "+" ? "p" : e.s === "-" ? "m" : "n"}><i>{e.s === "+" ? "!" : e.s === "-" ? "✓" : "i"}</i><span>{e.t}</span></li>)}</ul>
              <p className="sub" style={{ marginTop: 8 }}>Red means it points to a real loss. Green means it points to a false alarm. Grey is context.</p>
            </div>
          )}

          <h3 style={{ fontSize: 14, marginBottom: 8 }}>The numbers</h3>
          <dl className="dl">
            <dt>Before stopping</dt><dd>{L(s?.baseline ?? c.before)}</dd>
            {s && <><dt>While stopped</dt><dd>{L(s.trough)} lowest, {L(s.peak)} highest</dd></>}
            {s?.settled != null && <><dt>After driving off</dt><dd>{L(s.settled)}</dd></>}
            {c.expectedBurn > 0 && <><dt>Normal fuel use</dt><dd>{L(c.expectedBurn)} over the period</dd></>}
            {s?.maxSlope != null && <><dt>Parked tilt</dt><dd>Up to {s.maxSlope}°</dd></>}
            <dt>Driver</dt><dd>{c.driver}</dd>
            <dt>Status</dt><dd><Status value={c.status} />{c.resolvedAt && <span className="sub"> {fmtDateTime(c.resolvedAt)}</span>}</dd>
            {c.reviewNote && <><dt>Review note</dt><dd>{c.reviewNote}</dd></>}
          </dl>

          {write && mode === "false" && (
            <div style={{ marginTop: 22 }}>
              <Field label="What caused it?"><select className="select" value={cause} onChange={(e) => setCause(e.target.value)}>{CAUSES.map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Note" hint="Saved with the case and the alert."><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Yard slopes steeply at the north gate" /></Field>
            </div>
          )}
          {write && mode !== "false" && c.status !== "Confirmed" && (
            <div style={{ marginTop: 22 }}><Field label="Note (optional)" hint="Saved if you confirm the loss."><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
          )}
        </>
      )}
    </Drawer>
  );
}
