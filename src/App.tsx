import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout, { Guard } from "./components/Layout";
import { useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import { AcceptInvite, ForgotPassword, ResetPassword } from "./pages/PublicAuth";
import Dashboard from "./pages/Dashboard";
import LiveTracking from "./pages/LiveTracking";
import Vehicles from "./pages/Vehicles";
import VehicleDetail from "./pages/VehicleDetail";
import Drivers from "./pages/Drivers";
import Trips from "./pages/Trips";
import Areas from "./pages/Areas";
import FuelOverview from "./pages/FuelOverview";
import FuelLog from "./pages/FuelLog";
import FuelCards from "./pages/FuelCards";
import FuelDetection from "./pages/FuelDetection";
import Maintenance from "./pages/Maintenance";
import Documents from "./pages/Documents";
import Alerts from "./pages/Alerts";
import Reports from "./pages/Reports";
import DriverPortal from "./pages/DriverPortal";
import Settings from "./pages/Settings";
import Alcohol from "./pages/Alcohol";

const g = (resource: string, el: JSX.Element) => <Guard resource={resource}>{el}</Guard>;

function Home() {
  const { user } = useAuth();
  return user?.role === "Driver" ? <Navigate to="/driver-portal" replace /> : g("dashboard", <Dashboard />);
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="tracking" element={g("vehicles", <LiveTracking />)} />
          <Route path="vehicles" element={g("vehicles", <Vehicles />)} />
          <Route path="vehicles/:id" element={g("vehicles", <VehicleDetail />)} />
          <Route path="drivers" element={g("drivers", <Drivers />)} />
          <Route path="trips" element={g("trips", <Trips />)} />
          <Route path="areas" element={g("areas", <Areas />)} />
          <Route path="fuel" element={g("fuel", <FuelOverview />)} />
          <Route path="fuel/log" element={g("fuel", <FuelLog />)} />
          <Route path="fuel/cards" element={g("cards", <FuelCards />)} />
          <Route path="fuel/detection" element={g("rules", <FuelDetection />)} />
          <Route path="maintenance" element={g("maintenance", <Maintenance />)} />
          <Route path="alcohol" element={g("alcohol", <Alcohol />)} />
          <Route path="documents" element={g("documents", <Documents />)} />
          <Route path="alerts" element={g("alerts", <Alerts />)} />
          <Route path="reports" element={g("reports", <Reports />)} />
          <Route path="driver-portal" element={g("portal", <DriverPortal />)} />
          <Route path="settings/:tab?" element={<Guard resource="dashboard"><Settings /></Guard>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
