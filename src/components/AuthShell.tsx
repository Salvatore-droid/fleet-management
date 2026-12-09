import type { ReactNode } from "react";
import { BarChart3, MapPin, ShieldCheck, Truck } from "lucide-react";
import { APP_NAME } from "../config";

/** Split-screen layout shared by sign-in, password reset and invitation pages. */
export default function AuthShell({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="login">
      <section className="lbrand">
        <div className="brand" style={{ padding: 0 }}><i><Truck size={17} color="#fff" /></i>{APP_NAME}</div>
        <div>
          <h2>One place to manage your vehicles, drivers and fuel.</h2>
          <p>Track every litre, schedule maintenance on time and act on problems before they become costs.</p>
          <ul>
            <li><MapPin size={18} />Live vehicle tracking and trip history</li>
            <li><ShieldCheck size={18} />Automatic fuel theft and misuse detection</li>
            <li><BarChart3 size={18} />Clear reports for management and finance</li>
          </ul>
        </div>
        <small style={{ color: "#6f819c" }}>&nbsp;</small>
      </section>
      <section className="lform"><div><h1>{title}</h1><p className="lead">{lead}</p>{children}</div></section>
    </div>
  );
}
