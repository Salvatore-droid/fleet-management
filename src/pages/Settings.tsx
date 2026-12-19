import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Copy, Download, Plus } from "lucide-react";
import { api, download, ingestUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useApi, useSubmit } from "../hooks";
import { useToast } from "../context/ToastContext";
import { Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Status, Tabs, Toggle } from "../components/ui";
import { fmtDateTime } from "../utils";
import type { Device } from "../types";
import { useQueryClient } from "@tanstack/react-query";

const ROLES: [string, string][] = [
  ["Administrator", "Full access, including users, settings and all data."], ["Fleet Manager", "Manage vehicles, drivers, fuel, maintenance and alerts; view reports."],
  ["Workshop", "View and complete maintenance tasks and record repairs."], ["Finance", "View fuel spend and costs; export reports."],
  ["Driver", "Record fuel and daily checks; view own vehicle and score."], ["Viewer", "Read-only access."],
];
const ALL_TABS = [
  { id: "company", label: "Company", need: "dashboard" }, { id: "users", label: "Users and roles", need: "users" }, { id: "notifications", label: "Notifications", need: "settings" },
  { id: "activity", label: "Activity log", need: "audit" }, { id: "data", label: "Data and backup", need: "reports" }, { id: "integrations", label: "Devices", need: "devices" },
] as const;

export default function Settings() {
  const { tab } = useParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const tabs = ALL_TABS.filter((t) => can(t.need));
  if (!tab) return <Navigate to="/settings/company" replace />;
  const id = tabs.some((t) => t.id === tab) ? tab : "company";
  return (
    <>
      <PageHeader title="Settings" description="Company preferences, team access, notifications, data and devices." />
      <Tabs value={id} onChange={(t) => nav(`/settings/${t}`)} tabs={tabs.map((t) => ({ id: t.id, label: t.label }))} />
      {id === "company" && <Company />}{id === "users" && <UsersTab />}{id === "notifications" && <Notifications />}
      {id === "activity" && <Activity />}{id === "data" && <DataTab />}{id === "integrations" && <Devices />}
    </>
  );
}

function Company() {
  const { company, refresh } = useData();
  const { can } = useAuth();
  const write = can("settings", "w");
  const qc = useQueryClient();
  const { run, busy, error } = useSubmit();
  const [f, setF] = useState(company);
  useEffect(() => setF(company), [company]);
  if (!f) return null;
  const save = (e: FormEvent) => { e.preventDefault(); void run(async () => { await api("/settings/company/", { method: "PUT", body: f }); await qc.invalidateQueries({ queryKey: ["company"] }); await refresh(); }, "Company settings saved"); };
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });
  return (
    <Card title="Company preferences" description="These settings apply to everyone in your organisation.">
      <form style={{ maxWidth: 560 }} onSubmit={save}>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Company name"><input className="input" disabled={!write} value={f.companyName} onChange={(e) => set("companyName", e.target.value)} /></Field>
        <div className="row2">
          <Field label="Currency"><select className="select" disabled={!write} value={f.currency} onChange={(e) => set("currency", e.target.value)}>{["KES", "UGX", "TZS", "RWF", "ETB", "NGN", "ZAR", "USD", "EUR", "GBP"].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Time zone"><select className="select" disabled={!write} value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>{["Africa/Nairobi", "Africa/Kampala", "Africa/Dar_es_Salaam", "Africa/Lagos", "Africa/Johannesburg", "UTC"].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Distance unit"><select className="select" disabled={!write} value={f.distanceUnit} onChange={(e) => set("distanceUnit", e.target.value)}><option>Kilometres</option><option>Miles</option></select></Field>
          <Field label="Fuel unit"><select className="select" disabled={!write} value={f.fuelUnit} onChange={(e) => set("fuelUnit", e.target.value)}><option>Litres</option><option>Gallons</option></select></Field>
        </div>
        {write ? <Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button> : <p className="sub">Only administrators can change these settings.</p>}
      </form>
    </Card>
  );
}

