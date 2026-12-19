import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, Toggle } from "./ui";
import { ago, fmtDateTime } from "../utils";
import type { Catalog, CatalogField, Condition, CustomRule, RuleTest } from "../types";

type Draft = Omit<CustomRule, "id" | "triggered" | "lastTriggeredAt" | "createdBy" | "createdAt" | "summary"> & { id?: number };

const blank = (type: "alert" | "case"): Draft => ({
  name: "", description: "", enabled: true, type, match: "all", conditions: [], vehicle: null, severity: "Medium", message: "", category: "fuel", cooldownMinutes: 60,
  notifyEmail: false, notifySms: false, action: type === "case" ? "clear" : "", confidenceDelta: -20, cause: "",
});
const c = (field: string, op: string, value: Condition["value"]): Condition => ({ field, op, value });

const EXAMPLES: { label: string; draft: Draft }[] = [
  { label: "Ignore small losses at a sloping parking spot", draft: { ...blank("case"), name: "Sloping yard, small losses", description: "The yard slopes, so small dips are the gauge and not theft.", action: "clear", cause: "Sloping yard", conditions: [c("area", "contains", "Yard name"), c("loss_litres", "lt", 25)] } },
  { label: "Trust a loss less when the tracker went quiet", draft: { ...blank("case"), name: "Long tracker silence", action: "adjust", confidenceDelta: -20, conditions: [c("gap_minutes", "gt", 120)] } },
  { label: "Always have a manager look at big losses", draft: { ...blank("case"), name: "Big losses need a person", action: "hold", conditions: [c("loss_pct", "gte", 25)] } },
  { label: "Alert when a vehicle moves after hours", draft: { ...blank("alert"), name: "Moving after hours", severity: "High", category: "activity", message: "{plate} is moving at {speed} km/h at {hour}:00.", conditions: [c("speed", "gt", 5), c("hour", "gte", 22)] } },
  { label: "Alert when the tank is nearly empty on the road", draft: { ...blank("alert"), name: "Low fuel on the road", severity: "Medium", message: "{plate} has {fuel_pct}% fuel left and is still driving.", conditions: [c("fuel_pct", "lt", 15), c("speed", "gt", 5)] } },
];

function defaults(f: CatalogField, ops: Catalog["ops"]): Condition {
  return { field: f.key, op: ops[f.kind][0].key, value: f.kind === "bool" ? true : f.kind === "choice" ? f.choices![0][0] : "" };
}

function sentence(d: Draft, cat: Catalog): string {
  const fields = cat[d.type].fields;
  const parts = d.conditions.map((x) => {
    const f = fields.find((y) => y.key === x.field);
    if (!f) return "";
    const op = cat.ops[f.kind].find((o) => o.key === x.op)?.label ?? x.op;
    const v = f.kind === "bool" ? (x.value ? "yes" : "no") : f.kind === "choice" ? f.choices?.find((ch) => ch[0] === String(x.value))?.[1] ?? "" : String(x.value === "" ? "..." : x.value);
    return `${f.label.toLowerCase()} ${op} ${v}${f.kind === "number" && f.unit && !f.unit.startsWith("0 to") && !f.unit.includes("score") ? ` ${f.unit.split(",")[0]}` : ""}`;
  }).filter(Boolean);
  const when = parts.join(d.match === "all" ? " and " : " or ") || "...";
  if (d.type === "alert") return `When ${when}, raise a ${d.severity.toLowerCase()}-severity alert.`;
  const then = d.action === "clear" ? "clear it as a false alarm" : d.action === "hold" ? "hold it for manager review, without an alert"
    : `${d.confidenceDelta > 0 ? "raise" : "lower"} its confidence by ${Math.abs(d.confidenceDelta)} points`;
  return `For a fuel case where ${when}: ${then}.`;
}

