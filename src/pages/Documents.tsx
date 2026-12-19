import { useState, type FormEvent } from "react";
import { Paperclip, Plus, Trash2 } from "lucide-react";
import { api, fileUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useAction, useSubmit } from "../hooks";
import { Badge, Button, Card, Drawer, Empty, ErrorNote, Field, PageHeader, Stat } from "../components/ui";
import { daysUntil, fmtDate, toneFor } from "../utils";

const TYPES = ["Insurance", "Inspection", "Licence", "Permit", "Other"];

export default function Documents() {
  const { documents, vehicles, drivers, refresh } = useData();
  const { can } = useAuth();
  const write = can("documents", "w");
  const act = useAction();
  const { run, busy, error, reset } = useSubmit();
  const [type, setType] = useState("All");
  const [show, setShow] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ name: "", type: "Insurance", owner: "", expiry: "" });
  const list = documents.filter((d) => type === "All" || d.type === type).sort((a, b) => a.expiry.localeCompare(b.expiry));
  const n = (l: string) => documents.filter((d) => d.status === l).length;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      const fd = new FormData();
      Object.entries({ ...f, owner: f.owner || vehicles[0]?.id || "" }).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append("file", file);
      await api("/documents/", { method: "POST", body: fd });
      await refresh("documents", "alerts");
    }, "Document added");
    if (ok) { setShow(false); setFile(null); setF({ ...f, name: "", expiry: "" }); }
  };
  const remove = async (id: number, name: string) => { if (window.confirm(`Delete “${name}”?`)) await act(async () => { await api(`/documents/${id}/`, { method: "DELETE" }); await refresh("documents"); }, "Document deleted"); };

  return (
    <>
      <PageHeader title="Documents" description="Insurance, inspections, licences and permits, with alerts before they expire."
        actions={write ? <Button variant="primary" onClick={() => { reset(); setShow(true); }}><Plus size={16} />Add document</Button> : undefined} />
      <div className="grid c3">
        <Stat label="Expired" value={String(n("Expired"))} tone="er" hint="Renew immediately" />
        <Stat label="Expiring within 60 days" value={String(n("Expiring soon"))} tone="wa" /><Stat label="Valid" value={String(n("Valid"))} tone="ok" />
      </div>
      <Card className="mt" flush>
        <div className="filters"><select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="Document type">
          <option value="All">All types</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="tw"><table><thead><tr><th>Document</th><th>Type</th><th>Belongs to</th><th>Expiry date</th><th>Status</th><th /></tr></thead><tbody>
          {list.map((d) => { const days = daysUntil(d.expiry); return (
            <tr key={d.id}><td><b>{d.name}</b>{d.file && <> <a href={fileUrl(d.file)!} target="_blank" rel="noreferrer" aria-label="Open file"><Paperclip size={13} /></a></>}</td><td>{d.type}</td><td>{d.owner}</td>
              <td>{fmtDate(d.expiry)}<span className="sub">{days < 0 ? `${-days} days ago` : `in ${days} days`}</span></td><td><Badge tone={toneFor(d.status)}>{d.status}</Badge></td>
              <td className="r">{write && <Button size="sm" variant="ghost" aria-label={`Delete ${d.name}`} onClick={() => remove(d.id, d.name)}><Trash2 size={15} /></Button>}</td></tr>); })}
        </tbody></table>{list.length === 0 && <Empty text="No documents yet." />}</div>
      </Card>
      {show && (
        <Drawer title="Add document" onClose={() => setShow(false)} footer={<><Button onClick={() => setShow(false)}>Cancel</Button><Button variant="primary" disabled={busy} onClick={() => (document.getElementById("docform") as HTMLFormElement).requestSubmit()}>{busy ? "Saving..." : "Save document"}</Button></>}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <form id="docform" onSubmit={save}>
            <Field label="Document name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <div className="row2">
              <Field label="Type"><select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Expiry date"><input className="input" type="date" required value={f.expiry} onChange={(e) => setF({ ...f, expiry: e.target.value })} /></Field>
            </div>
            <Field label="Belongs to"><select className="select" value={f.owner || vehicles[0]?.id || ""} onChange={(e) => setF({ ...f, owner: e.target.value })}>
              <optgroup label="Vehicles">{vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</optgroup>
              <optgroup label="Drivers">{drivers.map((d) => <option key={d.id}>{d.name}</option>)}</optgroup></select></Field>
            <Field label="File (optional)" hint="PDF or image, up to 10 MB."><input className="input" type="file" accept=".pdf,image/*" style={{ height: "auto", padding: 10 }} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}
