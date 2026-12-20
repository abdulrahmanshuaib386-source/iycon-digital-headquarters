import { useEffect, useMemo, useState } from "react";
import "./executive-offices.css";
import ExecutiveAccountabilityCentre from "./ExecutiveAccountabilityCentre.jsx";
import ExecutiveDecisionCentre from "./ExecutiveDecisionCentre.jsx";
import AppointmentManagementCentre from "./AppointmentManagementCentre.jsx";
import OfficeReportsRecordsCentre, { ExecutiveReportsOverview } from "./OfficeReportsRecordsCentre.jsx";
import {
  loadOfficeRepository, loadOfficeRecords, createOfficeRecord,
  updateOfficeTask, markOfficeNotificationRead, uploadOfficeDocument,
  getOfficeDocumentUrl, createOfficeMeeting, updateOfficeMeeting,
  updateOfficeCorrespondence, recordPresidentActivity, resumePresidentialControl
} from "./officeWorkspaceService.js";

const MODULES = [
  ["Overview","▦","Office dashboard and priorities"],
  ["Responsibilities","▤","Mandate and duties"],
  ["Tasks & Assignments","✓","Work owners and progress"],
  ["Correspondence","✉","Official communications"],
  ["Documents & Reports","▧","Office files and reports"],
  ["Meetings","▣","Meeting coordination"],
  ["Activity Register","◷","Office activity history"],
  ["Notifications","♧","Office reminders and alerts"]
];

const TOOLKIT = {
  "President":["Executive briefing","Strategic priority","Office performance review","Decision memo"],
  "Vice President":["Delegated assignment","Coordination review","Progress follow-up","Acting brief"],
  "General Secretary":["Incoming correspondence","Outgoing letter","Meeting minutes","Resolution register"],
  "Assistant General Secretary":["Draft minutes","Records checklist","Correspondence follow-up","Document index"],
  "Financial Secretary":["Contribution schedule","Member payment query","Financial statement","Reconciliation note"],
  "Treasurer":["Receipt register","Payment voucher","Cashbook entry","Bank reconciliation"],
  "Public Relations Officer":["Official announcement","Press statement","Media enquiry","Stakeholder response"],
  "Director of Media & Publicity":["Media plan","Publication brief","Photo/video assignment","Campaign report"],
  "Director of Welfare":["Welfare intake checklist","Case follow-up","Assistance assessment","Confidential referral"],
  "Director of Organisation":["Mobilisation plan","Committee assignment","Event logistics checklist","Operations report"],
  "Director of Culture & Heritage":["Cultural programme","Heritage documentation","Ceremony checklist","Archive submission"],
  "Director of Projects & Development":["Project concept note","Project proposal","Milestone update","Impact report"],
  "Software & Development Officer":["Technical incident","Release checklist","Access review","Development task"],
  "Auditor":["Audit engagement","Evidence request","Control test","Audit finding"]
};

const EMPTY_ENTRY = { title:"", details:"", owner:"", due:"", confidentiality:"Office", priority:"normal", direction:"internal", recipient:"", reference_number:"" };

