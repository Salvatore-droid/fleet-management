export type VehicleStatus = "Moving" | "Idle" | "Parked";
export interface Vehicle {
  id: string; make: string; model: string; type: "Truck" | "Pickup" | "Van"; year: number;
  tank: number; odo: number; kml: number; fuelPct: number; status: VehicleStatus;
  driver: string; driverId: number | null; nextService: string | null; location: string;
  lat: number | null; lng: number | null; lastSeen: string | null; ignition: boolean;
}
export interface Driver {
  id: number; name: string; phone: string; licence: string; licenceExpiry: string | null;
  vehicle: string; score: number; trips30d: number;
}
export type FuelSource = "Manual" | "Fuel card" | "Sensor";
export type FuelStatus = "Verified" | "Flagged" | "Reviewed";
export interface FuelEntry {
  id: number; date: string; vehicle: string; driver: string; card: number | null; litres: number; cost: number;
  station: string; odo: number; source: FuelSource; status: FuelStatus; reason: string; reviewNote: string;
  kml: number | null; receipt: string | null;
}
export type Severity = "High" | "Medium" | "Low";
export interface Alert {
  id: number; type: string; severity: Severity; vehicle: string; message: string; time: string;
  status: "Open" | "Resolved"; note: string; category: string; resolvedBy: string;
}
export type TaskStatus = "Overdue" | "Due soon" | "On track" | "Completed";
export interface Task {
  id: number; vehicle: string; job: string; due: string | null; dueOdometer: number | null;
  status: TaskStatus; cost: number | null; completedOn: string | null; notes: string;
}
export interface Rule { id: string; name: string; description: string; threshold: number; unit: string; enabled: boolean; severity: Severity }
export interface FuelCard { id: number; last4: string; provider: string; vehicle: string | null; limit: number; spent: number; status: "Active" | "Suspended" }
export interface Trip {
  id: number; date: string; vehicle: string; driver: string; from: string; to: string; distance: number;
  fuel: number; idle: number; duration: string; inProgress: boolean;
}
export type AreaType = "Depot" | "Fuel station" | "Restricted";
export interface Area { id: number; name: string; type: AreaType; radius: number; alerts: string; lat: number; lng: number }
export interface DocItem { id: number; name: string; type: string; owner: string; expiry: string; file: string | null; status: string }
export interface UserRec { id: number; name: string; email: string; phone: string; role: string; status: "Active" | "Invited"; isActive: boolean; lastActive: string | null }
export interface AuditItem { id: number; time: string; user: string; action: string }
export interface Device { id: number; name: string; vehicle: string | null; keyPrefix: string; active: boolean; lastSeen: string | null; createdAt: string; key?: string }
export type Level = "" | "r" | "c" | "w";
export interface User {
  id: number; name: string; email: string; phone: string; role: string; permissions: Record<string, Level>;
}
export interface Company { companyName: string; currency: string; timezone: string; distanceUnit: string; fuelUnit: string }
export interface Dashboard {
  vehicles: { total: number; moving: number; idle: number; parked: number };
  fuel: { cost14d: number; litres14d: number; changePct: number | null; series: { d: string; cost: number; litres: number }[] };
  avgKml: number; avgKmlPrev: number; alerts: { open: number; high: number };
}
export interface FuelOverview {
  monthly: { m: string; cost: number; litres: number; kml: number }[]; byVehicle: { id: string; cost: number }[];
  avgPrice: number; monthCost: number; monthLitres: number; monthChangePct: number | null; flagged: number;
}
export interface Report { type: string; title: string; period: string; vehicle: string; head: string[]; rows: (string | number)[][] }
export interface Schedule { reportType: string; frequency: string; enabled: boolean; recipients: string; lastSent: string | null }
export interface Portal { driver: Driver | null; vehicle: Vehicle | null; score: number; checkedToday: boolean }
