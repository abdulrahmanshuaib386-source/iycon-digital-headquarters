import { useMemo, useState } from "react";

const people = [
  {
    name: "Adekola Telu",
    role: "Founder figure in Iwo's origin tradition",
    category: "Founding tradition",
    status: "Oral and historical tradition",
    image: "",
    summary: "Iwo's founding tradition identifies Adekola Telu as the prince who initiated the earliest settlement. The Osun State profile and the UN-Habitat Iwo Planning Area report both recount a 14th-century migration tradition linking him to Luwo Gbagida of Ile-Ife. This is presented as a tradition recorded by sources, not as an independently settled fact."
  },
  {
    name: "Oba Momodu (Muhammad) Lamuye",
    role: "19th-century Oluwo of Iwo",
    category: "Traditional leadership",
    status: "Academic historical account",
    image: "",
    summary: "A thesis on the history of Sharia in Oyo and Osun describes Momodu Lamuye as a devout Muslim who became Oluwo in 1858 and influenced religious and legal practice in Iwo. His reign is an important part of the town's 19th-century history."
  },
  {
    name: "Oba Ashiru Olatubosun Tadese (Ariwajoye I)",
    role: "Oluwo of Iwo, 1992–2013",
    category: "Traditional leadership",
    status: "Contemporary historical reporting",
    image: "",
    summary: "Oba Tadese became Oluwo in 1992 after serving as Chairman of Iwo Local Government from 1979 to 1982. Reports on his reign note the establishment of Bowen University in Iwo and the development of the local television service during this period."
  },
  {
    name: "Dr. Atanda",
    role: "Agricultural scientist and educationist from Iwo",
    category: "Science and education",
    status: "Contemporary obituary reporting",
    image: "",
    summary: "A Nigerian News Agency obituary describes Dr. Atanda as an Iwo-born agricultural scientist, former senior public-sector agriculture official and consultant to the Food and Agriculture Organization. The full name and detailed dates should be confirmed against the original obituary before a portrait or extended biography is added."
  },
  {
    name: "Prof. Lai Olurode",
    role: "Academic and community development advocate",
    category: "Academia and civic leadership",
    status: "Contemporary reporting — biographical details to expand",
    image: "",
    summary: "Punch reporting identifies Prof. Lai Olurode among Iwo's recognised indigenes and highlights his contribution to community development. A fuller profile and verified portrait are pending additional primary or institutional sources."
  },
  {
    name: "Prof. Kudirat Bakare",
    role: "Academic recognised among Iwo indigenes",
    category: "Academia and civic leadership",
    status: "Contemporary reporting — biographical details to expand",
    image: "",
    summary: "A Punch report on an Iwo school honouring notable indigenes includes Prof. Kudirat Bakare among the recognised personalities. This archive will add a fuller biography only when reliable institutional details are available."
  }
];

const history = [
  {
    period: "Origins and founding traditions",
    title: "The story of Adekola Telu",
    text: "One widely published account says Iwo's earliest settlement was initiated by Adekola Telu, a prince associated with Ile-Ife and Luwo Gbagida. The Osun State Government and UN-Habitat both record this account. The archive treats it as an important Iwo origin tradition and keeps room for other oral accounts and future community research."
  },
  {
    period: "19th century",
    title: "A changing Yoruba city",
    text: "Academic research describes Iwo as a place shaped by migration, refugee integration, intergroup relations and changing political authority during the nineteenth century. Iwo's history should therefore be understood through its people, compounds, institutions and relationships with neighbouring communities."
  },
  {
    period: "Religion and education",
    title: "A town shaped by learning and faith",
    text: "The UN-Habitat planning report records the growth of Islam and Christianity in Iwo, including the role of missionary schools. The Osun State profile documents the historic Baptist educational presence and the development of institutions including Bowen University."
  },
  {
    period: "Modern Iwo",
    title: "Institutions, enterprise and community leadership",
    text: "Iwo's modern story includes its traditional institution, markets, schools, universities, public institutions, professional associations and the work of indigenes at home and in the diaspora. This timeline will expand as verifiable records and community archives are collected."
  }
];