function ConditionRow({ cond, fields, cat, onChange, onRemove }: { cond: Condition; fields: CatalogField[]; cat: Catalog; onChange: (c: Condition) => void; onRemove: () => void }) {
  const f = fields.find((x) => x.key === cond.field) ?? fields[0];
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
      <select className="select" style={{ flex: "2 1 190px" }} aria-label="Field" value={f.key} onChange={(e) => onChange(defaults(fields.find((x) => x.key === e.target.value)!, cat.ops))}>
        {fields.map((x) => <option key={x.key} value={x.key}>{x.label}{x.unit && x.kind === "number" ? ` (${x.unit})` : ""}</option>)}
      </select>
      <select className="select" style={{ flex: "1 1 120px" }} aria-label="Comparison" value={cond.op} onChange={(e) => onChange({ ...cond, op: e.target.value })}>
        {cat.ops[f.kind].map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
      {f.kind === "bool" ? (
        <select className="select" style={{ flex: "1 1 90px" }} aria-label="Value" value={cond.value ? "yes" : "no"} onChange={(e) => onChange({ ...cond, value: e.target.value === "yes" })}><option value="yes">Yes</option><option value="no">No</option></select>
      ) : f.kind === "choice" ? (
        <select className="select" style={{ flex: "1 1 130px" }} aria-label="Value" value={String(cond.value)} onChange={(e) => onChange({ ...cond, value: e.target.value })}>{f.choices!.map((ch) => <option key={ch[0]} value={ch[0]}>{ch[1]}</option>)}</select>
      ) : (
        <input className="input" style={{ flex: "1 1 110px" }} aria-label="Value" type={f.kind === "number" ? "number" : "text"} step="any" value={String(cond.value)} onChange={(e) => onChange({ ...cond, value: e.target.value })} />
      )}
      <Button size="sm" onClick={onRemove} aria-label="Remove condition">Remove</Button>
    </div>
  );
}

