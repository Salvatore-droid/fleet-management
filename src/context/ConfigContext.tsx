import { createContext, useContext } from "react";

export interface AppConfig {
  /** Google OAuth client ID. Taken from the server at start-up, or from VITE_GOOGLE_CLIENT_ID if set. Empty = Google sign-in off */
  googleClientId: string;
  /** False when the API could not be reached at start-up (usually a wrong VITE_API_URL) */
  apiReachable: boolean;
}
export const ConfigContext = createContext<AppConfig>({ googleClientId: "", apiReachable: true });
export const useConfig = () => useContext(ConfigContext);
