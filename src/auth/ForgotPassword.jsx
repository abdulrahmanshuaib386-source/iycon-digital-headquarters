import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import { supabase } from "./AuthContext.jsx";
export default function ForgotPassword({onBack,onSignIn}) {
 const [email,setEmail]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");
 const submit=async e=>{e.preventDefault();setError("");setMessage("");if(!supabase){setError("Authentication is not configured.");return;}setBusy(true);const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});setBusy(false);if(error)setError(error.message);else setMessage("If an account exists for that email, password reset instructions have been sent.");};
 return <AuthLayout title="Reset your password" subtitle="Enter your account email to request a secure password reset." onBack={onBack}><form className="iy-auth-form" onSubmit={submit}><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label>{error&&<p className="iy-auth-error">{error}</p>}{message&&<p className="iy-auth-success">{message}</p>}<button className="iy-auth-submit" disabled={busy}>{busy?"Sending…":"Send reset instructions"} <span>→</span></button></form><div className="iy-auth-links"><button onClick={onSignIn}>Back to sign in</button></div></AuthLayout>;
}
