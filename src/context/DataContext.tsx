import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import { setCurrency } from "../utils";
import type { Alert, Area, AuditItem, Company, DocItem, Driver, FuelCard, FuelEntry, Rule, Task, Trip, UserRec, Vehicle } from "../types";

interface DataValue {
  vehicles: Vehicle[]; drivers: Driver[]; fuel: FuelEntry[]; alerts: Alert[]; tasks: Task[]; rules: Rule[]; cards: FuelCard[];
  trips: Trip[]; areas: Area[]; documents: DocItem[]; users: UserRec[]; audit: AuditItem[]; company: Company | null; loading: boolean;
  /** Reload one or more lists after a change */
  refresh: (...keys: string[]) => Promise<void>;
}

const Ctx = createContext<DataValue | null>(null);
const none: never[] = [];

/** Loads every list the signed-in user is allowed to see. Writes happen in the pages via `api()`, followed by `refresh()`. */
export function DataProvider({ children }: { children: ReactNode }) {
  const { can, user } = useAuth();
  const qc = useQueryClient();
  const list = <T,>(key: string, path: string, allowed: boolean, every?: number) =>
    useQuery({ queryKey: [key], queryFn: () => api<T[]>(path), enabled: !!user && allowed, refetchInterval: every, staleTime: 10_000 });
  const isDriver = user?.role === "Driver";

  const vehicles = list<Vehicle>("vehicles", "/vehicles/", can("vehicles"), 20_000);
  const drivers = list<Driver>("drivers", "/drivers/", can("drivers"));
  const fuel = list<FuelEntry>("fuel", "/fuel/entries/", can("fuel") && !isDriver);
  const alerts = list<Alert>("alerts", "/alerts/", can("alerts"), 30_000);
  const tasks = list<Task>("tasks", "/maintenance/tasks/", can("maintenance"));
  const rules = list<Rule>("rules", "/fuel/rules/", can("rules"));
  const cards = list<FuelCard>("cards", "/fuel/cards/", can("cards"));
  const trips = list<Trip>("trips", "/trips/", can("trips"), 60_000);
  const areas = list<Area>("areas", "/areas/", can("areas"));
  const documents = list<DocItem>("documents", "/documents/", can("documents"));
  const users = list<UserRec>("users", "/users/", can("users"));
  const audit = list<AuditItem>("audit", "/audit/", can("audit"));
  const company = useQuery({ queryKey: ["company"], queryFn: () => api<Company>("/settings/company/"), enabled: !!user });

  useEffect(() => { if (company.data) setCurrency(company.data.currency); }, [company.data]);

  const value: DataValue = {
    vehicles: vehicles.data ?? none, drivers: drivers.data ?? none, fuel: fuel.data ?? none, alerts: alerts.data ?? none,
    tasks: tasks.data ?? none, rules: rules.data ?? none, cards: cards.data ?? none, trips: trips.data ?? none, areas: areas.data ?? none,
    documents: documents.data ?? none, users: users.data ?? none, audit: audit.data ?? none, company: company.data ?? null,
    loading: [vehicles, drivers, fuel, alerts, tasks].some((q) => q.isLoading),
    refresh: async (...keys) => {
      // Many actions affect several lists (e.g. a fuel purchase can raise alerts and change a vehicle), so also refresh dashboards
      await Promise.all([...keys, "dashboard", "fuel-overview"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData must be used inside DataProvider");
  return c;
}
