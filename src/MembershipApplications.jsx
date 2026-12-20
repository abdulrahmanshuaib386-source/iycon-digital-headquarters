import {useCallback,useEffect,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./MembershipApplications.css";

export default function MembershipApplications(){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[notice,setNotice]=useState(""),[filter,setFilter]=useState("pending");
 const refresh=useCallback(async()=>{
  setLoading(true);setNotice("");
  const {data,error}=await supabase.from("iycon_membership_applications").select("*").order("submitted_at",{ascending:false}).limit(200);
  if(error){setNotice("Unable to load applications: "+error.message);setRows([]);setLoading(false);return;}
  const enriched=await Promise.all((data||[]).map(async app=>{
   const [{data:profile},{data:card}]=await Promise.all([
    supabase.from("profiles").select("id,full_name,display_name,avatar_url,phone_number,state_of_residence,lga,locality,membership_status").eq("id",app.user_id).maybeSingle(),
    supabase.from("iycon_membership_cards").select("membership_number,status,issued_at").eq("user_id",app.user_id).maybeSingle()
   ]);
   return {...app,profile,card};
  }));
  setRows(enriched);setLoading(false);
 },[]);
 useEffect(()=>{refresh();},[refresh]);
 const decide=async(app,decision)=>{
  const note=window.prompt(decision==="approved"?"Optional approval note:":"Reason for rejection (optional):");
  if(note===null)return;
  setBusy(app.id);setNotice("");
  const {data,error}=await supabase.rpc("iycon_decide_membership_application",{p_application_id:app.id,p_decision:decision,p_admin_note:note.trim()||null});
  if(error)setNotice("Decision failed: "+error.message);
  else if(data?.success!==true)setNotice("The database did not confirm the decision.");
  else setNotice(decision==="approved"?"Application approved. Membership card "+(data.membership_number||"has been issued")+".":"Application rejected.");
  setBusy("");await refresh();
 };
 const visible=rows.filter(x=>filter==="all"||x.application_status===filter);
 return <section className="iy-membership-admin">
  <header className="iy-membership-admin-head"><div><span>MEMBERSHIP GOVERNANCE</span><h2>Membership Applications</h2><p>Review member requests and control official card issuance.</p></div><button onClick={refresh}>↻ Refresh</button></header>
  <div className="iy-membership-admin-stats"><article><small>ALL APPLICATIONS</small><b>{rows.length}</b></article><article><small>AWAITING REVIEW</small><b>{rows.filter(x=>x.application_status==="pending").length}</b></article><article><small>APPROVED</small><b>{rows.filter(x=>x.application_status==="approved").length}</b></article><article><small>REJECTED</small><b>{rows.filter(x=>x.application_status==="rejected").length}</b></article></div>
  <nav className="iy-membership-admin-filters">{[["pending","Pending"],["approved","Approved"],["rejected","Rejected"],["all","All"]].map(([key,label])=><button key={key} className={filter===key?"active":""} onClick={()=>setFilter(key)}>{label}</button>)}</nav>
  {notice&&<p className="iy-membership-admin-notice" role="status">{notice}</p>}
  {loading?<p className="iy-membership-admin-empty">Loading membership applications…</p>:visible.length===0?<p className="iy-membership-admin-empty">No {filter==="all"?"":filter+" "}applications found.</p>:<div className="iy-membership-admin-list">{visible.map(app=>{
   const p=app.profile||{},name=p.full_name||p.display_name||"IYCON Member";
   return <article className="iy-membership-application" key={app.id}>
    <div className="iy-membership-app-person"><div className="iy-membership-app-avatar">{p.avatar_url?<img src={p.avatar_url} alt={name}/>:name.slice(0,1).toUpperCase()}</div><div><b>{name}</b><small>{[p.locality,p.lga,p.state_of_residence].filter(Boolean).join(", ")||"Location not supplied"}</small><small>Submitted {new Date(app.submitted_at).toLocaleString()}</small></div><span className={"iy-membership-app-status "+app.application_status}>{app.application_status.toUpperCase()}</span></div>
    <div className="iy-membership-app-details"><span>Phone <b>{p.phone_number||"Not supplied"}</b></span><span>Profile status <b>{p.membership_status||"unverified"}</b></span><span>Card number <b>{app.card?.membership_number||"Not issued"}</b></span></div>
    {app.applicant_note&&<p className="iy-membership-app-note"><b>Applicant's note:</b> {app.applicant_note}</p>}
    {app.admin_note&&<p className="iy-membership-app-note"><b>Review note:</b> {app.admin_note}</p>}
    {app.application_status==="pending"&&<div className="iy-membership-app-actions"><button disabled={!!busy} onClick={()=>decide(app,"approved")}>{busy===app.id?"Processing…":"Approve & issue ID card"}</button><button disabled={!!busy} onClick={()=>decide(app,"rejected")}>Reject application</button></div>}
   </article>;
  })}</div>}
 </section>;
}
