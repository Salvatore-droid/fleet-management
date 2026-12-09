import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import AuthShell from "../components/AuthShell";
import { ErrorNote } from "../components/ui";
import { apiBase } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useConfig } from "../context/ConfigContext";
import { useSubmit } from "../hooks";

export default function Login() {
  const { user, login, loginWithGoogle } = useAuth();
  const { googleClientId: GOOGLE_ID, apiReachable } = useConfig();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { run, busy, error, reset } = useSubmit();
  const [gError, setGError] = useState("");
  if (user) return <Navigate to="/" replace />;

  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => login(email.trim(), password)); };

  return (
    <AuthShell title="Sign in" lead="Use your company account to continue.">
      {!apiReachable && <ErrorNote>Cannot reach the server at <b>{apiBase}</b>. If this site is deployed, set VITE_API_URL to your backend address (for example https://api.example.com/api) and redeploy.</ErrorNote>}
      {GOOGLE_ID && (
        <>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <GoogleLogin width="380" text="continue_with"
              onSuccess={(r) => r.credential && run(() => loginWithGoogle(r.credential!))}
              onError={() => setGError("Google sign-in failed. Please try again.")} />
          </div>
          <div className="or">or sign in with email</div>
        </>
      )}
      {(error || gError) && <ErrorNote>{error ? (error.includes("No active account") ? "Incorrect email or password." : error) : gError}</ErrorNote>}
      <form onSubmit={submit}>
        <label className="field"><span>Email address</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); reset(); }} placeholder="name@company.com" /></label>
        <label className="field"><span>Password</span>
          <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); reset(); }} /></label>
        <div style={{ textAlign: "right", margin: "-6px 0 16px" }}><Link to="/forgot-password">Forgot your password?</Link></div>
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%", height: 42, justifyContent: "center" }}>{busy ? "Signing in..." : "Sign in"}</button>
      </form>
      {!GOOGLE_ID && <p className="sub" style={{ marginTop: 16, textAlign: "center" }}>Google sign-in is off: no Google client ID is configured on the server.</p>}
    </AuthShell>
  );
}
