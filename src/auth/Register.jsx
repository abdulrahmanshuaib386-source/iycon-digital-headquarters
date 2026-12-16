import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import LocationSelector from "./LocationSelector.jsx";
import { supabase } from "./AuthContext.jsx";
const initial={full_name:"",phone_number:"",state:"",lga:"",locality:"",clan_name:"",family_name:"",date_of_birth:"",occupation:"",bio:""};
export default function Register({onSignIn,onBack,onRegistered}) {
 const [form,setForm]=useState(initial);const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 const set=(key,value)=>setForm(p=>({...p,[key]:value}));
 const submit=async e=>{e.preventDefault();setError("");setSuccess("");if(password.length<8){setError("Use a password with at least 8 characters.");return;}if(password!==confirm){setError("Your passwords do not match.");return;}if(!supabase){setError("Authentication is not configured. Please contact the platform administrator.");return;}
 setBusy(true);
 const {data,error:authError}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:form.full_name,phone_number:form.phone_number}}});
 if(authError){setBusy(false);setError(authError.message);return;}
 if(data.user){const profile={id:data.user.id,display_name:form.full_name,full_name:form.full_name,phone_number:form.phone_number,state_of_residence:form.state,area_of_residence:form.state,lga:form.lga,locality:form.locality,clan_name:form.clan_name,family_name:form.family_name,date_of_birth:form.date_of_birth||null,occupation:form.occupation,bio:form.bio,email:email.trim()};const {error:profileError}=await supabase.from("profiles").upsert(profile,{onConflict:"id"});if(profileError){setError("Your account was created, but your profile could not be saved yet: "+profileError.message);setBusy(false);return;}}
 setBusy(false);if(data.session){onRegistered?.(data.user);}else{setSuccess("Your account request was received. If email confirmation is enabled in Supabase, you must confirm before signing in. The administrator should disable Confirm email for immediate access.");}
 };
 return <AuthLayout eyebrow="JOIN THE COMMUNITY" title="Create your IYCON account" subtitle="Build your member profile and connect with the Iwo youth community." onBack={onBack}>
 <form className="iy-auth-form iy-register-form" onSubmit={submit}><div className="iy-form-section"><span>01 · PERSONAL INFORMATION</span><div className="iy-form-grid"><label>Full name<input value={form.full_name} onChange={e=>set("full_name",e.target.value)} required placeholder="Your full name"/></label><label>Phone number<input type="tel" value={form.phone_number} onChange={e=>set("phone_number",e.target.value)} required placeholder="+234…"/></label><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><label>Date of birth<input type="date" value={form.date_of_birth} onChange={e=>set("date_of_birth",e.target.value)}/></label></div></div>
 <div className="iy-form-section"><span>02 · RESIDENCE</span><LocationSelector value={form} onChange={v=>setForm(p=>({...p,...v}))}/></div>
 <div className="iy-form-section"><span>03 · FAMILY & PROFILE</span><div className="iy-form-grid"><label>Clan name<input value={form.clan_name} onChange={e=>set("clan_name",e.target.value)} placeholder="Your clan"/></label><label>Family name<input value={form.family_name} onChange={e=>set("family_name",e.target.value)} placeholder="Your family name"/></label><label>Occupation<input value={form.occupation} onChange={e=>set("occupation",e.target.value)} placeholder="What do you do?"/></label><label className="iy-field-wide">Short description<textarea value={form.bio} onChange={e=>set("bio",e.target.value)} rows="3" maxLength="500" placeholder="Tell the community a little about yourself"/></label></div></div>
 <div className="iy-form-section"><span>04 · ACCOUNT SECURITY</span><div className="iy-form-grid"><label>Password<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="8" placeholder="At least 8 characters"/></label><label>Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required placeholder="Enter password again"/></label></div></div>
 <p className="iy-auth-privacy">Your email address and date of birth are private. Your phone number and approved profile details are visible only to signed-in IYCON members.</p>
 {error&&<p className="iy-auth-error" role="alert">{error}</p>}{success&&<p className="iy-auth-success" role="status">{success}</p>}
 <button className="iy-auth-submit" disabled={busy}>{busy?"Creating account…":"Create membership account"} <span>→</span></button></form>
 <div className="iy-auth-links"><span>Already registered? <button onClick={onSignIn}>Sign in</button></span></div>
 </AuthLayout>;
}