function UsersTab() {
  const { users, drivers, refresh } = useData();
  const { user: me } = useAuth();
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ name: "", email: "", role: "Viewer", phone: "", driverId: "" });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(async () => { await api("/users/", { method: "POST", body: { ...f, driverId: f.role === "Driver" && f.driverId ? +f.driverId : undefined } }); await refresh("drivers"); await refresh("users", "audit"); }, `Invitation sent to ${f.email}`)) { setShow(false); setF({ name: "", email: "", role: "Viewer", phone: "", driverId: "" }); }
  };
  const call = (path: string, method: string, msg: string) => act(async () => { await api(path, { method }); await refresh("users", "audit"); }, msg);
  return (
    <>
      <Card title="Team members" flush action={<Button variant="primary" size="sm" onClick={() => { reset(); setShow(true); }}><Plus size={15} />Invite user</Button>}>
        <div className="tw"><table><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Last active</th><th /></tr></thead><tbody>
          {users.map((u) => (
            <tr key={u.id} style={u.isActive ? undefined : { opacity: 0.55 }}><td><b>{u.name}</b><span className="sub">{u.email}</span></td>
              <td><select className="select" style={{ width: 150, height: 32 }} disabled={u.id === me?.id || !u.isActive} value={u.role} aria-label={`Role for ${u.name}`}
                onChange={(e) => act(async () => { await api(`/users/${u.id}/`, { method: "PATCH", body: { role: e.target.value } }); await refresh("users", "audit"); }, "Role updated")}>
                {ROLES.map(([r]) => <option key={r}>{r}</option>)}</select></td>
              <td>{u.isActive ? <Status value={u.status} /> : <span className="badge neutral">Deactivated</span>}</td>
              <td>{u.lastActive ? fmtDateTime(u.lastActive) : "-"}</td>
              <td className="r">
                {u.status === "Invited" && u.isActive && <Button size="sm" onClick={() => call(`/users/${u.id}/resend_invite/`, "POST", "Invitation sent again")}>Resend invite</Button>}{" "}
                {u.id !== me?.id && (u.isActive ? <Button size="sm" variant="danger" onClick={() => window.confirm(`Deactivate ${u.name}? They will no longer be able to sign in.`) && call(`/users/${u.id}/`, "DELETE", "User deactivated")}>Deactivate</Button>
                  : <Button size="sm" onClick={() => call(`/users/${u.id}/reactivate/`, "POST", "User reactivated")}>Reactivate</Button>)}</td></tr>
          ))}
        </tbody></table></div>
      </Card>
      <Card className="mt" title="Role permissions" flush><div className="list">{ROLES.map(([r, d]) => <div key={r}><b style={{ width: 140 }}>{r}</b><span className="grow">{d}</span></div>)}</div></Card>
      {show && (
        <Drawer title="Invite user" subtitle="They will receive an email to set their password" onClose={() => setShow(false)} footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("uform") as HTMLFormElement).requestSubmit()}>{busy ? "Sending..." : "Send invitation"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="uform" onSubmit={save}>
            <Field label="Full name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Email address"><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Phone (optional)" hint="Used for SMS alerts."><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Role"><select className="select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map(([r]) => <option key={r}>{r}</option>)}</select></Field>
            {f.role === "Driver" && <Field label="Driver profile" hint="Links this sign-in to the driver's profile and vehicle so they can use the driver portal."><select className="select" required value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })}><option value="">Select driver</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.vehicle})</option>)}</select></Field>}
          </form>
        </Drawer>
      )}
    </>
  );
}

