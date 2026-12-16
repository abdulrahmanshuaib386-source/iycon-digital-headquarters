import { useMemo, useState } from "react";
import "./ExecutiveHeadquarters.css";
import "./ExecutivePremium.css";
import ExecutiveOffices from "./executive/ExecutiveOffices";

const initialOffices = [
 ["President","Institutional leadership, representation and strategic direction"],
 ["Vice President","Supports the President and coordinates delegated priorities"],
 ["General Secretary","Official records, correspondence, minutes and resolutions"],
 ["Assistant General Secretary","Supports secretariat operations and records"],
 ["Financial Secretary","Contribution records, financial correspondence and reporting"],
 ["Treasurer","Custody, disbursement records and approved financial transactions"],
 ["Public Relations Officer","Official communication and community relations"],
 ["Director of Media & Publicity","Media production, publications and publicity"],
 ["Director of Welfare","Member welfare, support and wellbeing initiatives"],
 ["Director of Organisation","Coordination, mobilisation and operational planning"],
 ["Director of Culture & Heritage","Iwo heritage, cultural programmes and identity"],
 ["Director of Projects & Development","Project proposals, delivery and progress reporting"],
 ["Software and Development Officer","IYCON digital headquarters, software development, technical operations, platform updates and system support"],
 ["Auditor","Independent review, controls and audit reporting"]
].map(([title, responsibility], index) => ({ id: index + 1, title, responsibility, name: "", email: "", department: title.includes("Secretary") ? "Secretariat" : title.includes("Financial") || title === "Treasurer" || title === "Auditor" ? "Finance & Audit" : "Executive Council", status: "Vacant", tasks: 0, updates: 0, lastActivity: "No activity recorded" }));

