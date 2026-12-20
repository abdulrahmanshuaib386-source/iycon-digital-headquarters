import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./simulation-centre.css";

const MODULES = ["Membership & Identity","Membership Administration","Presidential Continuity","Meeting Centre","Meeting Register","Executive Register","Executive Notifications","Communication Centre","Security & Access","Platform-wide Inspection"];
const STATUSES = ["not_tested","running","passed","failed","blocked"];
const label = value => ({not_tested:"Not tested",running:"Running",passed:"Passed",failed:"Failed",blocked:"Blocked"}[value] || value);
const blank = { test_name:"", test_category:"functional", result_summary:"", test_status:"not_tested" };

export default function SimulationCentre({ onBack }) {
  const [user,setUser]=useState(null);
  const [role,setRole]=useState("");
  const [allowed,setAllowed]=useState(false);
  const [loading,setLoading]=useState(true);
  const [sessions,setSessions]=useState([]);
  const [selected,setSelected]=useState("");
  const [runs,setRuns]=useState([]);
  const [events,setEvents]=useState([]);
  const [tab,setTab]=useState("overview");
  const [showSession,setShowSession]=useState(false);
  const [showTest,setShowTest]=useState(false);
  const [sessionForm,setSessionForm]=useState({session_name:"",description:"",module_name:MODULES[0]});
  const [testForm,setTestForm]=useState(blank);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");

  useEffect(()=>{(async()=>{
    if(!supabase){setNotice("Database connection is unavailable.");setLoading(false);return;}
    const {data:{user:u},error}=await supabase.auth.getUser();
    if(error||!u){setNotice("Sign in to access the Simulation Centre.");setLoading(false);return;}
    setUser(u);
    const [admin,sdo]=await Promise.all([
      supabase.rpc("has_platform_role",{required_role:"super_admin"}),
      supabase.rpc("has_platform_role",{required_role:"software_development_officer"})
    ]);
    if(admin.error||sdo.error){setNotice(admin.error?.message||sdo.error?.message||"Could not verify your role.");setLoading(false);return;}
    const isAdmin=!!admin.data, isSdo=!!sdo.data;
    setAllowed(isAdmin||isSdo);
    setRole(isAdmin?"Super Administrator":isSdo?"Software & Development Officer":"Unauthorised");
    setLoading(false);
  })();},[]);

  const loadSessions=useCallback(async()=>{
    if(!allowed)return;
    const {data,error}=await supabase.from("iycon_simulation_sessions").select("*").order("created_at",{ascending:false});
    if(error){setNotice("Could not load simulation sessions: "+error.message);return;}
    setSessions(data||[]);
    if(selected&&!data?.some(x=>x.id===selected))setSelected("");
  },[allowed,selected]);

  useEffect(()=>{loadSessions();},[loadSessions]);

  const loadDetails=useCallback(async()=>{
    if(!allowed||!selected)return;
    const [r,e]=await Promise.all([
      supabase.from("iycon_simulation_test_runs").select("*").eq("session_id",selected).order("created_at",{ascending:false}),
      supabase.from("iycon_simulation_test_events").select("*").eq("session_id",selected).order("created_at",{ascending:false}).limit(80)
    ]);
    if(r.error)setNotice("Could not load tests: "+r.error.message);else setRuns(r.data||[]);
    if(e.error)setNotice("Could not load event history: "+e.error.message);else setEvents(e.data||[]);
  },[allowed,selected]);

  useEffect(()=>{loadDetails();},[loadDetails]);

  const metrics=useMemo(()=>({
    sessions:sessions.length,
    active:sessions.filter(x=>x.session_status==="active").length,
    tests:runs.length,
    passed:runs.filter(x=>x.test_status==="passed").length,
    failed:runs.filter(x=>x.test_status==="failed").length,
    blocked:runs.filter(x=>x.test_status==="blocked").length
  }),[sessions,runs]);

  const createSession=async e=>{
    e.preventDefault();if(!sessionForm.session_name.trim())return;
    setBusy(true);setNotice("");
    const {data,error}=await supabase.from("iycon_simulation_sessions").insert({
      ...sessionForm,session_name:sessionForm.session_name.trim(),description:sessionForm.description.trim(),created_by:user.id,environment:"SIMULATION"
    }).select().single();
    if(error)setNotice(error.message);
    else{
      const eventResult=await supabase.from("iycon_simulation_test_events").insert({
        session_id:data.id,event_type:"session_created",
        event_description:"Simulation session created",
        event_data:{module_name:data.module_name},environment:"SIMULATION",recorded_by:user.id
      });
      setSessions(old=>[data,...old]);setSelected(data.id);setShowSession(false);
      setSessionForm({session_name:"",description:"",module_name:MODULES[0]});
      setNotice(eventResult.error
        ?"Session created, but its opening event could not be recorded: "+eventResult.error.message
        :"Simulation session created. No live IYCON data was changed.");
    }
    setBusy(false);
  };

  const createTest=async e=>{
    e.preventDefault();if(!selected||!testForm.test_name.trim())return;
    setBusy(true);setNotice("");
    const {data,error}=await supabase.from("iycon_simulation_test_runs").insert({
      session_id:selected,test_name:testForm.test_name.trim(),test_category:testForm.test_category,
      test_status:testForm.test_status,result_summary:testForm.result_summary.trim(),
      started_by:user.id,started_at:testForm.test_status==="running"?new Date().toISOString():null,
      completed_at:["passed","failed","blocked"].includes(testForm.test_status)?new Date().toISOString():null,
      environment:"SIMULATION"
    }).select().single();
    if(error)setNotice(error.message);
    else{
      await supabase.from("iycon_simulation_test_events").insert({
        session_id:selected,test_run_id:data.id,event_type:"test_created",
        event_description:"Test created with status: "+label(data.test_status),
        event_data:{test_name:data.test_name,status:data.test_status},environment:"SIMULATION",recorded_by:user.id
      });
      setRuns(old=>[data,...old]);setShowTest(false);setTestForm(blank);await loadDetails();setNotice("Test recorded in the isolated simulation environment.");
    }
    setBusy(false);
  };

  const updateStatus=async(run,status)=>{
    setBusy(true);setNotice("");
    const now=new Date().toISOString();
    const patch={test_status:status,updated_at:now};
    if(status==="running"&&!run.started_at)patch.started_at=now;
    if(["passed","failed","blocked"].includes(status))patch.completed_at=now;
    const {error}=await supabase.from("iycon_simulation_test_runs").update(patch).eq("id",run.id);
    if(error)setNotice(error.message);
    else{
      await loadDetails();
      setNotice("Simulation test status updated and recorded in the automatic audit timeline.");
    }
    setBusy(false);
  };

  const completeSession=async session=>{
    const next=session.session_status==="active"?"completed":"active";
    setBusy(true);setNotice("");
    const {data,error}=await supabase.from("iycon_simulation_sessions")
      .update({session_status:next,completed_at:next==="completed"?new Date().toISOString():null})
      .eq("id",session.id).select().single();
    if(error)setNotice(error.message);
    else{
      setSessions(old=>old.map(x=>x.id===session.id?data:x));
      if(selected===session.id)await loadDetails();
      setNotice("Session "+next+". Status change added to the audit timeline.");
    }
    setBusy(false);
  };

  if(loading)return <section className="iy-sim-shell"><div className="iy-sim-loading">Securing simulation workspace…</div></section>;
  if(!allowed)return <section className="iy-sim-shell"><div className="iy-sim-denied"><span>◈</span><p className="iy-sim-kicker">RESTRICTED INSTITUTIONAL WORKSPACE</p><h1>Access not authorised</h1><p>The Simulation Centre is reserved for the Super Administrator and authorised Software &amp; Development Officer.</p><button onClick={onBack}>Return to IYCON</button>{notice&&<small>{notice}</small>}</div></section>;

  return <section className="iy-sim-shell">
    <header className="iy-sim-hero">
      <div><span className="iy-sim-kicker">IWO YOUTH COMMUNITY OF NIGERIA · INTERNAL QUALITY ASSURANCE</span><h1>Simulation &amp; Inspection Centre</h1><p>Test workflows, inspect system behaviour and document evidence without touching live operations.</p><div className="iy-sim-hero-tags"><b>SIMULATION ONLY</b><span>{role}</span><span>Isolated test records</span></div></div>
      <div className="iy-sim-orbit" aria-hidden="true"><span>◎</span><i>TEST</i></div>
    </header>
    <div className="iy-sim-safety"><b>⛨ LIVE SYSTEM PROTECTION</b><span>All actions on this page write only to simulation tables. They do not modify real members, appointments, meetings, notifications or executive permissions.</span></div>
    {notice&&<div className="iy-sim-notice" role="status">{notice}</div>}
    <div className="iy-sim-metrics">
      {[["Sessions",metrics.sessions,"◫"],["Active sessions",metrics.active,"◉"],["Tests recorded",metrics.tests,"▤"],["Passed",metrics.passed,"✓"],["Failed",metrics.failed,"×"],["Blocked",metrics.blocked,"!"]].map(([t,n,i])=><article key={t}><span>{i}</span><small>{t}</small><b>{n}</b></article>)}
    </div>
    <nav className="iy-sim-tabs"><button className={tab==="overview"?"active":""} onClick={()=>setTab("overview")}>Overview</button><button className={tab==="tests"?"active":""} onClick={()=>setTab("tests")}>Test runs</button><button className={tab==="events"?"active":""} onClick={()=>setTab("events")}>Event timeline</button></nav>
    {tab==="overview"&&<div className="iy-sim-layout">
      <section className="iy-sim-panel"><div className="iy-sim-panel-head"><div><small>CONTROL ROOM</small><h2>Simulation sessions</h2></div><button onClick={()=>setShowSession(v=>!v)}>＋ New session</button></div>
        {showSession&&<form className="iy-sim-form" onSubmit={createSession}><label>Session name<input required maxLength="120" value={sessionForm.session_name} onChange={e=>setSessionForm({...sessionForm,session_name:e.target.value})} placeholder="e.g. Membership approval workflow test"/></label><label>Module<select value={sessionForm.module_name} onChange={e=>setSessionForm({...sessionForm,module_name:e.target.value})}>{MODULES.map(x=><option key={x}>{x}</option>)}</select></label><label>Description<textarea rows="3" value={sessionForm.description} onChange={e=>setSessionForm({...sessionForm,description:e.target.value})} placeholder="Purpose and inspection scope"/></label><button disabled={busy}>{busy?"Creating…":"Create isolated session"}</button></form>}
        {!sessions.length?<div className="iy-sim-empty"><span>◫</span><b>No simulation sessions yet</b><p>Create a session to begin recording controlled tests.</p></div>:<div className="iy-sim-session-list">{sessions.map(s=><article className={selected===s.id?"selected":""} key={s.id}><button className="iy-sim-session-main" onClick={()=>{setSelected(s.id);setTab("tests");}}><span className="iy-sim-session-icon">◈</span><span><b>{s.session_name}</b><small>{s.module_name} · {new Date(s.created_at).toLocaleString()}</small></span><em className={s.session_status}>{s.session_status}</em></button><div className="iy-sim-session-foot"><span>ENVIRONMENT: SIMULATION</span><button onClick={()=>completeSession(s)}>{s.session_status==="active"?"Complete session":"Reopen session"}</button></div></article>)}</div>}
      </section>
      <aside className="iy-sim-panel iy-sim-module-panel"><small>INSPECTION COVERAGE</small><h2>Institutional modules</h2><p>Choose a module when creating a session. Each session is an evidence-backed inspection record.</p>{MODULES.map((m,i)=><div key={m}><span>{String(i+1).padStart(2,"0")}</span><b>{m}</b><i>SIM</i></div>)}</aside>
    </div>}
    {tab==="tests"&&<section className="iy-sim-panel"><div className="iy-sim-panel-head"><div><small>CONTROLLED TESTING</small><h2>{sessions.find(s=>s.id===selected)?.session_name||"Select a session"}</h2></div><button disabled={!selected||sessions.find(s=>s.id===selected)?.session_status!=="active"} onClick={()=>setShowTest(v=>!v)}>＋ Record test</button></div>
      {showTest&&<form className="iy-sim-form" onSubmit={createTest}><label>Test name<input required maxLength="140" value={testForm.test_name} onChange={e=>setTestForm({...testForm,test_name:e.target.value})} placeholder="Describe one verifiable test"/></label><div className="iy-sim-form-row"><label>Category<select value={testForm.test_category} onChange={e=>setTestForm({...testForm,test_category:e.target.value})}><option value="functional">Functional</option><option value="security">Security</option><option value="permissions">Permissions</option><option value="mobile">Mobile responsiveness</option><option value="performance">Performance</option><option value="accessibility">Accessibility</option></select></label><label>Initial status<select value={testForm.test_status} onChange={e=>setTestForm({...testForm,test_status:e.target.value})}>{STATUSES.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label></div><label>Result / observation<textarea rows="3" value={testForm.result_summary} onChange={e=>setTestForm({...testForm,result_summary:e.target.value})} placeholder="Record expected result, observed result or blocker"/></label><button disabled={busy||!selected}>{busy?"Saving…":"Save simulation test"}</button></form>}
      {!selected?<div className="iy-sim-empty">Select a session from Overview to inspect its tests.</div>:!runs.length?<div className="iy-sim-empty">No tests recorded in this session yet.</div>:<div className="iy-sim-run-list">{runs.map(run=><article key={run.id}><div><small>{run.test_category.toUpperCase()} · SIMULATION</small><h3>{run.test_name}</h3><p>{run.result_summary||"No result summary recorded."}</p><span className={"iy-sim-status "+run.test_status}>{label(run.test_status)}</span></div><label>Update status<select disabled={busy||sessions.find(s=>s.id===selected)?.session_status!=="active"} value={run.test_status} onChange={e=>updateStatus(run,e.target.value)}>{STATUSES.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label></article>)}</div>}
    </section>}
    {tab==="events"&&<section className="iy-sim-panel"><div className="iy-sim-panel-head"><div><small>AUDITABLE TEST HISTORY</small><h2>Simulation event timeline</h2></div><span className="iy-sim-count">{events.length} events</span></div>{!selected?<div className="iy-sim-empty">Select a session from Overview to view its timeline.</div>:!events.length?<div className="iy-sim-empty">No events have been recorded for this session.</div>:<div className="iy-sim-timeline">{events.map(e=><article key={e.id}><i/><div><b>{e.event_type.replaceAll("_"," ")}</b><p>{e.event_description}</p><small>{new Date(e.created_at).toLocaleString()} · SIMULATION</small></div></article>)}</div>}</section>}
    <footer className="iy-sim-footer"><span>AUTHORIZED INSPECTION WORKSPACE</span><span>NO LIVE OPERATIONS · NO REAL MEMBER SIDE EFFECTS</span></footer>
  </section>;
}