type Matrix = Record<string, { inApp: boolean; email: boolean; sms: boolean }>;
function Notifications() {
  const { can } = useAuth();
  const write = can("settings", "w");
  const act = useAction();
  const { data } = useApi<{ matrix: Matrix }>(["notifications"], "/settings/notifications/");
  const [m, setM] = useState<Matrix | null>(null);
  useEffect(() => { if (data) setM(data.matrix); }, [data]);
  if (!m) return null;
  const set = (t: string, k: "inApp" | "email" | "sms", v: boolean) => setM({ ...m, [t]: { ...m[t], [k]: v } });
  return (
    <Card title="Alert notifications" description="Choose how each type of alert is delivered to administrators and fleet managers." flush
      action={write ? <Button variant="primary" size="sm" onClick={() => act(() => api("/settings/notifications/", { method: "PUT", body: { matrix: m } }), "Notification settings saved")}>Save</Button> : undefined}>
      <div className="tw"><table><thead><tr><th>Alert type</th><th>In app</th><th>Email</th><th>SMS / WhatsApp</th></tr></thead><tbody>
        {Object.keys(m).map((t) => <tr key={t}><td><b>{t}</b></td>{(["inApp", "email", "sms"] as const).map((k) => <td key={k}><Toggle checked={k === "inApp" ? true : m[t][k]} disabled={k === "inApp" || !write} label={`${t} ${k}`} onChange={(v) => set(t, k, v)} /></td>)}</tr>)}
      </tbody></table></div>
      <p className="sub" style={{ padding: "14px 20px" }}>In-app alerts are always on. Email uses the server’s mail settings. SMS and WhatsApp need a messaging provider to be connected on the server and may carry per-message costs.</p>
    </Card>
  );
}

function Activity() {
  const { audit } = useData();
  return (
    <Card title="Activity log" description="A record of who changed what, and when." flush>
      <div className="tw"><table><thead><tr><th>Time</th><th>User</th><th>Action</th></tr></thead><tbody>
        {audit.map((a) => <tr key={a.id}><td>{fmtDateTime(a.time)}</td><td><b>{a.user}</b></td><td style={{ whiteSpace: "normal" }}>{a.action}</td></tr>)}
      </tbody></table>{audit.length === 0 && <Empty text="No activity recorded yet." />}</div>
    </Card>
  );
}

function DataTab() {
  const { can } = useAuth();
  const act = useAction();
  const toast = useToast();
  const exp = (kind: string, need: string) => can(need) && <Button key={kind} onClick={() => act(() => download(`/export/${kind}/`, undefined, `${kind}.csv`))}><Download size={16} />{kind[0].toUpperCase() + kind.slice(1)}</Button>;
  return (
    <div className="grid c2">
      <Card title="Export data" description="Download your records as CSV files."><div style={{ display: "grid", gap: 10 }}>{exp("vehicles", "vehicles")}{exp("drivers", "drivers")}{exp("fuel", "fuel")}</div></Card>
      <Card title="Backups and checks" description="Backups are part of your server or database hosting. See the README for the recommended setup.">
        {can("settings", "w") ? (
          <div style={{ display: "grid", gap: 10 }}>
            <p className="sub">Run the scheduled checks now: service and document due dates, licence expiry and fuel-versus-tank verification. They also run automatically every few minutes.</p>
            <div><Button onClick={() => act(async () => { const r = await api<{ alertsCreated: number }>("/system/run-checks/", { method: "POST" }); toast(`Checks complete: ${r.alertsCreated} new alert(s)`); })}>Run checks now</Button></div>
          </div>
        ) : <p className="sub">Only administrators can run system checks.</p>}
      </Card>
    </div>
  );
}

const KINDS = { all: "Tracker, sensor and alcohol tester", telemetry: "Tracker and fuel sensor", alcohol: "Alcohol tester" } as const;

