import { useState } from "react";

const articles = [
{n:"01",title:"Name, Identity and Status",sections:[
["1.1","The organisation shall be known as Iwo Youth Community of Nigeria (IYCON)."],
["1.2","IYCON shall serve as a community organisation connecting Iwo indigenes, descendants, residents and friends of Iwo across Nigeria and the wider international community."],
["1.3","The organisation shall operate on principles of unity, inclusiveness, integrity, accountability and community service."],
["1.4","IYCON shall not be used as a personal commercial platform or an instrument for individual enrichment."],
["1.5","The organisation shall maintain its independence in administrative decisions while respecting lawful institutions and established traditional authority."]
]},
{n:"02",title:"Vision, Mission and Objectives",sections:[
["2.1 Vision","To build a united, organised and globally connected Iwo community that preserves its heritage, empowers its people and contributes meaningfully to sustainable development."],
["2.2 Mission","To connect Iwo people across generations and geographical boundaries through cultural preservation, education, responsible leadership, community service, economic opportunities and collective development."],
["2.3 Objectives","IYCON shall:"],
["","1. Preserve and promote Iwo history, language, traditions and cultural identity.\n2. Promote Yoruba heritage and the historical legacy of Oduduwa.\n3. Encourage unity among Iwo people irrespective of religion, political affiliation, social status or geographical location.\n4. Promote education, mentorship and youth empowerment.\n5. Encourage entrepreneurship, professional development and employment opportunities.\n6. Support vulnerable individuals, including orphans and disadvantaged families.\n7. Organise cultural programmes, educational activities and community events.\n8. Promote responsible relationships, good character and mutual respect.\n9. Encourage diaspora participation in community development.\n10. Support transparent and accountable community projects.\n11. Maintain reliable institutional records and documentation.\n12. Encourage peaceful cooperation with traditional institutions, government agencies, educational institutions and development partners."]
]},
{n:"03",title:"Membership",sections:[
["3.1 Eligibility","Membership shall be open to Iwo indigenes, descendants, residents and friends of Iwo who identify with IYCON's objectives, accept this Constitution, demonstrate willingness to respect other members and complete the approved registration process."],
["3.2 Membership obligations","Every member shall:\n1. Respect the Constitution.\n2. Protect the reputation of the organisation.\n3. Participate responsibly in community activities.\n4. Respect cultural heritage and community values.\n5. Avoid conduct that threatens the unity or safety of members.\n6. Protect confidential organisational information.\n7. Respect lawful decisions of authorised bodies."],
["3.3 Membership rights","Members shall have the right to participate in approved activities; receive relevant organisational information; make suggestions and proposals; participate in elections where eligible; report misconduct without intimidation; receive fair treatment; and access membership benefits in accordance with approved policies."],
["3.4 Membership suspension","Membership may be suspended or terminated only through an established disciplinary process. A person shall not lose membership merely because of a personal disagreement with an official."]
]},
{n:"04",title:"Leadership and Governance",sections:[
["","1. IYCON shall operate through a recognised and approved organisational structure.\n2. The General Assembly shall comprise members entitled to participate under the approved membership rules.\n3. An Executive Council shall manage the organisation's affairs within its approved mandate.\n4. Departments, committees and other administrative units may be established where necessary.\n5. All offices shall have clearly defined responsibilities.\n6. No official shall exercise powers beyond the authority assigned to that office.\n7. Decisions affecting the entire organisation shall follow the constitutionally approved decision-making process.\n8. Officials shall serve the organisation rather than use their positions for personal influence or financial benefit."]
]},
{n:"05",title:"Duties and Responsibilities of Officials",sections:[
["","Every official shall:\n1. Perform assigned duties diligently.\n2. Respect organisational procedures.\n3. Maintain accurate records.\n4. Submit required reports.\n5. Attend official meetings or communicate legitimate reasons for absence.\n6. Treat members fairly.\n7. Avoid unnecessary conflicts and internal divisions.\n8. Protect organisational assets.\n9. Avoid unauthorised commitments on behalf of IYCON.\n10. Hand over all official records, documents and property upon leaving office."],
["","Negligence, deliberate obstruction, abuse of office or persistent failure to perform assigned responsibilities may attract disciplinary action."]
]},
{n:"06",title:"Code of Conduct and Moral Standards",sections:[
["","Every member and official shall maintain conduct that reflects dignity, responsibility and respect."],
["6.1 Personal conduct","Members shall demonstrate honesty and self-discipline; avoid indecent, abusive or threatening behaviour; respect the dignity and privacy of others; avoid conduct that brings the organisation into disrepute; and promote peaceful relationships within the community."],
["6.2 Relationships and interpersonal behaviour","IYCON encourages respectful and responsible relationships.\n1. Members shall respect personal boundaries.\n2. Anyone interested in another person should approach them respectfully and through an appropriate, consensual manner.\n3. Harassment, stalking, intimidation, coercion and unwanted advances are prohibited.\n4. No member shall exploit an official position to obtain romantic or sexual favours.\n5. Members shall not circulate intimate images, private conversations or personal information without permission.\n6. Disagreements involving relationships shall not be used to threaten, blackmail or humiliate others."],
["6.3 Prohibited activities","The following are strictly prohibited:\n• Fraud and embezzlement.\n• Theft and misappropriation of funds.\n• Forgery and falsification of documents.\n• Bullying and intimidation.\n• Defamation and deliberate malicious accusations.\n• Harassment and discrimination.\n• Threats and physical violence.\n• Unauthorised disclosure of confidential information.\n• Sabotage of organisational activities.\n• Misuse of the IYCON name, logo or resources.\n• Unauthorised fundraising.\n• Deliberate spreading of misinformation.\n• Manipulation of elections or official decisions.\n• Destruction or unauthorised alteration of organisational records."],
["6.4 Responsible digital behaviour","Members shall not use IYCON platforms to insult or threaten others; publish malicious rumours; distribute fraudulent materials; share another member's private information without authorisation; promote illegal activities; or disrupt official communication channels."]
]},
{n:"07",title:"Financial Management and Accountability",sections:[
["","Financial integrity shall be compulsory."],
["","1. All organisational funds shall be recorded.\n2. Every receipt and expenditure shall have supporting documentation.\n3. Funds shall only be spent for authorised organisational purposes.\n4. Personal and organisational funds shall remain separate.\n5. Financial officers shall maintain accurate records.\n6. Payments shall be verified against actual bank or payment records.\n7. No official shall independently approve and conceal their own unauthorised expenditure.\n8. Financial reports shall be presented to the appropriate governing body.\n9. Audits or independent financial reviews shall be conducted according to approved policy.\n10. Misappropriation of funds shall constitute serious misconduct."],
["","Zero tolerance for embezzlement. No official shall use community contributions, donations, sponsorships or project funds for personal purposes."]
]},
{n:"08",title:"Cultural Heritage and Identity",sections:[
["","IYCON shall actively preserve and promote the Iwo Anthem, Iwo Pledge, Oduduwa Anthem, Iwo history and oral traditions, Yoruba language and literature, royal heritage and traditional institutions, historical landmarks, and cultural events, approved ceremonies and community traditions."],
["","The organisation shall establish a Cultural Heritage Centre for preserving approved materials."],
["","Cultural publications shall be reviewed for accuracy and appropriate permissions before publication."],
["","IYCON shall respect the lawful authority of the Oluwo and the traditional institutions of Iwoland without claiming powers that belong to those institutions."]
]},
{n:"09",title:"Community Development and Social Responsibility",sections:[
["","IYCON shall encourage projects in education and scholarships; youth empowerment; entrepreneurship; community sanitation; welfare and humanitarian assistance; orphanage support; cultural preservation; mentorship; professional development; and community infrastructure and development advocacy."],
["","Every project must have a clearly defined objective, an authorised coordinator, an approved budget where applicable, a transparent implementation process and documented outcomes."],
["","No individual shall claim that a project is officially approved without the required authorisation."]
]},
{n:"10",title:"Meetings and Decision-Making",sections:[
["","1. Official meetings shall follow an established agenda.\n2. Decisions shall be documented.\n3. Meeting minutes shall be preserved.\n4. Members shall have reasonable opportunities to express their opinions.\n5. Decisions shall follow approved voting and quorum procedures.\n6. Conflicts of interest shall be declared.\n7. No individual shall unilaterally override a properly authorised collective decision."],
["","Specific meeting frequency, quorum and voting thresholds shall be defined in the approved governance rules."]
]},
{n:"11",title:"Disciplinary Procedures",sections:[
["","Any member accused of misconduct shall be treated fairly."],
["Possible disciplinary measures","Depending on the seriousness of the offence: verbal caution; written warning; formal reprimand; temporary restriction from specific organisational privileges; suspension; removal from an official position through the proper process; termination of membership; or referral to appropriate lawful authorities where necessary."],
["Due process","Before serious disciplinary action: a complaint must be documented; the accused person must be informed of the allegations; they must have a reasonable opportunity to respond; evidence must be considered fairly; a decision must be recorded; and an appeal mechanism must be available."],
["","No official shall be allowed to use disciplinary procedures to settle personal scores."]
]},
{n:"12",title:"Conflict Resolution",sections:[
["","Members shall first seek peaceful resolution through appropriate internal channels."],
["","Where necessary, an impartial committee may be appointed."],
["","Complaints involving senior officials shall be reviewed by an independent authorised body to avoid conflicts of interest."],
["","Serious allegations shall not be suppressed to protect an individual or office."]
]},
{n:"13",title:"Organisational Property and Information",sections:[
["","All organisational assets belong to IYCON and not to individual officeholders. These include funds, official documents, digital platforms, membership records, logos and branding, equipment, domain names, official communication accounts and project records."],
["","Officials must ensure proper custody and handover."],
["","Membership information shall be protected and accessed only for legitimate organisational purposes."]
]},
{n:"14",title:"Elections and Tenure",sections:[
["","Elections shall be conducted according to transparent and approved electoral procedures."],
["","These procedures shall specify eligibility, nomination, campaign conduct, voting methods, counting and verification, dispute resolution, tenure, vacancies and succession."],
["","No individual shall manipulate elections or use organisational resources unfairly to influence the outcome."],
["","The exact tenure and term limits must be approved by the community rather than invented in this draft."]
]},
{n:"15",title:"Digital Governance",sections:[
["","The official IYCON Digital Headquarters shall support organisational administration."],
["","It shall provide appropriate facilities for membership registration, official announcements, communication, cultural preservation, financial accountability, events, projects, documents, reports, complaints and suggestions."],
["","Access shall be role-based."],
["","No administrator shall have unlimited authority to alter financial or institutional records without accountability."],
["","Official digital records shall be preserved to support continuity when leadership changes."]
]},
{n:"16",title:"Amendments",sections:[
["","This Constitution may be amended through an approved constitutional amendment process."],
["","Proposed amendments must be submitted formally; communicated to eligible members; considered through an authorised meeting or voting process; receive the required approval; and be recorded in the official constitutional archive."]
]},
{n:"17",title:"Dissolution",sections:[
["","IYCON may only be dissolved through a properly authorised constitutional process and in accordance with applicable law."],
["","Upon dissolution, remaining assets shall be handled according to the approved dissolution resolution and applicable legal requirements."],
["","No individual shall personally appropriate organisational property."]
]},
{n:"18",title:"Interpretation and Commencement",sections:[
["","This Constitution shall guide all members and officials."],
["","Where an ambiguity arises, interpretation shall be undertaken by the appropriate authorised governing body, subject to applicable law."],
["","This Constitution shall become effective after formal adoption through the organisation's approved process."]
]}
];