const places = [
  { title: "Oluwo Palace", type: "Traditional institution", detail: "The palace is the seat of the Oluwo and a central institution in Iwo's traditional and civic life.", source: "https://unhabitat.org/sites/default/files/2020/09/abridged_report_state_of_osun_structure_plans_project.pdf#page=64" },
  { title: "Odo-Ori Market", type: "Commerce and community", detail: "Identified by the Osun State Government as a major market attracting traders from within and outside the state.", source: "https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/" },
  { title: "Bowen University", type: "Education", detail: "A major educational institution located in Iwo, on the historic site of the former Baptist College.", source: "https://www.osunstate.gov.ng/iwo/" },
  { title: "Sharia College of Nigeria", type: "Education and legal history", detail: "Listed among Iwo's important landmarks in the Osun State Government's Iwo fact file.", source: "https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/" },
  { title: "Iwo railway corridor", type: "Transport and commerce", detail: "The Osun State fact file notes the railway route from Ibadan passing through Iwo and its historical economic importance.", source: "https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/" }
];

const sources = [
  { name: "Osun State Government — Iwo profile", url: "https://www.osunstate.gov.ng/iwo/", note: "Official state profile, origin account, education and local context." },
  { name: "UN-Habitat — Iwo Planning Area report", url: "https://unhabitat.org/sites/default/files/2020/09/iwo_print_final.pdf#page=31", note: "Planning report with a section on Iwo's history and development." },
  { name: "Osun State Government — Osun Fact File: Iwo", url: "https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/", note: "Iwo's markets, landmarks, economic and traditional institutions." },
  { name: "Akanmu G. Adebayo — Iwo: A reevaluation of refugee integration", url: "https://doi.org/10.4000/afriques.2797", note: "Academic study of nineteenth-century Iwo, migration and intergroup relations." },
  { name: "The Institution of Sharia in Oyo and Osun States, Nigeria", url: "https://www.sharia-in-africa.net/media/publications/the-institution-of-sharia-in-oyo-and-osun-states-nigeria/makinde-thesis.pdf#page=89", note: "Research account of Oba Momodu (Muhammad) Lamuye and Iwo in the nineteenth century." },
  { name: "The Nation — Oba Ashiru Olatubosun Tadese", url: "https://thenationonlineng.net/osun-monarch-oluwo-dies-at-80/", note: "Contemporary report on the late Oluwo's life and reign." },
  { name: "Nigerian News Agency — Former VC, others mourn renowned agricultural scientist", url: "https://nannews.ng/former-vc-other-osun-indigenes-mourn-renowned-agricultural-scientist/", note: "Obituary reporting on an Iwo-born agricultural scientist; verify full identity before expanding profile." },
  { name: "Punch — Iwo indigenes honoured by The Wings School", url: "https://punchng.com/oluwo-calls-for-unity-as-school-honours-iwo-indigenes/", note: "Contemporary reporting naming recognised Iwo indigenes." },
  { name: "Punch — Iwo's Distinguished Role Model Awards", url: "https://punchng.com/my-reign-has-transformed-iwos-fortune-oluwo/", note: "Contemporary reporting on academics and community development awardees." },
  { name: "Indiana University catalogue — Odidere: The History of Iwo", url: "https://iucat.iu.edu/iub/7028792", note: "Bibliographic record for Felix O. Lowen's book on Iwo, its monarch and people." }
];

