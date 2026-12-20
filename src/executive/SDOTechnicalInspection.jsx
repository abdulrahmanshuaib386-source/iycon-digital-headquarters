import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./sdo-technical-inspection.css";

const CHECKS = [
  {id:"auth_session",title:"Authentication session",category:"permissions",description:"Confirms the current user session can be retrieved."},
  {id:"database_read",title:"Database read connectivity",category:"performance",description:"Runs a read-only query against the isolated simulation register."},
  {id:"role_rpc",title:"Simulation authorisation RPC",category:"security",description:"Checks the database-side simulation access function."},
  {id:"sdo_role",title:"Software Officer role verification",category:"permissions",description:"Confirms the current account's Software & Development Officer role."},
  {id:"admin_role",title:"Super Administrator role verification",category:"permissions",description:"Checks whether the current account also has Super Administrator authority."},
  {id:"browser_runtime",title:"Browser runtime",category:"functional",description:"Checks browser APIs required by the application."},
  {id:"network_online",title:"Network connectivity",category:"performance",description:"Checks the browser network connectivity indicator."},
  {id:"secure_context",title:"Secure browser context",category:"security",description:"Checks whether the application is running in a secure context."}
];
const LABEL={not_tested:"Not tested",running:"Running",passed:"Passed",failed:"Failed",blocked:"Blocked"};
const stamp=()=>new Date().toLocaleString();

