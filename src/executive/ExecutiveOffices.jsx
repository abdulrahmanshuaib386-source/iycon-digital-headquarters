import { useMemo, useState } from "react";
import "./executive-offices.css";

const OFFICE_DATA = [
  ["President","Institutional leadership, representation and strategic direction","Leadership"],
  ["Vice President","Supports the President and coordinates delegated priorities","Leadership"],
  ["General Secretary","Official records, correspondence, minutes and resolutions","Secretariat"],
  ["Assistant General Secretary","Supports secretariat operations and records","Secretariat"],
  ["Financial Secretary","Contribution records, financial correspondence and reporting","Finance"],
  ["Treasurer","Custody, disbursement records and approved financial transactions","Finance"],
  ["Public Relations Officer","Official communication and community relations","Communications"],
  ["Director of Media & Publicity","Media production, publications and publicity","Communications"],
  ["Director of Welfare","Member welfare, support and wellbeing initiatives","Welfare"],
  ["Director of Organisation","Coordination, mobilisation and operational planning","Operations"],
  ["Director of Culture & Heritage","Iwo heritage, cultural programmes and identity","Culture"],
  ["Director of Projects & Development","Project proposals, delivery and progress reporting","Development"],
  ["Software & Development Officer","Digital headquarters, software development, technical operations and system support","Technology"],
  ["Auditor","Independent review, controls and audit reporting","Audit"]
];

const MODULES = [
  ["Overview","▦","Office dashboard and current priorities"],
  ["Responsibilities","▤","Mandate, duties and approved scope of work"],
  ["Tasks & Assignments","✓","Assigned work, owners, deadlines and progress"],
  ["Correspondence","✉","Official letters, memos and communications"],
  ["Documents & Reports","▧","Office documents, submissions and reports"],
  ["Meetings","▣","Meeting invitations, agendas and follow-up actions"],
  ["Activity Register","◷","Chronological record of office activity"],
  ["Notifications","♧","Office notices, reminders and alerts"]
];