const declarations = [
{title:"Member's Declaration",subtitle:"MY DECLARATION OF COMMITMENT TO IYCON",body:"I hereby declare that:\n1. I accept the Constitution and governing principles of IYCON.\n2. I commit myself to unity, integrity, discipline and mutual respect.\n3. I shall respect the cultural heritage and identity of Iwo.\n4. I shall not knowingly participate in fraud, embezzlement, malicious activities, harassment or actions intended to destroy the organisation.\n5. I shall respect the dignity, privacy and rights of fellow members.\n6. I shall contribute positively to the development of the community.\n7. I shall respect lawful organisational decisions and established procedures.\n8. I shall protect the reputation, resources and institutional records of IYCON.\n\nI understand that membership is a responsibility and not merely a title.\n\nI pledge to uphold the values of IYCON and work towards a stronger, united and better Iwo community."},
{title:"Official's Oath of Service",subtitle:"",body:"I solemnly undertake to serve IYCON faithfully and responsibly; perform my assigned duties diligently; exercise authority with humility and fairness; never misuse my office for personal gain; protect community funds and property; maintain transparency and accountability; respect the Constitution and decisions of authorised bodies; avoid favouritism, intimidation and abuse of power; and ensure proper documentation and handover of responsibilities.\n\nI understand that leadership is a responsibility entrusted to me, not a privilege to exploit.\n\nI accept that misconduct, abuse of office or deliberate violation of this oath may attract disciplinary consequences.\n\nName: ____________________\n\nPosition: ____________________\n\nSignature: ____________________\n\nDate: ____________________"}
];

