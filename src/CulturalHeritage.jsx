import { useMemo, useState } from "react";
import "./CulturalHeritage.css";

const people = [
  {name:"Odùduwà",role:"Founding figure in Yoruba origin traditions",kind:"Ancestral figure",image:"https://commons.wikimedia.org/wiki/Special:FilePath/Statue_of_Oduduwa,_Ile-Ife.jpg",source:"https://commons.wikimedia.org/wiki/File:Statue_of_Oduduwa,_Ile-Ife.jpg",credit:"NDRYMES · Wikimedia Commons · CC BY-SA 4.0",text:"A central figure in Yoruba origin traditions and the sacred kingship of Ilé-Ifẹ̀. Accounts differ: Odùduwà is described in different traditions as a founding ancestor, divine king or deity. The gallery presents a photograph of a statue, not a verified historical portrait."},
  {name:"Queen Mọ́remí Àjàṣorò",role:"Legendary heroine of Ilé-Ifẹ̀",kind:"Courage & sacrifice",image:"https://commons.wikimedia.org/wiki/Special:FilePath/Moremi_Ajasoro_statue,_Ile_ife.jpg",source:"https://commons.wikimedia.org/wiki/File:Moremi_Ajasoro_statue,_Ile_ife.jpg",credit:"Eukoha · Wikimedia Commons · CC BY-SA 4.0",text:"Remembered in Yoruba oral tradition for courage and sacrifice in the defence of Ifẹ̀. Details belong to a celebrated tradition and should not be confused with fully documented modern biography."},
  {name:"Chief Funmilayo Ransome-Kuti",role:"Educator, organiser and women's rights campaigner",kind:"Civic leadership",image:"https://commons.wikimedia.org/wiki/Special:FilePath/Funmilayo_Ransome-Kuti_(Women_Activist).jpg",source:"https://commons.wikimedia.org/wiki/Category:Funmilayo_Ransome-Kuti",credit:"Wikimedia Commons · see file page for author and licence",text:"A leading Nigerian educator and campaigner who organised women in Abeokuta and challenged colonial taxation and political exclusion. Her work remains an important chapter in Nigerian civic history."},
  {name:"Chief Obafemi Awolowo",role:"Political leader and public thinker",kind:"Public leadership",image:"https://commons.wikimedia.org/wiki/Special:FilePath/Portrait_of_Chief_Obafemi_Awolowo.png",source:"https://commons.wikimedia.org/wiki/File:Portrait_of_Chief_Obafemi_Awolowo.png",credit:"Southern Nigerian Defender, 1958 · Wikimedia Commons · Public domain",text:"A prominent Yoruba and Nigerian political leader associated with federalism, education and public policy. His legacy is influential and also open to historical debate."},
  {name:"Professor Wole Soyinka",role:"Writer, playwright and Nobel laureate",kind:"Literature & ideas",image:"https://commons.wikimedia.org/wiki/Special:FilePath/A_portrait_of_Wole_Soyinka.jpg",source:"https://commons.wikimedia.org/wiki/File:A_portrait_of_Wole_Soyinka.jpg",credit:"AndeyWiki · Wikimedia Commons · CC0 · artwork, not a photograph",text:"The first African awarded the Nobel Prize in Literature. His writing, theatre and public commentary have shaped modern African letters. The displayed image is an artwork, not a documentary portrait."}
];