function ExecutiveIntelligenceCentre({ offices, intelligence, loading, onRefresh }) {
  const rows = intelligence.map(({office,records}) => {
    const tasks = records.tasks || [];
    const completed = tasks.filter(t => t.status === "completed").length;
    const overdue = tasks.filter(t => t.due_at && new Date(t.due_at) < new Date() && !["completed","cancelled"].includes(t.status)).length;
    const open = tasks.filter(t => !["completed","cancelled"].includes(t.status)).length;
    const meetings = records.meetings || [];
    const upcoming = meetings.filter(m => m.starts_at && new Date(m.starts_at) >= new Date() && m.status !== "cancelled").length;
    const correspondence = records.correspondence || [];
    const pending = correspondence.filter(c => !["completed","closed","resolved","sent"].includes(String(c.status || "").toLowerCase())).length;
    const activities = records.activities || [];
    return {office, tasks:tasks.length, completed, overdue, open, completion:tasks.length?Math.round(completed/tasks.length*100):0, upcoming, pending, activities:activities.length, warnings:records.warnings||[]};
  });
  const total = key => rows.reduce((sum,row)=>sum+(row[key]||0),0);
  const totalTasks = total("tasks");
  const totalCompleted = total("completed");
  const overallRate = totalTasks ? Math.round(totalCompleted/totalTasks*100) : 0;
  const exportOrganisationReport = () => {
    const csvRows = [
      ["IYCON ORGANISATION-WIDE EXECUTIVE PERFORMANCE"],
      ["Generated",new Date().toLocaleString()],
      [],
      ["OFFICE","TASKS","COMPLETED","COMPLETION RATE","OPEN","OVERDUE","UPCOMING MEETINGS","PENDING CORRESPONDENCE","ACTIVITY RECORDS"],
      ...rows.map(r=>[r.office.office_name,r.tasks,r.completed,r.completion+"%",r.open,r.overdue,r.upcoming,r.pending,r.activities])
    ];
    const csv=csvRows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="iycon-organisation-executive-performance.csv";a.click();URL.revokeObjectURL(url);
  };
  return <section className="iy-executive-intelligence">
    <div className="iy-executive-intelligence-head">
      <div><span className="iy-office-eyebrow">PRESIDENT & SUPER ADMIN • ORGANISATION-WIDE OVERSIGHT</span><h3>Executive Intelligence Centre</h3><p>Consolidated operational indicators across accessible executive offices.</p></div>
      <div><button type="button" onClick={onRefresh} disabled={loading}>↻ {loading?"Updating…":"Refresh intelligence"}</button><button type="button" onClick={exportOrganisationReport} disabled={!rows.length}>↓ Export organisation report</button></div>
    </div>
    {loading && !rows.length ? <div className="iy-office-no-records">Collecting office performance records…</div> : <>
      <div className="iy-executive-intelligence-kpis">
        <article><small>OFFICES IN SCOPE</small><b>{offices.length}</b></article>
        <article><small>RECORDED TASKS</small><b>{totalTasks}</b></article>
        <article><small>COMPLETED TASKS</small><b>{totalCompleted}</b></article>
        <article><small>OVERALL COMPLETION</small><b>{overallRate}%</b></article>
        <article><small>OVERDUE TASKS</small><b>{total("overdue")}</b></article>
        <article><small>PENDING CORRESPONDENCE</small><b>{total("pending")}</b></article>
      </div>
      <div className="iy-executive-intelligence-table-wrap"><table className="iy-executive-intelligence-table"><thead><tr><th>Executive office</th><th>Tasks</th><th>Completed</th><th>Progress</th><th>Overdue</th><th>Meetings</th><th>Pending mail</th></tr></thead><tbody>
        {rows.map(r=><tr key={r.office.id}><td><b>{r.office.office_name}</b>{r.warnings.length>0&&<small>Some records unavailable</small>}</td><td>{r.tasks}</td><td>{r.completed}</td><td><span className="iy-executive-progress-label">{r.completion}%</span><div className="iy-executive-mini-progress"><span style={{width:r.completion+"%"}}/></div></td><td>{r.overdue}</td><td>{r.upcoming}</td><td>{r.pending}</td></tr>)}
      </tbody></table></div>
      <p className="iy-executive-intelligence-note">These are operational counts derived from database records visible to authorised executive oversight. They are not an automatic judgement or ranking of individual officers. A zero may mean no record has been entered yet.</p>
    </>}
  </section>;
}

