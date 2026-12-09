import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, X } from "lucide-react";
import { toneFor, type Tone } from "../utils";

export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`badge ${tone}`}>{children}</span>
);
export const Status = ({ value }: { value: string }) => <Badge tone={toneFor(value)}>{value}</Badge>;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; size?: "sm" };
export function Button({ variant, size, className = "", ...p }: BtnProps) {
  return <button type="button" className={`btn ${variant ?? ""} ${size ?? ""} ${className}`} {...p} />;
}

export function PageHeader({ title, description, actions, crumbs }: {
  title: string; description?: string; actions?: ReactNode; crumbs?: { label: string; to?: string }[];
}) {
  return (
    <div className="ph">
      <div>
        {crumbs && (
          <div className="crumb">
            {crumbs.map((c, i) => (
              <span key={c.label} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}{i < crumbs.length - 1 && <ChevronRight size={14} />}
              </span>
            ))}
          </div>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="acts">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, action, children, flush, className = "" }: {
  title?: string; description?: string; action?: ReactNode; children: ReactNode; flush?: boolean; className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="ch">
          <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
          {action}
        </div>
      )}
      <div className={`cb ${flush ? "flush" : ""}`}>{children}</div>
    </section>
  );
}

export const Stat = ({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "ok" | "er" | "wa" }) => (
  <div className="card stat">
    <div className="l">{label}</div><div className="v">{value}</div>
    {hint && <div className={`h ${tone ?? ""}`}>{hint}</div>}
  </div>
);

export function Drawer({ title, subtitle, onClose, children, footer, wide }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="ov" onClick={onClose}>
      <aside className={`drawer ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="dh">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button className="iconbtn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="db">{children}</div>
        {footer && <div className="df">{footer}</div>}
      </aside>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={`tab ${value === t.id ? "on" : ""}`} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

export const Progress = ({ value, tone }: { value: number; tone?: "warn" | "bad" }) => (
  <div className={`bar ${tone ?? ""}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><b style={{ width: `${Math.min(100, value)}%` }} /></div>
);

export const Toggle = ({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} title={disabled ? "Always on" : undefined} className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)} />
);

export const Empty = ({ text }: { text: string }) => <p style={{ padding: 28, textAlign: "center", color: "var(--tx-3)" }}>{text}</p>;

export const ErrorNote = ({ children }: { children: ReactNode }) => <div className="errnote" role="alert">{children}</div>;
export const Loading = ({ text = "Loading..." }: { text?: string }) => <div className="spin">{text}</div>;