const heritageTopics = [
  {icon:"⌂",title:"Ilé-Ifẹ̀ and Yoruba origins",text:"Ilé-Ifẹ̀ holds a central place in Yoruba origin traditions and sacred kingship. Archaeology documents an important urban and artistic centre flourishing especially between the 12th and 15th centuries. Oral traditions and archaeological evidence are presented side by side, not treated as identical kinds of evidence."},
  {icon:"♛",title:"Kingdoms and political systems",text:"Yoruba history includes multiple kingdoms and city-states, including Ọ̀yọ́, Ifẹ̀, Ìjẹ̀bú, Ẹ̀gbá, Ẹ̀kìtì, Ọ̀wọ̀ and others. Their institutions, alliances, trade, diplomacy and conflicts shaped a diverse political landscape—not one single centralised empire."},
  {icon:"◈",title:"Iwo: our local heritage",text:"Iwo's identity is carried through its people, royal and community institutions, family histories, markets, crafts, language, festivals and living traditions. This section will grow with properly attributed local records and community-approved oral histories."},
  {icon:"♬",title:"Language, poetry and oral memory",text:"Yorùbá is a tonal language rich in proverbs, praise poetry (oríkì), chants, folktales, praise names and oral histories. Spelling and tone marks matter: contributors should preserve original wording and identify translations."},
  {icon:"✺",title:"Art, craft and architecture",text:"Ife terracotta and copper-alloy works, carved wood, beadwork, textiles, pottery, metalwork, drums and palace architecture reveal sophisticated artistic traditions and specialised knowledge."},
  {icon:"◉",title:"Festivals and living traditions",text:"Olọ́jọ́ in Ifẹ̀, Ọ̀ṣun-Òṣogbo, Ẹ̀yọ̀ in Lagos, Ẹ̀gúngún and many town-specific festivals express different histories and community identities. Dates, practices and meanings vary by place and tradition."},
  {icon:"♨",title:"Food, dress and everyday life",text:"Amàlà, ẹ̀bà, àkàrà, ọ̀bẹ̀ ẹ̀gúsí, ọ̀bẹ̀ ẹ̀fọ́, ìyán, adìrẹ, aṣọ òkè, gele and locally made crafts are part of a diverse living culture. Regional and family practices differ."},
  {icon:"◎",title:"Music, dance and performance",text:"Dùndún and bàtá drumming, talking-drum poetry, fújì, jùjú, apàlà, highlife and contemporary sounds show how Yoruba creativity continues to evolve across generations and the diaspora."}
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
  {id:"oduduwa",title:"Oduduwa National Anthem",subtitle:"A tribute to Oodua identity, unity and progress",lyrics:`ISE WA FUN'LE WA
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

const sources = [
  {name:"The Metropolitan Museum of Art — Ife (from ca. 6th Century)",url:"https://www.metmuseum.org/essays/ife-from-ca-6th-century",note:"Ife archaeology, art and cultural significance."},
  {name:"Oxford Research Encyclopedia — Precolonial Yoruba States",url:"https://academic.oup.com/edited-volume/61663/chapter-abstract/553412015",note:"Political history and Yoruba state systems."},
  {name:"National Library of Nigeria — Sources of Yoruba History",url:"https://nigeriareposit.nln.gov.ng/items/37fe79d3-1774-4e8f-9180-4ef0154a042b",note:"Oral traditions, archaeology, art, language and historical methods."},
  {name:"Wikimedia Commons — Yoruba culture",url:"https://commons.wikimedia.org/wiki/Category:Yoruba_culture",note:"Community-contributed images; each file has its own licence."},
  {name:"UNESCO World Heritage Centre — Osun-Osogbo Sacred Grove",url:"https://whc.unesco.org/en/list/1118/",note:"World Heritage context for a major Yoruba cultural landscape."}
];

export default function CulturalHeritage({ onBack }) {
  const [selected, setSelected] = useState("iwo");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All");
  const active = collections.find((item) => item.id === selected) || collections[0];
  const kinds = ["All", ...new Set(people.map(person => person.kind))];
  const filteredPeople = useMemo(() => people.filter(person =>
    (kind === "All" || person.kind === kind) &&
    (person.name + " " + person.role + " " + person.text).toLowerCase().includes(query.toLowerCase())
  ), [kind, query]);

  return <section className="heritage-centre">
    <div className="heritage-centre-top">
      <button className="heritage-back" onClick={onBack}>← Back to dashboard</button>
      <span className="heritage-centre-kicker">IWO YOUTH COMMUNITY OF NIGERIA · CULTURAL ARCHIVE</span>
      <h1>Our Heritage. Our Identity. Our Legacy.</h1>
      <p>Discover Iwo, Yoruba history, the people who shaped our story, and the traditions we carry forward.</p>
      <div className="heritage-hero-tags"><span>ÌWÒ</span><span>YORÙBÁ</span><span>HISTORY</span><span>ART & CULTURE</span></div>
    </div>

    <div className="heritage-feature-grid">
      <article className="heritage-feature-main">
        <img src={people[0].image} alt="Statue representing Oduduwa in Ile-Ife" />
        <div className="heritage-feature-overlay"><span>ANCESTRAL TRADITIONS</span><h2>Odùduwà and the story of Ilé-Ifẹ̀</h2><p>A foundational figure in Yoruba origin traditions. The image is a statue, not a verified portrait.</p><a href={people[0].source} target="_blank" rel="noreferrer">Image details & licence ↗</a></div>
      </article>
      <article className="heritage-feature-side"><span className="heritage-side-mark">IYCON</span><span className="heritage-centre-kicker">A LIVING ARCHIVE</span><h2>Remember where we come from. Build what comes next.</h2><p>Our culture is not only the past. It lives in our language, values, creativity, institutions and everyday community life.</p><div className="heritage-stats"><div><b>01</b><small>Our roots</small></div><div><b>02</b><small>Our people</small></div><div><b>03</b><small>Our future</small></div></div></article>
    </div>

    <section className="heritage-section">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">PEOPLE & LEGACIES</span><h2>Yoruba visionaries and heritage figures</h2><p>Historical leaders, cultural icons and figures remembered in oral tradition.</p></div></div>
      <div className="heritage-filters"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search people and stories…" aria-label="Search heritage figures"/><select value={kind} onChange={event => setKind(event.target.value)} aria-label="Filter heritage figures">{kinds.map(value => <option key={value}>{value}</option>)}</select></div>
      <div className="heritage-people-grid">{filteredPeople.map(person => <article className="heritage-person-card" key={person.name}><a className="heritage-person-image" href={person.source} target="_blank" rel="noreferrer"><img src={person.image} alt={person.name} loading="lazy"/><span>VIEW IMAGE SOURCE ↗</span></a><div className="heritage-person-copy"><small>{person.kind}</small><h3>{person.name}</h3><b>{person.role}</b><p>{person.text}</p><a href={person.source} target="_blank" rel="noreferrer">Image credit & licence ↗</a></div></article>)}</div>
      <p className="heritage-image-note">Image integrity: Odùduwà and Mọ́remí are represented by monuments/statues. Wole Soyinka is shown as an artwork. These are not presented as authenticated portraits. Each image links to its source and licence information.</p>
    </section>

    <section className="heritage-section">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">EXPLORE THE CULTURE</span><h2>Explore Yoruba heritage</h2><p>A broad introduction to the history, institutions and living culture of Yorubaland.</p></div></div>
      <div className="heritage-topic-grid">{heritageTopics.map(topic => <article className="heritage-topic-card" key={topic.title}><span>{topic.icon}</span><h3>{topic.title}</h3><p>{topic.text}</p></article>)}</div>
    </section>

    <section className="heritage-section heritage-song-section">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">SONGS, PLEDGES & SHARED MEMORY</span><h2>Our cultural collection</h2><p>Preserving the supplied Iwo and Oodua texts without silently rewriting them.</p></div></div>
      <div className="heritage-tabs" role="tablist" aria-label="Cultural collections">{collections.map(item => <button key={item.id} role="tab" aria-selected={selected === item.id} className={selected === item.id ? "heritage-tab active" : "heritage-tab"} onClick={() => setSelected(item.id)}>{item.title}</button>)}</div>
      <article className="heritage-lyric-card"><div className="heritage-lyric-heading"><div><span className="heritage-centre-kicker">CULTURAL COLLECTION</span><h2>{active.title}</h2><p>{active.subtitle}</p></div><span className="heritage-seal">I</span></div><div className="heritage-lyric-body"><pre>{active.lyrics}</pre></div><div className="heritage-audio-notice"><span className="heritage-audio-icon">♫</span><div><strong>Official audio recording</strong><p>The recording will be published after it has been uploaded and approved by the authorised IYCON team.</p></div><span className="heritage-pending">Awaiting audio</span></div></article>
    </section>

    <section className="heritage-section">
      <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">RESEARCH & REFERENCES</span><h2>Learn from trusted sources</h2><p>Historical accounts are cross-checked. Oral traditions are identified as traditions, not presented as uncontested fact.</p></div></div>
      <div className="heritage-sources">{sources.map(source => <a key={source.name} href={source.url} target="_blank" rel="noreferrer"><span>↗</span><div><b>{source.name}</b><small>{source.note}</small></div></a>)}</div>
    </section>
    <footer className="heritage-centre-note"><strong>Respect, accuracy and community stewardship</strong><p>This is an educational cultural archive, not a declaration that all Yoruba communities share identical customs or origin accounts. IYCON can expand it with reviewed local histories, elders’ oral testimonies, approved recordings and properly licensed photographs. Corrections and additional sources should be reviewed before publication.</p></footer>
  </section>;
}
