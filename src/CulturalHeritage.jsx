import { useEffect, useMemo, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";


const iwoImageArchive = [
 {title:"Oluwo's Palace, Iwo",category:"Royal institution · Historical archive",file:"King%27s_palace_in_Iwo.jpg",credit:"The National Archives UK · Africa Through a Lens",note:"Archival photograph identified by the Commons record as Oluwo's Palace at Iwo.",source:"https://commons.wikimedia.org/wiki/File:King%27s_palace_in_Iwo.jpg"},
 {title:"Oluwo of Iwo and his wives",category:"Royal history · Historical archive",file:"King_of_Iwo.jpg",credit:"The National Archives UK · Africa Through a Lens",note:"Historical image catalogued as the King of Iwo and his wives; not a current portrait.",source:"https://commons.wikimedia.org/wiki/File:King_of_Iwo.jpg"},
 {title:"Old bridge along Gbongan–Iwo Road",category:"Infrastructure · Transport",file:"Old_bridge_of_River_Osun_along_Gbongan_-_Iwo_Road,_Osun_State.jpg",credit:"Wikimedia Commons contributor",note:"A bridge photograph associated with the Gbongan–Iwo road corridor.",source:"https://commons.wikimedia.org/wiki/Category:Iwo,_Osun"},
 {title:"Nature in Iwo, Osun State",category:"Environment · Iwoland",file:"Nature_in_Iwo_Osun_state.jpg",credit:"Wikimedia Commons contributor",note:"Landscape photograph listed in the Iwo, Osun Commons collection.",source:"https://commons.wikimedia.org/wiki/Category:Iwo,_Osun"},
 {title:"Òkò Ẹgẹ, Iwo",category:"Local landmark · Iwo",file:"%C3%92k%C3%B2_%E1%BA%B8%E1%BA%B9_Ni_%C3%ACl%C3%BA_%C3%8Dw%C3%B3.jpg",credit:"Wikimedia Commons contributor",note:"A named local place photograph listed in the Iwo collection.",source:"https://commons.wikimedia.org/wiki/Category:Iwo,_Osun"},
 {title:"Sheikh Ahmad Adedimeji Aroworeki",category:"Religious leadership · Visionaries",file:"Sheikh_Ahmad_Adedimeji_Aroworeki.webp",credit:"Wikimedia Commons contributor",note:"Portrait file listed in the Iwo collection; biographical details require verification.",source:"https://commons.wikimedia.org/wiki/Category:Iwo,_Osun"}
];
function IwoImageCollection({limit=6}) {
 return <div className="heritage-image-collection">{iwoImageArchive.slice(0,limit).map(item=><article className="heritage-archive-image" key={item.file}><a href={item.source} target="_blank" rel="noreferrer" className="heritage-archive-photo-link"><img src={"https://commons.wikimedia.org/wiki/Special:FilePath/"+item.file} alt={item.title} loading="lazy"/></a><div><small>{item.category}</small><h3>{item.title}</h3><p>{item.note}</p><a className="heritage-image-credit" href={item.source} target="_blank" rel="noreferrer">Source & image credit: {item.credit} ↗</a></div></article>)}</div>;
}

function IwoInfrastructureCollection() {
 const items=iwoImageArchive.filter(item=>item.category.includes("Infrastructure")||item.category.includes("Environment")||item.category.includes("Local landmark"));
 return <div className="heritage-image-collection">{items.map(item=><article className="heritage-archive-image" key={item.file}><a href={item.source} target="_blank" rel="noreferrer" className="heritage-archive-photo-link"><img src={"https://commons.wikimedia.org/wiki/Special:FilePath/"+item.file} alt={item.title} loading="lazy"/></a><div><small>{item.category}</small><h3>{item.title}</h3><p>{item.note}</p><a className="heritage-image-credit" href={item.source} target="_blank" rel="noreferrer">Source & image credit: {item.credit} ↗</a></div></article>)}</div>;
}

const pages = [
  ["overview","Heritage Home"],["history","History of Iwo"],["wars","Wars & Migration"],
  ["visionaries","Iwo Visionaries"],["royal","Royal Institution"],["landmarks","Landmarks & Institutions"],
  ["gallery","Iwo in Pictures"],["development","Iwo Today & Development"],["songs","Songs & Pledges"],["sources","Research Sources"]
];

const people = [
 {name:"Adekola Telu",role:"Founder figure in Iwo's origin traditions",category:"Founding tradition",image:"",summary:"Iwo's widely recorded origin tradition connects Adekola Telu with migration from Ile-Ife and the early settlement story. Some historical accounts, however, distinguish Telu's early movements from the later establishment of the present Iwo settlement. The archive records the tradition without presenting every detail as settled fact."},
 {name:"Olumade Pariu / Parin",role:"Figure in alternative settlement accounts",category:"Founding tradition",image:"",summary:"Some accounts identify Olumade Pariu, a descendant in the Adekola Telu lineage, as the figure associated with the eventual establishment of Iwo at its present location. The relationship between this account and the better-known Adekola Telu narrative requires careful comparison of oral traditions and written sources."},
 {name:"Oba Momodu (Muhammad) Lamuye",role:"Nineteenth-century Oluwo of Iwo",category:"Traditional leadership",image:"",summary:"Historical research identifies Momodu Lamuye as a significant nineteenth-century Oluwo. Accounts of his reign connect him with the growth of Islam and the development of religious and legal institutions in Iwo."},
 {name:"Oba Ashiru Olatubosun Tadese (Ariwajoye I)",role:"Oluwo of Iwo, crowned 20 July 1992; reigned until 2013",category:"Traditional leadership",image:"",summary:"Born in Iwo in 1933 or 1936 according to differing published accounts, Oba Tadese first worked as a teacher before entering local government service. Published biographical accounts describe his service as a councillor, supervisory councillor for education, vice-chairman and later chairman of Iwo Local Government. He was crowned Oluwo on 20 July 1992 and reigned for about 21 years. His period is associated with the establishment of Bowen University in Iwo and the development of local markets and public facilities. He died in February 2013. The date of birth discrepancy is deliberately preserved pending confirmation from primary records."},
 {name:"Oba Abdul-Rasheed Adewale Akanbi (Telu I)",role:"Oluwo of Iwo",category:"Traditional leadership",image:"https://global.ariseplay.com/amg/www.thisdaylive.com/uploads/Abdulrasheed-Akanbi.png",summary:"Installed as Oluwo in 2015, Oba Abdul-Rasheed Adewale Akanbi is a central figure in Iwo's present traditional institution. Government and news reports document his installation, public engagements and development advocacy. Image: THISDAY, 2025."},
 {name:"Prof. Lai Olurode",role:"Academic and civic voice",category:"Academia and public service",image:"https://cdn.guardian.ng/wp-content/uploads/2016/03/PROF-Lai-Olurode-650x400.jpg",imageCredit:"The Guardian Nigeria (2016)",imageSource:"https://guardian.ng/saturday-magazine/cover/olurode-we-are-witnessing-gradual-reversal-of-gains-in-electoral-system/",summary:"A former National Commissioner of INEC and academic recognised in reporting on Iwo-born scholars and community role models. His public service and advocacy are part of the contemporary story of Iwo's professional community."},
 {name:"Prof. Abdulrafiu Adebayo",role:"Pioneer Provost, Federal College of Education, Iwo",category:"Academia and public service",image:"",summary:"Prof. Abdulrafiu Adebayo led the pioneer management of the Federal College of Education, Iwo, following the appointment of the college's principal officers in March 2021. The institution initially operated from The Wings Schools before moving towards its permanent campus. In a March 2026 report on his send-off, he reflected on building the new institution, teamwork and the early challenges of establishing the college. The available report includes him in a group photograph, not a verified individual portrait, so no individual photograph is assigned here."},
 {name:"Dr. Atanda",role:"Agricultural scientist and educationist",category:"Science and education",image:"",summary:"Nigerian News Agency obituary reporting describes an Iwo-born agricultural scientist who held senior public-sector agriculture roles and consulted for the Food and Agriculture Organization. The full name and detailed chronology should be checked against the original obituary before expanding this profile."}
];

const historyChapters = [
 {period:"Before the present town",title:"The roots of Iwo: memory, migration and settlement",body:"Iwo is a Yoruba town in present-day Osun State. Its origin is preserved through oral traditions, genealogies and later written accounts. One widely circulated tradition links the early Iwo people to a migration from Ile-Ife and names Prince Adekola Telu, associated in that tradition with Luwo Gbagida, as an important ancestral figure. The migration story is not a simple, universally agreed line of events: accounts differ over the route, the sequence of settlements and who established the town at its present location. The archive therefore treats the Adekola Telu narrative as an important tradition, not as a complete archaeological proof."},
 {period:"Early settlement traditions",title:"From earlier settlements to the town we know",body:"Accounts of Iwo's beginnings refer to a series of settlements before the community became established at its present location. Names such as Ogundigbaro, Erunmu and Igbo-Orita appear in published descriptions of the migration tradition. One version says flooding and the search for a secure place influenced movement between settlements. Another historical interpretation distinguishes Adekola Telu's early journey from the later movement associated with his descendants, including Olumade Pariu or Parin. These variations matter: Iwo's story should preserve the different accounts rather than force them into one unsupported version."},
 {period:"The name Iwo",title:"What does “Iwo” mean? The stories behind the name",body:"There is no single etymology that the available evidence establishes beyond dispute. One oral explanation connects the name with the expression “Ẹ wò ó” — “look at it” — in a story involving parrots and a sign associated with the place of settlement. Another explanation connects it with “A ó máa wò ó” — “we shall wait and see” — recalling uncertainty after earlier settlement experiences. These are recorded as oral explanations, not proven linguistic derivations. The town's praise names, including Iwo Olodo Oba, also preserve memories of place, water, royalty and identity. More local oral testimonies should be collected, attributed and compared before any one explanation is declared definitive."},
 {period:"Political and social growth",title:"A town shaped by its people and institutions",body:"As Iwo grew, authority, family compounds, chiefs, markets, religious communities and relationships with neighbouring settlements helped organise public life. The Oluwo and the palace became important symbols and institutions of traditional authority. Farming supported households and exchange, while markets connected producers, traders and surrounding communities. Iwo's development was not the work of one ruler or one generation; it was built through families, farmers, artisans, traders, religious leaders, teachers and public servants."},
 {period:"Nineteenth century",title:"The fall of Old Oyo and a changing Yorubaland",body:"The nineteenth century brought major upheaval across Yorubaland. The weakening and collapse of the Ọyọ Empire, political rivalry and repeated warfare displaced people and reshaped towns. Academic research specifically identifies Iwo as one of the Yoruba cities that received and integrated refugees from different parts of the disintegrating Old Oyo polity. This influx affected the city's population, social relationships, settlement pattern and political life. Iwo's history in this period is therefore also a history of refuge, adaptation, negotiation and the making of a diverse urban community."},
 {period:"Faith and learning",title:"Islam, Christianity and the growth of education",body:"Iwo's religious history includes the continuity of indigenous Yoruba religious traditions and the later growth of Islam and Christianity. Historical and planning accounts describe the spread of Islam and the arrival of Christian missionaries and mission schools. Religious institutions became part of the town's educational, social and civic landscape. Bowen University, located in Iwo on a site associated with the Baptist educational presence, is one of the institutions that connects the town's history with modern higher education."},
 {period:"Colonial and post-colonial change",title:"Administration, transport, commerce and modern public life",body:"Colonial administration and later Nigerian local and state institutions changed how Iwo was governed and connected to other towns. Roads, the railway corridor, markets, schools, health facilities and public offices shaped movement and opportunity. The Odo-Ori market and other commercial centres remain important to the economic life of Iwo and its hinterland. In the post-independence period, generations of Iwo people entered education, public service, business, science, law, politics and professional life at home and beyond."},
 {period:"Iwo in the twenty-first century",title:"A growing town with unfinished work",body:"Contemporary Iwo is a centre of education, trade, religion, traditional authority and community life. It has notable institutions and a growing urban footprint, but development challenges remain: dependable water supply, road quality and drainage, healthcare capacity, electricity, waste management, youth employment, housing and productive investment. A responsible history must show both achievements and unfinished work. The next chapter belongs to residents, institutions, businesses, public authorities and the Iwo diaspora working with transparent priorities and measurable outcomes."}
];

const places = [
 {title:"Oluwo Palace",type:"Traditional institution",detail:"The seat of the Oluwo and a central institution in Iwo's traditional and civic life.",source:"https://unhabitat.org/sites/default/files/2020/09/abridged_report_state_of_osun_structure_plans_project.pdf#page=64"},
 {title:"Odo-Ori Market",type:"Commerce",detail:"A major market serving Iwo and surrounding communities, linking traders, farmers and consumers.",source:"https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/"},
 {title:"Bowen University",type:"Higher education",detail:"A major university located in Iwo, connected to the town's long Baptist educational presence.",source:"https://www.osunstate.gov.ng/iwo/"},
 {title:"Federal College of Education, Iwo",type:"Teacher education",detail:"A key tertiary institution contributing to teacher education and the town's academic community.",source:"https://guardian.ng/news/oluwo-olurode-provost-urge-scholars-to-inspire-younger-ones/"},
 {title:"Sharia College of Nigeria",type:"Education and legal history",detail:"An institution identified in Osun State's Iwo fact file and part of the town's educational landscape.",source:"https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/"},
 {title:"Iwo railway corridor",type:"Transport history",detail:"The historic rail connection through Iwo is noted in state records as part of the town's transport and commercial history.",source:"https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/"},
 {title:"Iwo General Hospital",type:"Healthcare",detail:"A major public health facility whose rehabilitation and service capacity have featured in state development announcements.",source:"https://www.osunstate.gov.ng/2024/12/iwo-day-2024-governor-adeleke-rolls-out-development-agenda-for-iwo/"},
 {title:"Iwo Water Works",type:"Public utility",detail:"A critical water infrastructure asset. Government statements have described rehabilitation works; residents' access and continuity should be independently tracked.",source:"https://www.osunstate.gov.ng/2025/12/iwo-day-2025-iwo-agog-as-governor-adeleke-restated-commitment-to-total-transformation/"}
];

const projects = [
 {name:"Odo-Ori–Ojaoba–Post Office dual carriageway",sector:"Roads & transport",status:"Reported ongoing in February 2026",detail:"TheCable reported a 3.6 km dual carriageway project under assessment in February 2026. Confirm current completion and operational status locally.",source:"https://www.thecable.ng/osun-to-commence-work-on-osogbo-iwo-ibadan-road/"},
 {name:"Osogbo–Iwo–Ibadan federal road",sector:"Intercity roads",status:"Awarded in three sections (reported February 2026)",detail:"Osun's Director of Highways said the 55.6 km corridor had been split into three lots and awarded to contractors. Award is not the same as completion.",source:"https://www.thecable.ng/osun-to-commence-work-on-osogbo-iwo-ibadan-road/"},
 {name:"Adeeke Bridge reconstruction",sector:"Bridge & drainage",status:"Reported rebuilt by Osun State in December 2025",detail:"The state government reported that the collapsed bridge had been rebuilt. Community verification and post-completion condition should be recorded.",source:"https://www.osunstate.gov.ng/2025/12/iwo-day-2025-iwo-agog-as-governor-adeleke-restated-commitment-to-total-transformation/"},
 {name:"Iwo Water Works rehabilitation",sector:"Water",status:"Rehabilitation reported; operational outcome needs tracking",detail:"State announcements in 2024 and 2025 referred to equipment refurbishment and pipe replacement. This page does not assume continuous water supply has been achieved.",source:"https://www.osunstate.gov.ng/2024/12/iwo-day-2024-governor-adeleke-rolls-out-development-agenda-for-iwo/"},
 {name:"Iwo General Hospital upgrade",sector:"Healthcare",status:"Announced / approved in government statements",detail:"Government statements referred to rehabilitation and upgrading. The archive will update this entry only when implementation and service improvements are independently documented.",source:"https://www.osunstate.gov.ng/2025/12/iwo-day-2025-iwo-agog-as-governor-adeleke-restated-commitment-to-total-transformation/"},
 {name:"Township roads and rural access",sector:"Roads & communities",status:"Multiple projects reported; project-by-project verification required",detail:"State and media reports list several township and rural road interventions across Iwoland. Each road needs its own location, length, contractor, funding, date and verified delivery record.",source:"https://www.premiumtimesng.com/regional/ssouth-west/902620-osun-2026-what-iwo-residents-want-from-govt-as-state-holds-governorship-poll.html"},
 {name:"Boreholes across Iwoland",sector:"Water",status:"Government reported 30+ boreholes in December 2025",detail:"The number is a government-reported figure. Functionality, water quality, maintenance and equitable distribution should be checked at each site.",source:"https://www.osunstate.gov.ng/2025/12/iwo-day-2025-iwo-agog-as-governor-adeleke-restated-commitment-to-total-transformation/"}
];

const sources = [
 {name:"UN-Habitat — Iwo Planning Area: History and Development",url:"https://unhabitat.org/sites/default/files/2020/09/iwo_print_final.pdf#page=31",note:"Planning report covering Iwo's origin tradition, religion, population and land-use context."},
 {name:"Akanmu G. Adebayo — Iwo: A reevaluation of refugee integration",url:"https://doi.org/10.4000/afriques.2797",note:"Peer-reviewed study of nineteenth-century migration, refugee integration, intergroup relations and power in Iwo."},
 {name:"Iwo Oni Kurani, Ilu Aafa: Evolution, Growth and Expansion of Islam in Iwoland",url:"https://www.researchgate.net/publication/353403824_IWO_ONI_KURANI_ILU_AAFA_EVOLUTION_GROWTH_AND_EXPANSION_OF_ISLAM_IN_IWOLAND",note:"Published research containing alternative oral explanations of Iwo's name and settlement traditions; interpretations should be treated as traditions."},
 {name:"Osun State Government — Iwo profile",url:"https://www.osunstate.gov.ng/iwo/",note:"Official state profile of Iwo."},
 {name:"Osun State Government — Osun Fact File: Iwo",url:"https://www.osunstate.gov.ng/2017/01/osun-fact-file-iwo/",note:"Government record of landmarks, markets, transport and institutions."},
 {name:"Osun State Government — Iwo Day 2024 development agenda",url:"https://www.osunstate.gov.ng/2024/12/iwo-day-2024-governor-adeleke-rolls-out-development-agenda-for-iwo/",note:"Dated government announcement of roads, Adeeke Bridge, water works and hospital plans."},
 {name:"Osun State Government — Iwo Day 2025",url:"https://www.osunstate.gov.ng/2025/12/iwo-day-2025-iwo-agog-as-governor-adeleke-restated-commitment-to-total-transformation/",note:"Government-reported infrastructure updates and project claims, not independent completion certification."},
 {name:"TheCable — Osogbo–Iwo–Ibadan road",url:"https://www.thecable.ng/osun-to-commence-work-on-osogbo-iwo-ibadan-road/",note:"February 2026 reporting on the federal road contract lots and Iwo dual carriageway."},
 {name:"Premium Times — What Iwo residents want from government",url:"https://www.premiumtimesng.com/regional/ssouth-west/902620-osun-2026-what-iwo-residents-want-from-govt-as-state-holds-governorship-poll.html",note:"July 2026 reporting on residents' priorities and development expectations."},
 {name:"Nigerian News Agency — Agricultural scientist obituary",url:"https://nannews.ng/former-vc-other-osun-indigenes-mourn-renowned-agricultural-scientist/",note:"Contemporary obituary reporting about an Iwo-born agricultural scientist."},
 {name:"The Guardian — Scholars and role models from Iwo",url:"https://guardian.ng/news/oluwo-olurode-provost-urge-scholars-to-inspire-younger-ones/",note:"Reporting identifying public scholars and education leaders connected with Iwo."},
 {name:"Iwoland Hub — Biography of Oba Asiru Olatubosun Tadese",url:"https://iwolandhub.com.ng/brief-biography-oba-asiru-olatunbosun-tadese-ariwajoye/",note:"Detailed local biography compiled with assistance from family contributors and the book Odidere (2006). The page gives 1936 as his birth year; other reporting gives 1933, so the discrepancy is retained."},
 {name:"The Nation — Oba Ashiru Tadese dies",url:"https://thenationonlineng.net/osun-monarch-oluwo-dies-at-80/amp/?noamp=mobile",note:"Contemporary 2013 report corroborating his death, 1992 accession and 21-year reign."},
 {name:"Premium Times — Pioneer Provost Abdulrafiu Adebayo",url:"https://www.premiumtimesng.com/regional/ssouth-west/862044-iwo-school-hosts-send-off-for-federal-college-of-educations-pioneer-provost-abdulrafiu-adebayo.html",note:"March 2026 report on the pioneer Provost's four-year tenure and the early establishment of FCE Iwo. The accompanying photograph is a group photograph, not an individual portrait."},
 {name:"Federal College of Education, Iwo — Official website",url:"https://www.fceiwo.edu.ng/",note:"Institutional background on the establishment of the college and its location in Iwo."},
 {name:"Osun State Government — Installation of the Oluwo",url:"https://www.osunstate.gov.ng/2016/01/photo-news-aregbesola-presents-staff-office-oluwo-oba-abdul-rasheed-adewale-akanbi-2/",note:"Official photo-news record of the 2016 presentation of staff of office."},
 {name:"Smithsonian — Iwo photographic collection, c. 1959",url:"https://collections.si.edu/search/results.htm?q=%22Government+and+politics+--+chiefs%22",note:"The Smithsonian catalogue records 159 photographs associated with Iwo. Reproduction requires permission from the Royal Anthropological Institute; individual identities must be checked before assigning portraits."}
];

const collections = [
 {id:"iwo",title:"Iwo Anthem",subtitle:"A celebration of Iwo, its people and heritage",lyrics:`Iwo o olodo oba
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
 {id:"pledge",title:"Iwo Pledge (Ìlérí)",subtitle:"A pledge of commitment to Iwo",lyrics:`Mo se ileri fun Iwo Olodo Oba,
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
 const [page,setPage]=useState(()=>new URLSearchParams(window.location.search).get("heritage")||"overview");
 const [selected,setSelected]=useState("iwo");
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState("All");
 const [media,setMedia]=useState([]);
 const [loadingMedia,setLoadingMedia]=useState(false);
 const [uploading,setUploading]=useState(false);
 const [notice,setNotice]=useState("");
 const [form,setForm]=useState({title:"",caption:"",location:"",date:"",category:"Historical photograph",credit:"",source_url:""});
 const [file,setFile]=useState(null);
 const active=collections.find(item=>item.id===selected)||collections[0];
 const navigateHeritage=(next)=>{setPage(next);const url=new URL(window.location.href);if(next==="overview")url.searchParams.delete("heritage");else url.searchParams.set("heritage",next);window.history.pushState({heritage:next},"",url);setNotice("");window.scrollTo({top:0,behavior:"smooth"});};
 const categories=["All",...new Set(people.map(person=>person.category))];
 const filteredPeople=useMemo(()=>people.filter(person=>(category==="All"||person.category===category)&&(person.name+" "+person.role+" "+person.summary).toLowerCase().includes(query.toLowerCase())),[category,query]);

 useEffect(()=>{const sync=()=>setPage(new URLSearchParams(window.location.search).get("heritage")||"overview");window.addEventListener("popstate",sync);return()=>window.removeEventListener("popstate",sync);},[]);
 useEffect(()=>{if(page!=="gallery"||!supabase)return;let alive=true;(async()=>{setLoadingMedia(true);const {data,error}=await supabase.from("cultural_heritage_submissions").select("id,title,caption,location,captured_at,category,media_path,media_type,credit,source_url,created_at").eq("status","approved").order("created_at",{ascending:false});if(!alive)return;if(error){setNotice("Gallery records could not be loaded. Apply the Cultural Heritage database migration and check access policies.");setMedia([]);}else{const rows=await Promise.all((data||[]).map(async row=>{const {data:signed}=await supabase.storage.from("cultural-heritage").createSignedUrl(row.media_path,3600);return {...row,url:signed?.signedUrl||""};}));if(alive)setMedia(rows);}setLoadingMedia(false);})();return()=>{alive=false};},[page]);

 const submitMedia=async e=>{e.preventDefault();setNotice("");if(!supabase){setNotice("Supabase is not configured. Contact the IYCON administrator.");return;}if(!file){setNotice("Choose a photograph or video first.");return;}if(file.size>50*1024*1024){setNotice("Files must be 50 MB or smaller. Please compress the media and try again.");return;}if(!form.title.trim()||!form.caption.trim()){setNotice("Add a title and a clear description before submitting.");return;}if(!file.type.startsWith("image/")&&!["video/mp4","video/webm","video/quicktime"].includes(file.type)){setNotice("Supported formats: JPG, PNG, WEBP, GIF, HEIC, MP4, WEBM and MOV.");return;}setUploading(true);try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again before submitting.");const ext=file.name.split(".").pop()?.toLowerCase()||"bin";const path=user.id+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await supabase.storage.from("cultural-heritage").upload(path,file,{upsert:false,contentType:file.type});if(uploadError)throw uploadError;const {error:insertError}=await supabase.from("cultural_heritage_submissions").insert({submitted_by:user.id,title:form.title.trim(),caption:form.caption.trim(),location:form.location.trim()||null,captured_at:form.date||null,category:form.category,media_path:path,media_type:file.type.startsWith("video/")?"video":"image",credit:form.credit.trim()||null,source_url:form.source_url.trim()||null,status:"pending"});if(insertError){await supabase.storage.from("cultural-heritage").remove([path]);throw insertError;}setForm({title:"",caption:"",location:"",date:"",category:"Historical photograph",credit:"",source_url:""});setFile(null);e.target.reset();setNotice("Submission received. It is now PENDING EDITORIAL REVIEW and will not appear publicly until an authorised IYCON reviewer approves it.");}catch(error){setNotice(error.message||"Upload failed. Please try again.");}finally{setUploading(false);}};
 const setField=(key,value)=>setForm(old=>({...old,[key]:value}));
 const pageTitle=pages.find(item=>item[0]===page)?.[1]||"Heritage Home";

 return <section className="heritage-centre">
  <div className="heritage-centre-top">
   <button className="heritage-back" onClick={onBack}>← Back to dashboard</button>
   <span className="heritage-centre-kicker">IYCON · IWO HISTORY & CULTURAL ARCHIVE</span>
   <h1>{page==="overview"?"Iwo: Our History, Identity & Future":pageTitle}</h1>
   <p>A carefully sourced archive of Iwo town and Iwoland — its beginnings, people, royal institution, culture, landmarks and development.</p>
  </div>
  <nav className="heritage-page-nav" aria-label="Cultural Heritage pages">{pages.map(([id,label])=><button key={id} className={page===id?"active":""} onClick={()=>navigateHeritage(id)}>{label}<span>↗</span></button>)}</nav>

  {page==="overview"&&<>
   <div className="heritage-feature-grid">
    <article className="heritage-feature-main heritage-iwo-feature"><img src="https://pbs.twimg.com/media/GUxO9f2WQAAvWzl.jpg" alt="Road infrastructure work in Iwo, Osun State" /><div className="heritage-feature-overlay"><span>THE STORY OF IWOLAND</span><h2>Rooted in history. Moving towards tomorrow.</h2><p>From the stories of settlement to the people building Iwo's next chapter.</p><a href="https://x.com/Osun_State_Gov/status/1822918781468852640" target="_blank" rel="noreferrer">Image source: Osun State Government ↗</a></div></article>
    <article className="heritage-feature-side"><span className="heritage-side-mark">ÌWÒ</span><span className="heritage-centre-kicker">OUR MEMORY, OUR RESPONSIBILITY</span><h2>History is more than names. It is the story of a people.</h2><p>Explore the journeys, conflicts, institutions, enterprise and everyday lives that shaped Iwo.</p><div className="heritage-stats"><div><b>01</b><small>Origins</small></div><div><b>02</b><small>People</small></div><div><b>03</b><small>Future</small></div></div></article>
   </div>

   <div className="heritage-section-heading heritage-image-archive-heading"><div><span className="heritage-centre-kicker">AUTHENTIC IWOLAND PHOTOGRAPHS</span><h2>Our people, places and heritage</h2><p>Historical royalty, local landmarks, nature and infrastructure from Wikimedia Commons.</p></div></div><IwoImageCollection limit={5}/>
   <div className="heritage-overview-grid">{pages.slice(1).map(([id,label],i)=><button key={id} onClick={()=>navigateHeritage(id)} className="heritage-overview-card"><span>{String(i+1).padStart(2,"0")}</span><b>{label}</b><small>Explore this chapter</small><strong>→</strong></button>)}</div>
   <div className="heritage-editorial-note"><b>Our editorial promise</b><p>We distinguish documented facts from oral traditions, government announcements from verified delivery, and historical photographs from illustrative artwork. This is a history of Iwo and Iwoland — not a general history of Ile-Ife.</p></div>
  </>}

  {page==="history"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">A NARRATIVE HISTORY</span><h2>The story of Iwo</h2><p>A chronological account that preserves disagreement where the evidence does not settle a question.</p></div></div>
   <div className="heritage-storyline">{historyChapters.map((chapter,i)=><article className="heritage-story-chapter" key={chapter.title}><span className="heritage-story-number">{String(i+1).padStart(2,"0")}</span><div><small>{chapter.period}</small><h3>{chapter.title}</h3><p>{chapter.body}</p></div></article>)}</div>
   <div className="heritage-editorial-note"><b>About the name “Iwo”</b><p>The two name explanations above are oral traditions recorded in published research. Neither should be treated as a proven linguistic derivation until stronger historical and linguistic evidence is available.</p></div>
  </section>}

  {page==="wars"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">CONFLICT, MOVEMENT & RESILIENCE</span><h2>Wars, migration and the making of Iwo</h2><p>The nineteenth century changed the political and human geography of Yorubaland.</p></div></div>
   <div className="heritage-war-lead"><h3>When an empire weakened, people moved — and Iwo became a place of refuge and integration.</h3><p>Research on nineteenth-century Iwo describes the town as one of the cities that received military and civilian refugees during the disintegration of Old Oyo. These movements brought new people, relationships, political negotiations and pressures on the town's settlement pattern. Iwo's story is not simply a list of battles; it is also the story of how a community accommodated newcomers and adapted to a changing region.</p></div>
   <div className="heritage-topic-grid"><article className="heritage-topic-card"><small>REGIONAL BACKGROUND</small><h3>Decline of Old Oyo</h3><p>Internal political struggles and changing military power weakened the Ọyọ Empire. The resulting instability contributed to prolonged conflict and displacement across the region.</p></article><article className="heritage-topic-card"><small>IMPACT ON IWO</small><h3>Refugees and new residents</h3><p>Academic research documents the arrival and integration of people from different parts of Yorubaland. Their presence influenced social organisation, urban growth and relations among groups.</p></article><article className="heritage-topic-card"><small>WHAT WE STILL NEED</small><h3>Local war histories</h3><p>Specific battles, dates, commanders and community accounts should be added only after comparison with oral histories, archival records and academic research. Residents can submit attributed testimonies through the contribution form.</p></article></div>
   <p className="heritage-source-inline">Key research: <a href="https://doi.org/10.4000/afriques.2797" target="_blank" rel="noreferrer">Akanmu G. Adebayo, “Iwo: A reevaluation of refugee integration…” (2020)</a>.</p>
  </section>}

  {page==="visionaries"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">PEOPLE WHO SHAPED IWOLAND</span><h2>Iwo visionaries and notable people</h2><p>Profiles focus on people connected to Iwo. Broader Yoruba heritage figures are identified separately, not mislabelled as Iwo indigenes.</p></div></div>

   <div className="heritage-visionary-photo-callout"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Sheikh_Ahmad_Adedimeji_Aroworeki.webp" alt="Sheikh Ahmad Adedimeji Aroworeki" loading="lazy"/><div><small>IWOLAND · PORTRAIT IN THE COMMONS ARCHIVE</small><h3>Sheikh Ahmad Adedimeji Aroworeki</h3><p>This portrait is listed in the Iwo photographic collection. A fuller biography will be added only after checking reliable biographical sources and the person's documented connection to Iwo.</p><a href="https://commons.wikimedia.org/wiki/Category:Iwo,_Osun" target="_blank" rel="noreferrer">View Wikimedia Iwo collection ↗</a></div></div>
   <div className="heritage-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search people and biographies…" aria-label="Search people"/><select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Filter people">{categories.map(value=><option key={value}>{value}</option>)}</select></div>
   <div className="heritage-people-grid">{filteredPeople.map(person=><article className="heritage-person-card" key={person.name}><div className={person.image?"heritage-person-image":"heritage-person-image heritage-portrait-pending"}>{person.image?<img src={person.image} alt={person.name} loading="lazy"/>:<><span className="heritage-portrait-mark">ÌWÒ</span><small>VERIFIED PORTRAIT NOT YET SOURCED</small></>}</div><div className="heritage-person-copy"><small>{person.category}</small><h3>{person.name}</h3><b>{person.role}</b><p>{person.summary}</p>{person.image&&<a className="heritage-image-credit" href={person.imageSource||"https://www.thisdaylive.com/2025/01/26/oba-abdulrasheed-akanbi-fusion-of-tradition-and-transformative-leadership/"} target="_blank" rel="noreferrer">Portrait source: {person.imageCredit||"THISDAY (2025)"} ↗</a>}</div></article>)}</div>
   <div className="heritage-yoruba-context"><img src="https://www.worldhistory.org/img/c/p/1200x900/14689.jpg" alt="Oduduwa statue at a shrine in Ile-Ife" loading="lazy"/><div><span className="heritage-centre-kicker">WIDER YORUBA HERITAGE · NOT AN IWO PORTRAIT</span><h3>Odùduwà and the Yoruba historical imagination</h3><p>Odùduwà is a foundational figure in Yoruba origin traditions and belongs in the wider cultural context of Iwo's Yoruba identity. This statue is located at Ile-Ife; it is not presented as an image from Iwo or as a documentary portrait of a historical individual.</p><a className="heritage-image-credit" href="https://www.worldhistory.org/image/14689/oduduwa-statue/" target="_blank" rel="noreferrer">Image source: World History Encyclopedia ↗</a></div></div>
   <p className="heritage-image-note">Portraits are shown only where a source can be identified. Additional biographies and photographs will be added after checking identity, Iwo connection, image credit and permission or licence.</p>
  </section>}

  {page==="royal"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">THE OLUWO & THE PALACE</span><h2>The royal institution of Iwo</h2><p>Traditional authority, continuity, community leadership and the responsibilities of the throne.</p></div></div>
   <div className="heritage-royal-feature"><img src="https://global.ariseplay.com/amg/www.thisdaylive.com/uploads/Abdulrasheed-Akanbi.png" alt="Oba Abdul-Rasheed Adewale Akanbi, Oluwo of Iwo" /><div><small>THE PRESENT OLUWO</small><h3>Oba Abdul-Rasheed Adewale Akanbi (Telu I)</h3><p>Osun State Government records the presentation of the staff of office in January 2016. The Oluwo and the palace remain central to Iwo's traditional institution and public identity.</p><a href="https://www.osunstate.gov.ng/2016/01/photo-news-aregbesola-presents-staff-office-oluwo-oba-abdul-rasheed-adewale-akanbi-2/" target="_blank" rel="noreferrer">Official installation record ↗</a></div></div>

   <div className="heritage-image-archive-heading"><span className="heritage-centre-kicker">HISTORICAL ROYAL PHOTOGRAPHY</span><h3>Royal history preserved in the archives</h3></div><IwoImageCollection limit={2}/>
   <div className="heritage-topic-grid">{people.filter(p=>p.category==="Traditional leadership").map(p=><article className="heritage-topic-card" key={p.name}><small>HISTORICAL LEADERSHIP</small><h3>{p.name}</h3><p>{p.summary}</p></article>)}</div>
  </section>}

  {page==="landmarks"&&<section className="heritage-section"><div className="heritage-section-heading"><div><span className="heritage-centre-kicker">PLACES THAT TELL OUR STORY</span><h2>Landmarks and institutions</h2><p>Traditional authority, education, markets, transport and public services.</p></div></div>
<div className="heritage-image-archive-heading"><span className="heritage-centre-kicker">LANDMARKS & BUILT ENVIRONMENT</span><h3>Photographic records of Iwo's places</h3></div><IwoImageCollection limit={5}/>
<div className="heritage-topic-grid">{places.map(place=><article className="heritage-topic-card" key={place.title}><small>{place.type}</small><h3>{place.title}</h3><p>{place.detail}</p><a href={place.source} target="_blank" rel="noreferrer">Read source ↗</a></article>)}</div></section>}

  {page==="gallery"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">COMMUNITY MEMORY IN PICTURES</span><h2>Iwo in pictures</h2><p>Upload historical photographs, videos and contemporary images with proper captions, dates, locations and credits.</p></div></div>

   <div className="heritage-image-archive-heading"><span className="heritage-centre-kicker">STARTER ARCHIVE · WIKIMEDIA COMMONS</span><h3>Photographs already available for Iwo</h3><p>These sourced images appear immediately while members continue contributing original photographs.</p></div><IwoImageCollection/>
   <form className="heritage-upload-form" onSubmit={submitMedia}><div className="heritage-upload-title"><h3>Contribute a photograph or video</h3><span>MEMBERS ONLY · EDITORIAL REVIEW</span></div><div className="heritage-upload-grid">
    <label>Choose photo or video<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0]||null)} required/><small>Maximum 50 MB. Accepted: JPG, PNG, WEBP, GIF, HEIC, MP4, WEBM and MOV.</small></label>
    <label>Title<input value={form.title} onChange={e=>setField("title",e.target.value)} placeholder="e.g. Odo-Ori Market in the 1980s" required maxLength="140"/></label>
    <label className="heritage-upload-wide">Caption / historical description<textarea value={form.caption} onChange={e=>setField("caption",e.target.value)} placeholder="Describe what is shown, who is pictured, why it matters and any known historical context…" required rows="4" maxLength="2500"/></label>
    <label>Location<input value={form.location} onChange={e=>setField("location",e.target.value)} placeholder="e.g. Odo-Ori, Iwo"/></label>
    <label>Date / period<input type="text" value={form.date} onChange={e=>setField("date",e.target.value)} placeholder="e.g. 1985, circa 1960, December 2026"/></label>
    <label>Collection<select value={form.category} onChange={e=>setField("category",e.target.value)}><option>Historical photograph</option><option>Royal institution</option><option>People and visionaries</option><option>Culture and festivals</option><option>Landmarks and infrastructure</option><option>Education and institutions</option><option>Contemporary Iwo</option><option>Video testimony</option></select></label>
    <label>Photographer / contributor credit<input value={form.credit} onChange={e=>setField("credit",e.target.value)} placeholder="Name or archive/source"/></label>
    <label className="heritage-upload-wide">Source or permission details (optional)<input type="url" value={form.source_url} onChange={e=>setField("source_url",e.target.value)} placeholder="https://…"/></label>
   </div><label className="heritage-consent"><input type="checkbox" required/> I confirm that I have permission to submit this media and that the caption is accurate to the best of my knowledge.</label><button className="heritage-submit" disabled={uploading}>{uploading?"Uploading contribution…":"Submit for review →"}</button>{notice&&<p className="heritage-upload-notice" role="status">{notice}</p>}</form>
   <div className="heritage-gallery-heading"><h3>Approved community collection</h3><span>Only reviewed submissions appear here.</span></div>
   {loadingMedia?<p>Loading approved gallery…</p>:media.length?<div className="heritage-media-grid">{media.map(item=><article className="heritage-media-card" key={item.id}>{item.media_type==="video"?<video src={item.url} controls preload="metadata"/>:<img src={item.url} alt={item.caption||item.title} loading="lazy"/>}<div><small>{item.category} · {item.location||"Iwo"}</small><h4>{item.title}</h4><p>{item.caption}</p><span>{item.captured_at||"Date not recorded"}{item.credit?" · Credit: "+item.credit:""}</span></div></article>)}</div>:<div className="heritage-gallery-empty"><b>No approved community photographs yet</b><p>Be among the first to contribute a properly captioned image or video. Submissions are reviewed before publication.</p></div>}
  </section>}

  {page==="development"&&<section className="heritage-section">
   <div className="heritage-section-heading"><div><span className="heritage-centre-kicker">A RECORD OF PROGRESS — AND WHAT REMAINS</span><h2>Iwo today: development and infrastructure</h2><p>We record announcements, projects and residents' priorities with dates and evidence. An award or announcement is never labelled completed without verification.</p></div></div>
   <div className="heritage-image-archive-heading"><span className="heritage-centre-kicker">INFRASTRUCTURE IN PICTURES</span><h3>Roads, bridges, environment and local landmarks</h3></div><IwoInfrastructureCollection/>
   <div className="heritage-development-intro"><h3>Development must be measured by what residents can use.</h3><p>Roads matter, but so do clean water, reliable electricity, functioning healthcare, good schools, jobs, drainage, waste management, safe transport and opportunities for young people. This page is a living public-interest tracker, not a government publicity page.</p></div>
   <div className="heritage-topic-grid">{projects.map(project=><article className="heritage-project-card" key={project.name}><small>{project.sector}</small><h3>{project.name}</h3><span className="heritage-project-status">{project.status}</span><p>{project.detail}</p><a href={project.source} target="_blank" rel="noreferrer">Evidence / report ↗</a></article>)}</div>
   <div className="heritage-development-needs"><h3>Development priorities to keep measuring</h3><div>{["Roads, bridges and drainage","Reliable public water and borehole maintenance","Electricity and street lighting","Healthcare access, staffing and medicines","Schools, libraries and skills training","Markets, transport and support for traders","Agriculture, processing and local industry","Youth employment and entrepreneurship","Waste management and environmental protection","Housing, planning and public spaces"].map(item=><span key={item}>{item}</span>)}</div></div>
   <div className="heritage-editorial-note"><b>How project status is reported</b><p>Each entry should show the source, date, location, scope, responsible agency, current stage and community evidence. Government statements are attributed as government statements. Residents can submit dated photographs and updates through the gallery contribution form.</p></div>
  </section>}

  {page==="songs"&&<section className="heritage-section heritage-song-section"><div className="heritage-section-heading"><div><span className="heritage-centre-kicker">OUR SHARED MEMORY</span><h2>Iwo songs and pledges</h2><p>The wording supplied for this archive is preserved in its own collection tabs.</p></div></div><div className="heritage-tabs" role="tablist" aria-label="Cultural collections">{collections.map(item=><button key={item.id} role="tab" aria-selected={selected===item.id} className={selected===item.id?"heritage-tab active":"heritage-tab"} onClick={()=>setSelected(item.id)}>{item.title}</button>)}</div><article className="heritage-lyric-card"><div className="heritage-lyric-heading"><div><span className="heritage-centre-kicker">CULTURAL COLLECTION</span><h2>{active.title}</h2><p>{active.subtitle}</p></div><span className="heritage-seal">I</span></div><div className="heritage-lyric-body"><pre>{active.lyrics}</pre></div><div className="heritage-audio-notice"><span className="heritage-audio-icon">♫</span><div><strong>Official audio recording</strong><p>Audio will be published after an authorised recording is uploaded and approved by the IYCON team.</p></div><span className="heritage-pending">Awaiting audio</span></div></article></section>}

  {page==="sources"&&<section className="heritage-section"><div className="heritage-section-heading"><div><span className="heritage-centre-kicker">RESEARCH & REFERENCES</span><h2>Sources behind the archive</h2><p>Government records, academic research and reputable reporting. Each source has a defined role and limitations.</p></div></div><div className="heritage-sources">{sources.map(source=><a key={source.name} href={source.url} target="_blank" rel="noreferrer"><span>↗</span><div><b>{source.name}</b><small>{source.note}</small></div></a>)}</div></section>}

  <footer className="heritage-centre-note"><strong>Our memory. Our responsibility.</strong><p>This centre is specifically about Iwo town and Iwoland. The archive distinguishes Iwo town, Iwo Local Government and the wider Iwoland area where relevant. Oral accounts are attributed; government announcements are dated; photographs are captioned and credited; public contributions are reviewed before publication.</p><button onClick={onBack}>← Return to IYCON dashboard</button></footer>
 </section>;
}
