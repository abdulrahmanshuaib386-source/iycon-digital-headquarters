import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./software-office.css";
import TechnicalSupportInbox from "./TechnicalSupportInbox.jsx";
import SoftwareSystemHealth from "./SoftwareSystemHealth.jsx";

const areas = [
  ["Command Overview","⌂","Office mandate, service status and current priorities","overview"],
  ["System Health","◉","Live checks for authentication, database and support workload","health"],
  ["Platform Engineering","⌘","Product releases, features, bug triage and technical roadmap","engineering"],
  ["Infrastructure & Integrations","◇","Supabase, hosting, LiveKit and connected services","infrastructure"],
  ["Security & Access","◈","Role boundaries, RLS reviews and security incidents","security"],
  ["Technical Support Inbox","⚑","Member-reported technical issues and resolution conversations","support"],
  ["Change Register","↗","Deployment notes, version history and approvals","change"]
];
const emptyForm = { title:"", description:"", status:"open", priority:"normal", reference_url:"", due_date:"" };
const statusLabel = value => ({open:"Open",in_progress:"In progress",resolved:"Resolved",closed:"Closed"}[value] || value);

export default function SoftwareDevelopmentOffice({ onBack }) {
  const [allowed,setAllowed]=useState(false);
  const [loading,setLoading]=useState(true);
  const [tab,setTab]=useState("overview");
  const [user,setUser]=useState(null);
  const [records,setRecords]=useState([]);
  const [recordsLoading,setRecordsLoading]=useState(false);
  const [showForm,setShowForm]=useState(false);
  const [editing,setEditing]=useState(null);
  const [form,setForm]=useState(emptyForm);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");

  useEffect(()=>{(async()=>{
    if(!supabase){setNotice("Supabase is not configured for this deployment.");setLoading(false);return;}
    const {data:{user:u},error:userError}=await supabase.auth.getUser();
    if(userError||!u){setNotice("Please sign in again to access this office.");setLoading(false);return;}
    setUser(u);
    const [officer,admin]=await Promise.all([
      supabase.rpc("has_platform_role",{required_role:"software_development_officer"}),
      supabase.rpc("has_platform_role",{required_role:"super_admin"})
    ]);
    if(officer.error||admin.error){setNotice(officer.error?.message||admin.error?.message||"Unable to verify your appointment.");}
    setAllowed(Boolean(officer.data)||Boolean(admin.data));
    setLoading(false);
  })();},[]);

  const loadRecords=useCallback(async()=>{
    if(!supabase||!allowed||tab==="overview")return;
    setRecordsLoading(true);
    const {data,error}=await supabase.from("software_office_records")
      .select("*").eq("record_type",tab).order("updated_at",{ascending:false});
    if(error)setNotice("Could not load records: "+error.message);
    else setRecords(data||[]);
    setRecordsLoading(false);
  },[allowed,tab]);

  useEffect(()=>{loadRecords();},[loadRecords]);

  const counts=useMemo(()=>({
    open:records.filter(r=>r.status==="open").length,
    progress:records.filter(r=>r.status==="in_progress").length,
    resolved:records.filter(r=>r.status==="resolved"||r.status==="closed").length
  }),[records]);

  const startNew=()=>{setEditing(null);setForm(emptyForm);setNotice("");setShowForm(true);};
  const startEdit=record=>{setEditing(record.id);setForm({
    title:record.title||"",description:record.description||"",status:record.status||"open",
    priority:record.priority||"normal",reference_url:record.reference_url||"",due_date:record.due_date||""
  });setShowForm(true);};

  const saveRecord=async e=>{
    e.preventDefault();
    if(!form.title.trim())return;
    setSaving(true);setNotice("");
    const payload={record_type:tab,title:form.title.trim(),description:form.description.trim(),
      status:form.status,priority:form.priority,reference_url:form.reference_url.trim()||null,
      due_date:form.due_date||null,updated_by:user.id};
    const result=editing
      ? await supabase.from("software_office_records").update(payload).eq("id",editing).select().single()
      : await supabase.from("software_office_records").insert({...payload,created_by:user.id}).select().single();
    if(result.error)setNotice("Save failed: "+result.error.message);
    else{setShowForm(false);setEditing(null);setForm(emptyForm);setNotice(editing?"Record updated.":"Record created.");await loadRecords();}
    setSaving(false);
  };

  const changeStatus=async(record,status)=>{
    const {error}=await supabase.from("software_office_records").update({status,updated_by:user.id}).eq("id",record.id);
    if(error)setNotice("Status update failed: "+error.message);else{setNotice("Record status updated.");await loadRecords();}
  };
  const deleteRecord=async record=>{
    if(!window.confirm("Delete this office record? This action cannot be undone."))return;
    const {error}=await supabase.from("software_office_records").delete().eq("id",record.id);
    if(error)setNotice("Delete failed: "+error.message);else{setNotice("Record deleted.");await loadRecords();}
  };

  if(loading)return <section className="iy-sdo"><p>Verifying office appointment…</p></section>;
  if(!allowed)return <section className="iy-sdo"><button className="iy-sdo-back" onClick={onBack}>← Back</button><div className="iy-sdo-denied"><span>◈</span><h1>Appointment verification required</h1><p>This private office is available only to the confirmed Software & Development Officer and authorised administrators.</p>{notice&&<small>{notice}</small>}</div></section>;

  const selected=areas.find(a=>a[3]===tab)||areas[0];
  return <section className="iy-sdo">
    <button className="iy-sdo-back" onClick={onBack}>← IYCON Headquarters</button>
    <header className="iy-sdo-hero"><div><span className="iy-sdo-kicker">IYCON • DIGITAL OPERATIONS DIVISION</span><h1>Software &amp; Development <em>Office</em></h1><p>Engineering the digital infrastructure, safeguarding platform integrity and turning institutional needs into reliable technology.</p><div className="iy-sdo-person"><span>{(user?.user_metadata?.full_name||user?.email||"SD").split(/\\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase()}</span><div><b>{user?.user_metadata?.full_name||user?.email||"Software Officer"}</b><small>Software &amp; Development Officer · Private office</small></div></div></div><div className="iy-sdo-seal">IYCON<small>TECHNOLOGY<br/>OFFICE</small></div></header>
    <div className="iy-sdo-banner"><b>Technical authority is not constitutional authority.</b><span>This office manages software and technical operations. It does not automatically grant access to confidential finance, private executive correspondence or appointment decisions.</span></div>
    <div className="iy-sdo-layout">
      <nav className="iy-sdo-nav" aria-label="Software office sections">{areas.map(([name,icon,desc,key])=><button type="button" className={tab===key?"active":""} key={key} onClick={()=>{setTab(key);setShowForm(false);setNotice("");}}><i>{icon}</i><span><b>{name}</b><small>{desc}</small></span>›</button>)}</nav>
      <main className="iy-sdo-main">
        <span className="iy-sdo-kicker">OFFICIAL OFFICE WORKSPACE</span><h2>{selected[0]}</h2><p>{selected[2]}</p>
        {tab==="health"&&<SoftwareSystemHealth userId={user?.id}/>}
        {tab==="support"&&<TechnicalSupportInbox userId={user?.id}/>}
        {tab==="overview"?<>
          <div className="iy-sdo-cards">
            <article><small>OFFICEHOLDER</small><b>{user?.user_metadata?.full_name||user?.email||"Software Officer"}</b><span>Software &amp; Development Officer</span></article>
            <article><small>PRIMARY MANDATE</small><b>Digital Headquarters</b><span>Platform development &amp; reliability</span></article>
            <article><small>SECURITY STANDARD</small><b>Least privilege</b><span>Access granted by role, not by convenience</span></article>
            <article><small>OPERATING PRINCIPLE</small><b>Document every change</b><span>Technical decisions should be traceable</span></article>
          </div>
          <div className="iy-sdo-overview-actions"><h3>Office workspaces</h3><p>Choose a workspace from the left to create, review and update its operational records.</p>{areas.slice(1).map(a=><button key={a[3]} onClick={()=>setTab(a[3])}>{a[0]} <span>Open workspace →</span></button>)}</div>
        </>:!["health","support"].includes(tab)&&<>
          <div className="iy-sdo-record-toolbar"><div className="iy-sdo-record-stats"><span><b>{records.length}</b> total</span><span><b>{counts.open}</b> open</span><span><b>{counts.progress}</b> in progress</span><span><b>{counts.resolved}</b> resolved</span></div><button className="iy-sdo-primary" onClick={startNew}>＋ New record</button></div>
          {notice&&<div className="iy-sdo-notice" role="status">{notice}</div>}
          {showForm&&<form className="iy-sdo-record-form" onSubmit={saveRecord}>
            <div className="iy-sdo-form-heading"><b>{editing?"Update record":"Create new record"}</b><button type="button" onClick={()=>setShowForm(false)}>×</button></div>
            <label>Title<input required maxLength="160" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Give this record a clear title"/></label>
            <label>Description / details<textarea rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe the task, issue, decision or technical update"/></label>
            <div className="iy-sdo-form-grid"><label>Priority<select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></label><label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label><label>Due date<input type="date" value={form.due_date} onChange={e=>setForm({...form,due_date:e.target.value})}/></label><label>Reference link<input type="url" value={form.reference_url} onChange={e=>setForm({...form,reference_url:e.target.value})} placeholder="https://…"/></label></div>
            <button className="iy-sdo-primary" disabled={saving}>{saving?"Saving…":editing?"Save changes":"Save record"}</button>
          </form>}
          {recordsLoading?<div className="iy-sdo-empty">Loading office records…</div>:records.length===0?<div className="iy-sdo-empty"><b>No records in this workspace yet</b><span>Create the first real record using “New record”. It will be saved to the IYCON database.</span></div>:<div className="iy-sdo-record-list">{records.map(record=><article className="iy-sdo-record" key={record.id}><div className="iy-sdo-record-top"><span className={"iy-sdo-priority "+record.priority}>{record.priority}</span><span className={"iy-sdo-status "+record.status}>{statusLabel(record.status)}</span></div><h3>{record.title}</h3><p>{record.description||"No additional details."}</p><div className="iy-sdo-record-meta"><span>Created {new Date(record.created_at).toLocaleString()}</span>{record.due_date&&<span>Due {record.due_date}</span>}{record.reference_url&&<a href={record.reference_url} target="_blank" rel="noreferrer">Open reference ↗</a>}</div><div className="iy-sdo-record-actions"><button onClick={()=>startEdit(record)}>Edit</button><select aria-label="Update record status" value={record.status} onChange={e=>changeStatus(record,e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button className="danger" onClick={()=>deleteRecord(record)}>Delete</button></div></article>)}</div>}
        </>}
        {notice&&tab==="overview"&&<div className="iy-sdo-notice">{notice}</div>}
      </main>
    </div>
    <footer className="iy-sdo-footer">IYCON DIGITAL HEADQUARTERS · SOFTWARE &amp; DEVELOPMENT OFFICE · CONFIDENTIAL INTERNAL WORKSPACE</footer>
  </section>;
}