export default function ExecutiveHeadquarters({ onBack }) {
 const [offices, setOffices] = useState(initialOffices);
 const [selected, setSelected] = useState(1);
 const [view, setView] = useState("overview");
 const [adminMode, setAdminMode] = useState(true);
 const [showForm, setShowForm] = useState(false);
 const [form, setForm] = useState({name:"",email:"",department:"",status:"Pending Appointment"});
 const [notice, setNotice] = useState("");
 const [meetingSpace, setMeetingSpace] = useState(false);
 const [meetings, setMeetings] = useState([]);
 const [meetingForm, setMeetingForm] = useState({title:"",date:"",time:"",venue:"",type:"Executive Council Meeting",agenda:""});
 const [meetingNotice, setMeetingNotice] = useState("");
 const office = offices.find(item => item.id === selected) || offices[0];
 const occupied = offices.filter(item => item.name.trim()).length;
 const pending = offices.filter(item => item.status === "Pending Appointment").length;
 const updateField = (key,value) => setForm(old => ({...old,[key]:value}));
 const saveOfficeholder = (event) => {
  event.preventDefault();
  if (!form.name.trim() || !form.email.trim()) { setNotice("Enter the officeholder's full name and official email."); return; }
  setOffices(old => old.map(item => item.id === selected ? {...item,...form,status:form.status,lastActivity:"Profile details entered in this preview"} : item));
  setShowForm(false); setNotice("Preview updated. This entry is not yet saved to a secure member database.");
 };
 const openOffice = item => { setSelected(item.id); setView("workspace"); setShowForm(false); setNotice(""); setForm({name:item.name,email:item.email,department:item.department,status:item.status === "Vacant" ? "Pending Appointment" : item.status}); };
 return <section className="executive-hq">
  <button className="ex-back" onClick={onBack}>← Back to IYCON Home</button>
  <div className="ex-hero"><div><span className="ex-kicker">IYCON INSTITUTIONAL OPERATIONS</span><h1>Executive Headquarters</h1><p>Dedicated offices, clear responsibilities and accountable service — connected through one institutional workspace.</p><div className="ex-hero-tags"><span>14 proposed offices · ICT portfolio</span><span>Individual workspaces</span><span>Administrative oversight</span></div></div><div className="ex-hero-seal">IYCON<small>EXECUTIVE<br/>COUNCIL</small></div></div>
  <div className="ex-access-note"><span>✦</span><div><strong>Cross-office technical oversight</strong><p>Your Software and Development Officer workspace is included in the executive structure. It is designed to let you monitor office activity, platform notifications, technical issues and system updates across IYCON. This technical role is separate from the constitutional Super Administrator role.</p></div></div>
  <div className="ex-tech-console">
   <div className="ex-tech-console-head"><div><span className="ex-kicker">YOUR OFFICIAL PORTFOLIO</span><h2>Software &amp; Development Office</h2><p>Technical operations, platform development and digital service continuity.</p></div><span className="ex-tech-badge">TECHNICAL OPERATIONS</span></div>
   <div className="ex-tech-grid">
    <article><span>⌘</span><b>Platform Updates</b><small>Manage approved interface and feature releases.</small></article>
    <article><span>◉</span><b>Office Activity Monitor</b><small>Review operational activity across executive offices.</small></article>
    <article><span>♢</span><b>System Notifications</b><small>Monitor technical alerts and platform-wide notices.</small></article>
    <article><span>⚙</span><b>Technical Administration</b><small>Maintain system settings, access controls and integrations.</small></article>
   </div>
   <div className="ex-tech-permissions"><b>Technical access boundary</b><p>Designed access: view office directory and operational activity, receive technical/admin alerts, manage approved platform configuration and publish software updates. Sensitive finance records, private executive correspondence, member personal data, appointment decisions and governance approvals remain restricted unless separately authorised. Passwords and authentication secrets are never visible.</p></div>
  </div>
  <ExecutiveOffices />
  <div className="ex-meeting-launch"><div><span className="ex-kicker">EXECUTIVE COORDINATION</span><h2>Executive Meeting Space</h2><p>A private workspace for executive council meetings, invitations, agendas, minutes and follow-up actions.</p></div><button onClick={()=>setMeetingSpace(!meetingSpace)}>{meetingSpace ? "← Return to Executive Offices" : "Open Meeting Space →"}</button></div>
  {!meetingSpace && <div className="ex-modebar"><div><span className="ex-live-dot"/><b>{adminMode ? "Administrator overview preview" : "Officeholder workspace preview"}</b><small>Interface demonstration · secure sign-in and permissions not connected</small></div><button onClick={()=>{setAdminMode(!adminMode);setView(adminMode?"workspace":"overview");}}>{adminMode ? "Preview officeholder view" : "Return to admin overview"}</button></div>}
  {meetingSpace ? <section className="ex-meeting-room">
   <div className="ex-meeting-hero"><div><span>RESTRICTED EXECUTIVE WORKSPACE</span><h2>Executive Meeting Room</h2><p>Plan meetings, circulate official agendas, record decisions and track assigned actions.</p></div><div className="ex-meeting-mark">IYCON<br/><small>COUNCIL ROOM</small></div></div>
   <div className="ex-meeting-guidance"><b>Access and confidentiality</b><p>Intended for verified executive officeholders and authorised administrators. Sensitive meeting records should be protected by account-based permissions. Attendance, minutes and decisions must be recorded accurately and retained as official records.</p></div>
   <div className="ex-meeting-columns"><div className="ex-meeting-create"><span className="ex-kicker">MEETING SECRETARIAT</span><h3>Schedule an executive meeting</h3><form onSubmit={e=>{e.preventDefault();if(!meetingForm.title.trim()||!meetingForm.date||!meetingForm.time){setMeetingNotice("Enter a meeting title, date and time.");return;}setMeetings(old=>[{...meetingForm,id:Date.now(),status:"Scheduled"},...old]);setMeetingForm({title:"",date:"",time:"",venue:"",type:"Executive Council Meeting",agenda:""});setMeetingNotice("Meeting added to this preview. It has not been sent to executives or saved to the database.");}}>
    <label>Meeting title<input required value={meetingForm.title} onChange={e=>setMeetingForm({...meetingForm,title:e.target.value})} placeholder="e.g. Executive Council Meeting"/></label>
    <div className="ex-meeting-form-row"><label>Date<input type="date" required value={meetingForm.date} onChange={e=>setMeetingForm({...meetingForm,date:e.target.value})}/></label><label>Time<input type="time" required value={meetingForm.time} onChange={e=>setMeetingForm({...meetingForm,time:e.target.value})}/></label></div>
    <label>Meeting type<select value={meetingForm.type} onChange={e=>setMeetingForm({...meetingForm,type:e.target.value})}><option>Executive Council Meeting</option><option>Emergency Executive Meeting</option><option>Committee Meeting</option><option>Project Review Meeting</option><option>Finance &amp; Administration Meeting</option></select></label>
    <label>Venue / meeting link<input value={meetingForm.venue} onChange={e=>setMeetingForm({...meetingForm,venue:e.target.value})} placeholder="Physical venue or approved meeting link"/></label>
    <label>Proposed agenda<textarea rows="4" value={meetingForm.agenda} onChange={e=>setMeetingForm({...meetingForm,agenda:e.target.value})} placeholder="1. Opening prayer&#10;2. Review of previous minutes&#10;3. Matters arising&#10;4. New business"/></label>
    <button type="submit">＋ Add meeting to schedule</button></form>{meetingNotice&&<p className="ex-meeting-notice">{meetingNotice}</p>}</div>
    <div className="ex-meeting-list"><div className="ex-meeting-list-head"><div><span className="ex-kicker">COUNCIL CALENDAR</span><h3>Scheduled meetings</h3></div><b>{meetings.length} IN PREVIEW</b></div>
    {meetings.length ? meetings.map(m=><article className="ex-meeting-card" key={m.id}><div className="ex-meeting-date"><b>{new Date(m.date+"T00:00:00").toLocaleDateString("en-GB",{day:"2-digit"})}</b><small>{new Date(m.date+"T00:00:00").toLocaleDateString("en-GB",{month:"short",year:"numeric"})}</small></div><div className="ex-meeting-details"><span>{m.type}</span><h4>{m.title}</h4><p>{m.time} · {m.venue||"Venue to be confirmed"}</p>{m.agenda&&<details><summary>View proposed agenda</summary><p className="ex-agenda-text">{m.agenda}</p></details>}</div><span className="ex-meeting-status">{m.status}</span></article>) : <div className="ex-meeting-empty"><span>▦</span><b>No meetings scheduled in this preview</b><p>Newly scheduled meetings will appear here.</p></div>}
    <div className="ex-meeting-records"><h4>Meeting records &amp; follow-up</h4><div><span>▤</span><p><b>Attendance register</b><small>Record present, absent and apologies.</small></p></div><div><span>✎</span><p><b>Minutes &amp; resolutions</b><small>Document discussions, decisions and approvals.</small></p></div><div><span>✓</span><p><b>Action points</b><small>Assign responsible officers and due dates.</small></p></div><div><span>🔔</span><p><b>Executive notifications</b><small>Meeting invitations, reminders and changes.</small></p></div></div>
    </div></div>
   <div className="ex-meeting-footnote">Preview only: meeting creation, invitations, calendar sync, attendance, minutes, action tracking and notifications are not yet connected to Supabase.</div>
  </section> : view === "overview" && adminMode ? <>
   <div className="ex-stats"><article><small>Executive offices</small><strong>14</strong><span>Proposed structure</span></article><article><small>Officeholders entered</small><strong>{occupied}</strong><span>Preview register</span></article><article><small>Pending appointment</small><strong>{pending}</strong><span>Awaiting confirmation</span></article><article><small>Office activity</small><strong>—</strong><span>Live records not connected</span></article></div>
   <div className="ex-section-head"><div><span className="ex-kicker">CENTRAL OVERSIGHT</span><h2>All Executive Offices</h2><p>Open any office to review its workspace and officeholder record.</p></div><span className="ex-count">14 OFFICES</span></div>
   <div className="ex-activity-strip"><div><span className="ex-kicker">ORGANISATIONAL ACTIVITY</span><b>Cross-office activity overview</b><small>Tasks, reports, meeting updates, office changes and technical notices will appear here when the secure activity service is connected.</small></div><span className="ex-activity-state">LIVE FEED NOT CONNECTED</span></div>
   <div className="ex-notification-preview"><div><span className="ex-kicker">ADMIN &amp; TECHNICAL ALERTS</span><b>Notification monitoring</b></div><p>System incidents · deployment status · access requests · office updates · pending technical actions</p><span>Notification delivery requires authenticated accounts and the notification database.</span></div>
   <div className="ex-office-grid">{offices.map(item=><button key={item.id} className="ex-office-card" onClick={()=>openOffice(item)}><span className="ex-office-number">{String(item.id).padStart(2,"0")}</span><span className="ex-office-status">{item.name ? item.status : "Vacant"}</span><strong>{item.title}</strong><p>{item.responsibility}</p><div className="ex-office-person"><span className="ex-avatar">{item.name ? item.name.trim().charAt(0).toUpperCase() : "＋"}</span><span><b>{item.name || "Officeholder not entered"}</b><small>{item.name ? item.email : "Awaiting approved appointment"}</small></span><i>→</i></div></button>)}</div>
  </> : <>
   <div className="ex-workspace-top"><div><span className="ex-kicker">OFFICIAL OFFICE WORKSPACE</span><h2>{office.title}</h2><p>{office.responsibility}</p></div><span className={"ex-status-pill "+(office.name?"filled":"vacant")}>{office.status}</span></div>
   <div className="ex-workspace-layout"><div className="ex-workspace-main">
    <article className="ex-card ex-holder-card"><div className="ex-card-title"><div><span className="ex-kicker">OFFICEHOLDER PROFILE</span><h3>Official officeholder</h3></div>{adminMode && <button onClick={()=>setShowForm(!showForm)}>{showForm?"Close form":"＋ Enter / update details"}</button>}</div>
    {office.name ? <div className="ex-profile"><span className="ex-profile-avatar">{office.name.charAt(0).toUpperCase()}</span><div><h3>{office.name}</h3><p>{office.email}</p><span>{office.department}</span></div></div> : <div className="ex-empty"><b>Officeholder details not yet entered</b><p>Enter the approved officeholder's details after the appointment has been confirmed.</p></div>}
    {showForm && <form className="ex-entry-form" onSubmit={saveOfficeholder}><label>Full name<input value={form.name} onChange={e=>updateField("name",e.target.value)} placeholder="Enter full legal name" required/></label><label>Official email<input type="email" value={form.email} onChange={e=>updateField("email",e.target.value)} placeholder="name@example.com" required/></label><label>Department<input value={form.department} onChange={e=>updateField("department",e.target.value)} placeholder="Department / portfolio"/></label><label>Appointment status<select value={form.status} onChange={e=>updateField("status",e.target.value)}><option>Pending Appointment</option><option>Appointed</option><option>Confirmed</option><option>Suspended</option><option>Resigned</option><option>Term Completed</option></select></label><button type="submit">Save preview entry</button></form>}
    {notice && <p className="ex-notice">{notice}</p>}
    </article>
    <div className="ex-workspace-tools">{[["Responsibilities","Assigned duties and constitutional mandate"],["Tasks & Assignments","Work plans, deadlines and completion updates"],["Official Correspondence","Letters, memos and office communications"],["Meetings & Calendar","Meetings, invitations and action points"],["Documents & Reports","Office files, submissions and periodic reports"],["Activity Record","A traceable history of office actions"]].map(([title,desc],i)=><article className="ex-tool-card" key={title}><span>{["▤","✓","✉","▦","▧","◷"][i]}</span><div><b>{title}</b><small>{desc}</small></div><i>Coming online</i></article>)}</div>
   </div><aside className="ex-workspace-side"><article className="ex-card"><span className="ex-kicker">ADMINISTRATOR CONTROL</span><h3>Oversight access</h3><p>The Super Administrator can open this office, review records and monitor activity under assigned platform permissions.</p><div className="ex-control-row"><span>Office visibility</span><b>All offices</b></div><div className="ex-control-row"><span>Activity audit</span><b>Planned</b></div><div className="ex-control-row"><span>Credential access</span><b>Never exposed</b></div></article><article className="ex-card"><span className="ex-kicker">OFFICE SNAPSHOT</span><h3>Current activity</h3><div className="ex-control-row"><span>Open tasks</span><b>—</b></div><div className="ex-control-row"><span>Reports submitted</span><b>—</b></div><div className="ex-control-row"><span>Last activity</span><b>{office.lastActivity}</b></div></article><button className="ex-return-admin" onClick={()=>setView("overview")}>← All executive offices</button></aside></div>
  </>}
  <div className="ex-governance-note"><strong>Governance and security note</strong><p>This list is a proposed office structure and must be checked against the adopted IYCON Constitution and formally approved executive positions before appointments are entered. This update is a frontend preview: real accounts, administrator-only access, secure invitations, audit logs and cross-office data access require Supabase authentication, database policies and server-side permission checks.</p></div>
 </section>;
}
