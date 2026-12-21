import { useEffect, useState } from "react";
import CulturalHeritage from "./CulturalHeritage.jsx";
import HeritageReviewDesk from "./HeritageReviewDesk.jsx";
import ConstitutionCentre from "./ConstitutionCentre.jsx";
import ChatRooms from "./ChatRooms.jsx";
import StoryPulse from "./StoryPulse.jsx";
import CommunityPostComposer from "./CommunityPostComposer.jsx";
import MeetingCentre from "./MeetingCentre.jsx";
import MeetingRegister from "./MeetingRegister.jsx";
import ExecutiveRegister from "./executive/ExecutiveRegister.jsx";
import ExecutiveNotifications from "./executive/ExecutiveNotifications.jsx";
import SimulationCentre from "./executive/SimulationCentre.jsx";
import SuperAdminInspection from "./executive/SuperAdminInspection.jsx";
import FinanceCentre from "./FinanceCentre.jsx";
import FinanceSummaryCard from "./FinanceSummaryCard.jsx";
import ExecutiveHeadquarters from "./ExecutiveHeadquarters.jsx";
import ExecutiveDirectory from "./ExecutiveDirectory.jsx";
import ExecutiveOffices from "./executive/ExecutiveOffices.jsx";
import ExecutiveConnect from "./ExecutiveConnect.jsx";
import AdministrationCentre from "./AdministrationCentre.jsx";
import SoftwareDevelopmentOffice from "./executive/SoftwareDevelopmentOffice.jsx";
import SDOTechnicalInspection from "./executive/SDOTechnicalInspection.jsx";
import SignIn from "./auth/SignIn.jsx";
import Register from "./auth/Register.jsx";
import ForgotPassword from "./auth/ForgotPassword.jsx";
import MemberDirectory from "./auth/MemberDirectory.jsx";
import MemberProfile from "./auth/MemberProfile.jsx";
import MembershipVerification from "./auth/MembershipVerification.jsx";
import PublicProfile from "./auth/PublicProfile.jsx";
import MemberServices from "./MemberServices.jsx";
import IYCONAI from "./IYCONAI.jsx";
import SettingsCentre from "./SettingsCentre.jsx";
import NotificationCentre from "./NotificationCentre.jsx";
import EventsCentre from "./EventsCentre.jsx";
import EventInvitationStudio from "./EventInvitationStudio.jsx";
import DesignGraphicsCentre from "./DesignGraphicsCentre.jsx";
import PublicationApprovalCentre from "./PublicationApprovalCentre.jsx";
import FaceOfWeek from "./FaceOfWeek.jsx";
import IYCONPublicLibrary from "./IYCONPublicLibrary.jsx";
import IwoAnthem from "./IwoAnthem.jsx";
import MeetTheExecutives from "./MeetTheExecutives.jsx";
import { supabase } from "./auth/AuthContext.jsx";
import "./auth/auth.css";

const palaceImage = "https://upload.wikimedia.org/wikipedia/commons/b/b4/King%27s_palace_in_Iwo.jpg";
const commissioningImage = "/images/iycon-development-illustration.svg";
const primaryLinks = [{label:"Community",route:"Community",icon:"users2"},{label:"Communication Centre",route:"Communication Centre",icon:"message"},{label:"Meeting Centre",route:"Meeting Centre",icon:"calendar"},{label:"Cultural Heritage",route:"Cultural Heritage",icon:"landmark"},{label:"Events",route:"Events",icon:"calendar"},{label:"IYCON AI",route:"IYCON AI",icon:"zap"}];
const secondaryLinks = ["IYCON AI", "Communication Centre", "Events", "Event Invitation Studio", "Meeting Register", "Meeting Centre", "Executives", "Member Directory", "My Profile", "Finance", "IYCON Voice", "Cultural Heritage", "Constitution & Governance", "Design & Graphics", "Publication Approval Centre", "Documents", "Reports", "Settings", "Help & Support", "Heritage Review Desk", "Administration Centre", "Software & Development Office", "Simulation & Inspection Centre", "Super Admin Inspection", "SDO Technical Inspection"];

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
    folder: <><path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></>,
    handshake: <><path d="m3 12 4-4 4 1 2-1 8 4-3 5-5-2-3 2-4-3-3-2z"/><path d="m7 8 3-3 4 1 3-1 4 3M8 15l3 3 3-2M11 18l2 2"/></>,
    megaphone: <><path d="m3 11 18-7v16L3 13z"/><path d="m7 14 2 7h4l-2-8M21 10l2 1v3l-2 1"/></>,
    landmark: <><path d="m3 9 9-6 9 6M4 10h16M5 10v9m5-9v9m4-9v9m5-9v9M3 21h18"/></>,
    users2: <><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20v-2a6 6 0 0 1 12 0v2M15 15a5 5 0 0 1 7 4v1"/></>,
    zap: <path d="m13 2-3 9h7l-6 11 2-9H6z"/>,
    message: <><path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4A8 8 0 1 1 21 11.5z"/></>,
    wallet: <><rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 9h20M16 15h2"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    apps: <><rect x="3" y="3" width="5" height="5" rx="1"/><rect x="10" y="3" width="5" height="5" rx="1"/><rect x="17" y="3" width="5" height="5" rx="1"/><rect x="3" y="10" width="5" height="5" rx="1"/><rect x="10" y="10" width="5" height="5" rx="1"/><rect x="17" y="10" width="5" height="5" rx="1"/><rect x="3" y="17" width="5" height="5" rx="1"/><rect x="10" y="17" width="5" height="5" rx="1"/><rect x="17" y="17" width="5" height="5" rx="1"/></>,
    trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}


