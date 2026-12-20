import {useCallback,useEffect,useMemo,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./MeetingRegister.css";

const blank={venue:"",presiding_officer:"",secretary_name:"",agenda:"",minutes:"",proposals:"",decisions:"",resolutions:"",supporting_document_url:""};
const labels={draft:"Draft",submitted:"Awaiting review",returned:"Returned for correction",approved:"Approved"};
const dateFmt=v=>v?new Date(v).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}):"Date not recorded";

export default function MeetingRegister({onBack}){
 const [user,setUser]=useState(null),[roles,setRoles]=useState({}),[meetings,setMeetings]=useState([]),[records,setRecords]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[search,setSearch]=useState(""),[selected,setSelected]=useState(null),[record,setRecord]=useState(null),[form,setForm]=useState(blank),[attendance,setAttendance]=useState([]),[tab,setTab]=useState("details"),[directory,setDirectory]=useState([]),[reviewNote,setReviewNote]=useState("");
 const secretary=roles.super_admin||roles.general_secretary||roles.assistant_general_secretary;
 const reviewer=roles.super_admin||roles.president||roles.vice_president;
 const auditor=roles.auditor;
 const canPrepare=secretary,canReview=reviewer;
 const load=useCallback(async()=>{
  if(!supabase){setError("Supabase is not configured.");setLoading(false);return;}
  setLoading(true);setError("");
  const {data:{user:u}}=await supabase.auth.getUser();setUser(u||null);
  if(!u){setError("Please sign in.");setLoading(false);return;}
  const roleNames=["super_admin","general_secretary","assistant_general_secretary","president","vice_president","auditor"];
  const checks=await Promise.all(roleNames.map(async role=>{const {data}=await supabase.rpc("has_platform_role",{required_role:role});return [role,data===true];}));
  setRoles(Object.fromEntries(checks));
  const [m,r,d]=await Promise.all([
   supabase.from("meetings").select("id,title,meeting_type,modality,status,starts_at,ends_at,host_id,archived_at").order("starts_at",{ascending:false}).limit(300),
   supabase.from("meeting_register_records").select("*").order("updated_at",{ascending:false}).limit(500),
   supabase.from("member_directory").select("id,full_name").order("full_name").limit(1500)
  ]);
  if(m.error)setError(m.error.message);else setMeetings(m.data||[]);
  if(r.error)setError(r.error.message);else setRecords(r.data||[]);
  if(!d.error)setDirectory(d.data||[]);
  setLoading(false);
 },[]);
 useEffect(()=>{load();},[load]);
 const visible=useMemo(()=>records.filter(r=>{const m=meetings.find(x=>x.id===r.meeting_id);return (m?.title||"").toLowerCase().includes(search.toLowerCase())||labels[r.status]?.toLowerCase().includes(search.toLowerCase());}),[records,meetings,search]);
 const stats=[["Total records",records.length],["Awaiting review",records.filter(r=>r.status==="submitted").length],["Approved",records.filter(r=>r.status==="approved").length],["Returned",records.filter(r=>r.status==="returned").length]];
 const openRecord=async r=>{
  setError("");setNotice("");setSelected(meetings.find(m=>m.id===r.meeting_id)||null);setRecord(r);setForm(Object.fromEntries(Object.keys(blank).map(k=>[k,r[k]||""])));setTab("details");
  const {data,error:e}=await supabase.from("meeting_register_attendance").select("*").eq("record_id",r.id).order("member_name");
  if(e)setError(e.message);else setAttendance(data||[]);
 };
 const startRecord=async meeting=>{
  setError("");setNotice("");setBusy(true);
  const {data,error:e}=await supabase.from("meeting_register_records").insert({meeting_id:meeting.id,prepared_by:user.id,status:"draft"}).select("*").single();
  setBusy(false);if(e){setError(e.message);return;}
  setSelected(meeting);setRecord(data);setForm(blank);
  const roster=directory.map(m=>({record_id:data.id,meeting_id:meeting.id,user_id:m.id,member_name:m.full_name||"IYCON Member",attendance_status:"absent"}));
  if(roster.length){
   const {error:ae}=await supabase.from("meeting_register_attendance").insert(roster);
   if(ae)setError("Record created, but member attendance roster could not be loaded: "+ae.message);
  }
  const {data:loadedAttendance,error:le}=await supabase.from("meeting_register_attendance").select("*").eq("record_id",data.id).order("member_name");
  if(le)setError("Record created, but attendance could not be loaded: "+le.message);
  setAttendance(loadedAttendance||[]);setTab("details");
 };
 const save=async()=>{
  if(!record)return;setBusy(true);setError("");setNotice("");
  const {data,error:e}=await supabase.from("meeting_register_records").update({...form,updated_at:new Date().toISOString()}).eq("id",record.id).select("*").single();
  if(e){setError(e.message);setBusy(false);return;}
  const changed=attendance.filter(a=>!String(a.id).startsWith("new-")).map(a=>({id:a.id,attendance_status:a.attendance_status,note:a.note||null,updated_at:new Date().toISOString()}));
  const fresh=attendance.filter(a=>String(a.id).startsWith("new-")).map(a=>({record_id:record.id,meeting_id:record.meeting_id,user_id:a.user_id,member_name:a.member_name,attendance_status:a.attendance_status,note:a.note||null}));
  let ae=null;
  for(const a of changed){const q=await supabase.from("meeting_register_attendance").update({attendance_status:a.attendance_status,note:a.note,updated_at:a.updated_at}).eq("id",a.id);if(q.error){ae=q.error;break;}}
  if(!ae&&fresh.length){const q=await supabase.from("meeting_register_attendance").insert(fresh);ae=q.error;}
  setBusy(false);if(ae){setError(ae.message);return;}
  setRecord(data);setNotice("Draft saved. Attendance and meeting details have been stored.");await load();
 };
 const submit=async()=>{if(!record)return;if(!window.confirm("Submit this meeting record to the President or Vice President for review?"))return;setBusy(true);const {error:e}=await supabase.rpc("iycon_submit_meeting_register",{p_record_id:record.id});setBusy(false);if(e){setError(e.message);return;}setNotice("Record submitted for presidential review.");await load();const {data}=await supabase.from("meeting_register_records").select("*").eq("id",record.id).single();if(data){setRecord(data);setForm(Object.fromEntries(Object.keys(blank).map(k=>[k,data[k]||""])))}};
 const review=async decision=>{if(!record)return;let note=reviewNote.trim();if(decision==="returned"&&!note){setError("Enter the reason for returning this record.");return;}if(!window.confirm(decision==="approved"?"Approve and lock this official meeting record?":"Return this record to the secretariat for correction?"))return;setBusy(true);const {error:e}=await supabase.rpc("iycon_review_meeting_register",{p_record_id:record.id,p_decision:decision,p_note:note||null});setBusy(false);if(e){setError(e.message);return;}setNotice(decision==="approved"?"Meeting record approved and locked.":"Record returned to the secretariat.");setReviewNote("");await load();const {data}=await supabase.from("meeting_register_records").select("*").eq("id",record.id).single();if(data){setRecord(data);setForm(Object.fromEntries(Object.keys(blank).map(k=>[k,data[k]||""])))}};
 const setField=(k,v)=>setForm(s=>({...s,[k]:v}));
 const counts=attendance.reduce((o,a)=>({...o,[a.attendance_status]:(o[a.attendance_status]||0)+1}),{});
 const meetingTitle=m=>m?.title||"Untitled meeting";
 const canEdit=!!record&&canPrepare&&["draft","returned"].includes(record.status)&&record.prepared_by===user?.id;
 return <section className="iy-register">
  <header className="iy-register-hero"><button className="iy-register-back" onClick={onBack}>← Back to Dashboard</button><div className="iy-register-hero-content"><div><span className="iy-register-kicker">IYCON DIGITAL HEADQUARTERS · OFFICIAL RECORDS</span><h1>Meeting Register</h1><p>The permanent institutional record of meetings conducted by IYCON. Secretariat preparation, presidential review and controlled archival access.</p></div><div className="iy-register-seal">▤</div></div></header>
  {error&&<div className="iy-register-error">{error}</div>}{notice&&<div className="iy-register-notice">{notice}</div>}
  <div className="iy-register-stats">{stats.map(([n,v])=><article key={n}><small>{n}</small><b>{v}</b></article>)}</div>
  {record&&selected?<section className="iy-register-editor"><div className="iy-register-editor-head"><div><span className="iy-register-kicker">OFFICIAL RECORD · {record.id.slice(0,8).toUpperCase()}</span><h2>{meetingTitle(selected)}</h2><p>{dateFmt(selected.starts_at)} · {selected.meeting_type||"Meeting"} · {selected.modality||"Format not specified"}</p><span className={"iy-register-badge "+record.status}>{labels[record.status]}</span></div><button onClick={()=>{setRecord(null);setSelected(null);}}>Close record</button></div>
   <nav className="iy-register-tabs">{[["details","Meeting details"],["attendance","Attendance ("+attendance.length+")"],["review","Review history"]].map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
   {tab==="details"&&<><div className="iy-register-form">
    <label>Venue / platform<input disabled={!canEdit} value={form.venue} onChange={e=>setField("venue",e.target.value)}/></label><label>Presiding officer<input disabled={!canEdit} value={form.presiding_officer} onChange={e=>setField("presiding_officer",e.target.value)}/></label><label>Secretary<input disabled={!canEdit} value={form.secretary_name} onChange={e=>setField("secretary_name",e.target.value)}/></label><label>Supporting document URL<input disabled={!canEdit} type="url" value={form.supporting_document_url} onChange={e=>setField("supporting_document_url",e.target.value)}/></label>
    {[["agenda","Agenda"],["minutes","Minutes of meeting"],["proposals","Proposals"],["decisions","Decisions"],["resolutions","Resolutions"]].map(([k,l])=><label className="full" key={k}>{l}<textarea disabled={!canEdit} value={form[k]} onChange={e=>setField(k,e.target.value)}/></label>)}
   </div>{canEdit&&<div className="iy-register-actions"><button disabled={busy} onClick={save}>{busy?"Saving…":"Save draft"}</button><button className="secondary" disabled={busy} onClick={submit}>Submit for review →</button></div>}</>}
   {tab==="attendance"&&<><div className="iy-register-counts">{["present","absent","late","excused"].map(k=><span key={k}>{k}: {counts[k]||0}</span>)}</div><div className="iy-register-attendance">{attendance.map((a,i)=><article key={a.id||a.user_id}><div><b>{a.member_name}</b><small>{directory.find(m=>m.id===a.user_id)?.id?"IYCON member":"Member / invited attendee"}</small></div><select disabled={!canEdit} value={a.attendance_status} onChange={e=>setAttendance(old=>old.map((x,j)=>j===i?{...x,attendance_status:e.target.value}:x))}>{["present","absent","late","excused"].map(k=><option value={k} key={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}</select></article>)}</div>{canEdit&&<div className="iy-register-actions"><button disabled={busy} onClick={save}>Save attendance</button></div>}</>}
   {tab==="review"&&<><p>Current status: <b>{labels[record.status]}</b></p>{record.review_note&&<p className="iy-register-error">Review note: {record.review_note}</p>}{record.reviewed_at&&<p>Reviewed {dateFmt(record.reviewed_at)}</p>}{record.status==="submitted"&&canReview&&<><label className="iy-register-form"><textarea className="full" placeholder="Reason if returning for correction" value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/></label><div className="iy-register-actions"><button disabled={busy} onClick={()=>review("approved")}>✓ Approve & lock record</button><button className="secondary" disabled={busy} onClick={()=>review("returned")}>Return for correction</button></div></>}{record.status==="approved"&&<p>This approved record is read-only and preserved in the official register.</p>}</>}
  </section>:null}
  <div className="iy-register-toolbar"><h2>Institutional meeting records</h2><input placeholder="Search meeting or status…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
  <div className="iy-register-list">{loading?<div className="iy-register-empty">Loading official register…</div>:visible.map(r=>{const m=meetings.find(x=>x.id===r.meeting_id);return <article className="iy-register-card" key={r.id}><span className="iy-register-card-icon">▤</span><div className="iy-register-card-main"><h3>{meetingTitle(m)}</h3><p>{dateFmt(m?.starts_at)} · {m?.meeting_type||"Meeting"} · <span className={"iy-register-badge "+r.status}>{labels[r.status]}</span></p></div><button onClick={()=>openRecord(r)}>Open official record →</button></article>})}{!loading&&!visible.length&&<div className="iy-register-empty">{records.length?"No records match your search.":"No official meeting records have been prepared yet."}</div>}</div>
  {canPrepare&&<><div className="iy-register-toolbar"><h2>Completed meetings awaiting registration</h2></div><div className="iy-register-list">{meetings.filter(m=>!m.archived_at&&["completed","cancelled"].includes(m.status)&&!records.some(r=>r.meeting_id===m.id)).map(m=><article className="iy-register-card" key={m.id}><span className="iy-register-card-icon">＋</span><div className="iy-register-card-main"><h3>{meetingTitle(m)}</h3><p>{dateFmt(m.starts_at)} · {m.meeting_type||"Meeting"}</p></div><button disabled={busy} onClick={()=>startRecord(m)}>Create register record</button></article>)}</div></>}
  <p className="iy-register-empty">Access: Secretariat prepares records · President / Vice President approves · Auditor inspects · approved records are read-only.</p>
 </section>;
}