const collections = [
  {id:"iwo",title:"Iwo Anthem",subtitle:"A celebration of Iwo, its people and its heritage",lyrics:`Iwo o olodo oba
Ni’le odidere o
Okan saa niwa e gba o
Ire Iwo la n fe o
Ire Iwo la n fe o
Ewa omo Iwo o
Ewa ara ore wa
E je ka gbe’wo goke
Ire Iwo la n fe o
Ire Iwo la n fe o
N’ile ni loko lodo
Gbogbo aye ewa o
E je ka gbe’wo goke
Ire Iwo la n fe o
Ire Iwo la n fe o`},
  {id:"pledge",title:"Iwo Pledge (Ileri)",subtitle:"A pledge of commitment to Iwo",lyrics:`Mo se ileri fun Iwo Olodo Oba,
N’ile Odidere eye ire,
Pe lagbara Olodumare,
Iwo ko ni i t’oju mi baje,
Gbogbo ohun ti mo ba nilaye,
t’ile Odidere niwon nse,
emi ko je gbagbe Iwo Olodo oba,
ki Olorun ko ranmi lowo

Amin!`},
  {id:"oduduwa",title:"Oduduwa National Anthem",subtitle:"The Oodua text supplied for the collection",lyrics:`ISE WA FUN'LE WA
FUN ILE IBI WA
KA GBEGA (3x)
F'AYE RII

IGBAGBO WA NIPE
B'ATI BERU
LA B'OMO
KA S'ISE (3x)
KA J'OLA

ISOKAN
AT'OMINIRA
NI K'EJE
K'AMA LEPA
ITESIWAJU
F'OPO IRE
AT'OUN TO DARA

OMO OODUA DIDE
BOSI IPO ETO RE
IWO NI IMOLE
OGO ADULAWO`}
];