function CommunityHome({onNavigate,onOpenProfile,onMessageMember,unreadMessages=0}) {
  const [highlights,setHighlights]=useState([]);
  const [gallery,setGallery]=useState([]);
  const [faceOfWeek,setFaceOfWeek]=useState(null);
  const [events,setEvents]=useState([]);
  const [publicFiles,setPublicFiles]=useState([]);
  const [members,setMembers]=useState({});
  const [eventLoadError,setEventLoadError]=useState("");
  const [currentUser,setCurrentUser]=useState(null);
  const [commentDrafts,setCommentDrafts]=useState({});
  const [feedBusy,setFeedBusy]=useState({});
  const [feedNotice,setFeedNotice]=useState("");
  useEffect(()=>{let live=true;(async()=>{
    if(!supabase)return;
    const {data:{user:viewer}}=await supabase.auth.getUser();if(live)setCurrentUser(viewer||null);
    const [h,g,face,files,eventResult]=await Promise.all([
      supabase.from("meeting_highlights").select("id,title,summary,published_at,meeting_id").eq("status","published").in("visibility",["members","public"]).order("published_at",{ascending:false}).limit(6),
      supabase.from("community_gallery_posts").select("id,submitted_by,title,caption,media_path,media_type,created_at").eq("status","approved").is("deleted_at",null).order("created_at",{ascending:false}).limit(8),
      supabase.from("iycon_face_of_week").select("id,display_name,story,photo_path,week_start,week_end").eq("status","published").order("week_start",{ascending:false}).limit(1).maybeSingle(),
      supabase.from("iycon_public_files").select("id,title,description,storage_path,file_name,mime_type,created_at").eq("status","published").order("created_at",{ascending:false}).limit(6),
      supabase.from("iycon_events").select("id,title,description,event_type,status,starts_at,ends_at,venue,location,cover_image_url,created_at").eq("status","published").order("starts_at",{ascending:true}).limit(40)
    ]);
    if(!live)return;
    setHighlights(h.data||[]);setEventLoadError(eventResult.error?.message||"");setEvents(eventResult.data||[]);
    const facePhoto=face.data?.photo_path?await supabase.storage.from("iycon-public-files").createSignedUrl(face.data.photo_path,3600):null;
    if(live)setFaceOfWeek(face.data?{...face.data,photoUrl:facePhoto?.data?.signedUrl||""}:null);
    const media=await Promise.all((g.data||[]).map(async p=>{
      const [{data:author},{count:likes},{data:liked},{data:cs},{data:extraMedia},{data:tagRows}]=await Promise.all([
        supabase.from("member_directory").select("id,full_name,avatar_url").eq("id",p.submitted_by).maybeSingle(),
        supabase.from("community_gallery_likes").select("*",{count:"exact",head:true}).eq("post_id",p.id),
        viewer?supabase.from("community_gallery_likes").select("post_id").eq("post_id",p.id).eq("user_id",viewer.id).maybeSingle():Promise.resolve({data:null}),
        supabase.from("community_gallery_comments").select("id,body,user_id,created_at").eq("post_id",p.id).order("created_at").limit(20),
        supabase.from("community_gallery_post_media").select("id,media_path,media_type,sort_order").eq("post_id",p.id).order("sort_order"),
        supabase.from("community_gallery_post_tags").select("tagged_user_id").eq("post_id",p.id)
      ]);
      const mediaRows=extraMedia?.length?extraMedia:[{media_path:p.media_path,media_type:p.media_type,sort_order:0}];
      const mediaItems=await Promise.all(mediaRows.map(async item=>{const {data}=await supabase.storage.from("community-gallery").createSignedUrl(item.media_path,3600);return {...item,url:data?.signedUrl||""};}));
      const tagIds=(tagRows||[]).map(t=>t.tagged_user_id);
      let taggedMembers=[];
      if(tagIds.length){const {data}=await supabase.from("member_directory").select("id,full_name").in("id",tagIds);taggedMembers=data||[];}
      return {...p,url:mediaItems[0]?.url||"",mediaItems:mediaItems.filter(x=>x.url),taggedMembers,author:author||null,likes:likes||0,liked:!!liked,comments:cs||[]};
    }));
    const resources=await Promise.all((files.data||[]).map(async p=>{const {data}=await supabase.storage.from("iycon-public-files").createSignedUrl(p.storage_path,3600,{download:p.file_name||true});return {...p,downloadUrl:data?.signedUrl||""};}));
    if(live){setGallery(media);setPublicFiles(resources);}
  })();return()=>{live=false};},[]);
  const toggleFeedLike=async p=>{
    if(!currentUser){setFeedNotice("Please sign in to like a community post.");return;}
    setFeedBusy(v=>({...v,[p.id]:true}));
    const {error}=p.liked
      ?await supabase.from("community_gallery_likes").delete().eq("post_id",p.id).eq("user_id",currentUser.id)
      :await supabase.from("community_gallery_likes").insert({post_id:p.id,user_id:currentUser.id});
    if(error)setFeedNotice(error.message);
    else setGallery(old=>old.map(x=>x.id===p.id?{...x,liked:!p.liked,likes:Math.max(0,x.likes+(p.liked?-1:1))}:x));
    setFeedBusy(v=>({...v,[p.id]:false}));
  };
  const addFeedComment=async(p,e)=>{
    e.preventDefault();const body=(commentDrafts[p.id]||"").trim();if(!body)return;
    if(!currentUser){setFeedNotice("Please sign in to comment.");return;}
    setFeedBusy(v=>({...v,[p.id]:true}));
    const {data,error}=await supabase.from("community_gallery_comments").insert({post_id:p.id,user_id:currentUser.id,body}).select("id,body,user_id,created_at").single();
    if(error)setFeedNotice(error.message);else{setGallery(old=>old.map(x=>x.id===p.id?{...x,comments:[...(x.comments||[]),data]}:x));setCommentDrafts(v=>({...v,[p.id]:""}));}
    setFeedBusy(v=>({...v,[p.id]:false}));
  };
  const shareFeedPost=async p=>{
    const data={title:p.title||"IYCON Community Moment",text:p.caption||"A moment from the IYCON community",url:window.location.href};
    try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(data.text+" "+data.url);setFeedNotice("Post link copied. Share it with your community.");}}
    catch(err){if(err?.name!=="AbortError")setFeedNotice("Sharing is unavailable on this device.");}
  };
  const now=Date.now();
  const upcoming=events.filter(e=>!e.starts_at||new Date(e.starts_at).getTime()>now).slice(0,2);
  const ongoing=events.filter(e=>e.starts_at&&new Date(e.starts_at).getTime()<=now&&e.ends_at&&new Date(e.ends_at).getTime()>=now).slice(0,2);
  const recent=[...events].filter(e=>(e.ends_at||e.starts_at)&&new Date(e.ends_at||e.starts_at).getTime()<now).sort((a,b)=>new Date(b.ends_at||b.starts_at)-new Date(a.ends_at||a.starts_at)).slice(0,2);
  const dateLabel=v=>v?new Date(v).toLocaleDateString(undefined,{day:"numeric",month:"short"}):"Date TBA";
  const eventTile=(e,label)=><article className="iy2-event-card" key={e.id} onClick={()=>onNavigate("Events")} role="button" tabIndex={0}><div className="iy2-event-image">{e.cover_image_url?<img src={e.cover_image_url} alt=""/>:<span> IYCON </span>}<b>{label}</b></div><div><h3>{e.title}</h3><p>{dateLabel(e.starts_at)}{e.venue?" · "+e.venue:""}</p></div></article>;
  const highlight=(title,eyebrow,body,image,route,icon)=><button className="iy2-highlight-card" key={title} onClick={()=>onNavigate(route)} style={image?{backgroundImage:"linear-gradient(0deg,rgba(8,32,62,.9),rgba(8,32,62,.08)),url("+image+")"}:{}}><span className="iy2-highlight-icon">{icon}</span><small>{eyebrow}</small><b>{title}</b><em>{body}</em><i>Explore →</i></button>;
  return <section className="iy-homepage iy2-home">
    <div className="iy2-welcome"><div><span className="iy2-kicker">IWO YOUTH COMMUNITY OF NIGERIA</span><h1>One Community.<br/><em>One Vision.</em></h1><p>Your community, your voice, your shared future.</p><div className="iy2-welcome-actions"><button onClick={()=>onNavigate("Member Directory")}>Discover members</button><button onClick={()=>onNavigate("Events")}>Explore events</button></div></div><div className="iy2-welcome-seal">IYCON<span>ONE COMMUNITY<br/>ONE VISION</span></div></div>
    <button className="iy2-face-featured-home" onClick={()=>onNavigate("Face of the Week")} aria-label="Explore Face of the Week">
      <div className="iy2-face-home-photo">{faceOfWeek?.photoUrl?<img src={faceOfWeek.photoUrl} alt={faceOfWeek.display_name||"Face of the Week"}/>:<div className="iy2-face-home-placeholder">IYCON</div>}<span>✦ FACE OF THE WEEK</span></div>
      <div className="iy2-face-home-copy"><small>MEET THE PEOPLE OF IYCON</small><h2>{faceOfWeek?.display_name||"Celebrating Our People"}</h2><p>{faceOfWeek?.story||"Every week, we shine a light on a member whose presence, service and contribution help make our community stronger."}</p><b>Meet this week's featured member <i>→</i></b></div>
    </button>
    <StoryPulse />
    <FinanceSummaryCard onOpen={() => onNavigate("Finance")} />
    <button type="button" onClick={()=>onNavigate("Communication Centre")} aria-label={unreadMessages>0?unreadMessages+" unread messages. Open Communication Centre":"Open Communication Centre"} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,margin:"18px 0 24px",padding:"16px 18px",border:"1px solid #c9e5dc",borderRadius:18,background:"linear-gradient(110deg,#f0faf6,#ffffff)",color:"#123f35",textAlign:"left",cursor:"pointer",boxShadow:"0 8px 24px rgba(8,65,49,.07)"}}>
      <span style={{display:"flex",alignItems:"center",gap:13,minWidth:0}}>
        <span style={{width:44,height:44,flex:"0 0 44px",display:"grid",placeItems:"center",borderRadius:14,background:"#075b49",color:"#fff",fontSize:21}}>✉</span>
        <span style={{display:"grid",gap:4,minWidth:0}}><b style={{fontSize:15}}>Your Community Messages</b><small style={{color:"#55746b"}}>{unreadMessages>0?"You have new messages waiting in your inbox.":"Stay connected with your IYCON community."}</small></span>
      </span>
      <span style={{display:"flex",alignItems:"center",gap:10,flex:"0 0 auto"}}>{unreadMessages>0&&<b style={{minWidth:27,height:27,padding:"0 7px",display:"grid",placeItems:"center",borderRadius:20,background:"#d93642",color:"#fff",fontSize:12}}>{unreadMessages>99?"99+":unreadMessages}</b>}<b style={{fontSize:13,color:"#08745b"}}>Open inbox →</b></span>
    </button>
    <section className="iy2-section"><div className="iy2-section-head"><div><span>THE HEART OF IYCON</span><h2>Community Highlights</h2><p>People, programmes and moments shaping our community.</p></div><b className="iy2-featured-tag">✦ Featured</b></div><div className="iy2-highlight-grid">
      
      {highlight("Upcoming Events","WHAT'S NEXT",upcoming[0]?.title||"See what's coming up","", "Events","▦")}
      {highlight("Ongoing Activities","IN ACTION",ongoing[0]?.title||"Community programmes","", "Events","◉")}
      {highlight("Recent Events","OUR MOMENTS",recent[0]?.title||"Explore recent programmes","", "Events","▣")}
    </div><button className="iy2-news-banner" onClick={()=>onNavigate("Communication Centre")}><span>COMMUNITY NEWS</span><b>Stories, updates and announcements from across IYCON</b><i>Visit community centre →</i></button></section>
    <section className="iy2-section iy2-stories-section"><div className="iy2-section-head"><div><span>MEMBERS IN FOCUS</span><h2>Community Stories</h2><p>Meet the people who make IYCON what it is.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Member Directory")}>See members →</button></div><div className="iy2-member-strip"><button onClick={()=>onNavigate("Member Directory")} className="iy2-story-add"><span>＋</span><b>Discover<br/>members</b></button>{gallery.slice(0,5).map(p=><button className="iy2-story" key={p.id} onClick={()=>p.submitted_by&&onOpenProfile?onOpenProfile(p.submitted_by):onNavigate("Member Directory")}>{p.url&&p.media_type!=="video"?<img src={p.url} alt=""/>:<span className="iy2-story-placeholder">I</span>}<b>{p.author?.display_name||p.author?.full_name||"IYCON Member"}</b><small>Community</small></button>)}</div></section>
    <section className="iy2-section iy2-moments-section"><div className="iy2-section-head"><div><span>YOUR COMMUNITY, LIVE</span><h2>Community Moments</h2><p>See what members are sharing and join the conversation.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Create Post")}>＋ Create a post →</button></div><button className="iy2-composer" onClick={()=>onNavigate("Create Post")}><span className="iy2-composer-avatar">I</span><span>What's happening in the community?</span><b>＋ Create post</b></button><div className="iy2-moment-feed">{gallery.slice(0,4).map(p=><article className="iy2-moment-post" key={p.id}><header><button className="iy2-author" onClick={()=>p.submitted_by&&onOpenProfile?onOpenProfile(p.submitted_by):onNavigate("Member Directory")}><span className="iy2-author-avatar">{p.author?.avatar_url?<img src={p.author.avatar_url} alt=""/>:(p.author?.full_name||p.author?.display_name||"I").slice(0,1)}</span><span><b>{p.author?.display_name||p.author?.full_name||"IYCON Member"}</b><small>{new Date(p.created_at).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}</small></span></button><button className="iy2-post-more" onClick={()=>onNavigate("Communication Centre")}>•••</button></header><p>{p.caption||p.title}</p>{p.taggedMembers?.length>0&&<small className="iy2-post-tagged">With {p.taggedMembers.map(m=>"@"+m.full_name).join(", ")}</small>}{p.mediaItems?.length>1?<div className="iy2-post-media-grid">{p.mediaItems.map((m,i)=><img key={m.id||m.media_path||i} className="iy2-post-media" src={m.url} alt={"Community photo "+(i+1)}/>)}</div>:p.url&&(p.media_type==="video"?<video src={p.url} controls/>:<img className="iy2-post-media" src={p.url} alt={p.title||"Community moment"}/>)}<footer><button disabled={!!feedBusy[p.id]} onClick={()=>toggleFeedLike(p)}>{p.liked?"♥":"♡"} {p.likes} · Like</button><button onClick={()=>document.getElementById("iy2-comment-"+p.id)?.focus()}>▢ {p.comments?.length||0} Comments</button><button onClick={()=>shareFeedPost(p)}>↗ Share</button></footer>
      <div className="iy2-inline-comments">{(p.comments||[]).slice(-3).map(c=><p key={c.id}><b>{c.user_id===currentUser?.id?"You":members[c.user_id]||"Member"}:</b> {c.body}</p>)}</div>
      <form className="iy2-comment-form" onSubmit={e=>addFeedComment(p,e)}><input id={"iy2-comment-"+p.id} value={commentDrafts[p.id]||""} onChange={e=>setCommentDrafts(v=>({...v,[p.id]:e.target.value}))} placeholder="Write a comment…" /><button disabled={!!feedBusy[p.id]||!(commentDrafts[p.id]||"").trim()}>Post</button></form>
      <div className="iy2-post-author-actions"><button onClick={()=>p.submitted_by&&onOpenProfile?onOpenProfile(p.submitted_by):onNavigate("Member Directory")}>View profile</button><button onClick={()=>onMessageMember?.(p.submitted_by)}>✉ Message</button></div></article>)}</div></section>
    {feedNotice&&<div className="iy2-feed-notice" role="status">{feedNotice}<button onClick={()=>setFeedNotice("")}>×</button></div>}
    <article className="iy-anthem-highlight iy2-anthem"><div className="iy-anthem-mark">♫</div><div><span>OUR IDENTITY · OUR HERITAGE</span><h2>The Iwo Anthem</h2><p>Celebrate our shared identity, history and belonging.</p></div><button onClick={()=>onNavigate("Iwo Anthem")}>Listen to the anthem →</button></article>
    <section className="iy2-section"><div className="iy2-section-head"><div><span>OFFICIAL ORGANISATIONAL UPDATES</span><h2>Meeting Highlights</h2><p>Published meeting records, reports and decisions.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Meeting Centre")}>Meeting Centre →</button></div>{highlights.length?<div className="iy2-record-grid">{highlights.slice(0,3).map(h=><article key={h.id}><small>OFFICIAL MEETING HIGHLIGHT</small><h3>{h.title}</h3><p>{h.summary}</p><time>{dateLabel(h.published_at)}</time></article>)}</div>:<div className="iy-home-empty">Published meeting highlights will appear here.</div>}</section>
    <section className="iy2-section"><div className="iy2-section-head"><div><span>DISCOVER WHAT'S AHEAD</span><h2>Events & Activities</h2><p>Upcoming programmes and opportunities to participate.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Events")}>All events →</button></div><div className="iy2-event-grid">{upcoming.map(e=>eventTile(e,"UPCOMING"))}{ongoing.map(e=>eventTile(e,"LIVE"))}{recent.slice(0,1).map(e=>eventTile(e,"RECENT"))}{!upcoming.length&&!ongoing.length&&!recent.length&&<div className="iy-home-empty">{eventLoadError||"Newly published community events will appear here."}</div>}</div></section>
    <section className="iy2-section"><div className="iy2-section-head"><div><span>QUICK DESTINATIONS</span><h2>Quick Access</h2><p>Get to essential IYCON services without searching.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Community")}>View all services →</button></div><div className="iy2-quick-grid">{[["Membership","Member Directory","♙"],["Meetings","Meeting Centre","▦"],["Departments","Executive Offices","♧"],["Opportunities","Events","✧"],["Cultural Heritage","Cultural Heritage","⌂"],["Documents & Resources","Documents","▤"],["Messages","Communication Centre","✉"],["IYCON AI","IYCON AI","✦"]].map(([label,route,icon])=><button key={route} onClick={()=>onNavigate(route)}><span>{icon}</span><b>{label}</b><i>→</i></button>)}</div></section>
    <section className="iy2-section iy2-resources"><div className="iy2-section-head"><div><span>KNOWLEDGE & RECORDS</span><h2>Public Resources</h2><p>Documents and files shared by IYCON.</p></div><button className="iy2-text-link" onClick={()=>onNavigate("Documents")}>Document Centre →</button></div>{publicFiles.length?<div className="iy-public-files">{publicFiles.map(file=><article key={file.id}><span>▤</span><div><b>{file.title}</b><small>{file.file_name||file.mime_type||"Public file"}</small></div>{file.downloadUrl&&<a href={file.downloadUrl} download={file.file_name||true}>Download ↓</a>}</article>)}</div>:<div className="iy-home-empty">Published public resources will appear here.</div>}</section>
  </section>;
}
function App() {
  const verificationNumber = new URLSearchParams(window.location.search).get("verify");
  const routeName = () => {
    const slug = window.location.hash.replace(/^#\/?/, "");
    if (!slug) return "Community";
    const value = decodeURIComponent(slug).replace(/-/g, " ").toLowerCase();
    if (value === "home") return "Community";
    const routes = ["Community", "Executives", "Create Post", "Events", "Projects", "IYCON AI", "Iwo Anthem", "Event Invitation Studio", "Publication Approval Centre", "Face of the Week", "Meet the Executives", "Communication Centre", "Meeting Register", "Meeting Centre", "Executive Register", "Executive Notification Centre", "Executive Connect", "Executive Headquarters", "Executive Offices", "Member Directory", "My Profile", "Finance", "IYCON Voice", "Cultural Heritage", "Constitution & Governance", "Design & Graphics", "Documents", "Reports", "Settings", "Help & Support", "Sign In", "Register", "Forgot Password", "Notifications", "Heritage Review Desk", "Administration Centre", "Software & Development Office", "Simulation & Inspection Centre", "Super Admin Inspection", "SDO Technical Inspection"];
    return routes.find(item => item.toLowerCase() === value) || "Community";
  };
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [active, setActive] = useState(routeName);
  const [track, setTrack] = useState("Iwo Anthem");
  const [playing, setPlaying] = useState(false);
  const [profileUserId, setProfileUserId] = useState(null);
  const [pendingDirectUserId,setPendingDirectUserId]=useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [memberProfile, setMemberProfile] = useState(null);
  const [isSoftwareOfficer, setIsSoftwareOfficer] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [financeInitialTab, setFinanceInitialTab] = useState("submit");

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      setAuthReady(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) console.error("Unable to restore IYCON session:", error);
      const currentSession = data?.session || null;
      setSession(currentSession);
      if (currentSession?.user?.id) {
        const [{data:profile},{data:role},{data:adminRole}] = await Promise.all([
          supabase.from("profiles").select("full_name,display_name,avatar_url").eq("id",currentSession.user.id).maybeSingle(),
          supabase.rpc("has_platform_role",{required_role:"software_development_officer"}),
          supabase.rpc("has_platform_role",{required_role:"super_admin"})
        ]);
        if (mounted) { setMemberProfile(profile || null); setIsSoftwareOfficer(role === true || adminRole === true); setIsSuperAdmin(adminRole === true); }
      }
      const storedRoute = localStorage.getItem("iycon-last-member-route") || "Community";
      const requestedRoute = routeName();
      setActive(currentSession ? (["Sign In","Register","Forgot Password"].includes(requestedRoute) ? storedRoute : requestedRoute) : "Sign In");
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        Promise.all([
          supabase.from("profiles").select("full_name,display_name,avatar_url").eq("id",nextSession.user.id).maybeSingle(),
          supabase.rpc("has_platform_role",{required_role:"software_development_officer"}),
          supabase.rpc("has_platform_role",{required_role:"super_admin"})
        ]).then(([p,r,ar])=>{if(mounted){setMemberProfile(p.data||null);setIsSoftwareOfficer(r.data===true||ar.data===true);setIsSuperAdmin(ar.data===true);}});
      } else { setMemberProfile(null); setIsSoftwareOfficer(false); setIsSuperAdmin(false); }
      if (!nextSession) {
        setActive("Sign In");
        if (window.location.hash !== "#/sign-in") window.location.hash = "/sign-in";
      } else if (event === "SIGNED_IN") {
        const requested = routeName();
        const remembered = localStorage.getItem("iycon-last-member-route") || "Community";
        const destination = ["Sign In", "Register", "Forgot Password"].includes(requested) ? remembered : requested;
        setActive(destination);
        const slug = destination.toLowerCase().replace(/\s+/g, "-");
        if (window.location.hash !== "#/" + slug) window.location.hash = "/" + slug;
      }
    });
    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id || !supabase) { setUnreadNotifications(0); return; }
    const uid = session.user.id;
    let alive = true;
    const refresh = async () => {
      const { count, error } = await supabase.from("iycon_notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null);
      if (alive && !error) setUnreadNotifications(count || 0);
    };
    refresh();
    const channel = supabase.channel("iycon-header-notification-count-" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "iycon_notifications", filter: "user_id=eq." + uid }, refresh)
      .subscribe();
    return () => { alive = false; supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || !supabase) { setUnreadMessages(0); return; }
    const uid = session.user.id;
    let alive = true;
    const refresh = async () => {
      const { data, error } = await supabase.rpc("iycon_unread_message_count");
      if (alive && !error) setUnreadMessages(Number(data || 0));
    };
    refresh();
    const channel = supabase.channel("iycon-header-message-count-" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "communication_messages" }, refresh)
      .subscribe();
    const timer = setInterval(refresh, 20000);
    return () => { alive = false; clearInterval(timer); supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!authReady) return;
    const syncRoute = () => {
      const requested = routeName();
      if (!session) {
        setActive("Sign In");
        if (!["Sign In", "Register", "Forgot Password"].includes(requested)) window.location.hash = "/sign-in";
        return;
      }
      const restrictedRoute = ["Software & Development Office", "Simulation & Inspection Centre", "SDO Technical Inspection"].includes(requested);
      const safeRequested = (restrictedRoute && !isSoftwareOfficer) || (requested === "Super Admin Inspection" && !isSuperAdmin) ? "Community" : requested;
      setActive(["Sign In", "Register", "Forgot Password"].includes(safeRequested) ? "Community" : safeRequested);
    };
    window.addEventListener("hashchange", syncRoute);
    syncRoute();
    return () => window.removeEventListener("hashchange", syncRoute);
  }, [authReady, session, isSoftwareOfficer, isSuperAdmin]);

  const select = (item) => {
    if (item === "Member Profile") item = "My Profile";
    const authPages = ["Sign In", "Register", "Forgot Password"];
    if (authReady && !session && !authPages.includes(item)) item = "Sign In";
    if (["Software & Development Office", "Simulation & Inspection Centre", "SDO Technical Inspection"].includes(item) && !isSoftwareOfficer) item = "Community";
    if (item === "Super Admin Inspection" && !isSuperAdmin) item = "Community";
    if (authReady && session && authPages.includes(item)) item = "Community";
    if (session && !authPages.includes(item)) localStorage.setItem("iycon-last-member-route", item);
    setActive(item);
    setDrawerOpen(false);
    const slug = item.toLowerCase().replace(/\s+/g, "-");
    if (window.location.hash !== `#/${slug}`) window.location.hash = `/${slug}`;
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  if (verificationNumber) return <MembershipVerification membershipNumber={verificationNumber} />;
  if (!authReady) return <div className="iy-auth-loading" role="status">Securing your IYCON member space…</div>;

  if (!session) {
    return <div className="iy-auth-gate">
      {active === "Register"
        ? <Register onBack={() => select("Sign In")} onSignIn={() => select("Sign In")} onRegistered={() => select("Sign In")} />
        : active === "Forgot Password"
          ? <ForgotPassword onBack={() => select("Sign In")} onSignIn={() => select("Sign In")} />
          : <SignIn onBack={() => {}} onRegister={() => select("Register")} onForgot={() => select("Forgot Password")} onSignedIn={() => { const remembered=localStorage.getItem("iycon-last-member-route")||"Community"; setActive(remembered); window.location.hash="/"+remembered.toLowerCase().replace(/\s+/g,"-"); }} />}
    </div>;
  }

  const quick = [["Meet the Executives","users2","Meet the Executives"],["Competitions & Awards","trophy","Events"],["Communication Centre","message","Communication Centre"],["Meeting Centre","calendar","Meeting Centre"],["Finance","wallet","Finance"],["Events","calendar","Events"],["Documents","file","Documents"],["Cultural Heritage","image","Cultural Heritage"],["Constitution","landmark","Constitution & Governance"],["IYCON AI","zap","IYCON AI"]];
  return <div className={active === "Communication Centre" ? "app-shell app-shell-community" : "app-shell"}>
    <header className="utility-header">
      <a className="identity" href="#community" onClick={() => select("Community")}><img className="seal iycon-header-logo" src="/iycon-kaduna-logo.jpg" alt="IYCON official logo"/><span className="identity-text"><strong>IYCON <small>— IWO YOUTH COMMUNITY OF NIGERIA</small></strong><em>ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</em></span></a>
      <nav className="top-links iy-header-icon-nav" aria-label="Main navigation">{primaryLinks.map(item => <button key={item.route} aria-label={item.label+(item.route==="Communication Centre"&&unreadMessages>0?" ("+unreadMessages+" unread messages)":"")} title={item.label+(item.route==="Communication Centre"&&unreadMessages>0?" · "+unreadMessages+" unread":"")} className={active === item.route ? "top-link selected iy-header-icon-link" : "top-link iy-header-icon-link"} onClick={() => select(item.route)}><span className="iy-header-nav-icon"><Icon name={item.icon} size={19}/>{item.route==="Communication Centre"&&unreadMessages>0&&<span className="iy-message-count">{unreadMessages>99?"99+":unreadMessages}</span>}</span><span className="iy-header-nav-label">{item.label}</span></button>)}</nav>
      <div className="utility-actions"><label className="search-box"><Icon name="search" size={17}/><input aria-label="Search IYCON" placeholder="Search IYCON..."/></label><div className="iy-header-quick-wrap"><button className={"iy-header-quick-button iy-header-icon-only "+(quickMenuOpen?"active":"")} onClick={()=>setQuickMenuOpen(v=>!v)} aria-label="Quick access" title="Quick access" aria-expanded={quickMenuOpen}><Icon name="apps" size={22}/></button>{quickMenuOpen&&<div className="iy-header-quick-menu"><div className="iy-header-quick-title"><b>Important destinations</b><small>Quick access across IYCON</small></div>{quick.map(([label,icon,destination])=><button key={destination} onClick={()=>{setQuickMenuOpen(false);select(destination);}}><Icon name={icon} size={16}/><span>{label}</span><b>›</b></button>)}</div>}</div><button className="header-icon iy-meet-executives-button" aria-label="Meet the Executives" title="Meet the Executives" onClick={() => select("Meet the Executives")}><Icon name="users2" size={20}/></button><button className="header-icon iy-notification-bell" aria-label={"Notifications"+(unreadNotifications?" ("+unreadNotifications+" unread)":"")} onClick={() => select("Notifications")}><Icon name="bell"/>{unreadNotifications>0&&<span className="iy-notification-count">{unreadNotifications>99?"99+":unreadNotifications}</span>}</button><button type="button" className="account-pill" aria-label="Open My Profile" title="My Profile" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setDrawerOpen(false); setQuickMenuOpen(false); select("My Profile"); }}>{memberProfile?.avatar_url ? <img className="account-avatar" src={memberProfile.avatar_url} alt="Profile"/> : <span className="account-avatar">{(memberProfile?.full_name||memberProfile?.display_name||"M").trim().charAt(0).toUpperCase()}</span>}<span><b>{memberProfile?.full_name||memberProfile?.display_name||"My Account"}</b><small>Signed in</small></span><span className="down">⌄</span></button><button className="mobile-menu" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Icon name="menu"/></button></div>
    </header>
    {drawerOpen && <button className="drawer-scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)}/>}
    <aside className={drawerOpen ? "account-drawer open" : "account-drawer"} aria-hidden={!drawerOpen}>
      <div className="drawer-head"><div><span className="eyebrow">YOUR SPACE</span><h2>Account & services</h2></div><button className="close-button" onClick={() => setDrawerOpen(false)}>×</button></div>
      <div className="drawer-identity">{memberProfile?.avatar_url ? <img className="account-avatar big" src={memberProfile.avatar_url} alt="Profile"/> : <span className="account-avatar big">{(memberProfile?.full_name||memberProfile?.display_name||"M").trim().charAt(0).toUpperCase()}</span>}<div><strong>{memberProfile?.full_name||memberProfile?.display_name||"IYCON Member"}</strong><small>{session.user.email}</small></div></div>
      <p className="drawer-label">MEMBER SERVICES</p>{secondaryLinks.filter(item => (!["Software & Development Office", "Simulation & Inspection Centre", "SDO Technical Inspection"].includes(item) || isSoftwareOfficer) && (item !== "Super Admin Inspection" || isSuperAdmin)).map(item => <button key={item} className="drawer-link" onClick={() => select(item)}><span className={`drawer-icon drawer-icon-${secondaryLinks.indexOf(item)%8}`}><Icon name={({"Executive Headquarters":"landmark","Executive Offices":"landmark","Executive Connect":"message","My Profile":"users","Finance":"wallet","IYCON Voice":"megaphone","Cultural Heritage":"image","Constitution & Governance":"file","Design & Graphics":"image","Documents":"file","Reports":"calendar","Settings":"zap","Help & Support":"message"})[item] || "file"} size={17}/></span><span className="drawer-link-label">{item}</span><b>›</b></button>)}
      <button className="drawer-signin" onClick={async () => { await supabase?.auth.signOut(); setDrawerOpen(false); }}>Sign out of IYCON <span>↗</span></button>
      <div className="drawer-note">SECURE MEMBER SESSION <small>Your account access is protected. Sign out when using a shared device.</small></div>
    </aside>
    {active === "Events" && <main className="dashboard"><EventsCentre onBack={() => select("Community")} /></main>}
    {active === "Event Invitation Studio" && <main className="dashboard"><EventInvitationStudio onBack={() => select("Community")} /></main>}
    {active === "Design & Graphics" && <main className="dashboard"><DesignGraphicsCentre onBack={() => select("Community")} /></main>}
     {active === "Publication Approval Centre" && <main className="dashboard"><PublicationApprovalCentre onBack={() => select("Community")} /></main>}
    {active === "Iwo Anthem" && <main className="dashboard"><IwoAnthem onBack={() => select("Community")} /></main>}
    {active === "Face of the Week" && <main className="dashboard iy-face-fullscreen-page"><FaceOfWeek onBack={() => select("Community")} /></main>}
    {active === "Meet the Executives" && <main className="dashboard"><MeetTheExecutives onBack={() => select("Community")} /></main>}
    {active === "IYCON AI" && <main className="dashboard iycon-ai-page"><IYCONAI onBack={() => select("Community")} /></main>}
    {active === "Cultural Heritage" && <main className="dashboard heritage-centre-page"><CulturalHeritage onBack={() => select("Community")} /></main>}
    {active === "Heritage Review Desk" && <main className="dashboard heritage-centre-page"><HeritageReviewDesk onBack={() => select("Community")} /></main>}
    {active === "Administration Centre" && <main className="dashboard administration-centre-page"><AdministrationCentre onBack={() => select("Community")} /></main>}
    {active === "Software & Development Office" && <main className="dashboard executive-centre-page"><SoftwareDevelopmentOffice onBack={() => select("Community")} /></main>}
    {active === "SDO Technical Inspection" && <main className="dashboard iy-simulation-page"><SDOTechnicalInspection onBack={() => select("Community")} /></main>}
    {active === "Simulation & Inspection Centre" && <main className="dashboard iy-simulation-page"><SimulationCentre onBack={() => select("Community")} /></main>}
    {active === "Super Admin Inspection" && <main className="dashboard iy-simulation-page"><SuperAdminInspection onBack={() => select("Community")} /></main>}
    {active === "Constitution & Governance" && <main className="dashboard constitution-centre-page"><ConstitutionCentre onBack={() => select("Community")} /></main>}
    {active === "Meeting Register" && <main className="dashboard meeting-register-page"><MeetingRegister onBack={() => select("Community")} /></main>}
    <main className="dashboard meeting-centre-page iy-meeting-global-host"><MeetingCentre active={active === "Meeting Centre"} onBack={() => select("Community")} /></main>
    {active === "Finance" && <main className="dashboard finance-centre-page"><FinanceCentre initialTab={financeInitialTab} onBack={() => {setFinanceInitialTab("submit");select("Community");}} /></main>}
    {active === "Create Post" && <main className="dashboard"><CommunityPostComposer onBack={()=>select("Community")} onPublished={()=>select("Community")} /></main>}
    {active === "Community" && <main className="dashboard"><CommunityHome unreadMessages={unreadMessages} onNavigate={select} onOpenProfile={(id) => { setProfileUserId(id); select("Member Profile"); }} onMessageMember={(id)=>{if(id){setPendingDirectUserId(id);select("Communication Centre");}}} /></main>}
    {active === "Communication Centre" && <main className="dashboard chatrooms-centre-page"><ChatRooms openDirectUserId={pendingDirectUserId} onDirectOpened={()=>setPendingDirectUserId(null)} onBack={() => select("Community")} onOpenMeetingCentre={() => select("Meeting Centre")} onOpenAI={() => select("IYCON AI")} onOpenProfile={(id) => { setProfileUserId(id); select("Member Profile"); }} /></main>}
    {active === "Executives" && <main className="dashboard executive-directory-page"><ExecutiveDirectory onNavigate={select} onBack={() => select("Community")} /></main>}
    {active === "Executive Headquarters" && <main className="dashboard executive-centre-page"><ExecutiveHeadquarters onBack={() => select("Community")} /></main>}
    {active === "Executive Offices" && <main className="dashboard executive-offices-page"><ExecutiveOffices onBack={() => select("Executives")} onOpenReceiptGenerator={() => {setFinanceInitialTab("receipts");select("Finance");}} /></main>}
    {active === "Executive Register" && <main className="dashboard executive-register-page"><ExecutiveRegister onBack={() => select("Community")} /></main>}
    {active === "Executive Notification Centre" && <main className="dashboard executive-notifications-page"><ExecutiveNotifications onBack={() => select("Community")} /></main>}
    {active === "Executive Connect" && <main className="dashboard executive-connect-page"><ExecutiveConnect onBack={() => select("Community")} /></main>}
    {active === "Sign In" && <SignIn onBack={() => select("Community")} onRegister={() => select("Register")} onForgot={() => select("Forgot Password")} onSignedIn={() => select("My Profile")} />}
    {active === "Register" && <Register onBack={() => select("Community")} onSignIn={() => select("Sign In")} onRegistered={() => select("My Profile")} />}
    {active === "Forgot Password" && <ForgotPassword onBack={() => select("Community")} onSignIn={() => select("Sign In")} />}
    {active === "Member Directory" && <MemberDirectory onBack={() => select("Community")} onOpenProfile={(id) => { setProfileUserId(id); select("Member Profile"); }} />}
    {active === "My Profile" && <MemberProfile onBack={() => select("Community")} />}
    {active === "Member Profile" && <PublicProfile userId={profileUserId} onBack={() => select("Member Directory")} />}
    {active === "Documents" && <main className="dashboard member-services-page"><IYCONPublicLibrary onBack={() => select("Community")} /></main>}
    {active === "Settings" && <main className="dashboard settings-centre-page"><SettingsCentre onBack={() => select("Community")} onNavigate={select} /></main>}
    {active === "Notifications" && <main className="dashboard"><NotificationCentre onBack={() => select("Community")} onOpenChat={() => select("Communication Centre")} /></main>}
    {["Reports","Help & Support","IYCON Voice"].includes(active) && <main className="dashboard member-services-page"><MemberServices page={active} onBack={() => select("Community")} onNavigate={select} /></main>}
    {active !== "IYCON AI" && <button type="button" className="iycon-floating-ai" onClick={() => select("IYCON AI")} aria-label="Open IYCON AI"><span className="iycon-floating-ai-icon">✦</span><span className="iycon-floating-ai-copy"><b>IYCON AI</b><small>Ask your community assistant</small></span></button>}
    {active !== "Community" && active !== "Communication Centre" && <footer className="dashboard-footer"><span className="footer-brand"><span className="footer-brand-icon"><Icon name="landmark" size={18}/></span><span>© {new Date().getFullYear()} Iwo Youth Community of Nigeria (IYCON)</span></span><span className="footer-motto">One Community. One Vision. One Organised Future.</span><button className="footer-help-button" onClick={() => select("Help & Support")}><span className="footer-help-icon"><Icon name="message" size={15}/></span>Help &amp; Support</button></footer>}
    {active !== "Community" && active !== "Communication Centre" && <nav className="mobile-bottom-nav">{[["Community","users2"],["Events","calendar"],["Projects","folder"]].map(([label,icon],index)=><button key={label} onClick={()=>select(label)} className={active===label?"current":""}><span className={`mobile-nav-icon mobile-nav-icon-${index}`}><Icon name={icon} size={18}/></span>{label}</button>)}<button onClick={()=>setDrawerOpen(true)}><span className="mobile-nav-icon mobile-nav-icon-menu"><Icon name="menu" size={18}/></span>Menu</button></nav>}
  </div>;
}
export default App;