function OfficePerformanceDashboard({ records, office }) {
  const tasks = records.tasks || [];
  const completed = tasks.filter(t => t.status === "completed").length;
  const open = tasks.filter(t => !["completed","cancelled"].includes(t.status)).length;
  const now = new Date();
  const overdue = tasks.filter(t => t.due_at && new Date(t.due_at) < now && !["completed","cancelled"].includes(t.status)).length;
  const completion = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  const upcoming = (records.meetings || []).filter(m => m.starts_at && new Date(m.starts_at) >= now && m.status !== "cancelled").length;
  const pendingCorrespondence = (records.correspondence || []).filter(c => !["completed","closed","resolved","sent"].includes(String(c.status || "").toLowerCase())).length;
  const activeResponsibilities = (records.responsibilities || []).filter(r => r.is_active !== false).length;
  const cards = [
    ["Total tasks", tasks.length, "All recorded assignments"],
    ["Completed", completed, "Tasks marked completed"],
    ["Open work", open, "Tasks still requiring action"],
    ["Overdue", overdue, "Past due and not completed"],
    ["Completion rate", completion + "%", "Completed tasks ÷ all tasks"],
    ["Upcoming meetings", upcoming, "Scheduled future meetings"],
    ["Pending correspondence", pendingCorrespondence, "Items awaiting closure"],
    ["Active responsibilities", activeResponsibilities, "Current office duties"]
  ];
  const exportReport = () => {
    const rows = [
      ["IYCON OFFICE PERFORMANCE REPORT"],
      ["Office", office.office_name],
      ["Generated", now.toLocaleString()],
      [],
      ["PERFORMANCE METRIC","VALUE"],
      ...cards.map(([label,value]) => [label,value]),
      [],
      ["TASK TITLE","STATUS","PRIORITY","ASSIGNED TO","DUE DATE"],
      ...tasks.map(t => [t.title,t.status,t.priority,t.assigned_to || "Unassigned",t.due_at || ""]),
      [],
      ["CORRESPONDENCE","STATUS","DIRECTION","REFERENCE"],
      ...(records.correspondence || []).map(c => [c.subject,c.status,c.direction,c.reference_number || ""]),
      [],
      ["MEETING","STATUS","MODE","STARTS"],
      ...(records.meetings || []).map(m => [m.title,m.status,m.meeting_mode,m.starts_at])
    ];
    const csv = rows.map(row => row.map(value => '"' + String(value ?? "").replace(/"/g,'""') + '"').join(",")).join("\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (office.office_key || "iycon-office") + "-performance-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  return <div className="iy-office-performance">
    <div className="iy-office-performance-heading">
      <div><span className="iy-office-eyebrow">OFFICE INTELLIGENCE</span><h3>Performance overview</h3><p>Live indicators calculated from this office's recorded work.</p></div>
      <button type="button" onClick={exportReport}>↓ Export office report (CSV)</button>
    </div>
    <div className="iy-office-performance-grid">{cards.map(([label,value,description])=><article key={label}><small>{label}</small><b>{value}</b><span>{description}</span></article>)}</div>
    <div className="iy-office-performance-lower">
      <section><div className="iy-office-performance-title"><b>Task completion</b><strong>{completion}%</strong></div><div className="iy-office-progress"><span style={{width:completion+"%"}} /></div><p>{completed} completed out of {tasks.length} recorded tasks.</p></section>
      <section><b>Work requiring attention</b><ul><li>{overdue} overdue task(s)</li><li>{pendingCorrespondence} correspondence item(s) not closed</li><li>{open} open or in-progress task(s)</li></ul></section>
    </div>
    <div className="iy-office-performance-foot">Report scope: {office.office_name}. Metrics reflect records visible to your authorised account. This dashboard does not independently assess the quality of an officer's work.</div>
  </div>;
}

export default function ExecutiveOffices({ onBack }) {
  const [repository,setRepository] = useState({ user:null, superAdmin:false, president:false, executiveOversight:false, offices:[], memberships:[], appointments:[] });
  const [selected,setSelected] = useState(null);
  const [activeModule,setActiveModule] = useState("Overview");
  const [records,setRecords] = useState({ responsibilities:[], tasks:[], correspondence:[], documents:[], activities:[], notifications:[] });
  const [search,setSearch] = useState("");
  const [group,setGroup] = useState("All offices");
  const [entry,setEntry] = useState(EMPTY_ENTRY);
  const [documentFile,setDocumentFile] = useState(null);
  const [documentTitle,setDocumentTitle] = useState("");
  const [documentDescription,setDocumentDescription] = useState("");
  const [documentVisibility,setDocumentVisibility] = useState("general");
  const [meetingStart,setMeetingStart] = useState("");
  const [meetingEnd,setMeetingEnd] = useState("");
  const [meetingMode,setMeetingMode] = useState("online");
  const [meetingLocation,setMeetingLocation] = useState("");
  const [meetingLink,setMeetingLink] = useState("");
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [intelligence,setIntelligence] = useState([]);
  const [intelligenceLoading,setIntelligenceLoading] = useState(false);
  const [continuityBusy,setContinuityBusy] = useState(false);

  const loadExecutiveIntelligence = async (officeList = repository.offices) => {
    if (!repository.executiveOversight || !officeList.length) return;
    setIntelligenceLoading(true);
    try {
      const results = await Promise.all(officeList.map(async office => ({
        office,
        records: await loadOfficeRecords(office.id)
      })));
      setIntelligence(results);
    } catch (e) {
      setError(e.message || "Could not load organisation-wide performance.");
    } finally {
      setIntelligenceLoading(false);
    }
  };

  const refreshRepository = async () => {
    setLoading(true); setError("");
    try { setRepository(await loadOfficeRepository()); }
    catch(e) { setError(e.message || "Could not load executive offices."); }
    finally { setLoading(false); }
  };

  useEffect(() => { refreshRepository(); }, []);

  // Foreground interaction heartbeat: background tab refreshes do not count as presidential activity.
  useEffect(() => {
    if (!repository.president || !repository.user) return;
    let lastSent = 0;
    const sendHeartbeat = async () => {
      if (document.visibilityState !== "visible" || Date.now() - lastSent < 60000) return;
      lastSent = Date.now();
      try {
        await recordPresidentActivity();
        setRepository(old => ({ ...old, actingAccessActive: false }));
      } catch (e) {
        setError(e.message || "Could not record presidential activity.");
      }
    };
    const onActivity = () => sendHeartbeat();
    const onVisibility = () => { if (document.visibilityState === "visible") sendHeartbeat(); };
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [repository.president, repository.user?.id]);

  const handleResumeControl = async () => {
    setContinuityBusy(true); setError(""); setNotice("");
    try {
      await resumePresidentialControl();
      setRepository(old => ({ ...old, actingAccessActive: false }));
      setNotice("Presidential Control has been restored. The Vice President's temporary access is revoked and a notification has been sent.");
    } catch (e) {
      setError(e.message || "Could not resume Presidential Control.");
    } finally { setContinuityBusy(false); }
  };

  useEffect(() => {
    if (repository.executiveOversight && repository.offices.length) loadExecutiveIntelligence(repository.offices);
  }, [repository.executiveOversight, repository.offices.length]);

  useEffect(() => {
    let alive = true;
    if (!selected?.id) return () => { alive = false; };
    setLoading(true); setError(""); setNotice("");
    loadOfficeRecords(selected.id)
      .then(data => { if(alive) { setRecords(data); if(data.warnings?.length) setError(data.warnings.join(" | ")); } })
      .catch(e => { if(alive) setError(e.message || "Could not load office records."); })
      .finally(() => { if(alive) setLoading(false); });
    return () => { alive = false; };
  }, [selected?.id]);

  const offices = useMemo(() => repository.offices.map(office => {
    const appointment = repository.appointments.find(a => a.office_key === office.office_key);
    const membership = repository.memberships.find(m => m.office_id === office.id);
    return {
      ...office,
      holder: appointment?.appointee_name || appointment?.appointee_email || "",
      accessLevel: repository.executiveOversight ? (repository.president && !repository.superAdmin ? "President • Institutional oversight" : "Super Admin • Platform oversight") : membership?.access_level || "Authorised member"
    };
  }), [repository]);

  const groups = ["All offices", ...new Set(offices.map(o => {
    const key = o.office_key || "";
    if (key.includes("finance") || key.includes("treasurer")) return "Finance";
    if (key.includes("secretary")) return "Secretariat";
    if (key.includes("media") || key.includes("public")) return "Communications";
    if (key.includes("welfare")) return "Welfare";
    if (key.includes("culture")) return "Culture";
    if (key.includes("project")) return "Development";
    if (key.includes("software")) return "Technology";
    if (key.includes("auditor")) return "Audit";
    if (key.includes("president") || key.includes("vice")) return "Leadership";
    return "Operations";
  }))];

  const visible = offices.filter(o => (group === "All offices" || (() => {
    const k=o.office_key||"";
    const g=group;
    return (g==="Finance" && (k.includes("finance")||k.includes("treasurer"))) ||
      (g==="Secretariat" && k.includes("secretary")) ||
      (g==="Communications" && (k.includes("media")||k.includes("public"))) ||
      (g==="Welfare" && k.includes("welfare")) ||
      (g==="Culture" && k.includes("culture")) ||
      (g==="Development" && k.includes("project")) ||
      (g==="Technology" && k.includes("software")) ||
      (g==="Audit" && k.includes("auditor")) ||
      (g==="Leadership" && (k.includes("president")||k.includes("vice"))) ||
      (g==="Operations" && !["finance","treasurer","secretary","media","public","welfare","culture","project","software","auditor","president","vice"].some(x=>k.includes(x)));
  })()) && (o.office_name+" "+(o.description||"")).toLowerCase().includes(search.toLowerCase()));

  const openOffice = office => { setSelected(office); setActiveModule("Overview"); setEntry(EMPTY_ENTRY); };
  const addRecord = async e => {
    e.preventDefault();
    if (!entry.title.trim() || !selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await createOfficeRecord({ office:selected, module:activeModule, entry, user:repository.user });
      const fresh = await loadOfficeRecords(selected.id);
      setRecords(fresh); setEntry(EMPTY_ENTRY); setNotice("Saved successfully to the office database.");
    } catch(err) { setError(err.message || "Could not save this record."); }
    finally { setSaving(false); }
  };

  const changeTaskStatus = async (task,status) => {
    setError(""); setNotice("");
    try {
      await updateOfficeTask(task.id,{status,completed_at:status==="completed"?new Date().toISOString():null});
      setRecords(old=>({...old,tasks:old.tasks.map(t=>t.id===task.id?{...t,status}:t)}));
      setNotice("Task status updated.");
    } catch(e) { setError(e.message || "Task update failed."); }
  };

  const addDocument = async e => {
    e.preventDefault();
    if (!documentFile || !selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await uploadOfficeDocument({ office:selected, user:repository.user, file:documentFile, title:documentTitle, description:documentDescription, visibility:documentVisibility });
      const fresh = await loadOfficeRecords(selected.id);
      setRecords(fresh); setDocumentFile(null); setDocumentTitle(""); setDocumentDescription("");
      setNotice("Document uploaded securely to the office repository.");
    } catch(err) { setError(err.message || "Document upload failed."); }
    finally { setSaving(false); }
  };

  const openDocument = async doc => {
    try { const url = await getOfficeDocumentUrl(doc.storage_path); window.open(url,"_blank","noopener,noreferrer"); }
    catch(err) { setError(err.message || "Could not open document."); }
  };

  const addMeeting = async e => {
    e.preventDefault();
    if (!meetingStart || !entry.title.trim()) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await createOfficeMeeting({ office:selected, user:repository.user, meeting:{
        title:entry.title, details:entry.details, starts_at:meetingStart, ends_at:meetingEnd,
        meeting_mode:meetingMode, location:meetingLocation, meeting_link:meetingLink
      }});
      const fresh = await loadOfficeRecords(selected.id);
      setRecords(fresh); setEntry(EMPTY_ENTRY); setMeetingStart(""); setMeetingEnd("");
      setMeetingLocation(""); setMeetingLink(""); setNotice("Office meeting scheduled.");
    } catch(err) { setError(err.message || "Could not schedule meeting."); }
    finally { setSaving(false); }
  };

  const changeCorrespondenceStatus = async (item,status) => {
    try {
      await updateOfficeCorrespondence(item.id,{status});
      setRecords(old=>({...old,correspondence:old.correspondence.map(c=>c.id===item.id?{...c,status}:c)}));
      setNotice("Correspondence status updated.");
    } catch(err) { setError(err.message || "Could not update correspondence."); }
  };

  const changeMeetingStatus = async (meeting,status) => {
    try {
      await updateOfficeMeeting(meeting.id,{status});
      setRecords(old=>({...old,meetings:old.meetings.map(m=>m.id===meeting.id?{...m,status}:m)}));
      setNotice("Meeting status updated.");
    } catch(err) { setError(err.message || "Could not update meeting."); }
  };

  const markRead = async item => {
    try {
      await markOfficeNotificationRead(item.id);
      setRecords(old=>({...old,notifications:old.notifications.map(n=>n.id===item.id?{...n,read_at:new Date().toISOString()}:n)}));
    } catch(e) { setError(e.message || "Could not update notification."); }
  };

  const officeTools = TOOLKIT[selected?.office_name] || [];
  const selectedMembership = repository.memberships.find(m=>m.office_id===selected?.id);
  const canManageOffice = repository.executiveOversight || selectedMembership?.access_level === "office_head";
  const count = key => (records[key] || []).length;

  return <section className="iy-office-repository">
    <header className="iy-office-head">
      <div><button className="iy-office-back-main" onClick={onBack}>← Back</button><span className="iy-office-eyebrow">IYCON • EXECUTIVE OPERATIONS</span><h2>Executive Office Repository</h2><p>Live office workspaces connected to the IYCON database.</p></div>
      <div className="iy-office-seal">IYCON<small>OFFICE<br/>DIRECTORY</small></div>
    </header>

    {error && <div className="iy-office-alert error" role="alert">{error}</div>}
    {notice && <div className="iy-office-alert success" role="status">{notice}</div>}
    {repository.actingAccessActive && <div className="iy-presidential-acting-banner"><span>⚑ TEMPORARY ACTING ACCESS</span><b>You have scoped access to the President’s Office.</b><p>The President remains the constitutional officeholder. Your temporary access is active under the continuity procedure and will end immediately when the President returns or resumes control.</p></div>}
    {repository.president && <div className="iy-presidential-control-panel"><div><span>LEADERSHIP CONTINUITY</span><b>{repository.actingAccessActive ? "Temporary acting access is active" : "Presidential Control is active"}</b><small>VP access is temporary and limited to the President’s Office.</small></div><button type="button" onClick={handleResumeControl} disabled={continuityBusy}>{continuityBusy ? "Restoring…" : "↺ Resume Presidential Control"}</button></div>}

    {!selected ? <>
      <div className="iy-office-metrics">
        <article><small>ACCESSIBLE OFFICES</small><b>{offices.length}</b><span>{repository.executiveOversight?"All 14 executive offices":"Offices assigned to your account"}</span></article>
        <article><small>ACTIVE APPOINTMENTS</small><b>{offices.filter(o=>o.holder).length}</b><span>Confirmed appointment records</span></article>
        <article><small>YOUR ACCESS</small><b>{repository.executiveOversight?(repository.president && !repository.superAdmin?"PRESIDENT":"SUPER ADMIN"):"OFFICE MEMBER"}</b><span>Verified through database permissions</span></article>
        <article><small>WORKSPACE MODULES</small><b>08</b><span>Available within each office</span></article>
      </div>
      {repository.executiveOversight && <><ExecutiveIntelligenceCentre offices={offices} intelligence={intelligence} loading={intelligenceLoading} onRefresh={() => loadExecutiveIntelligence(repository.offices)} /><ExecutiveAccountabilityCentre offices={offices} /><ExecutiveDecisionCentre offices={offices} /><AppointmentManagementCentre offices={offices} /><ExecutiveReportsOverview /></>}
      <div className="iy-office-toolbar">
        <label className="iy-office-search">⌕ <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search offices or responsibilities"/></label>
        <select value={group} onChange={e=>setGroup(e.target.value)} aria-label="Filter offices">{groups.map(g=><option key={g}>{g}</option>)}</select>
        <button className="iy-office-refresh" onClick={refreshRepository} disabled={loading}>↻ Refresh</button>
      </div>
      {loading ? <div className="iy-office-no-records">Loading authorised offices…</div> :
       !offices.length ? <div className="iy-office-no-records">No office workspace is assigned to this account yet. Confirmed appointments activate office access.</div> :
       <div className="iy-office-grid">{visible.map((o,i)=><button className="iy-office-card" key={o.id} onClick={()=>openOffice(o)}>
        <div className="iy-office-card-top"><span className="iy-office-index">{String(i+1).padStart(2,"0")}</span><span className={o.holder?"iy-office-filled":"iy-office-vacant"}>{o.holder?"Appointed":"Appointment pending"}</span></div>
        <span className="iy-office-dept">{(o.office_key||"EXECUTIVE").replaceAll("_"," ").toUpperCase()}</span>
        <h3>{o.office_name}</h3><p>{o.description}</p>
        <div className="iy-office-card-foot"><span className="iy-office-avatar">{o.holder?o.holder[0].toUpperCase():"I"}</span><span><b>{o.holder||"No confirmed officeholder"}</b><small>{o.accessLevel}</small></span><i>→</i></div>
       </button>)}</div>}
      <p className="iy-office-disclaimer">{repository.executiveOversight?"President and Super Administrator have organisation-wide office oversight. Appointments remain subject to formal decisions.":"Only offices assigned to your signed-in account are displayed. Access is enforced by Supabase policies."}</p>
    </> : <>
      <button className="iy-office-back" onClick={()=>{setSelected(null);refreshRepository();}}>← All accessible offices</button>
      <div className="iy-office-workspace-head"><div><span className="iy-office-eyebrow">{(selected.office_key||"").replaceAll("_"," ").toUpperCase()} • LIVE WORKSPACE</span><h2>{selected.office_name}</h2><p>{selected.description}</p></div><span className="iy-office-live-tag">DATABASE CONNECTED</span></div>
      <div className="iy-office-special-banner"><b>Office mandate</b><span>{selected.responsibilities || selected.description || "Responsibilities will be maintained by the authorised office leadership."}</span><div>{officeTools.map(t=><button key={t} onClick={()=>{setActiveModule(t.toLowerCase().includes("letter")||t.toLowerCase().includes("statement")?"Correspondence":t.toLowerCase().includes("report")||t.toLowerCase().includes("memo")?"Documents & Reports":"Tasks & Assignments");setEntry(x=>({...x,title:t}));}}>{t}</button>)}</div></div>
      <div className="iy-office-workspace">
        <nav className="iy-office-nav" aria-label="Office workspace sections">{MODULES.map(([name,icon,desc])=><button key={name} className={activeModule===name?"active":""} onClick={()=>setActiveModule(name)}><span>{icon}</span><b>{name}</b><small>{desc}</small></button>)}</nav>
        <main className="iy-office-content">
          <div className="iy-office-content-title"><div><span className="iy-office-eyebrow">{selected.office_name.toUpperCase()}</span><h3>{activeModule}</h3></div><span className="iy-office-preview-tag">LIVE DATABASE</span></div>
          {loading ? <div className="iy-office-no-records">Loading office records…</div> : <>
            {activeModule==="Overview" && <OfficePerformanceDashboard records={records} office={selected} />}
            {["Responsibilities","Tasks & Assignments","Correspondence"].includes(activeModule) && <form className="iy-office-action-form" onSubmit={addRecord}>
              <label>{activeModule==="Correspondence"?"Subject":"Title"}<input required value={entry.title} onChange={e=>setEntry({...entry,title:e.target.value})} placeholder="Enter a clear title"/></label>
              <label>Details<textarea rows="3" value={entry.details} onChange={e=>setEntry({...entry,details:e.target.value})} placeholder="Describe the work, purpose, decision or follow-up required."/></label>
              {activeModule==="Tasks & Assignments" && <div className="iy-office-action-grid"><label>Assign to office member<select value={entry.assigned_to||""} onChange={e=>setEntry({...entry,assigned_to:e.target.value})}><option value="">Unassigned</option>{records.members.map(m=><option key={m.user_id} value={m.user_id}>{m.user_id} · {m.access_level}</option>)}</select></label><label>Due date<input type="date" value={entry.due} onChange={e=>setEntry({...entry,due:e.target.value})}/></label><label>Priority<select value={entry.priority} onChange={e=>setEntry({...entry,priority:e.target.value})}><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select></label></div>}
              {activeModule==="Responsibilities" && <label>Priority<select value={entry.priority} onChange={e=>setEntry({...entry,priority:e.target.value})}><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="critical">Critical</option></select></label>}
              {activeModule==="Correspondence" && <div className="iy-office-action-grid"><label>Direction<select value={entry.direction} onChange={e=>setEntry({...entry,direction:e.target.value})}><option value="incoming">Incoming</option><option value="outgoing">Outgoing</option><option value="internal">Internal</option></select></label><label>Reference number<input value={entry.reference_number} onChange={e=>setEntry({...entry,reference_number:e.target.value})}/></label><label>Recipient<input value={entry.recipient} onChange={e=>setEntry({...entry,recipient:e.target.value})}/></label><label>Confidentiality<select value={entry.confidentiality} onChange={e=>setEntry({...entry,confidentiality:e.target.value})}><option>Office</option><option>Restricted</option></select></label></div>}
              <button type="submit" disabled={saving}>{saving?"Saving…":"＋ Save to office database"}</button>
            </form>}
            {activeModule==="Meetings" && <>
              <form className="iy-office-action-form" onSubmit={addMeeting}>
                <label>Meeting title<input required value={entry.title} onChange={e=>setEntry({...entry,title:e.target.value})} placeholder="e.g. Monthly office coordination meeting"/></label>
                <label>Agenda<textarea rows="3" value={entry.details} onChange={e=>setEntry({...entry,details:e.target.value})} placeholder="Meeting agenda and expected outcomes"/></label>
                <div className="iy-office-action-grid">
                  <label>Starts at<input required type="datetime-local" value={meetingStart} onChange={e=>setMeetingStart(e.target.value)}/></label>
                  <label>Ends at<input type="datetime-local" value={meetingEnd} onChange={e=>setMeetingEnd(e.target.value)}/></label>
                  <label>Meeting mode<select value={meetingMode} onChange={e=>setMeetingMode(e.target.value)}><option value="online">Online</option><option value="physical">Physical</option><option value="hybrid">Hybrid</option></select></label>
                  <label>Location<input value={meetingLocation} onChange={e=>setMeetingLocation(e.target.value)} placeholder="Venue / address"/></label>
                  <label>Meeting link<input value={meetingLink} onChange={e=>setMeetingLink(e.target.value)} placeholder="Existing meeting link (optional)"/></label>
                </div>
                <button type="submit" disabled={saving}>{saving?"Scheduling…":"＋ Schedule office meeting"}</button>
              </form>
              <div className="iy-office-record-list">{records.meetings.map(m=><article key={m.id}><b>{m.title}</b><p>{m.agenda||"No agenda provided."}</p><small>{new Date(m.starts_at).toLocaleString()} · {m.meeting_mode} · {m.status}</small>{m.location&&<p>Location: {m.location}</p>}{m.central_meeting_id&&<p className="iy-office-meeting-linked">✓ Connected to the central Meeting Centre · Office members have been invited to the secure room.</p>}{m.meeting_link&&<p><a href={m.meeting_link} target="_blank" rel="noreferrer">Open external meeting link</a></p>}<div className="iy-office-record-actions"><select value={m.status} disabled={!canManageOffice} onChange={e=>changeMeetingStatus(m,e.target.value)}><option value="scheduled">Scheduled</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div></article>)}{!records.meetings.length&&<div className="iy-office-no-records">No office meetings have been scheduled.</div>}</div>
            </>}
            {activeModule==="Documents & Reports" && <OfficeReportsRecordsCentre office={selected} user={repository.user} isSuperAdmin={repository.executiveOversight} canManageOffice={canManageOffice} />}
            {activeModule==="Responsibilities" && <div className="iy-office-record-list">{records.responsibilities.map(r=><article key={r.id}><b>{r.title}</b><p>{r.description||"No description provided."}</p><small>Priority: {r.priority} · {new Date(r.created_at).toLocaleString()}</small></article>)}{!records.responsibilities.length&&<div className="iy-office-no-records">No additional responsibilities have been recorded.</div>}</div>}
            {activeModule==="Tasks & Assignments" && <div className="iy-office-record-list">{records.tasks.map(t=><article key={t.id}><b>{t.title}</b><p>{t.description||"No additional details."}</p><small>{t.priority} · {t.status} · {t.due_at?"Due "+new Date(t.due_at).toLocaleDateString():"No due date"}</small><div className="iy-office-record-actions"><select value={t.status} onChange={e=>changeTaskStatus(t,e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div></article>)}{!records.tasks.length&&<div className="iy-office-no-records">No tasks have been created for this office.</div>}</div>}
            {activeModule==="Correspondence" && <div className="iy-office-record-list">{records.correspondence.map(c=><article key={c.id}><b>{c.subject}</b><p>{c.body||"No message body."}</p><small>{c.direction} · {c.reference_number||"No reference"} · {c.confidentiality} · {new Date(c.created_at).toLocaleString()}</small><div className="iy-office-record-actions"><select value={c.status||"received"} onChange={e=>changeCorrespondenceStatus(c,e.target.value)}><option value="draft">Draft</option><option value="received">Received</option><option value="under_review">Under review</option><option value="replied">Replied</option><option value="dispatched">Dispatched</option><option value="archived">Archived</option></select></div></article>)}{!records.correspondence.length&&<div className="iy-office-no-records">No correspondence has been recorded.</div>}</div>}
            {activeModule==="Activity Register" && <div className="iy-office-record-list">{records.activities.map(a=><article key={a.id}><b>{a.description}</b><p>{a.activity_type}</p><small>{new Date(a.created_at).toLocaleString()}</small></article>)}{!records.activities.length&&<div className="iy-office-no-records">No activity records are available.</div>}</div>}
            {activeModule==="Notifications" && <div className="iy-office-record-list">{records.notifications.map(n=><article key={n.id} className={n.read_at?"":"unread"}><b>{n.title}</b><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString()}</small>{!n.read_at&&<button className="iy-office-mark-read" onClick={()=>markRead(n)}>Mark as read</button>}</article>)}{!records.notifications.length&&<div className="iy-office-no-records">No office notifications.</div>}</div>}
          </>}
          <div className="iy-office-security"><b>Access and accountability</b><p>{repository.executiveOversight?"You are viewing this office with organisation-wide executive oversight. All writes remain subject to database security policies.":"Your access is limited to the office workspace assigned to your account."} Confidential finance, welfare and audit records remain subject to restricted database policies.</p></div>
        </main>
      </div>
    </>}
  </section>;
}