export default function ExecutiveOffices({ onBack }) {
  const [selected, setSelected] = useState(null);
  const [activeModule, setActiveModule] = useState("Overview");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("All offices");
  const [officeholders, setOfficeholders] = useState({13:{name:"AbdulRahman Shuaib",status:"Confirmed"}});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({name:"",email:"",status:"Pending appointment"});
  const offices = useMemo(() => OFFICE_DATA.map(([title,responsibility,department],index) => ({
    id:index+1,title,responsibility,department,...(officeholders[index+1] || {})
  })),[officeholders]);
  const groups = ["All offices",...new Set(OFFICE_DATA.map(item=>item[2]))];
  const visible = offices.filter(o => (group==="All offices" || o.department===group) && (o.title+" "+o.responsibility).toLowerCase().includes(search.toLowerCase()));
  const occupied = offices.filter(o=>o.name?.trim()).length;
  const openOffice = office => {
    setSelected(office);
    setActiveModule("Overview");
    setDraft({name:office.name||"",email:office.email||"",status:office.status||"Pending appointment"});
    setEditing(false);
  };
  const savePreview = event => {
    event.preventDefault();
    setOfficeholders(old=>({...old,[selected.id]:{...draft}}));
    setSelected({...selected,...draft});
    setEditing(false);
  };

  return <section className="iy-office-repository">
    <header className="iy-office-head">
      <div><span className="iy-office-eyebrow">IYCON • EXECUTIVE OPERATIONS</span><h2>Executive Office Repository</h2><p>A central directory with a dedicated workspace for every approved executive office.</p></div>
      <div className="iy-office-seal">IYCON<small>OFFICE<br/>DIRECTORY</small></div>
    </header>
    {!selected ? <>
      <div className="iy-office-metrics">
        <article><small>OFFICES IN DIRECTORY</small><b>14</b><span>Proposed structure</span></article>
        <article><small>OFFICEHOLDERS ENTERED</small><b>{occupied}</b><span>Local preview records</span></article>
        <article><small>AWAITING APPOINTMENT</small><b>{14-occupied}</b><span>Requires formal confirmation</span></article>
        <article><small>WORKSPACE MODULES</small><b>08</b><span>Per executive office</span></article>
      </div>
      <div className="iy-office-toolbar">
        <label className="iy-office-search">⌕ <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search offices or responsibilities"/></label>
        <select value={group} onChange={e=>setGroup(e.target.value)} aria-label="Filter offices">{groups.map(g=><option key={g}>{g}</option>)}</select>
      </div>
      <div className="iy-office-grid">{visible.map(office=><button className="iy-office-card" key={office.id} onClick={()=>openOffice(office)}>
        <div className="iy-office-card-top"><span className="iy-office-index">{String(office.id).padStart(2,"0")}</span><span className={office.name?"iy-office-filled":"iy-office-vacant"}>{office.name?"Holder entered":"Vacant"}</span></div>
        <span className="iy-office-dept">{office.department.toUpperCase()}</span><h3>{office.title}</h3><p>{office.responsibility}</p>
        <div className="iy-office-card-foot"><span className="iy-office-avatar">{office.name?office.name.trim().charAt(0).toUpperCase():"＋"}</span><span><b>{office.name||"Officeholder not entered"}</b><small>{office.name?office.email||"Email not entered":"Awaiting approved appointment"}</small></span><i>→</i></div>
      </button>)}</div>
      <p className="iy-office-disclaimer">The Software & Development Officer appointment is reflected in this directory as confirmed. The officeholder display is currently a frontend record; account-linked assignment and workspace permissions still need to be saved and enforced through Supabase.</p>
    </> : <>
      <button className="iy-office-back" onClick={()=>setSelected(null)}>← All executive offices</button>
      <div className="iy-office-workspace-head"><div><span className="iy-office-eyebrow">{selected.department.toUpperCase()} • OFFICIAL WORKSPACE</span><h2>{selected.title}</h2><p>{selected.responsibility}</p></div><span className={selected.name?"iy-office-filled":"iy-office-vacant"}>{selected.status||"Vacant"}</span></div>
      <div className="iy-office-workspace">
        <nav className="iy-office-nav" aria-label="Office workspace sections">{MODULES.map(([name,icon,desc])=><button key={name} className={activeModule===name?"active":""} onClick={()=>setActiveModule(name)}><span>{icon}</span><b>{name}</b><small>{desc}</small></button>)}</nav>
        <main className="iy-office-content">
          {activeModule==="Overview" ? <>
            <div className="iy-office-content-title"><div><span className="iy-office-eyebrow">WORKSPACE SUMMARY</span><h3>Office dashboard</h3></div><span className="iy-office-preview-tag">PREVIEW MODE</span></div>
            <div className="iy-office-holder-panel"><div className="iy-office-avatar large">{selected.name?selected.name.trim().charAt(0).toUpperCase():"＋"}</div><div><small>OFFICIAL OFFICEHOLDER</small><h3>{selected.name||"No officeholder recorded"}</h3><p>{selected.email||"An approved appointment has not been entered."}</p></div><button onClick={()=>setEditing(!editing)}>{editing?"Close":"Edit profile"}</button></div>
            {editing&&<form className="iy-office-form" onSubmit={savePreview}><label>Full name<input required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Official email<input type="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})}/></label><label>Appointment status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option>Pending appointment</option><option>Appointed</option><option>Confirmed</option><option>Suspended</option><option>Resigned</option><option>Term completed</option></select></label><button type="submit">Save preview record</button></form>}
            <div className="iy-office-summary-grid">{[["Responsibilities","Mandate and approved duties"],["Tasks & Assignments","No task records connected"],["Correspondence","No correspondence connected"],["Documents & Reports","No documents connected"]].map(([t,d])=><article key={t}><b>{t}</b><span>{d}</span></article>)}</div>
            <div className="iy-office-security"><b>Access and accountability</b><p>Office records should be visible only to the officeholder and users with explicit administrative or oversight permission. Sensitive correspondence and finance records must follow their own access rules.</p></div>
          </> : <div className="iy-office-module-empty"><span>{MODULES.find(m=>m[0]===activeModule)?.[1]}</span><h3>{activeModule}</h3><p>{MODULES.find(m=>m[0]===activeModule)?.[2]}</p><b>Module workspace prepared — secure data connection required.</b><small>This section is not yet connected to Supabase. No records are being stored or shared from this preview.</small></div>}
        </main>
      </div>
    </>}
  </section>;
}