export default function CulturalHeritage({ onBack }) {
  const [selected, setSelected] = useState("iwo");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const active = collections.find(item => item.id === selected) || collections[0];
  const categories = ["All", ...new Set(people.map(person => person.category))];
  const filteredPeople = useMemo(() => people.filter(person =>
    (category === "All" || person.category === category) &&
    (person.name + " " + person.role + " " + person.summary).toLowerCase().includes(query.toLowerCase())
  ), [category, query]);

  const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return <section className="heritage-centre">
    <div className="heritage-centre-top">
      <button className="heritage-back" onClick={onBack}>← Back to dashboard</button>
      <span className="heritage-centre-kicker">IYCON · IWO HISTORY & CULTURAL ARCHIVE</span>
      <h1>Iwo: Our History. Our Visionaries. Our Legacy.</h1>
      <p>A growing archive dedicated to Iwo town, its people, traditional institutions, landmarks, ideas and the generations shaping its future.</p>
      <nav className="heritage-jump-nav" aria-label="Explore Iwo heritage">{[["Iwo History","iwo-history"],["Visionaries","iwo-visionaries"],["Landmarks","iwo-landmarks"],["Songs & Pledges","iwo-songs"],["Sources","iwo-sources"]].map(([label,id])=><button type="button" key={id} onClick={()=>jumpTo(id)}>{label}<span>↘</span></button>)}</nav>
    </div>

    <div className="heritage-feature-grid">
      <article className="heritage-feature-main heritage-iwo-feature">
        <img src="/images/iwo-palace.svg" alt="Illustrative artwork inspired by the Oluwo Palace in Iwo" />
        <div className="heritage-feature-overlay"><span>THE ROYAL INSTITUTION OF IWO</span><h2>The Oluwo Palace</h2><p>A central institution in Iwo's history, traditional leadership and community identity.</p><a href="https://unhabitat.org/sites/default/files/2020/09/abridged_report_state_of_osun_structure_plans_project.pdf#page=64" target="_blank" rel="noreferrer">View documented palace reference ↗</a></div>
      </article>
      <article className="heritage-feature-side"><span className="heritage-side-mark">ÌWÒ</span><span className="heritage-centre-kicker">A HOME FOR OUR MEMORY</span><h2>Our story deserves to be documented by us — and checked with care.</h2><p>We preserve Iwo's heritage through credible records, attributed oral histories, verified biographies and photographs of our own town and people.</p><div className="heritage-stats"><div><b>01</b><small>Our history</small></div><div><b>02</b><small>Our visionaries</small></div><div><b>03</b><small>Our future</small></div></div></article>
    </div>

    <section className="heritage-section" id="iwo-history">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">THE STORY OF OUR TOWN</span><h2>Iwo through the generations</h2><p>Historical accounts and traditions are identified separately. Where accounts differ, the archive will preserve that distinction.</p></div></div>
      <div className="heritage-topic-grid heritage-history-grid">{history.map((item,index)=><article className="heritage-topic-card" key={item.title}><span>{String(index+1).padStart(2,"0")}</span><small>{item.period}</small><h3>{item.title}</h3><p>{item.text}</p></article>)}</div>
    </section>

    <section className="heritage-section" id="iwo-visionaries">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">PEOPLE WHO SHAPED IWO</span><h2>Iwo visionaries and notable people</h2><p>Profiles are included because sources connect them to Iwo. Portraits are not fabricated; verified photographs will be added with proper credits.</p></div></div>
      <div className="heritage-filters"><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search Iwo people and biographies…" aria-label="Search Iwo people"/><select value={category} onChange={event=>setCategory(event.target.value)} aria-label="Filter Iwo people">{categories.map(value=><option key={value}>{value}</option>)}</select></div>
      <div className="heritage-people-grid">{filteredPeople.map(person=><article className="heritage-person-card" key={person.name}><div className="heritage-person-image heritage-portrait-pending" role="img" aria-label={`Decorative Iwo archive emblem for ${person.name}`}><span className="heritage-portrait-mark">ÌWÒ</span></div><div className="heritage-person-copy"><small>{person.category}</small><h3>{person.name}</h3><b>{person.role}</b><p>{person.summary}</p><em>{person.status}</em></div></article>)}</div>
      <p className="heritage-image-note">No generic Yoruba personalities are presented as Iwo indigenes. Portraits will only be published after the person, Iwo connection, image source and reuse permission or licence have been checked.</p>
    </section>

    <section className="heritage-section" id="iwo-landmarks">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">PLACES & INSTITUTIONS</span><h2>Landmarks of Iwo</h2><p>Places that help tell the story of Iwo's traditional authority, learning, commerce and public life.</p></div></div>
      <div className="heritage-topic-grid">{places.map(place=><article className="heritage-topic-card" key={place.title}><span>⌖</span><small>{place.type}</small><h3>{place.title}</h3><p>{place.detail}</p><a href={place.source} target="_blank" rel="noreferrer">Source ↗</a></article>)}</div>
    </section>

    <section className="heritage-section heritage-song-section" id="iwo-songs">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">OUR SHARED MEMORY</span><h2>Iwo songs and pledges</h2><p>The Iwo Anthem and Iwo Pledge supplied for this archive are preserved as provided.</p></div></div>
      <div className="heritage-tabs" role="tablist" aria-label="Cultural collections">{collections.map(item=><button key={item.id} role="tab" aria-selected={selected===item.id} className={selected===item.id?"heritage-tab active":"heritage-tab"} onClick={()=>setSelected(item.id)}>{item.title}</button>)}</div>
      <article className="heritage-lyric-card"><div className="heritage-lyric-heading"><div><span className="heritage-centre-kicker">CULTURAL COLLECTION</span><h2>{active.title}</h2><p>{active.subtitle}</p></div><span className="heritage-seal">I</span></div><div className="heritage-lyric-body"><pre>{active.lyrics}</pre></div><div className="heritage-audio-notice"><span className="heritage-audio-icon">♫</span><div><strong>Official audio recording</strong><p>Audio will be published after an authorised recording is uploaded and approved by the IYCON team.</p></div><span className="heritage-pending">Awaiting audio</span></div></article>
    </section>

    <section className="heritage-section" id="iwo-sources">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">RESEARCH & REFERENCES</span><h2>Sources behind the archive</h2><p>Start with government, academic, institutional and reputable news sources. Oral history is labelled as oral history.</p></div></div>
      <div className="heritage-sources">{sources.map(source=><a key={source.name} href={source.url} target="_blank" rel="noreferrer"><span>↗</span><div><b>{source.name}</b><small>{source.note}</small></div></a>)}</div>
    </section>
    <footer className="heritage-centre-note"><strong>Our memory. Our responsibility.</strong><p>This centre is specifically about Iwo town and Iwoland. It is not a general Yoruba gallery and it is not an Ile-Ife history page. The archive distinguishes Iwo town, Iwo Local Government and the wider Iwoland area where relevant. New biographies, oral testimonies and photographs should be reviewed, attributed and verified before publication.</p></footer>
  </section>;
}
