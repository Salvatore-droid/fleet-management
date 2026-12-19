import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { Bell, BarChart3, CreditCard, Wine, FileText, Fuel, LayoutDashboard, LogOut, MapPin, Menu, Route, Settings, ShieldAlert, Smartphone, Target, Truck, TriangleAlert, Users, Wrench } from "lucide-react";
import { APP_NAME } from "../config";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { Loading } from "./ui";

interface Item { to: string; label: string; icon: typeof Truck; resource: string; end?: boolean; badge?: boolean }
const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Overview", items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, resource: "dashboard" }] },
  { label: "Operations", items: [
    { to: "/tracking", label: "Live tracking", icon: MapPin, resource: "vehicles" }, { to: "/vehicles", label: "Vehicles", icon: Truck, resource: "vehicles" },
    { to: "/drivers", label: "Drivers", icon: Users, resource: "drivers" }, { to: "/trips", label: "Trips", icon: Route, resource: "trips" },
    { to: "/areas", label: "Approved areas", icon: Target, resource: "areas" }] },
  { label: "Fuel", items: [
    { to: "/fuel", label: "Fuel overview", icon: Fuel, resource: "fuel", end: true }, { to: "/fuel/log", label: "Fuel log", icon: FileText, resource: "fuel" },
    { to: "/fuel/cards", label: "Fuel cards", icon: CreditCard, resource: "cards" }, { to: "/fuel/detection", label: "Theft detection", icon: ShieldAlert, resource: "rules" }] },
  { label: "Driver safety", items: [{ to: "/alcohol", label: "Alcohol tests", icon: Wine, resource: "alcohol" }] },
  { label: "Maintenance and compliance", items: [
    { to: "/maintenance", label: "Maintenance", icon: Wrench, resource: "maintenance" }, { to: "/documents", label: "Documents", icon: FileText, resource: "documents" },
    { to: "/alerts", label: "Alerts", icon: TriangleAlert, resource: "alerts", badge: true }] },
  { label: "Insights", items: [{ to: "/reports", label: "Reports", icon: BarChart3, resource: "reports" }] },
  { label: "Administration", items: [{ to: "/driver-portal", label: "Driver portal", icon: Smartphone, resource: "portal" }, { to: "/settings", label: "Settings", icon: Settings, resource: "dashboard" }] },
];
const DRIVER_ITEMS = ["/driver-portal"];

export function useNavItems() {
  const { user, can } = useAuth();
  return GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => (user?.role === "Driver" ? DRIVER_ITEMS.includes(i.to) : i.to === "/settings" ? true : can(i.resource))),
  })).filter((g) => g.items.length);
}

/** Shows a friendly message when the signed-in role cannot open a page. */
export function Guard({ resource, children, write }: { resource: string; children: ReactNode; write?: boolean }) {
  const { can, user } = useAuth();
  if (user?.role === "Driver" && resource !== "portal") return <Navigate to="/driver-portal" replace />;
  if (!can(resource, write ? "w" : "r")) {
    return <div className="card"><div className="cb" style={{ textAlign: "center", padding: 48 }}><h2 style={{ marginBottom: 6 }}>You do not have access to this page</h2><p className="sub">Your role ({user?.role}) cannot open it. Ask an administrator if you need access.</p></div></div>;
  }
  return <>{children}</>;
}

export default function Layout() {
  const { user, ready, logout } = useAuth();
  const { alerts } = useData();
  const groups = useNavItems();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const openAlerts = alerts.filter((a) => a.status === "Open").length;
  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="shell">
      <aside className={`side ${open ? "open" : ""}`}>
        <div className="brand"><i><Truck size={17} color="#fff" /></i>{APP_NAME}</div>
        <nav aria-label="Main">
          {groups.map((g) => (
            <div key={g.label}>
              <div className="grp">{g.label}</div>
              {g.items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink key={to} to={to} end={to === "/" || end} className={({ isActive }) => `nav ${isActive ? "on" : ""}`}>
                  <Icon size={17} />{label}{badge && openAlerts > 0 && <span className="cnt">{openAlerts}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className={`menu-ov ${open ? "show" : ""}`} onClick={() => setOpen(false)} />
      <div className="main">
        <header className="top">
          <button className="iconbtn burger" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <span className="date">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
          <span className="sp" />
          {user.permissions.alerts && <Link to="/alerts" className="iconbtn" aria-label={`${openAlerts} open alerts`}><Bell size={17} />{openAlerts > 0 && <i className="dot" />}</Link>}
          <div className="user">
            <div className="avatar">{initials}</div>
            <div><b>{user.name}</b><small>{user.role}</small></div>
            <button className="iconbtn" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={16} /></button>
          </div>
        </header>
        <main className="page"><Outlet /></main>
      </div>
    </div>
  );
}
