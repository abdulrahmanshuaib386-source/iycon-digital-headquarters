import { useState } from "react";

const articles = [
["01","Name, Identity and Status","Establishes the official name, identity and standing of Iwo Youth Community of Nigeria."],
["02","Vision, Mission and Objectives","Defines the community's purpose, public benefit and long-term objectives."],
["03","Membership","Sets out membership eligibility, admission, rights, responsibilities and participation."],
["04","Democratic Governance","Defines the General Assembly, Executive Council, accountability and member participation."],
["05","Duties of Officers","Sets expectations for responsible service, delegated authority and institutional duties."],
["06","Code of Conduct and Personal Responsibility","Sets standards of integrity, respect, discipline and responsible conduct."],
["07","Finance and Property","Provides for transparent funds management, approvals, records and protection of community property."],
["08","Cultural Heritage","Recognises the preservation and promotion of Iwo and Yoruba cultural heritage."],
["09","Community Development and Projects","Establishes principles for proposing, approving, delivering and reporting community projects."],
["10","Meetings and Decisions","Provides the framework for meetings, deliberation and collective decisions."],
["11","Discipline and Fair Hearing","Provides for fair process, impartial consideration and appropriate disciplinary action."],
["12","Conflict Resolution and Protection","Addresses disputes, safeguarding, complaints and peaceful resolution."],
["13","Records, Privacy and Digital Governance","Provides for secure records, privacy, authorised access and digital accountability."],
["14","Elections, Tenure and Vacancies","Provides the framework for elections, leadership continuity and vacant offices."],
["15","Policies and Regulations","Allows supporting policies consistent with the Constitution and applicable law."],
["16","Amendments","Sets the constitutional process for proposing, considering and adopting amendments."],
["17","Dissolution","Addresses the formal process and responsible handling of assets if dissolution is considered."],
["18","Interpretation and Commencement","Provides for interpretation and the commencement of the Constitution."],
["19","Transitional and Adoption Provisions","Records transition arrangements and formal adoption matters."]
];

const governanceDocs = [
{title:"Code of Conduct",desc:"Standards for respectful participation, integrity, responsible use of IYCON resources and protection of members.",status:"Framework summary"},
{title:"Membership Declaration of Allegiance",desc:"A member's commitment to uphold the Constitution, unity, integrity, discipline, accountability, privacy and community property.",status:"Draft text pending adopted copy"},
{title:"Officer's Oath of Service",desc:"A commitment to serve faithfully, avoid personal enrichment, maintain transparent records and complete a proper handover.",status:"Draft text pending adopted copy"},
{title:"Amendments & Revision History",desc:"A record of approved amendments, effective dates, approving decisions and published versions.",status:"Ready for records"},
{title:"Adoption & Approval Record",desc:"The official adoption date, meeting or assembly, approving authority and authorised signatories.",status:"Details to be entered"}
];

export default function ConstitutionCentre({onBack}) {
 const [tab,setTab]=useState("constitution");
 const [expanded,setExpanded]=useState("01");
 return <div className="constitution-centre">
  <section className="constitution-hero">
   <button className="constitution-back" onClick={onBack}>← Back to Dashboard</button>
   <span className="constitution-kicker">INSTITUTIONAL GOVERNANCE · IYCON</span>
   <h1>Constitution &amp;<br/>Governance Centre</h1>
   <p>The framework for our identity, democratic leadership, responsibilities, accountability and continuity.</p>
   <div className="constitution-status"><span className="status-pulse"/> Constitution adoption confirmed by the community · Publication record in progress</div>
  </section>
  <nav className="constitution-tabs" aria-label="Governance documents">
   {[["constitution","Constitution"],["conduct","Conduct & Declarations"],["history","Adoption & Amendments"]].map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={tab===id?"active":""}>{label}</button>)}
  </nav>
  {tab==="constitution" && <>
   <section className="constitution-document-card">
    <div className="document-seal">I</div><div className="document-main"><span className="constitution-kicker">FOUNDATIONAL GOVERNING DOCUMENT</span><h2>Constitution of Iwo Youth Community of Nigeria (IYCON)</h2><p>Version 1.0 · 19 Articles · Democratic community association</p><div className="document-tags"><span>Unity</span><span>Integrity</span><span>Discipline</span><span>Accountability</span><span>Service</span></div></div>
   </section>
   <div className="constitution-integrity-notice"><strong>Official publication notice</strong><p>The community has confirmed that the Constitution was adopted. The complete adopted wording and signed/approved PDF have not yet been supplied to this project. This page therefore provides the article index and governance framework only; it does not claim to reproduce the authoritative adopted text. The official document will replace this index when its exact wording is available.</p></div>
   <div className="constitution-section-heading"><div><span className="constitution-kicker">DOCUMENT CONTENTS</span><h2>Articles of the Constitution</h2></div><span className="article-count">19 ARTICLES</span></div>
   <div className="article-list">{articles.map(([num,title,desc])=><article className={expanded===num?"article-row expanded":"article-row"} key={num}><button onClick={()=>setExpanded(expanded===num?"":num)} aria-expanded={expanded===num}><span className="article-number">{num}</span><strong>{title}</strong><span className="article-chevron">{expanded===num?"−":"+"}</span></button>{expanded===num&&<p>{desc}</p>}</article>)}</div>
   <section className="constitution-download-panel"><div><span className="constitution-kicker">OFFICIAL DOCUMENT</span><h3>Adopted Constitution · PDF</h3><p>The verified PDF will be published here with its adoption details and version record. No unofficial reconstruction will be labelled as the adopted instrument.</p></div><span className="document-pending">PDF PENDING</span></section>
  </>}
  {tab==="conduct" && <><div className="constitution-section-heading"><div><span className="constitution-kicker">MEMBER RESPONSIBILITIES</span><h2>Conduct &amp; Declarations</h2></div></div><div className="governance-doc-grid">{governanceDocs.slice(0,3).map(d=><article className="governance-doc" key={d.title}><span className="governance-doc-icon">§</span><h3>{d.title}</h3><p>{d.desc}</p><small>{d.status}</small></article>)}</div><div className="constitution-integrity-notice"><strong>Safeguarding and fair treatment</strong><p>Fraud, theft, embezzlement, bribery, harassment, coercion, bullying, threats, misuse of office or organisational resources, election manipulation and malicious disclosure of private records are incompatible with the governance principles developed for IYCON. Complaints and good-faith criticism must be handled fairly and must not be suppressed.</p></div></>}
  {tab==="history" && <><div className="constitution-section-heading"><div><span className="constitution-kicker">INSTITUTIONAL RECORD</span><h2>Adoption &amp; Amendments</h2></div></div><div className="governance-doc-grid">{governanceDocs.slice(3).map(d=><article className="governance-doc" key={d.title}><span className="governance-doc-icon">§</span><h3>{d.title}</h3><p>{d.desc}</p><small>{d.status}</small></article>)}</div><div className="adoption-record"><span className="constitution-kicker">VERSION REGISTER</span><h3>Version 1.0 · Adopted</h3><p>Adoption has been confirmed by the user. The exact adoption date, venue, approving authority, signatories and final approved text have not yet been entered into the digital record.</p><div className="adoption-fields"><span>Adoption date <b>Awaiting official record</b></span><span>Approving assembly <b>Awaiting official record</b></span><span>Authorised signatories <b>Awaiting official record</b></span></div></div></>}
  <footer className="constitution-footer">IWO YOUTH COMMUNITY OF NIGERIA · ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</footer>
 </div>
}
