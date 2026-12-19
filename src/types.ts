export type VehicleStatus = "Moving" | "Idle" | "Parked" | "Offline";
export interface Vehicle {
  id: string; make: string; model: string; type: "Truck" | "Pickup" | "Van"; year: number;
  tank: number; odo: number; kml: number; fuelPct: number; status: VehicleStatus;
  driver: string; driverId: number | null; nextService: string | null; location: string;
  lat: number | null; lng: number | null; lastSeen: string | null; ignition: boolean; speed: number; heading: number | null;
}
export interface Driver {
  id: number; name: string; phone: string; licence: string; licenceExpiry: string | null;
  vehicle: string; score: number; trips30d: number; fuelCases: number; badge: string;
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
export interface Rule { id: string; name: string; description: string; threshold: number; unit: string; enabled: boolean; severity: Severity; group: "detection" | "protection" }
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
export interface Device { id: number; name: string; kind: "all" | "telemetry" | "alcohol"; vehicle: string | null; keyPrefix: string; active: boolean; lastSeen: string | null; createdAt: string; key?: string }
export type Level = "" | "r" | "c" | "w";
export interface User {
  id: number; name: string; email: string; phone: string; role: string; permissions: Record<string, Level>;
}
export interface Company { companyName: string; currency: string; timezone: string; distanceUnit: string; fuelUnit: string }
export interface Dashboard {
  vehicles: { total: number; moving?: number; idle?: number; parked?: number; offline?: number };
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
export type AlcoholResult = "Pass" | "Caution" | "Fail" | "Refused";
export interface AlcoholTest {
  id: number; driver: string; driverId: number; vehicle: string; testedAt: string; reading: number | null; bac: number | null;
  rawValue: number | null; rawUnit: string; result: AlcoholResult; testType: string; method: string; identity: string;
  ignitionBlocked: boolean; photo: string | null; notes: string; reviewNote: string; reviewedBy: string; reviewedAt: string | null; needsReview: boolean;
}
export interface AlcoholSummary {
  days: number; total: number; passRate: number | null; fail: number; caution: number; refused: number; needReview: number;
  series: { d: string; pass: number; flagged: number }[];
  drivers: { id: number; name: string; tests: number; flagged: number; passRate: number | null; lastTest: string | null; lastResult: AlcoholResult | null }[];
}
export interface AlcoholPolicy { warnUg: number; failUg: number; requirePretrip: boolean }

export type CaseStatus = "Verifying" | "Provisional" | "Needs review" | "Confirmed" | "Cleared" | "Dismissed";
export type CaseKind = "loss_parked" | "loss_moving" | "unlogged_gain" | "tilt_shift" | "sensor_frozen";
export interface Evidence { s: "+" | "-" | "."; t: string }
export interface FuelCase {
  id: number; vehicle: string; driver: string; kind: CaseKind; kindLabel: string; status: CaseStatus; startedAt: string; resolvedAt: string | null;
  before: number; after: number; change: number; expectedBurn: number; confidence: number; evidence: Evidence[]; cause: string;
  reviewNote: string; reviewedBy: string; reviewedAt: string | null; severity: Severity; alertId: number | null; session: number | null;
}
export interface StopSession {
  id: number; vehicle: string; driver: string; startedAt: string; resumeAt: string | null; state: "Parked" | "Settling" | "Closed";
  baseline: number; peak: number; trough: number; settled: number | null; net: number | null; verdict: string; tiltSuspected: boolean; maxSlope: number | null;
  cases: { id: number; kind: CaseKind; status: CaseStatus }[];
}
export interface CaseDetail extends FuelCase { readings: { t: string; l: number; v: number | null; i: boolean | null }[]; sessionInfo: StopSession | null }
export interface SensorHealth { plate: string; sensor: "OK" | "Frozen" | "Silent" | "No data"; noise: number; tank: number; lastReading: string | null; readings24h: number; openCases: number; tiltStops: number; slopeSpots: number }
export interface Integrity {
  days: number; confirmed: number; open: number; needsReview: number; verifying: number; cleared: number; dismissed: number; tiltRecognised: number;
  stopsChecked: number; sensorIssues: number; causes: { cause: string; n: number }[]; vehicles: SensorHealth[];
}

export type FieldKind = "number" | "bool" | "text" | "choice";
export interface CatalogField { key: string; label: string; unit: string; kind: FieldKind; choices: [string, string][] | null }
export interface Catalog { alert: { fields: CatalogField[] }; case: { fields: CatalogField[] }; ops: Record<FieldKind, { key: string; label: string }[]> }
export interface Condition { field: string; op: string; value: string | number | boolean }
export interface CustomRule {
  id: number; name: string; description: string; enabled: boolean; type: "alert" | "case"; match: "all" | "any"; conditions: Condition[]; vehicle: string | null;
  severity: Severity; message: string; category: "fuel" | "activity" | "safety"; cooldownMinutes: number; notifyEmail: boolean; notifySms: boolean;
  action: "" | "clear" | "hold" | "adjust"; confidenceDelta: number; cause: string; triggered: number; lastTriggeredAt: string | null; createdBy: string; createdAt: string; summary: string;
}
export interface RuleTest { examined: number; matched: number; alerts?: number; unit: string; days: number; samples: Record<string, string | number | null>[]; note: string }