function RuleEditor({ initial, cat, onClose }: { initial: Draft; cat: Catalog; onClose: () => void }) {
  const { vehicles } = useData();
  const qc = useQueryClient();
  const { run, busy, error } = useSubmit();
  const [d, setD] = useState<Draft>(initial);
  const [test, setTest] = useState<RuleTest | null>(null);
  const [testErr, setTestErr] = useState("");
  const fields = cat[d.type].fields;
  const set = (p: Partial<Draft>) => { setD({ ...d, ...p }); setTest(null); };
  const body = () => ({ ...d, conditions: d.conditions.map((x) => { const f = fields.find((y) => y.key === x.field); return f?.kind === "number" ? { ...x, value: x.value === "" ? "" : Number(x.value) } : x; }) });
  const checkIt = async () => {
    setTest(null); setTestErr("");
    try { setTest(await api<RuleTest>("/fuel/custom-rules/test/", { method: "POST", body: body() })); } catch (e) { setTestErr(e instanceof Error ? e.message : "Could not test the rule."); }
  };
  const save = () => run(async () => {
    await api(d.id ? `/fuel/custom-rules/${d.id}/` : "/fuel/custom-rules/", { method: d.id ? "PATCH" : "POST", body: body() });
    await qc.invalidateQueries({ queryKey: ["fuel-custom-rules"] });
    onClose();
  }, d.id ? "Rule saved" : "Rule created");
  const switchType = (t: "alert" | "case") => { if (t !== d.type) { setD({ ...blank(t), name: d.name, description: d.description, vehicle: d.vehicle }); setTest(null); } };

  return (
    <Drawer wide title={d.id ? "Edit custom rule" : "New custom rule"} subtitle="For a situation the built-in rules do not cover" onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button onClick={checkIt}>Test on past data</Button><Button variant="primary" disabled={busy} onClick={save}>{d.id ? "Save changes" : "Create rule"}</Button></>}>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!d.id && d.conditions.length === 0 && (
        <Field label="Start from an example" hint="Fills in the form so you can adjust it.">
          <select className="select" value="" onChange={(e) => { if (e.target.value) { setD(EXAMPLES[Number(e.target.value)].draft); setTest(null); } }}>
            <option value="">Choose an example (optional)</option>{EXAMPLES.map((x, i) => <option key={x.label} value={i}>{x.label}</option>)}
          </select>
        </Field>
      )}
      <Field label="What should this rule do?">
        <div style={{ display: "grid", gap: 8 }}>
          {([["case", "Handle a fuel case differently", "Clear a suspected loss as a false alarm, hold it for review, or change how much it is trusted."], ["alert", "Raise an alert", "Warn managers when a vehicle's reading matches a condition you define."]] as const).map(([t, title, text]) => (
            <label key={t} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: 12, border: `1px solid ${d.type === t ? "var(--pr)" : "var(--line)"}`, borderRadius: 8, cursor: "pointer" }}>
              <input type="radio" name="rtype" checked={d.type === t} onChange={() => switchType(t)} style={{ marginTop: 3 }} /><span><b>{title}</b><span className="sub">{text}</span></span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="Name" hint="Shown in cases and alerts. Up to 60 characters."><input className="input" maxLength={60} value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Why does this rule exist? (optional)"><input className="input" maxLength={300} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="So the next person understands it" /></Field>
      <Field label="Applies to"><select className="select" value={d.vehicle ?? ""} onChange={(e) => set({ vehicle: e.target.value || null })}><option value="">All vehicles</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.id}</option>)}</select></Field>

      <h3 style={{ fontSize: 14, margin: "20px 0 8px" }}>Conditions</h3>
      {d.conditions.length > 1 && (
        <p style={{ margin: "0 0 10px" }}>The rule applies when <select className="select" style={{ display: "inline-block", width: "auto" }} value={d.match} onChange={(e) => set({ match: e.target.value as "all" | "any" })}><option value="all">all</option><option value="any">any</option></select> of these are true:</p>
      )}
      {d.conditions.map((x, i) => <ConditionRow key={i} cond={x} fields={fields} cat={cat} onChange={(n) => set({ conditions: d.conditions.map((y, j) => (j === i ? n : y)) })} onRemove={() => set({ conditions: d.conditions.filter((_, j) => j !== i) })} />)}
      {d.conditions.length < 8 && <Button size="sm" onClick={() => set({ conditions: [...d.conditions, defaults(fields[0], cat.ops)] })}>Add a condition</Button>}

      <h3 style={{ fontSize: 14, margin: "22px 0 8px" }}>{d.type === "alert" ? "The alert" : "What happens to a matching case"}</h3>
      {d.type === "alert" ? (
        <>
          <div className="grid c2">
            <Field label="Severity"><select className="select" value={d.severity} onChange={(e) => set({ severity: e.target.value as Draft["severity"] })}>{["High", "Medium", "Low"].map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Shown under"><select className="select" value={d.category} onChange={(e) => set({ category: e.target.value as Draft["category"] })}><option value="fuel">Fuel</option><option value="activity">Activity</option><option value="safety">Safety</option></select></Field>
          </div>
          <Field label="Message" hint="You can use {plate}, {speed}, {fuel_pct}, {fuel_litres}, {level_change}, {hour} and the other field names in curly brackets."><input className="input" maxLength={300} value={d.message} onChange={(e) => set({ message: e.target.value })} placeholder="{plate} matched this rule" /></Field>
          <Field label="Do not repeat for" hint="Stops the same vehicle from raising this alert again straight away."><div style={{ display: "flex", gap: 8, alignItems: "center" }}><input className="input" type="number" min="0" style={{ width: 100 }} value={d.cooldownMinutes} onChange={(e) => set({ cooldownMinutes: Number(e.target.value) })} /><span className="sub">minutes</span></div></Field>
          <div style={{ display: "flex", gap: 24 }}><label style={{ display: "flex", gap: 8, alignItems: "center" }}><Toggle checked={d.notifyEmail} onChange={(v) => set({ notifyEmail: v })} label="Email managers" />Email managers</label><label style={{ display: "flex", gap: 8, alignItems: "center" }}><Toggle checked={d.notifySms} onChange={(v) => set({ notifySms: v })} label="Text managers" />Text managers</label></div>
        </>
      ) : (
        <>
          <Field label="Action"><select className="select" value={d.action} onChange={(e) => set({ action: e.target.value as Draft["action"] })}>
            <option value="clear">Clear it as a false alarm</option><option value="hold">Hold it for manager review, no alert</option><option value="adjust">Change the confidence score</option></select></Field>
          {d.action === "adjust" && <Field label="Change confidence by" hint="Negative numbers make the system trust the loss less. Confirmation needs 70 by default."><input className="input" type="number" min="-60" max="60" style={{ width: 120 }} value={d.confidenceDelta} onChange={(e) => set({ confidenceDelta: Number(e.target.value) })} /></Field>}
          {d.action === "clear" && <Field label="Cause to record" hint="Shown on the cleared case, e.g. Sloping yard."><input className="input" maxLength={60} value={d.cause} onChange={(e) => set({ cause: e.target.value })} /></Field>}
          <p className="sub">Every time this rule applies, the case records that your rule was responsible, and cleared cases stay visible under “Cleared automatically”.</p>
        </>
      )}

      <div className="verdict" style={{ marginTop: 20 }}><b>In plain words</b><p>{sentence(d, cat)}</p></div>
      {testErr && <ErrorNote>{testErr}</ErrorNote>}
      {test && (
        <div className={`verdict ${test.matched ? "wa" : "ok"}`}>
          <b>{test.matched === 0 ? "It would not have applied" : `It would have applied to ${test.matched} of ${test.examined} ${test.unit}`}{test.alerts != null && test.matched ? `, raising ${test.alerts} alert${test.alerts === 1 ? "" : "s"}` : ""}</b>
          <p>{test.note || `Looked back ${test.days} days. Nothing was changed.`}</p>
          {test.samples.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{test.samples.map((s, i) => <li key={i}>{String(s.vehicle)} · {fmtDateTime(String(s.at))}{s.status ? ` · ${s.status}` : ""}</li>)}</ul>}
        </div>
      )}
    </Drawer>
  );
}