export default function SDOTechnicalInspection({onBack}) {
  const [user,setUser]=useState(null),[allowed,setAllowed]=useState(false),[loading,setLoading]=useState(true);
  const [sessions,setSessions]=useState([]),[selected,setSelected]=useState(""),[tests,setTests]=useState([]);
  const [diagnostics,setDiagnostics]=useState({}),[diagnosing,setDiagnosing]=useState(false);
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[sessionName,setSessionName]=useState("SDO Technical Inspection");
  const [note,setNote]=useState("");
  useEffect(()=>{(async()=>{
    const {data:{user:u},error}=await supabase.auth.getUser();
    if(error||!u){setNotice("Sign in to access technical inspection.");setLoading(false);return;}
    setUser(u);
    const [sdo,admin]=await Promise.all([
      supabase.rpc("has_platform_role",{required_role:"software_development_officer"}),
      supabase.rpc("has_platform_role",{required_role:"super_admin"})
    ]);
    if(sdo.error||admin.error){setNotice(sdo.error?.message||admin.error?.message||"Could not verify technical authority.");setLoading(false);return;}
    setAllowed(sdo.data===true||admin.data===true);setLoading(false);
  })();},[]);
  const loadSessions=useCallback(async()=>{
    const {data,error}=await supabase.from("iycon_simulation_sessions").select("*").eq("module_name","Security & Access").order("created_at",{ascending:false});
    if(error){setNotice("Could not load technical inspection sessions: "+error.message);return;}
    setSessions(data||[]);
    if(selected&&!data?.some(s=>s.id===selected))setSelected("");
  },[selected]);
  useEffect(()=>{if(allowed)loadSessions();},[allowed,loadSessions]);
  const loadTests=useCallback(async()=>{
    if(!selected)return;
    const {data,error}=await supabase.from("iycon_simulation_test_runs").select("*").eq("session_id",selected).order("created_at",{ascending:false});
    if(error)setNotice("Could not load test evidence: "+error.message);else setTests(data||[]);
  },[selected]);
  useEffect(()=>{if(allowed)loadTests();},[allowed,loadTests]);
  const metrics=useMemo(()=>({total:tests.length,passed:tests.filter(t=>t.test_status==="passed").length,failed:tests.filter(t=>t.test_status==="failed").length,blocked:tests.filter(t=>t.test_status==="blocked").length}),[tests]);
  const createSession=async()=>{
    if(!sessionName.trim())return;
    setBusy(true);setNotice("");
    const {data,error}=await supabase.from("iycon_simulation_sessions").insert({session_name:sessionName.trim(),description:"SDO technical inspection session. Safe read-only diagnostics and isolated test evidence only.",module_name:"Security & Access",environment:"SIMULATION",created_by:user.id}).select().single();
    if(error)setNotice("Session creation failed: "+error.message);
    else{setSessions(old=>[data,...old]);setSelected(data.id);setTests([]);setNotice("Technical inspection session created in SIMULATION.");}
    setBusy(false);
  };
  const runDiagnostics=async()=>{
    setDiagnosing(true);setNotice("");
    const results={};
    const run=async(id,fn)=>{
      const started=performance.now();
      try{const detail=await fn();results[id]={status:"passed",detail:detail||"Check completed.",duration:Math.round(performance.now()-started),checkedAt:stamp()};}
      catch(error){results[id]={status:"failed",detail:error?.message||"Check failed.",duration:Math.round(performance.now()-started),checkedAt:stamp()};}
    };
    await run("auth_session",async()=>{
      const {data,error}=await supabase.auth.getSession();if(error)throw error;
      if(!data?.session)throw new Error("No active authenticated session.");
      return "Authenticated session available; user ID confirmed.";
    });
    await run("database_read",async()=>{
      const {data,error}=await supabase.from("iycon_simulation_sessions").select("id").limit(1);
      if(error)throw error;return "Read-only database query succeeded.";
    });
    await run("role_rpc",async()=>{
      const {data,error}=await supabase.rpc("iycon_is_simulation_authorized");
      if(error)throw error;if(data!==true)throw new Error("Database denied simulation authorisation.");
      return "Database authorisation function returned true.";
    });
    await run("sdo_role",async()=>{
      const {data,error}=await supabase.rpc("has_platform_role",{required_role:"software_development_officer"});
      if(error)throw error;if(data!==true)throw new Error("This account does not have the Software Officer role.");
      return "Software & Development Officer role confirmed.";
    });
    await run("admin_role",async()=>{
      const {data,error}=await supabase.rpc("has_platform_role",{required_role:"super_admin"});
      if(error)throw error;return data===true?"Super Administrator role confirmed.":"Account is not a Super Administrator (expected for a standard SDO account).";
    });
    results.browser_runtime={status:typeof window!=="undefined"&&typeof document!=="undefined"?"passed":"failed",detail:typeof window!=="undefined"&&typeof document!=="undefined"?"Window and document APIs are available.":"Required browser APIs are unavailable.",duration:0,checkedAt:stamp()};
    results.network_online={status:navigator.onLine?"passed":"failed",detail:navigator.onLine?"Browser reports an online network connection.":"Browser reports that the device is offline.",duration:0,checkedAt:stamp()};
    results.secure_context={status:window.isSecureContext?"passed":"failed",detail:window.isSecureContext?"Application is running in a secure browser context.":"Browser does not report a secure context.",duration:0,checkedAt:stamp()};
    setDiagnostics(results);setDiagnosing(false);
    const failures=Object.values(results).filter(x=>x.status==="failed").length;
    setNotice(failures?("Diagnostics completed: "+failures+" check(s) need investigation."):"Diagnostics completed. Review each result and retain evidence in a simulation session.");
  };
  const recordResult=async(check,status)=>{
    if(!selected){setNotice("Create or select a technical inspection session first.");return;}
    setBusy(true);setNotice("");
    const existing=tests.find(t=>t.test_name===check.title),diagnostic=diagnostics[check.id];
    const summary=[note.trim(),diagnostic?("Diagnostic: "+diagnostic.detail+" Checked: "+diagnostic.checkedAt+"."):"Manual inspection result recorded by the Software & Development Office."].filter(Boolean).join("\n");
    const payload={test_status:status,result_summary:summary,updated_at:new Date().toISOString()};
    let error;
    if(existing){({error}=await supabase.from("iycon_simulation_test_runs").update(payload).eq("id",existing.id));}
    else{({error}=await supabase.from("iycon_simulation_test_runs").insert({session_id:selected,test_name:check.title,test_category:check.category,test_status:status,result_summary:summary,environment:"SIMULATION",started_by:user.id,started_at:diagnostic?new Date().toISOString():null,completed_at:["passed","failed","blocked"].includes(status)?new Date().toISOString():null}));}
    if(error)setNotice("Could not save inspection evidence: "+error.message);
    else{setNote("");await loadTests();setNotice("Technical inspection result saved in the simulation register.");}
    setBusy(false);
  };
  if(loading)return <section className="iy-sdo-tech"><div className="iy-sdo-tech-card">Verifying technical office authority…</div></section>;
  if(!allowed)return <section className="iy-sdo-tech"><div className="iy-sdo-tech-denied"><h1>Access restricted</h1><p>This technical inspection environment is reserved for the confirmed Software &amp; Development Officer and Super Administrator.</p><button onClick={onBack}>Return to IYCON</button>{notice&&<small>{notice}</small>}</div></section>;
  return <section className="iy-sdo-tech">
    <header className="iy-sdo-tech-hero"><div><span>IYCON · SOFTWARE &amp; DEVELOPMENT OFFICE</span><h1>Technical Inspection<br/><em>Environment</em></h1><p>Read-only diagnostics, controlled technical tests and evidence-based system inspection.</p><div className="iy-sdo-tech-tags"><b>SIMULATION EVIDENCE</b><i>READ-ONLY LIVE PROBES</i><i>ROLE RESTRICTED</i></div></div><div className="iy-sdo-tech-mark"><strong>⌘</strong><small>ENGINEERING<br/>ASSURANCE</small></div></header>
    <div className="iy-sdo-tech-warning"><b>SAFE TESTING BOUNDARY</b><span>Diagnostics below perform read-only checks. Recorded test results are written only to the isolated simulation tables. No production records, member accounts, notifications or executive permissions are changed.</span></div>
    {notice&&<div className="iy-sdo-tech-notice" role="status">{notice}</div>}
    <div className="iy-sdo-tech-actions"><button className="iy-sdo-tech-run" disabled={diagnosing} onClick={runDiagnostics}>{diagnosing?"Running diagnostics…":"▶ Run read-only diagnostics"}</button><span>Last run: {Object.values(diagnostics)[0]?.checkedAt||"Not run yet"}</span></div>
    <div className="iy-sdo-tech-grid">{CHECKS.map(check=>{const d=diagnostics[check.id];return <article key={check.id} className="iy-sdo-tech-card"><div className="iy-sdo-tech-card-head"><span>{check.category.toUpperCase()}</span><b className={d?.status||"not_tested"}>{d?LABEL[d.status]:"Not tested"}</b></div><h3>{check.title}</h3><p>{check.description}</p>{d&&<div className="iy-sdo-tech-result">{d.detail}<small>{d.duration} ms · {d.checkedAt}</small></div>}</article>})}</div>
    <section className="iy-sdo-tech-card iy-sdo-tech-register"><div><span className="iy-sdo-tech-eyebrow">EVIDENCE REGISTER</span><h2>Technical inspection session</h2><p>Create a separate session to retain the outcomes of your technical review.</p></div><div className="iy-sdo-tech-session-controls"><input value={sessionName} onChange={e=>setSessionName(e.target.value)} maxLength={120} aria-label="Technical session name"/><button disabled={busy||!sessionName.trim()} onClick={createSession}>＋ Create session</button><select value={selected} onChange={e=>setSelected(e.target.value)} aria-label="Select technical session"><option value="">Select session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.session_name} · {new Date(s.created_at).toLocaleDateString()}</option>)}</select></div></section>
    <div className="iy-sdo-tech-stats"><article><small>Recorded checks</small><b>{metrics.total}</b></article><article><small>Passed</small><b>{metrics.passed}</b></article><article><small>Failed</small><b>{metrics.failed}</b></article><article><small>Blocked</small><b>{metrics.blocked}</b></article></div>
    <section className="iy-sdo-tech-card iy-sdo-tech-evidence"><span className="iy-sdo-tech-eyebrow">INSPECTION OUTCOME</span><h2>Record diagnostic evidence</h2><p>Run diagnostics, select a check below and record its verified outcome. Do not mark a test passed without evidence.</p><textarea rows="3" value={note} onChange={e=>setNote(e.target.value)} placeholder="Add test evidence, logs summary, reproduction steps or reason for failure/blocker."/><div className="iy-sdo-tech-check-list">{CHECKS.map(check=>{const existing=tests.find(t=>t.test_name===check.title);return <article key={check.id}><div><b>{check.title}</b><small>{existing?LABEL[existing.test_status]:"No recorded result"}</small>{existing?.result_summary&&<p>{existing.result_summary}</p>}</div><select disabled={busy||!selected} value={existing?.test_status||"not_tested"} onChange={e=>recordResult(check,e.target.value)} aria-label={"Record "+check.title}>{["not_tested","running","passed","failed","blocked"].map(s=><option key={s} value={s}>{LABEL[s]}</option>)}</select></article>})}</div></section>
    <footer className="iy-sdo-tech-footer"><span>IYCON SOFTWARE &amp; DEVELOPMENT OFFICE</span><b>DIAGNOSTICS ARE READ-ONLY · EVIDENCE IS SIMULATION ONLY</b></footer>
  </section>;
}