const policies = [
["Policies","Supporting policies must be approved by the appropriate authorised body and remain consistent with this Constitution and applicable law."],
["Disciplinary Framework","Complaints, fair hearing, impartial review, recorded decisions and appeal procedures must be followed."],
["Governance Records","Official decisions, resolutions, minutes, amendments and institutional records should be preserved for continuity."]
];

function TextBlock({text}) { return <div className="constitution-text">{text.split("\n").map((line,i)=><p key={i}>{line || "\u00a0"}</p>)}</div>; }

export default function ConstitutionCentre({onBack}) {
 const [tab,setTab]=useState("constitution");
 const [expanded,setExpanded]=useState("01");
 return <div className="constitution-centre">
  <section className="constitution-hero">
   <button className="constitution-back" onClick={onBack}>← Back to Dashboard</button>
   <span className="constitution-kicker">INSTITUTIONAL GOVERNANCE · IYCON</span>
   <h1>Constitution &amp;<br/>Governance Centre</h1>
   <p>The framework for our identity, democratic leadership, responsibilities, accountability and continuity.</p>
   <div className="constitution-status"><span className="status-pulse"/> ADOPTED · 15 DECEMBER 2026</div>
  </section>
  <nav className="constitution-tabs" aria-label="Governance documents">
   {[["constitution","Constitution"],["conduct","Conduct & Declarations"],["policies","Policies & Framework"],["history","Adoption & Amendments"]].map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={tab===id?"active":""}>{label}</button>)}
  </nav>
  {tab==="constitution" && <>
   <section className="constitution-document-card"><div className="document-seal">I</div><div className="document-main"><span className="constitution-kicker">FOUNDATIONAL GOVERNING DOCUMENT</span><h2>Constitution of Iwo Youth Community of Nigeria (IYCON)</h2><p>Version 1.0 · 18 Articles · Motto: ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</p><div className="document-tags">{["Unity","Integrity","Discipline","Accountability","Service"].map(x=><span key={x}>{x}</span>)}</div></div></section>
   <section className="constitution-preamble"><span className="constitution-kicker">PREAMBLE</span><h2>Our shared commitment</h2><TextBlock text={"We, the sons and daughters of Iwo, both at home and in the diaspora, recognising our shared ancestry, history, cultural heritage, identity and responsibility towards the development of our community;\n\nAcknowledging the importance of unity, discipline, mutual respect, responsible leadership, transparency and collective participation;\n\nDetermined to preserve the cultural identity of Iwo, promote the welfare of our people, encourage educational and professional development, support community initiatives and create meaningful opportunities for present and future generations;\n\nHereby establish this Constitution as the supreme internal governing document of IYCON, subject to applicable laws and the authority of relevant lawful institutions.\n\nEvery member and official shall be bound by its provisions."}/></section>
   <div className="constitution-integrity-notice"><strong>Constitutional publication record</strong><p>This digital publication records the adoption date confirmed by IYCON: 15 December 2026. The approving authority is recorded as the General Assembly, the organisation's highest decision-making body. Individual signatories and the physical meeting venue are not named because those details were not provided.</p></div>
   <div className="constitution-section-heading"><div><span className="constitution-kicker">DOCUMENT CONTENTS</span><h2>Articles of the Constitution</h2></div><span className="article-count">18 ARTICLES</span></div>
   <div className="article-list">{articles.map(a=><article className={expanded===a.n?"article-row expanded":"article-row"} key={a.n}><button onClick={()=>setExpanded(expanded===a.n?"":a.n)} aria-expanded={expanded===a.n}><span className="article-number">{a.n}</span><strong>{a.title}</strong><span className="article-chevron">{expanded===a.n?"−":"+"}</span></button>{expanded===a.n&&<div className="article-content">{a.sections.map(([heading,body],i)=><section key={i}>{heading&&<h4>{heading}</h4>}<TextBlock text={body}/></section>)}</div>}</article>)}</div>
  </>}
  {tab==="conduct" && <><div className="constitution-section-heading"><div><span className="constitution-kicker">MEMBER RESPONSIBILITIES</span><h2>Conduct &amp; Declarations</h2></div></div><div className="governance-doc-grid">{declarations.map(d=><article className="governance-doc declaration-card" key={d.title}><span className="governance-doc-icon">§</span><h3>{d.title}</h3>{d.subtitle&&<strong>{d.subtitle}</strong>}<TextBlock text={d.body}/></article>)}</div></>}
  {tab==="policies" && <><div className="constitution-section-heading"><div><span className="constitution-kicker">SUPPORTING GOVERNANCE</span><h2>Policies &amp; Framework</h2></div></div><div className="governance-doc-grid">{policies.map(([title,body])=><article className="governance-doc" key={title}><span className="governance-doc-icon">§</span><h3>{title}</h3><TextBlock text={body}/></article>)}</div></>}
  {tab==="history" && <><div className="constitution-section-heading"><div><span className="constitution-kicker">INSTITUTIONAL RECORD</span><h2>Adoption &amp; Amendments</h2></div></div><div className="adoption-record"><span className="constitution-kicker">VERSION REGISTER</span><h3>Version 1.0</h3><p>The Constitution of Iwo Youth Community of Nigeria (IYCON), Version 1.0, is recorded as adopted on 15 December 2026 by the General Assembly. This entry is the digital publication record; signed minutes and individual officeholder signatures should be attached to the institutional archive when available.</p><div className="adoption-fields"><span>Adoption date <b>15 December 2026</b></span><span>Approving authority <b>General Assembly</b></span><span>Approval status <b>Adopted · Version 1.0</b></span><span>Digital register reference <b>IYCON/GA/CON/2026/12/15</b></span><span>Venue <b>Not stated in the record supplied</b></span><span>Signatories <b>To be entered from signed minutes</b></span></div></div><div className="governance-doc-grid" style={{marginTop:14}}>{[["Amendments","Approved amendments must be formally submitted, considered and recorded with their effective dates."],["Revision history","Each published version should retain its version number, approval record and change history."]].map(([t,d])=><article className="governance-doc" key={t}><h3>{t}</h3><p>{d}</p></article>)}</div></>}
  <footer className="constitution-footer">IWO YOUTH COMMUNITY OF NIGERIA · ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</footer>
 </div>
}