export function CustomRulesCard() {
  const { can } = useAuth();
  const write = can("rules", "w");
  const act = useAction();
  const qc = useQueryClient();
  const rules = useApi<CustomRule[]>(["fuel-custom-rules"], "/fuel/custom-rules/");
  const catalog = useApi<Catalog>(["fuel-rule-catalog"], "/fuel/custom-rules/catalog/");
  const [editing, setEditing] = useState<Draft | null>(null);
  const reload = () => qc.invalidateQueries({ queryKey: ["fuel-custom-rules"] });
  const toggle = (r: CustomRule, v: boolean) => act(async () => { await api(`/fuel/custom-rules/${r.id}/`, { method: "PATCH", body: { enabled: v } }); await reload(); }, v ? "Rule turned on" : "Rule turned off");
  const remove = (r: CustomRule) => { if (window.confirm(`Delete “${r.name}”? Cases it already handled keep their history.`)) void act(async () => { await api(`/fuel/custom-rules/${r.id}/`, { method: "DELETE" }); await reload(); }, "Rule deleted"); };
  const list = rules.data ?? [];

  return (
    <>
      <Card className="mt" flush title="Custom rules" description="Rules you write yourself for situations the built-in rules did not foresee. They are tested on past data before you rely on them."
        action={write && catalog.data ? <Button variant="primary" size="sm" onClick={() => setEditing(blank("case"))}>New rule</Button> : undefined}>
        {list.length === 0 ? <Empty text={write ? "No custom rules yet. Use one when a new false alarm, or a new thing worth an alert, turns up." : "No custom rules have been written."} /> : (
          <div className="tw"><table><thead><tr><th>Rule</th><th>Applies to</th><th className="r">Times used</th><th>On</th>{write && <th />}</tr></thead><tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: "normal", minWidth: 300 }}><b>{r.name}</b> <Badge tone={r.type === "alert" ? "info" : "neutral"}>{r.type === "alert" ? "Alert" : "Fuel case"}</Badge><span className="sub">{r.summary}</span>{r.description && <span className="sub">{r.description}</span>}</td>
                <td>{r.vehicle ?? "All vehicles"}</td>
                <td className="r">{r.triggered}{r.lastTriggeredAt && <span className="sub">{ago(r.lastTriggeredAt)}</span>}</td>
                <td><Toggle checked={r.enabled} label={`Enable ${r.name}`} onChange={(v) => write && toggle(r, v)} disabled={!write} /></td>
                {write && <td style={{ whiteSpace: "nowrap" }}><Button size="sm" onClick={() => setEditing({ ...r })}>Edit</Button> <Button size="sm" onClick={() => remove(r)}>Delete</Button></td>}
              </tr>
            ))}
          </tbody></table></div>
        )}
      </Card>
      {editing && catalog.data && <RuleEditor initial={editing} cat={catalog.data} onClose={() => setEditing(null)} />}
    </>
  );
}
