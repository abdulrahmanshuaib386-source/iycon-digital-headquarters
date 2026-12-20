import {useEffect,useState} from "react";
import {supabase} from "./AuthContext.jsx";
import "./MembershipApplicationForm.css";

export default function MembershipApplicationForm({profile}){
 const [application,setApplication]=useState(null),[note,setNote]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const load=async()=>{
  setLoading(true);
  const {data:{user}}=await supabase.auth.getUser();
  if(user){const {data,error}=await supabase.from("iycon_membership_applications").select("*").eq("user_id",user.id).order("submitted_at",{ascending:false}).limit(1).maybeSingle();if(error)setNotice(error.message);setApplication(data||null);}
  setLoading(false);
 };
 useEffect(()=>{load();},[]);
 const submit=async e=>{
  e.preventDefault();setBusy(true);setNotice("");
  const {data,error}=await supabase.rpc("iycon_submit_membership_application",{p_note:note.trim()||null});
  if(error)setNotice(error.message);
  else if(data?.success){setNotice("Your membership card application has been submitted for official review.");setNote("");await load();}
  else setNotice("The application could not be confirmed. Please try again.");
  setBusy(false);
 };
 const status=application?.application_status;
 return <article className="iy-membership-apply-box">
  <div className="iy-membership-apply-heading"><span>OFFICIAL MEMBERSHIP</span><h2>Apply for your IYCON ID card</h2><p>Submit your request for review by the President or Super Administrator.</p></div>
  {loading?<p className="iy-membership-apply-info">Checking your application…</p>:status==="pending"?<div className="iy-membership-apply-state pending"><b>Application under review</b><p>Your request was submitted on {new Date(application.submitted_at).toLocaleDateString()}. You will be able to access your digital card after approval.</p></div>:status==="approved"?<div className="iy-membership-apply-state approved"><b>Your membership application was approved.</b><p>Your official card should appear below. If it does not, refresh the page.</p></div>:status==="rejected"?<div className="iy-membership-apply-state rejected"><b>Previous application not approved</b><p>{application.admin_note||"You may update your profile and submit a new application."}</p><small>Reviewed {application.reviewed_at?new Date(application.reviewed_at).toLocaleDateString():""}</small></div>:null}
  {(!status||status==="rejected")&&<form onSubmit={submit}>
   <div className="iy-membership-apply-checks"><span className={profile?.full_name||profile?.display_name?"ready":""}> {profile?.full_name||profile?.display_name?"✓":"○"} Full name added</span><span className={profile?.avatar_url?"ready":""}>{profile?.avatar_url?"✓":"○"} Profile photograph uploaded</span></div>
   <label>Message to the membership reviewers (optional)<textarea rows="3" maxLength="500" value={note} onChange={e=>setNote(e.target.value)} placeholder="Add any information relevant to your membership application…"/></label>
   {notice&&<p className="iy-membership-apply-notice" role="status">{notice}</p>}
   <button disabled={busy||!profile?.avatar_url||!(profile?.full_name||profile?.display_name)}>{busy?"Submitting…":"Submit membership application →"}</button>
   {!profile?.avatar_url&&<small className="iy-membership-apply-hint">Upload your profile photo in Edit Profile first. It will be printed on your digital membership card.</small>}
  </form>}
  {status==="pending"&&notice&&<p className="iy-membership-apply-notice">{notice}</p>}
 </article>;
}
