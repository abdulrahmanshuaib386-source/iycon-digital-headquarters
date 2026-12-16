import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import { supabase } from "./AuthContext.jsx";

export default function SignIn({ onRegister, onForgot, onBack, onSignedIn }) {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const submit=async e=>{e.preventDefault();setError("");if(!supabase){setError("Authentication is not configured. Please contact the platform administrator.");return;}setBusy(true);const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});setBusy(false);if(error)setError(error.message);else onSignedIn?.(data.user);};
  return <AuthLayout title="Welcome back" subtitle="Sign in to continue to your IYCON member space." onBack={onBack}>
    <form className="iy-auth-form" onSubmit={submit}><label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/></label>
    {error&&<p className="iy-auth-error" role="alert">{error}</p>}<button className="iy-auth-submit" disabled={busy}>{busy?"Signing in…":"Sign in securely"} <span>→</span></button></form>
    <div className="iy-auth-links"><button onClick={onForgot}>Forgot password?</button><span>New to IYCON? <button onClick={onRegister}>Create account</button></span></div>
    <p className="iy-auth-privacy">Your account credentials are protected. Your email address is never displayed in the member directory.</p>
  </AuthLayout>;
}
