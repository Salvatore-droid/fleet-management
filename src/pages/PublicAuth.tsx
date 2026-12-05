import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import { ErrorNote } from "../components/ui";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSubmit } from "../hooks";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { run, busy, error } = useSubmit();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api("/auth/forgot-password/", { method: "POST", body: { email }, auth: false }))) setSent(true);
  };
  return (
    <AuthShell title="Reset your password" lead="Enter your email address and we will send you a link to choose a new password.">
      {sent ? <p>If an account exists for <b>{email}</b>, a reset link is on its way. Check your inbox.</p> : (
        <form onSubmit={submit}>
          {error && <ErrorNote>{error}</ErrorNote>}
          <label className="field"><span>Email address</span><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%", height: 42, justifyContent: "center" }}>{busy ? "Sending..." : "Send reset link"}</button>
        </form>
      )}
      <p style={{ marginTop: 20 }}><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [local, setLocal] = useState("");
  const [done, setDone] = useState(false);
  const { run, busy, error } = useSubmit();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) { setLocal("The two passwords do not match."); return; }
    setLocal("");
    if (await run(() => api("/auth/reset-password/", { method: "POST", body: { uid: q.get("uid"), token: q.get("token"), password: pw }, auth: false }))) { setDone(true); setTimeout(() => nav("/login"), 2000); }
  };
  return (
    <AuthShell title="Choose a new password" lead="Use at least 8 characters. Avoid common passwords.">
      {done ? <p>Password updated. Taking you to sign in...</p> : (
        <form onSubmit={submit}>
          {(local || error) && <ErrorNote>{local || error}</ErrorNote>}
          <label className="field"><span>New password</span><input className="input" type="password" required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          <label className="field"><span>Confirm new password</span><input className="input" type="password" required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
          <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%", height: 42, justifyContent: "center" }}>{busy ? "Saving..." : "Update password"}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function AcceptInvite() {
  const [q] = useSearchParams();
  const { user, acceptInvite } = useAuth();
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const { run, busy, error } = useSubmit();
  if (user) return <Navigate to="/" replace />;
  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => acceptInvite(q.get("token") ?? "", pw, name.trim() || undefined)); };
  return (
    <AuthShell title="Join your team" lead="You have been invited. Choose a password to finish setting up your account.">
      <form onSubmit={submit}>
        {error && <ErrorNote>{error}</ErrorNote>}
        <label className="field"><span>Your name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" /></label>
        <label className="field"><span>Password</span><input className="input" type="password" required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%", height: 42, justifyContent: "center" }}>{busy ? "Creating account..." : "Create account and sign in"}</button>
      </form>
    </AuthShell>
  );
}
