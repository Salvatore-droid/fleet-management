/** Thin fetch wrapper: JWT auth with automatic refresh, snake_case <-> camelCase conversion and friendly errors. */
const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "/api").replace(/\/$/, "");
const ACCESS = "fleet.access";
const REFRESH = "fleet.refresh";

export const apiBase = BASE;

export const tokens = {
  get access() { return localStorage.getItem(ACCESS); },
  get refresh() { return localStorage.getItem(REFRESH); },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() { localStorage.removeItem(ACCESS); localStorage.removeItem(REFRESH); },
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) { super(message); }
}

const toCamel = (s: string) => (/^[a-z0-9]+(_[a-z0-9]+)+$/.test(s) ? s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase()) : s);
const toSnake = (s: string) => (/^[a-z][a-zA-Z0-9]*$/.test(s) ? s.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase()) : s);

function convert(v: unknown, fn: (k: string) => string): unknown {
  if (Array.isArray(v)) return v.map((x) => convert(x, fn));
  if (v && typeof v === "object" && !(v instanceof FormData) && !(v instanceof Blob)) {
    return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [fn(k), convert(x, fn)]));
  }
  return v;
}

function describe(data: unknown, status: number): { message: string; fields: Record<string, string> } {
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.detail === "string") return { message: d.detail, fields: {} };
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(d)) fields[toCamel(k)] = Array.isArray(v) ? String(v[0]) : typeof v === "string" ? v : JSON.stringify(v);
    const first = Object.entries(fields)[0];
    if (first) {
      const label = first[0] === "nonFieldErrors" ? "" : first[0].replace(/([A-Z])/g, " $1").toLowerCase();
      return { message: label ? `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${first[1]}` : first[1], fields };
    }
  }
  return { message: status >= 500 ? "The server had a problem. Please try again." : `Request failed (${status}).`, fields: {} };
}

let refreshing: Promise<boolean> | null = null;
async function refreshAccess(): Promise<boolean> {
  if (!tokens.refresh) return false;
  refreshing ??= fetch(`${BASE}/auth/refresh/`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh: tokens.refresh }) })
    .then(async (r) => {
      if (!r.ok) return false;
      const d = await r.json();
      tokens.set(d.access, d.refresh);
      return true;
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}

interface Opts { method?: string; body?: unknown; query?: Record<string, string | number | undefined | null>; auth?: boolean }

async function send(path: string, opts: Opts, retry = true): Promise<Response> {
  const url = new URL(`${BASE}${path}`, window.location.origin);
  Object.entries(opts.query ?? {}).forEach(([k, v]) => v != null && v !== "" && url.searchParams.set(k, String(v)));
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(convert(opts.body, toSnake)); }
  if (opts.auth !== false && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
  let res: Response;
  try {
    res = await fetch(url, { method: opts.method ?? "GET", headers, body });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
  }
  if (res.status === 401 && retry && opts.auth !== false && (await refreshAccess())) return send(path, opts, false);
  if (res.status === 401 && opts.auth !== false && tokens.access) {
    tokens.clear();
    window.dispatchEvent(new Event("fleet:logout"));
  }
  return res;
}

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const res = await send(path, opts);
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const { message, fields } = describe(data, res.status);
    throw new ApiError(message, res.status, fields);
  }
  return convert(data, toCamel) as T;
}

/** Downloads a file (CSV, Excel, PDF) from an authenticated endpoint. */
export async function download(path: string, query: Opts["query"], fallbackName: string) {
  const res = await send(path, { query });
  if (!res.ok) throw new ApiError(describe(await res.json().catch(() => null), res.status).message, res.status);
  const name = /filename="?([^"]+)"?/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const apiOrigin = () => (BASE.startsWith("http") ? new URL(BASE).origin : window.location.origin);
/** Absolute URL for uploaded files (receipts, documents). */
export const fileUrl = (path: string | null) => (path ? (path.startsWith("http") ? path : `${apiOrigin()}${path}`) : null);
export const ingestUrl = () => `${BASE.startsWith("http") ? BASE : window.location.origin + BASE}/ingest/telemetry/`;

/** Public start-up settings from the server (for example the Google client ID). Throws if the server cannot be reached. */
export async function publicConfig(): Promise<{ googleClientId: string }> {
  const ctl = new AbortController();
  const t = window.setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(new URL(`${BASE}/auth/config/`, window.location.origin), { signal: ctl.signal });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error("not the API");
    return (await r.json()) as { googleClientId: string };
  } finally { window.clearTimeout(t); }
}
