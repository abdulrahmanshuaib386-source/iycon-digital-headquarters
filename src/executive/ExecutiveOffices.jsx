import { useMemo, useState } from "react";
import "./executive-offices.css";

const OFFICE_DATA=[
 ["President","Institutional leadership, representation and strategic direction","Leadership","Executive briefings, strategic priorities, approvals and oversight"],
 ["Vice President","Supports the President and coordinates delegated priorities","Leadership","Delegated assignments, cross-office coordination and progress reviews"],
 ["General Secretary","Official records, correspondence, minutes and resolutions","Secretariat","Correspondence register, meeting minutes, resolutions and official records"],
 ["Assistant General Secretary","Supports secretariat operations and records","Secretariat","Records preparation, document control and secretariat follow-up"],
 ["Financial Secretary","Contribution records, financial correspondence and reporting","Finance","Member contribution register, payment schedules and financial reports"],
 ["Treasurer","Custody, disbursement records and approved financial transactions","Finance","Receipts, payment vouchers, cashbook, bank reconciliation and approved disbursements"],
 ["Public Relations Officer","Official communication and community relations","Communications","Public statements, announcements, press enquiries and stakeholder communication"],
 ["Director of Media & Publicity","Media production, publications and publicity","Communications","Media calendar, photography, video, publications and campaign assets"],
 ["Director of Welfare","Member welfare, support and wellbeing initiatives","Welfare","Welfare intake, case follow-up, assistance coordination and confidential referrals"],
 ["Director of Organisation","Coordination, mobilisation and operational planning","Operations","Membership mobilisation, committees, logistics and operational checklists"],
 ["Director of Culture & Heritage","Iwo heritage, cultural programmes and identity","Culture","Cultural programmes, heritage archive, ceremonies and preservation projects"],
 ["Director of Projects & Development","Project proposals, delivery and progress reporting","Development","Project pipeline, proposals, budgets, milestones and impact reports"],
 ["Software & Development Officer","Digital headquarters, software development, technical operations and system support","Technology","Platform releases, incidents, access reviews, integrations and technical roadmap"],
 ["Auditor","Independent review, controls and audit reporting","Audit","Audit plan, evidence requests, control testing and findings register"]
];
const MODULES=[["Overview","▦","Office dashboard and priorities"],["Responsibilities","▤","Mandate, duties and approved scope"],["Tasks & Assignments","✓","Work owners, deadlines and progress"],["Correspondence","✉","Official letters and communications"],["Documents & Reports","▧","Office files and formal submissions"],["Meetings","▣","Agendas, minutes and follow-up"],["Activity Register","◷","Chronological office activity"],["Notifications","♧","Office reminders and alerts"]];
const TOOLKIT={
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
const MODULE_HINTS={
 "Responsibilities":"Review the duties assigned to this office and record work plans against the approved mandate.",
 "Tasks & Assignments":"Create an assignment preview, identify an owner and set a due date. Live assignment routing will be enabled after database connection.",
 "Correspondence":"Prepare incoming or outgoing correspondence with a reference, subject and confidentiality classification.",
 "Documents & Reports":"Prepare a report or document entry. Actual files will be stored in the approved IYCON document centre after integration.",
 "Meetings":"Prepare an agenda or follow-up action and connect it to the central Meeting Centre.",
 "Activity Register":"Review the activity log structure. Entries will be generated from verified office actions after integration.",
 "Notifications":"Preview office reminders and notices. Notifications will be delivered to authorised office members after integration."
};
export default function ExecutiveOffices({onBack}){
 const [selected,setSelected]=useState(null),[activeModule,setActiveModule]=useState("Overview"),[search,setSearch]=useState(""),[group,setGroup]=useState("All offices");
 const [officeholders,setOfficeholders]=useState({}),[editing,setEditing]=useState(false),[draft,setDraft]=useState({name:"",email:"",status:"Awaiting Super Admin appointment"});
 const [entry,setEntry]=useState({title:"",details:"",owner:"",due:"",confidentiality:"Office"}),[previews,setPreviews]=useState({});
 const offices=useMemo(()=>OFFICE_DATA.map(([title,responsibility,department,specialisation],i)=>({id:i+1,title,responsibility,department,specialisation,...(officeholders[i+1]||{})})),[officeholders]);
 const groups=["All offices",...new Set(OFFICE_DATA.map(x=>x[2]))];
 const visible=offices.filter(o=>(group==="All offices"||o.department===group)&&(o.title+" "+o.responsibility).toLowerCase().includes(search.toLowerCase()));
 const openOffice=o=>{setSelected(o);setActiveModule("Overview");setDraft({name:o.name||"",email:o.email||"",status:o.status||"Awaiting Super Admin appointment"});setEditing(false);setEntry({title:"",details:"",owner:"",due:"",confidentiality:"Office"});};
 const addPreview=e=>{e.preventDefault();if(!entry.title.trim())return;setPreviews(old=>({...old,[selected.id]:[...(old[selected.id]||[]),{...entry,module:activeModule,at:new Date().toLocaleString()}]}));setEntry({title:"",details:"",owner:"",due:"",confidentiality:"Office"});};
 const saveHolder=e=>{e.preventDefault();setOfficeholders(old=>({...old,[selected.id]:{...draft}}));setSelected(old=>({...old,...draft}));setEditing(false);};
 const items=previews[selected?.id]||[];
 const officeTools=TOOLKIT[selected?.title]||[];
 return <section className="iy-office-repository">
  <header className="iy-office-head"><div><button className="iy-office-back-main" onClick={onBack}>← Back</button><span className="iy-office-eyebrow">IYCON • EXECUTIVE OPERATIONS</span><h2>Executive Office Repository</h2><p>Fourteen distinct office workspaces, each shaped around its institutional responsibilities.</p></div><div className="iy-office-seal">IYCON<small>OFFICE<br/>DIRECTORY</small></div></header>
  {!selected?<><div className="iy-office-metrics"><article><small>OFFICES IN DIRECTORY</small><b>14</b><span>Proposed office structure</span></article><article><small>OFFICEHOLDERS APPOINTED HERE</small><b>{offices.filter(o=>o.name).length}</b><span>Preview only</span></article><article><small>AWAITING APPOINTMENT</small><b>{14-offices.filter(o=>o.name).length}</b><span>Super Admin decision</span></article><article><small>WORKSPACE MODULES</small><b>08</b><span>In every office</span></article></div>
  <div className="iy-office-toolbar"><label className="iy-office-search">⌕ <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search offices or responsibilities"/></label><select value={group} onChange={e=>setGroup(e.target.value)} aria-label="Filter offices">{groups.map(g=><option key={g}>{g}</option>)}</select></div>
  <div className="iy-office-grid">{visible.map(o=><button className="iy-office-card" key={o.id} onClick={()=>openOffice(o)}><div className="iy-office-card-top"><span className="iy-office-index">{String(o.id).padStart(2,"0")}</span><span className="iy-office-vacant">{o.name?"Preview holder":"Appointment by Super Admin"}</span></div><span className="iy-office-dept">{o.department.toUpperCase()}</span><h3>{o.title}</h3><p>{o.responsibility}</p><div className="iy-office-card-foot"><span className="iy-office-avatar">{o.name?o.name[0].toUpperCase():"＋"}</span><span><b>{o.name||"No appointment displayed"}</b><small>{o.specialisation}</small></span><i>→</i></div></button>)}</div>
  <p className="iy-office-disclaimer">Design review mode. Officeholders are not automatically appointed. The Super Admin alone will decide appointments. Preview entries are held only in this page state and are not saved to Supabase.</p></>
  :<>
  <button className="iy-office-back" onClick={()=>setSelected(null)}>← All executive offices</button>
  <div className="iy-office-workspace-head"><div><span className="iy-office-eyebrow">{selected.department.toUpperCase()} • DEDICATED WORKSPACE</span><h2>{selected.title}</h2><p>{selected.responsibility}</p></div><span className="iy-office-vacant">PREVIEW MODE</span></div>
  <div className="iy-office-special-banner"><b>Office-specific operations</b><span>{selected.specialisation}</span><div>{officeTools.map(t=><button key={t} onClick={()=>{setActiveModule(t.includes("letter")||t.includes("correspondence")||t.includes("statement")?"Correspondence":t.includes("report")||t.includes("memo")?"Documents & Reports":"Tasks & Assignments");setEntry(x=>({...x,title:t}));}}>{t}</button>)}</div></div>
  <div className="iy-office-workspace"><nav className="iy-office-nav" aria-label="Office workspace sections">{MODULES.map(([n,icon,desc])=><button key={n} className={activeModule===n?"active":""} onClick={()=>setActiveModule(n)}><span>{icon}</span><b>{n}</b><small>{desc}</small></button>)}</nav>
  <main className="iy-office-content">
   {activeModule==="Overview"?<><div className="iy-office-content-title"><div><span className="iy-office-eyebrow">WORKSPACE SUMMARY</span><h3>Office command overview</h3></div><span className="iy-office-preview-tag">PREVIEW MODE</span></div>
    <div className="iy-office-holder-panel"><div className="iy-office-avatar large">I</div><div><small>OFFICIAL OFFICEHOLDER</small><h3>{selected.name||"Appointment pending"}</h3><p>{selected.email||"The Super Admin will assign an officeholder."}</p></div><button onClick={()=>setEditing(v=>!v)}>{editing?"Close":"Edit preview"}</button></div>
    {editing&&<form className="iy-office-form" onSubmit={saveHolder}><label>Full name<input required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Official email<input type="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})}/></label><label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option>Awaiting Super Admin appointment</option><option>Appointed</option><option>Confirmed</option><option>Suspended</option><option>Resigned</option></select></label><button>Save local preview</button></form>}
    <div className="iy-office-summary-grid">{[["Office mandate",selected.responsibility],["Specialised operations",selected.specialisation],["Tasks & assignments",items.filter(x=>x.module==="Tasks & Assignments").length+" local preview entries"],["Office activity",items.length+" local preview entries"]].map(([t,d])=><article key={t}><b>{t}</b><span>{d}</span></article>)}</div>
    <div className="iy-office-tool-grid">{officeTools.map((t,i)=><button key={t} onClick={()=>{setActiveModule(i%2===0?"Tasks & Assignments":"Documents & Reports");setEntry(x=>({...x,title:t}));}}><small>OFFICE TOOL 0{i+1}</small><b>{t}</b><span>Open workspace →</span></button>)}</div>
    <div className="iy-office-security"><b>Access and accountability</b><p>Only authorised office members and permitted institutional administrators should access this workspace. Sensitive finance, welfare and audit records require additional access restrictions. The Super Admin can inspect every office.</p></div>
   </>:<><div className="iy-office-content-title"><div><span className="iy-office-eyebrow">{selected.title.toUpperCase()}</span><h3>{activeModule}</h3></div><span className="iy-office-preview-tag">LOCAL PREVIEW</span></div>
    <p className="iy-office-module-description">{MODULE_HINTS[activeModule]||"Use this section to organise office work in line with the office mandate."}</p>
    <form className="iy-office-action-form" onSubmit={addPreview}><label>Title / subject<input required value={entry.title} onChange={e=>setEntry({...entry,title:e.target.value})} placeholder={activeModule==="Tasks & Assignments"?"e.g. Prepare quarterly report":"Enter a subject or record title"}/></label><label>Details<textarea rows="3" value={entry.details} onChange={e=>setEntry({...entry,details:e.target.value})} placeholder="Describe the work, purpose, decision or follow-up required."/></label><div className="iy-office-action-grid"><label>Responsible person<input value={entry.owner} onChange={e=>setEntry({...entry,owner:e.target.value})} placeholder="Officer / assignee"/></label><label>Due date<input type="date" value={entry.due} onChange={e=>setEntry({...entry,due:e.target.value})}/></label><label>Confidentiality<select value={entry.confidentiality} onChange={e=>setEntry({...entry,confidentiality:e.target.value})}><option>Office</option><option>Restricted</option></select></label></div><button type="submit">＋ Add {activeModule.toLowerCase()} preview</button></form>
    <div className="iy-office-preview-list"><h4>{activeModule} preview entries <span>{items.filter(x=>x.module===activeModule).length}</span></h4>{items.filter(x=>x.module===activeModule).length?items.filter(x=>x.module===activeModule).map((x,i)=><article key={i}><b>{x.title}</b><p>{x.details||"No additional details."}</p><small>{x.owner||"No assignee"} {x.due?"· Due "+x.due:""} · {x.confidentiality} · {x.at}</small></article>):<div className="iy-office-no-records">No local preview entries in this section yet.</div>}</div>
    <div className="iy-office-security"><b>Database integration pending</b><p>These are temporary interface previews only. Nothing here has been saved, distributed or treated as an official IYCON record.</p></div>
   </>}
  </main></div></>}
 </section>;
}
