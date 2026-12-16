import { useCallback, useEffect, useState } from "react";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { supabase } from "./auth/AuthContext.jsx";
import "./MeetingCentre.css";

const fmt = value => value ? new Date(value).toLocaleString([], { dateStyle:"medium", timeStyle:"short" }) : "Time to be confirmed";

export default function MeetingCentre({ onBack }) {
  const [meetings,setMeetings]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [showCreate,setShowCreate]=useState(false);
  const [busy,setBusy]=useState(false);
  const [session,setSession]=useState(null);
  const [form,setForm]=useState({title:"",description:"",meeting_type:"community",modality:"video",access_level:"invitation",starts_at:"",ends_at:""});
  const [filter,setFilter]=useState("all");

  const loadMeetings=useCallback(async()=>{
    if(!supabase){setError("Supabase is not configured yet. Connect Vercel to Supabase before using live meeting records.");setLoading(false);return;}
    setLoading(true);setError("");
    const {data,error:queryError}=await supabase.from("meetings").select("id,title,description,meeting_type,access_level,modality,status,starts_at,ends_at,provider,provider_room_name,host_id,created_at,meeting_participants(user_id,participant_role,invitation_status)").order("starts_at",{ascending:true});
    if(queryError)setError(queryError.message);else setMeetings(data||[]);
    setLoading(false);
  },[]);

  useEffect(()=>{loadMeetings();},[loadMeetings]);

  const createMeeting=async e=>{
    e.preventDefault();setNotice("");setError("");
    if(!supabase){setError("Supabase connection is not configured.");return;}
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user){setError("Please sign in before creating a meeting.");return;}
    if(form.starts_at && form.ends_at && new Date(form.ends_at)<=new Date(form.starts_at)){setError("The end time must be later than the start time.");return;}
    setBusy(true);
    const roomName="iycon-"+crypto.randomUUID();
    const payload={title:form.title.trim(),description:form.description.trim()||null,meeting_type:form.meeting_type,access_level:form.access_level,modality:form.modality,status:form.starts_at?"scheduled":"draft",starts_at:form.starts_at?new Date(form.starts_at).toISOString():null,ends_at:form.ends_at?new Date(form.ends_at).toISOString():null,timezone:"Africa/Lagos",provider:"livekit",provider_room_name:roomName,host_id:user.id};
    const {error:insertError}=await supabase.from("meetings").insert(payload);
    setBusy(false);
    if(insertError){setError(insertError.message);return;}
    setNotice("Meeting created. Invitees can join once the LiveKit credentials and token service are configured.");
    setForm({title:"",description:"",meeting_type:"community",modality:"video",access_level:"invitation",starts_at:"",ends_at:""});
    setShowCreate(false);loadMeetings();
  };

  const joinMeeting=async meeting=>{
    setError("");setNotice("");
    if(!supabase){setError("Supabase is not configured.");return;}
    const {data:{session:authSession}}=await supabase.auth.getSession();
    if(!authSession){setError("Please sign in to join a meeting.");return;}
    setBusy(true);
    try{
      const {data,error:tokenError}=await supabase.functions.invoke("meeting-token",{body:{meeting_id:meeting.id}});
      if(tokenError)throw tokenError;
      if(!data?.token||!data?.server_url)throw new Error(data?.error||"The meeting service did not return a connection token.");
      setSession({token:data.token,serverUrl:data.server_url,meeting});
    }catch(e){setError(e.message||"Unable to prepare the meeting room.");}
    setBusy(false);
  };

  const respond=async(meeting,accepted)=>{
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setError("Please sign in first.");return;}
    const {error:e}=await supabase.from("meeting_participants").update({invitation_status:accepted?"accepted":"declined",responded_at:new Date().toISOString()}).eq("meeting_id",meeting.id).eq("user_id",user.id);
    if(e)setError(e.message);else{setNotice(accepted?"Invitation accepted.":"Invitation declined.");loadMeetings();}
  };

  const visible=meetings.filter(m=>filter==="all"||(filter==="upcoming"&&["draft","scheduled"].includes(m.status))||(filter==="live"&&m.status==="live")||(filter==="past"&&["completed","cancelled"].includes(m.status)));
  const stats=[["Total meetings",meetings.length],["Upcoming",meetings.filter(m=>["draft","scheduled"].includes(m.status)).length],["Live now",meetings.filter(m=>m.status==="live").length],["Past records",meetings.filter(m=>["completed","cancelled"].includes(m.status)).length]];

  if(session)return <div className="iy-meeting-call"><div className="iy-call-top"><div><span>LIVE CONFERENCE</span><h2>{session.meeting.title}</h2></div><button onClick={()=>setSession(null)}>Leave meeting centre</button></div><LiveKitRoom token={session.token} serverUrl={session.serverUrl} connect={true} video={session.meeting.modality!=="voice"} audio={true} onDisconnected={()=>setSession(null)} data-lk-theme="default" className="iy-livekit-room"><VideoConference /></LiveKitRoom></div>;

  return <div className="iy-meeting-centre">
    <section className="iy-meeting-hero">
      <button className="iy-meeting-back" onClick={onBack}>← Back to Dashboard</button>
      <div className="iy-meeting-hero-content"><div><span className="iy-meeting-eyebrow">IYCON DIGITAL HEADQUARTERS · CONFERENCING</span><h1>Meeting Centre</h1><p>A secure space for community gatherings, committee sessions and executive meetings — in voice or video.</p><div className="iy-meeting-hero-tags"><span>● Private meeting rooms</span><span>HD voice & video</span><span>Meeting records</span></div></div><div className="iy-meeting-hero-art"> <span>◉</span><small>CONNECT<br/>WITH PURPOSE</small></div></div>
    </section>
    <div className="iy-meeting-stats">{stats.map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
    <div className="iy-meeting-toolbar"><div><span className="iy-meeting-eyebrow">YOUR MEETING SPACE</span><h2>Meetings & invitations</h2></div><button className="iy-create-meeting" onClick={()=>setShowCreate(v=>!v)}>＋ Schedule a meeting</button></div>
    {showCreate&&<form className="iy-meeting-form" onSubmit={createMeeting}><div className="iy-form-title"><div><span>NEW CONFERENCE</span><h3>Set up a meeting</h3></div><button type="button" onClick={()=>setShowCreate(false)}>×</button></div><label>Meeting title<input required maxLength="120" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. IYCON Executive Coordination Meeting"/></label><label>Description<textarea rows="3" maxLength="1200" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Purpose, background and expected outcomes"/></label><div className="iy-meeting-form-grid"><label>Meeting category<select value={form.meeting_type} onChange={e=>setForm({...form,meeting_type:e.target.value})}><option value="community">Community meeting</option><option value="executive_council">Executive council</option><option value="emergency_executive">Emergency executive</option><option value="committee">Committee meeting</option><option value="project_review">Project review</option><option value="finance_administration">Finance & administration</option><option value="voice">Voice session</option><option value="video">Video conference</option></select></label><label>Meeting format<select value={form.modality} onChange={e=>setForm({...form,modality:e.target.value})}><option value="video">Video conference</option><option value="voice">Voice only</option><option value="hybrid">Hybrid meeting</option></select></label><label>Who can access?<select value={form.access_level} onChange={e=>setForm({...form,access_level:e.target.value})}><option value="invitation">Invitation only</option><option value="executives">Executive participants</option><option value="members">Active members</option><option value="public">Public (signed-in users)</option></select></label><label>Start date & time<input type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>End date & time<input type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label></div><p className="iy-meeting-form-note">Times are interpreted in West Africa Time (Africa/Lagos). Invitation-only meetings require participants to be added by the host before they can join.</p><button className="iy-meeting-submit" disabled={busy}>{busy?"Creating meeting…":"Create meeting →"}</button></form>}
    {notice&&<div className="iy-meeting-notice">{notice}</div>}{error&&<div className="iy-meeting-error" role="alert">{error}</div>}
    <div className="iy-meeting-filters">{[["all","All meetings"],["upcoming","Upcoming"],["live","Live now"],["past","Past records"]].map(([id,label])=><button key={id} className={filter===id?"active":""} onClick={()=>setFilter(id)}>{label}</button>)}</div>
    {loading?<div className="iy-meeting-empty">Loading your meeting schedule…</div>:visible.length===0?<div className="iy-meeting-empty"><span>▣</span><h3>No meetings to display</h3><p>Meetings you host or are invited to will appear here. Create a meeting to get started.</p><button onClick={()=>setShowCreate(true)}>Schedule your first meeting</button></div>:<div className="iy-meeting-list">{visible.map(m=>{const {data:{user}}={data:{user:null}};return <article className="iy-meeting-card" key={m.id}><div className="iy-meeting-card-icon">{m.modality==="voice"?"🎙️":"▣"}</div><div className="iy-meeting-card-main"><div className="iy-meeting-card-top"><span className={"iy-meeting-status status-"+m.status}>{m.status.replace("_"," ")}</span><span>{m.access_level==="invitation"?"Invitation only":m.access_level}</span></div><h3>{m.title}</h3><p>{m.description||"No description provided."}</p><div className="iy-meeting-meta"><span>◷ {fmt(m.starts_at)}</span><span>{m.modality==="voice"?"Voice meeting":m.modality==="hybrid"?"Hybrid meeting":"Video meeting"}</span><span>{m.meeting_type.replaceAll("_"," ")}</span></div></div><div className="iy-meeting-card-actions"><button disabled={busy||m.status==="completed"||m.status==="cancelled"} onClick={()=>joinMeeting(m)}>{busy?"Please wait…":m.status==="live"?"Join live room":"Open meeting"}</button></div></article>})}</div>}
    <section className="iy-meeting-records"><div><span className="iy-meeting-eyebrow">ACCOUNTABILITY & CONTINUITY</span><h2>Every meeting leaves a record.</h2><p>Agendas, attendance, approved minutes, resolutions and assigned actions remain part of IYCON's institutional record — not tied to one officeholder.</p></div><div className="iy-record-pills"><span>Agenda & papers</span><span>Attendance register</span><span>Minutes & resolutions</span><span>Action tracking</span></div></section>
    <p className="iy-meeting-footnote">Live voice and video are powered by LiveKit. Meeting creation uses the IYCON Supabase database; joining requires the secure meeting-token Edge Function and LiveKit credentials to be configured.</p>
  </div>;
}
