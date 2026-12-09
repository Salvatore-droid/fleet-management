import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "@fontsource-variable/inter";
import App from "./App";
import { publicConfig } from "./api/client";
import { ConfigContext, type AppConfig } from "./context/ConfigContext";
import { AuthProvider } from "./context/AuthContext";
import { DataProvider } from "./context/DataContext";
import { ToastProvider } from "./context/ToastContext";
import { Loading } from "./components/ui";
import "./styles.css";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } } });
const buildTimeClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? "";

/** Loads start-up settings from the server before rendering, so the Google button works on any host without rebuilding. */
function Root() {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  useEffect(() => {
    publicConfig()
      .then((c) => setCfg({ googleClientId: buildTimeClientId || c.googleClientId || "", apiReachable: true }))
      .catch(() => setCfg({ googleClientId: buildTimeClientId, apiReachable: false }));
  }, []);
  if (!cfg) return <Loading />;
  const app = (
    <QueryClientProvider client={queryClient}>
      <ToastProvider><AuthProvider><DataProvider><App /></DataProvider></AuthProvider></ToastProvider>
    </QueryClientProvider>
  );
  return (
    <ConfigContext.Provider value={cfg}>
      {cfg.googleClientId ? <GoogleOAuthProvider clientId={cfg.googleClientId}>{app}</GoogleOAuthProvider> : app}
    </ConfigContext.Provider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Root /></StrictMode>);
