import { useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./super-admin-inspection.css";

const AREAS = [
  {name:"Membership intelligence",icon:"◉",tests:["Membership identity verification workflow","Membership approval and suspension controls","Membership ID and QR verification"]},
  {name:"Executive operations",icon:"♜",tests:["Executive office directory and appointments","Executive responsibilities and task records","Executive register attendance and reporting"]},
  {name:"Presidential continuity",icon:"⚖",tests:["Twelve-hour inactivity rule configuration","Temporary Vice President access scope","President return and immediate access revocation"]},
  {name:"Meeting governance",icon:"▦",tests:["Meeting creation and invitation workflow","Attendance capture and participant controls","Meeting Register review and approval workflow"]},
  {name:"Communication & notifications",icon:"✉",tests:["Executive announcement recipient targeting","Member notification read-state tracking","Communication Centre access controls"]},
  {name:"Security & governance",icon:"⬡",tests:["Role-based route restrictions","Database row-level security enforcement","Audit trail completeness"]},
  {name:"Platform quality",icon:"⌘",tests:["Mobile layout and navigation","Core module availability","Error handling and recovery"]},
];
const STATUS = ["not_tested","running","passed","failed","blocked"];
const nice = s => ({not_tested:"Not tested",running:"Running",passed:"Passed",failed:"Failed",blocked:"Blocked"}[s]||s);

export default function SuperAdminInspection({onBack}) {
  const [loading,setLoading]=useState(true),[allowed,setAllowed]=useState(false),[user,setUser]=useState(null);
  const [sessions,setSessions]=useState([]),[selected,setSelected]=useState("");
  const [tests,setTests]=useState([]),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const [expanded,setExpanded]=useState(0),[sessionName,setSessionName]=useState("Super Admin Platform Inspection");
  const [summary,setSummary]=useState("");
  useEffect(()=>{(async()=>{
    const {data:{user:u},error}=await supabase.auth.getUser();
    if(error||!u){setNotice("Please sign in to continue.");setLoading(false);return;}
    setUser(u);
    const {data,error:roleError}=await supabase.rpc("has_platform_role",{required_role:"super_admin"});
    if(roleError){setNotice("Unable to verify Super Admin authority: "+roleError.message);setLoading(false);return;}
    setAllowed(data===true);setLoading(false);
  })();},[]);
  const refresh=async()=>{
    const {data,error}=await supabase.from("iycon_simulation_sessions").select("*").eq("module_name","Platform-wide Inspection").order("created_at",{ascending:false});
    if(error){setNotice("Could not load inspection sessions: "+error.message);return;}
    setSessions(data||[]);
    if(!selected&&data?.length)setSelected(data[0].id);
  };
  useEffect(()=>{if(allowed)refresh();},[allowed]);
  useEffect(()=>{if(!allowed||!selected)return;(async()=>{
    const {data,error}=await supabase.from("iycon_simulation_test_runs").select("*").eq("session_id",selected).order("created_at",{ascending:false});
    if(error)setNotice("Could not load inspection evidence: "+error.message);else setTests(data||[]);
  })();},[allowed,selected]);
  const metrics=useMemo(()=>({total:tests.length,passed:tests.filter(x=>x.test_status==="passed").length,failed:tests.filter(x=>x.test_status==="failed").length,blocked:tests.filter(x=>x.test_status==="blocked").length}),[tests]);
  const createSession=async()=>{
    if(!sessionName.trim())return;
    setBusy(true);setNotice("");
    const {data,error}=await supabase.from("iycon_simulation_sessions").insert({session_name:sessionName.trim(),description:"Super Administrator inspection. All records are simulated; live organisational data is read-only and is not modified.",module_name:"Platform-wide Inspection",environment:"SIMULATION",created_by:user.id}).select().single();
    if(error)setNotice("Could not create inspection session: "+error.message);
    else{setSessions(old=>[data,...old]);setSelected(data.id);setTests([]);setNotice("Inspection session created in the isolated simulation database.");}
    setBusy(false);
  };
  const record=async(area,test,status)=>{
    if(!selected){setNotice("Create or select an inspection session first.");return;}
    const existing=tests.find(t=>t.test_name===test);
    setBusy(true);setNotice("");
    if(existing){
      const {error}=await supabase.from("iycon_simulation_test_runs").update({test_status:status,result_summary:summary.trim()||existing.result_summary,updated_at:new Date().toISOString()}).eq("id",existing.id);
      if(error)setNotice("Could not update inspection result: "+error.message);
      else{setSummary("");const {data}=await supabase.from("iycon_simulation_test_runs").select("*").eq("session_id",selected).order("created_at",{ascending:false});setTests(data||[]);setNotice("Inspection result updated and audit event recorded.");}
    } else {
      const {error}=await supabase.from("iycon_simulation_test_runs").insert({session_id:selected,test_name:test,test_category:area==="Security & governance"?"security":"functional",test_status:status,result_summary:summary.trim()||"Inspection result recorded by Super Administrator.",environment:"SIMULATION",started_by:user.id,started_at:status==="running"?new Date().toISOString():null,completed_at:["passed","failed","blocked"].includes(status)?new Date().toISOString():null});
      if(error)setNotice("Could not save inspection result: "+error.message);
      else{setSummary("");const {data}=await supabase.from("iycon_simulation_test_runs").select("*").eq("session_id",selected).order("created_at",{ascending:false});setTests(data||[]);setNotice("Inspection evidence saved. This is a recorded simulation result, not an automatic production-system certification.");}
    }
    setBusy(false);
  };
  if(loading)return <section className="iy-sa-inspect"><div className="iy-sa-card">Verifying Super Administrator access…</div></section>;
  if(!allowed)return <section className="iy-sa-inspect"><div className="iy-sa-denied"><b>RESTRICTED CONTROL ROOM</b><h1>Access not authorised</h1><p>This inspection environment is reserved for the Super Administrator.</p><button onClick={onBack}>Return to IYCON</button>{notice&&<small>{notice}</small>}</div></section>;
  return <section className="iy-sa-inspect">
    <header className="iy-sa-hero"><div><span> IYCON · GOVERNANCE & QUALITY ASSURANCE</span><h1>Super Administrator<br/>Inspection Control Room</h1><p>Institution-wide inspection workspace for governance, membership, executive operations, security and platform quality.</p><div className="iy-sa-tags"><b>SIMULATION ENVIRONMENT</b><i>SUPER ADMINISTRATOR</i><i>READ-ONLY LIVE SYSTEM</i></div></div><div className="iy-sa-seal"><strong>IY</strong><small>CONTROL<br/>ROOM</small></div></header>
    <div className="iy-sa-warning"><b>LIVE SYSTEM SAFEGUARD</b><span>This workspace records inspection outcomes only in simulation tables. It does not approve members, send notifications, alter executive access, or change live meetings and records.</span></div>
    {notice&&<div className="iy-sa-notice" role="status">{notice}</div>}
    <div className="iy-sa-metrics"><article><small>Evidence recorded</small><b>{metrics.total}</b></article><article><small>Passed</small><b>{metrics.passed}</b></article><article><small>Failed</small><b>{metrics.failed}</b></article><article><small>Blocked</small><b>{metrics.blocked}</b></article></div>
    <section className="iy-sa-card iy-sa-session"><div><span className="iy-sa-eyebrow">INSPECTION REGISTER</span><h2>Inspection session</h2><p>Create a dedicated evidence file for this inspection cycle.</p></div><div className="iy-sa-session-controls"><input value={sessionName} onChange={e=>setSessionName(e.target.value)} aria-label="Inspection session name" maxLength={120}/><button disabled={busy||!sessionName.trim()} onClick={createSession}>＋ Create session</button><select aria-label="Select inspection session" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.session_name} · {new Date(s.created_at).toLocaleDateString()}</option>)}</select></div></section>
    <div className="iy-sa-section-title"><div><span className="iy-sa-eyebrow">INSTITUTIONAL REVIEW</span><h2>Inspection domains</h2></div><small>{AREAS.length} domains · {AREAS.reduce((n,a)=>n+a.tests.length,0)} checks</small></div>
    <div className="iy-sa-domains">{AREAS.map((area,index)=>{const open=expanded===index;return <article className={"iy-sa-domain "+(open?"open":"")} key={area.name}><button className="iy-sa-domain-head" onClick={()=>setExpanded(open?-1:index)}><span className="iy-sa-domain-icon">{area.icon}</span><span className="iy-sa-domain-title"><b>{area.name}</b><small>{area.tests.length} inspection checks</small></span><span className="iy-sa-domain-progress">{area.tests.filter(t=>tests.some(x=>x.test_name===t&&x.test_status==="passed")).length}/{area.tests.length} passed</span><strong>{open?"−":"＋"}</strong></button>{open&&<div className="iy-sa-checks">{area.tests.map(test=>{const result=tests.find(t=>t.test_name===test);return <div className="iy-sa-check" key={test}><div><b>{test}</b><small>{result?nice(result.test_status):"Awaiting inspection"}</small>{result?.result_summary&&<p>{result.result_summary}</p>}</div><select aria-label={"Record result for "+test} disabled={busy||!selected} value={result?.test_status||"not_tested"} onChange={e=>record(area.name,test,e.target.value)}>{STATUS.map(s=><option key={s} value={s}>{nice(s)}</option>)}</select></div>})}</div>}</article>})}</div>
    <section className="iy-sa-card iy-sa-evidence"><span className="iy-sa-eyebrow">INSPECTION NOTES</span><h2>Evidence & observations</h2><p>Enter the evidence, observation, or reason for a failure/blocker before recording a result.</p><textarea rows="3" value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Example: Verified the permission boundary using a designated test account. No production action was performed."/><small>Notes are stored with the selected inspection check in the simulation database.</small></section>
    <footer className="iy-sa-footer"><span>IYCON INTERNAL CONTROL · SUPER ADMINISTRATOR</span><b>SIMULATION ONLY · NO LIVE DATA MUTATION</b></footer>
  </section>;
}
