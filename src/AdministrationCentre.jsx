import { useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./AdministrationCentre.css";
import MembershipApplications from "./MembershipApplications.jsx";

const OFFICES = [
 ["president","President"],["vice_president","Vice President"],["general_secretary","General Secretary"],["assistant_general_secretary","Assistant General Secretary"],["financial_secretary","Financial Secretary"],["treasurer","Treasurer"],["public_relations_officer","Public Relations Officer"],["director_media_publicity","Director of Media & Publicity"],["director_welfare","Director of Welfare"],["director_organisation","Director of Organisation"],["director_culture_heritage","Director of Culture & Heritage"],["director_projects_development","Director of Projects & Development"],["software_development_officer","Software & Development Officer"],["director_ict_digital_operations","Director of ICT & Digital Operations"],["auditor","Auditor"]
];
export default function AdministrationCentre({onBack}) {
 const [allowed,setAllowed]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[tab,setTab]=useState("overview"),[notice,setNotice]=useState(""),[appointments,setAppointments]=useState([]),[audit,setAudit]=useState([]),[supportRequests,setSupportRequests]=useState([]);
 const [form,setForm]=useState({email:"",name:"",office:"software_development_officer",note:""});
 const [members,setMembers]=useState([]),[membershipAudit,setMembershipAudit]=useState([]),[memberSearch,setMemberSearch]=useState("");
 const [adminForm,setAdminForm]=useState({email:"",name:""});
 const [adminEmail,setAdminEmail]=useState("");
 const refresh=async()=>{
  if(!supabase){setNotice("Supabase connection is unavailable.");setLoading(false);return;}
  setLoading(true);
  const {data:{user}}=await supabase.auth.getUser();
  if(user?.email?.toLowerCase()==="abdulrahmanshuaib386@gmail.com"){
   const boot=await supabase.rpc("iycon_bootstrap_initial_admin");
   if(boot.error) console.warn("Initial admin bootstrap:",boot.error.message);
  }
  const [superAdminCheck,presidentCheck]=await Promise.all([
   supabase.rpc("has_platform_role",{required_role:"super_admin"}),
   supabase.rpc("has_platform_role",{required_role:"president"})
  ]);
  if((superAdminCheck.error||!superAdminCheck.data)&&(presidentCheck.error||!presidentCheck.data)){
   setAllowed(false);setLoading(false);setNotice("This page is restricted to the IYCON President and Super Administrator.");return;
  }
  setAllowed(true);
  const [a,l,s]=await Promise.all([
   supabase.from("executive_appointment_records").select("*").order("created_at",{ascending:false}),
   supabase.from("administration_audit_events").select("*").order("created_at",{ascending:false}).limit(40),
   supabase.from("iycon_support_requests").select("*").order("created_at",{ascending:false}).limit(100)
  ]);
  if(a.error)setNotice(a.error.message);else setAppointments(a.data||[]);
  if(l.error)setNotice(l.error.message);else setAudit(l.data||[]);
  if(s.error)setNotice("Support inbox: "+s.error.message);else setSupportRequests(s.data||[]);
  const [mr,ma]=await Promise.all([
   supabase.rpc("iycon_admin_list_members"),
   supabase.from("iycon_membership_admin_audit").select("*").order("created_at",{ascending:false}).limit(100)
  ]);
  if(mr.error)setNotice("Member register: "+mr.error.message);else setMembers(mr.data||[]);
  if(ma.error)setNotice("Membership audit: "+ma.error.message);else setMembershipAudit(ma.data||[]);
  setLoading(false);
 };
 useEffect(()=>{refresh();},[]);
 const createAppointment=async e=>{
  e.preventDefault();setBusy(true);setNotice("");
  const title=OFFICES.find(x=>x[0]===form.office)?.[1]||form.office;
  const {error}=await supabase.rpc("iycon_create_appointment",{p_email:form.email,p_office_key:form.office,p_office_title:title,p_name:form.name||null,p_note:form.note||null});
  setBusy(false);if(error)setNotice(error.message);else{setNotice("Appointment request created. Access remains pending until you confirm it.");setForm({...form,email:"",name:"",note:""});refresh();}
 };
 const decide=async(id,decision)=>{
  if(!id)return;
  const note=window.prompt("Optional decision note (leave blank to keep the existing appointment letter):");
  if(note===null)return;
  setBusy(true);setNotice("");
  try{
   const result=await supabase.rpc("iycon_decide_appointment",{p_appointment_id:id,p_decision:decision,p_note:note.trim()||null});
   if(result.error)throw result.error;
   if(result.data?.success===false)throw new Error(result.data.message||result.data.error||"The database did not accept this decision.");
   const verify=await supabase.from("executive_appointment_records").select("appointment_status").eq("id",id).single();
   if(verify.error)throw verify.error;
   if(verify.data?.appointment_status!==decision)throw new Error("The appointment remains "+(verify.data?.appointment_status||"unchanged")+". No successful decision was verified.");
   setNotice(decision==="confirmed"?"Appointment confirmed successfully. Office access has been synchronised.":"Appointment decision recorded successfully.");
   await refresh();
  }catch(error){setNotice("Appointment decision failed: "+(error?.message||"Unknown error"));}
  finally{setBusy(false);}
 };
 const manageMember=async(member,action)=>{
  const labels={suspend:"SUSPEND",revoke:"REVOKE MEMBERSHIP",delete:"PERMANENTLY DELETE"};
  const reason=window.prompt("Enter the reason for "+labels[action]+" for "+(member.full_name||member.email)+":");
  if(reason===null)return;
  if(!reason.trim()){setNotice("A reason is required for every membership action.");return;}
  if(action==="delete"&&!window.confirm("FINAL WARNING: This permanently deletes the member account and dependent records. This cannot be undone. Continue?"))return;
  setBusy(true);setNotice("");
  try{
   const result=action==="delete"
    ?await supabase.rpc("iycon_admin_permanently_delete_member",{p_target_user_id:member.user_id,p_reason:reason.trim()})
    :await supabase.rpc("iycon_admin_manage_member",{p_target_user_id:member.user_id,p_action:action,p_reason:reason.trim()});
   if(result.error)throw result.error;
   if(result.data?.success===false)throw new Error(result.data.message||"The database did not complete this action.");
   setNotice(labels[action]+" completed for "+(member.full_name||member.email)+".");
   await refresh();
  }catch(error){setNotice("Membership action failed: "+(error?.message||"Unknown error"));}
  finally{setBusy(false);}
 };
 const updateSupport=async(id,status)=>{setBusy(true);const {error}=await supabase.from("iycon_support_requests").update({status,updated_at:new Date().toISOString()}).eq("id",id);setBusy(false);setNotice(error?error.message:"Support request updated.");refresh();};
 const makeAdmin=async e=>{
  e.preventDefault();setBusy(true);
  const {error}=await supabase.rpc("iycon_assign_platform_role",{p_email:adminForm.email,p_role_key:"super_admin",p_role_name:"Super Administrator"});
  setBusy(false);setNotice(error?error.message:"Super Administrator access granted. Share authority only with trusted, formally authorised officers.");if(!error)setAdminForm({email:"",name:""});refresh();
 };
 if(loading)return <section className="iy-admin-shell"><p className="iy-admin-loading">Securing the Administration Centre…</p></section>;
 if(!allowed)return <section className="iy-admin-shell"><button className="iy-admin-back" onClick={onBack}>← Back</button><div className="iy-admin-denied"><span>◈</span><h1>Restricted Institutional Access</h1><p>{notice||"Super Administrator permission is required."}</p></div></section>;
 const pending=appointments.filter(x=>x.appointment_status==="pending"),confirmed=appointments.filter(x=>x.appointment_status==="confirmed");
 return <section className="iy-admin-shell">
  <button className="iy-admin-back" onClick={onBack}>← IYCON Headquarters</button>
  <header className="iy-admin-hero"><div><span className="iy-admin-kicker">IYCON • INSTITUTIONAL COMMAND</span><h1>Administration <em>Centre</em></h1><p>Governance, appointments, platform authority and institutional accountability — in one secure command space.</p><div className="iy-admin-seal-line"><span>✦</span> PRESIDENT & SUPER ADMINISTRATOR CONSOLE <span>✦</span></div></div><div className="iy-admin-crest">IYCON<small>ADMINISTRATION<br/>& GOVERNANCE</small></div></header>
  <nav className="iy-admin-tabs">{[["overview","Overview"],["appointments","Appointments"],["membership","Membership Applications"],["member-admin","Member Register"],["admins","Administrator Access"],["support","Support Inbox"],["audit","Audit Trail"]].map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {notice&&<div className="iy-admin-notice">{notice}</div>}
  {tab==="overview"&&<><div className="iy-admin-stats"><article><small>CONFIRMED OFFICEHOLDERS</small><b>{confirmed.length}</b><span>Active appointments</span></article><article><small>PENDING APPOINTMENTS</small><b>{pending.length}</b><span>Awaiting your decision</span></article><article><small>REGISTERED APPOINTMENTS</small><b>{appointments.length}</b><span>All appointment records</span></article><article><small>AUDIT EVENTS</small><b>{audit.length}</b><span>Latest 40 events</span></article></div><div className="iy-admin-columns"><article className="iy-admin-panel"><span className="iy-admin-kicker">EXECUTIVE GOVERNANCE</span><h2>Appointment control</h2><p>Create a formal appointment request, then confirm or reject it. A pending request never grants office access.</p><button className="iy-admin-primary" onClick={()=>setTab("appointments")}>Manage appointments →</button></article><article className="iy-admin-panel"><span className="iy-admin-kicker">INSTITUTIONAL SECURITY</span><h2>Authority with accountability</h2><p>Super Administrator access is separate from technical office duties. Finance, audit and private correspondence remain subject to their own permissions.</p><button className="iy-admin-secondary" onClick={()=>setTab("audit")}>Review audit trail →</button></article></div></>}
  {tab==="membership"&&<MembershipApplications/>}
  {tab==="member-admin"&&<div className="iy-admin-panel"><span className="iy-admin-kicker">MEMBERSHIP GOVERNANCE</span><h2>Member register <b className="iy-admin-count">{members.length} ACCOUNTS</b></h2><p>Search registered accounts and manage membership status. Executive accounts are protected by the database.</p><input className="iy-admin-member-search" value={memberSearch} onChange={e=>setMemberSearch(e.target.value)} placeholder="Search name, email or membership number…"/>{members.filter(m=>[m.full_name,m.email,m.membership_number,m.membership_status].some(v=>String(v||"").toLowerCase().includes(memberSearch.toLowerCase()))).map(m=><div className="iy-admin-member-row" key={m.user_id}><div className="iy-admin-member-main">{m.avatar_url?<img src={m.avatar_url} alt=""/>:<span className="iy-admin-avatar">{(m.full_name||"M").slice(0,1).toUpperCase()}</span>}<div><b>{m.full_name||"Unnamed member"}</b><span>{m.email||"No email"} · {m.membership_number||"No ID card"}</span><small>Status: {m.membership_status||"pending"} · Joined {m.created_at?new Date(m.created_at).toLocaleDateString():"—"}</small></div></div><div className="iy-admin-actions"><button disabled={busy||m.user_id===undefined} onClick={()=>manageMember(m,"suspend")}>Suspend</button><button disabled={busy} onClick={()=>manageMember(m,"revoke")}>Revoke</button><button className="iy-admin-delete" disabled={busy} onClick={()=>manageMember(m,"delete")}>Delete</button></div></div>)}{members.length===0&&<p className="iy-admin-empty">No member accounts returned. Refresh or check the member-directory SQL migration.</p>}<h2 className="iy-admin-audit-heading">Membership action history</h2>{membershipAudit.length?membershipAudit.map(x=><div className="iy-admin-record" key={x.id}><div><b>{x.action.replaceAll("_"," ").toUpperCase()} · {x.target_name||x.target_email||x.target_user_id}</b><span>{x.reason||"No reason supplied"}</span><small>{new Date(x.created_at).toLocaleString()} · Target: {x.target_email||x.target_user_id}</small></div></div>):<p className="iy-admin-empty">No membership actions recorded yet.</p>}</div>}
  {tab==="appointments"&&<div className="iy-admin-columns"><article className="iy-admin-panel"><span className="iy-admin-kicker">NEW APPOINTMENT</span><h2>Nominate an officeholder</h2><form className="iy-admin-form" onSubmit={createAppointment}><label>Registered member email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="member@example.com"/></label><label>Full name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Officeholder's name"/></label><label>Executive office<select value={form.office} onChange={e=>setForm({...form,office:e.target.value})}>{OFFICES.map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label><label>Appointment note<textarea rows="3" value={form.note} onChange={e=>setForm({...form,note:e.target.value})} placeholder="Term, mandate or approval reference"/></label><button className="iy-admin-primary" disabled={busy}>Create pending appointment</button></form></article><article className="iy-admin-panel"><span className="iy-admin-kicker">DECISION QUEUE</span><h2>Pending appointments <b className="iy-admin-count">{pending.length}</b></h2>{pending.length?pending.map(a=><div className="iy-admin-record" key={a.id}><div><b>{a.appointee_name||a.appointee_email}</b><span>{a.office_title} · {a.appointee_email}</span><small>{new Date(a.created_at).toLocaleString()}</small></div><div className="iy-admin-actions"><button onClick={()=>decide(a.id,"confirmed")} disabled={busy}>Confirm</button><button onClick={()=>decide(a.id,"rejected")} disabled={busy}>Reject</button></div></div>):<p className="iy-admin-empty">No pending appointments. The queue is clear.</p>}</article></div>}
  {tab==="admins"&&<div className="iy-admin-columns"><article className="iy-admin-panel"><span className="iy-admin-kicker">PRIVILEGED ACCESS</span><h2>Appoint another Super Administrator</h2><p>Only use this for a trusted person with formally approved institution-wide authority.</p><form className="iy-admin-form" onSubmit={makeAdmin}><label>Registered account email<input required type="email" value={adminForm.email} onChange={e=>setAdminForm({...adminForm,email:e.target.value})} placeholder="trusted.officer@example.com"/></label><button className="iy-admin-primary" disabled={busy}>Grant Super Administrator role</button></form></article><article className="iy-admin-panel"><span className="iy-admin-kicker">CURRENT REGISTER</span><h2>Confirmed appointments</h2>{confirmed.length?confirmed.map(a=><div className="iy-admin-record" key={a.id}><div><b>{a.appointee_name||a.appointee_email}</b><span>{a.office_title}</span><small>{a.appointee_email}</small></div><span className="iy-admin-status">CONFIRMED</span></div>):<p className="iy-admin-empty">No confirmed appointments have been recorded yet.</p>}</article></div>}
  {tab==="support"&&<article className="iy-admin-panel"><span className="iy-admin-kicker">MEMBER CARE & SERVICE DESK</span><h2>Member support inbox <b className="iy-admin-count">{supportRequests.filter(x=>x.status==="open").length} OPEN</b></h2>{supportRequests.length?supportRequests.map(x=><div className="iy-admin-record" key={x.id}><div><b>{x.subject}</b><span>{x.category} · {x.status.replaceAll("_"," ")}</span><p>{x.message}</p><small>{new Date(x.created_at).toLocaleString()} · Member ID: {x.user_id}</small></div><div className="iy-admin-actions"><button disabled={busy} onClick={()=>updateSupport(x.id,"in_progress")}>In progress</button><button disabled={busy} onClick={()=>updateSupport(x.id,"resolved")}>Resolve</button><button disabled={busy} onClick={()=>updateSupport(x.id,"closed")}>Close</button></div></div>):<p className="iy-admin-empty">No support requests received yet.</p>}</article>}
  {tab==="audit"&&<article className="iy-admin-panel"><span className="iy-admin-kicker">NON-REPUDIABLE RECORD</span><h2>Administrative audit trail</h2>{audit.length?audit.map(x=><div className="iy-admin-record" key={x.id}><div><b>{x.action.replaceAll("_"," ")}</b><span>{x.details?.office_key||x.details?.role_key||"Institutional administration"}</span><small>{new Date(x.created_at).toLocaleString()} · {x.actor_id||"System"}</small></div></div>):<p className="iy-admin-empty">No administrative events recorded yet.</p>}</article>}
  <footer className="iy-admin-foot">IYCON DIGITAL HEADQUARTERS · ACCESS-CONTROLLED ADMINISTRATION · ALL DECISIONS ARE AUDITABLE</footer>
 </section>;
}