let currency = "KES";
export const setCurrency = (c: string) => { currency = c; };
export const cur = () => currency;

export const kes = (n: number) => `${currency} ${Math.round(n).toLocaleString("en-KE")}`;
export const num = (n: number) => n.toLocaleString("en-KE");
// Date-only values (YYYY-MM-DD) are parsed as local dates so they never shift a day across time zones
const parse = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
export const fmtDate = (iso: string | null) =>
  iso ? parse(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const fmtDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const daysUntil = (iso: string) => {
  const a = new Date(iso + "T00:00:00").getTime();
  const b = new Date(isoToday() + "T00:00:00").getTime();
  return Math.round((a - b) / 86_400_000);
};
export const ago = (iso: string | null) => {
  if (!iso) return "No data yet";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmtDate(iso);
};

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
const tones: Record<string, Tone> = {
  Moving: "success", Idle: "warning", Parked: "neutral", Offline: "danger",
  Overdue: "danger", "Due soon": "warning", "On track": "success", Completed: "neutral",
  High: "danger", Medium: "warning", Low: "neutral",
  Open: "info", Resolved: "neutral",
  Verified: "success", Flagged: "danger", Reviewed: "info",
  Active: "success", Suspended: "danger", Invited: "info",
  Valid: "success", "Expiring soon": "warning", Expired: "danger",
  Pass: "success", Caution: "warning", Fail: "danger", Refused: "danger",
  Verifying: "info", Provisional: "warning", "Needs review": "warning", Confirmed: "danger", Cleared: "success", Dismissed: "neutral",
  OK: "success", Frozen: "danger", Silent: "warning", "No data": "neutral",
};
export const toneFor = (v: string): Tone => tones[v] ?? "neutral";

export const expiryLabel = (iso: string | null) => {
  if (!iso) return "Valid";
  const d = daysUntil(iso);
  return d < 0 ? "Expired" : d <= 60 ? "Expiring soon" : "Valid";
};

/** Downloads rows as a CSV file generated in the browser (used for already-loaded, filtered tables). */
export function downloadCsv(name: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = "\ufeff" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