function Devices() {
  const { vehicles } = useData();
  const act = useAction();
  const qc = useQueryClient();
  const toast = useToast();
  const { run, busy, error, reset } = useSubmit();
  const { data: devices = [] } = useApi<Device[]>(["devices"], "/devices/");
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ name: "", vehicle: "", kind: "all" });
  const [created, setCreated] = useState<string | null>(null);
  const reload = () => qc.invalidateQueries({ queryKey: ["devices"] });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    await run(async () => { const d = await api<Device>("/devices/", { method: "POST", body: { name: f.name, kind: f.kind, vehicle: f.vehicle || null } }); setCreated(d.key ?? null); await reload(); });
  };
  const sample = `curl -X POST ${ingestUrl()} \\\n  -H "X-Device-Key: <your key>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"plate":"KDA 214X","lat":-1.2921,"lng":36.8219,"speed":62,\n       "ignition":true,"fuel_pct":71.5,"odometer":84210}'`;
  const alcoholSample = `curl -X POST ${ingestUrl().replace("telemetry", "alcohol")} \\\n  -H "X-Device-Key: <your key>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"plate":"KDA 214X","badge":"RF-0001","reading":0,"unit":"ug100",\n       "test_type":"Interlock start","ignition_blocked":false,"external_id":"T-10234"}'`;
  return (
    <>
      <Card title="Device keys" description="Trackers, fuel sensors or a bridge service (for example Firebase) use a key to send readings to this system." flush
        action={<Button variant="primary" size="sm" onClick={() => { reset(); setCreated(null); setF({ name: "", vehicle: "", kind: "all" }); setShow(true); }}><Plus size={15} />Create key</Button>}>
        <div className="tw"><table><thead><tr><th>Name</th><th>Type</th><th>Vehicle</th><th>Key</th><th>Last reading</th><th /></tr></thead><tbody>
          {devices.map((d) => <tr key={d.id}><td><b>{d.name}</b></td><td>{KINDS[d.kind]}</td><td>{d.vehicle ?? "Any vehicle (plate in each reading)"}</td><td><span className="kbd">{d.keyPrefix}…</span></td><td>{d.lastSeen ? fmtDateTime(d.lastSeen) : "Never"}</td>
            <td className="r"><Button size="sm" variant="danger" onClick={() => window.confirm(`Revoke “${d.name}”? Devices using this key will stop working.`) && act(async () => { await api(`/devices/${d.id}/`, { method: "DELETE" }); await reload(); }, "Key revoked")}>Revoke</Button></td></tr>)}
        </tbody></table>{devices.length === 0 && <Empty text="No device keys yet." />}</div>
      </Card>
      <Card className="mt" title="Sending readings" description="Each reading updates the vehicle’s position, fuel level, trips and alerts.">
        <p className="sub" style={{ marginBottom: 12 }}>Send one reading, or a list as <span className="kbd">{`{"readings": [...]}`}</span>. Fields: plate, at, lat, lng, speed, ignition, odometer, fuel_pct or fuel_litres, event (harsh_braking or speeding).</p>
        <div className="pre">{sample}</div>
        <p className="sub" style={{ margin: "18px 0 12px" }}>Alcohol tester results go to <span className="kbd">{ingestUrl().replace("telemetry", "alcohol")}</span>. Identify the driver with <span className="kbd">badge</span> (set on the driver profile). Re-sending the same <span className="kbd">external_id</span> is ignored, so devices can safely retry. Units: ug100 (µg per 100 ml of breath), mgl, bac, permille.</p>
        <div className="pre">{alcoholSample}</div>
      </Card>
      {show && (
        <Drawer title={created ? "Copy your key now" : "Create device key"} onClose={() => { setShow(false); setCreated(null); }}
          footer={created ? <Button variant="primary" onClick={() => { setShow(false); setCreated(null); }}>Done</Button> : <><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("devform") as HTMLFormElement).requestSubmit()}>{busy ? "Creating..." : "Create key"}</Button></>}>
          {created ? (
            <>
              <p style={{ marginBottom: 12 }}>This key is shown only once. Store it securely in the device or bridge configuration.</p>
              <div className="pre" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{created}</div>
              <div style={{ marginTop: 12 }}><Button onClick={() => { void navigator.clipboard.writeText(created); toast("Key copied"); }}><Copy size={15} />Copy key</Button></div>
            </>
          ) : (
            <>
              {error && <ErrorNote>{error}</ErrorNote>}
              <form id="devform" onSubmit={save}>
                <Field label="Name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Tracker for KDA 214X" /></Field>
                <Field label="What will this key send?" hint="Use the narrowest type. A key that can only send alcohol tests cannot be used to send locations, and the other way round."><select className="select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}</select></Field>
                <Field label="Vehicle" hint="Optional. Tie the key to one vehicle, or leave empty for a bridge that sends readings for many vehicles."><select className="select" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })}><option value="">Any vehicle</option>{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select></Field>
              </form>
            </>
          )}
        </Drawer>
      )}
    </>
  );
}
