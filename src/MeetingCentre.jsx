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
  const [connectionState,setConnectionState]=useState("connecting");
  const [showConnectionAlert,setShowConnectionAlert]=useState(true);
  const [callError,setCallError]=useState("");
  const [form,setForm]=useState({title:"",description:"",meeting_type:"community",modality:"video",access_level:"invitation",starts_at:"",ends_at:""});
  const [filter,setFilter]=useState("all");
  const [recordMeeting,setRecordMeeting]=useState(null);
  const [attendance,setAttendance]=useState([]);
  const [attendanceLoading,setAttendanceLoading]=useState(false);
  const [attendeeForm,setAttendeeForm]=useState({attendee_name:"",attendee_phone:"",attendance_status:"present"});
  const [recordTab,setRecordTab]=useState("attendance");
  const [recordForm,setRecordForm]=useState({agenda_title:"",agenda_description:"",minutes:"",resolution:"",highlight_title:"",highlight_summary:""});
  const [recordBusy,setRecordBusy]=useState(false);

  const loadMeetings=useCallback(async()=>{
    if(!supabase){setError("Supabase is not configured yet. Connect Vercel to Supabase before using live meeting records.");setLoading(false);return;}
    setLoading(true);setError("");
    const {data,error:queryError}=await supabase.from("meetings").select("id,title,description,meeting_type,access_level,modality,status,starts_at,ends_at,provider,provider_room_name,host_id,created_at,office_meeting_id,meeting_participants(user_id,participant_role,invitation_status)").order("starts_at",{ascending:true});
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
    setNotice("Meeting created with a LiveKit room. Invitees can join according to the meeting access settings.");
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
      setCallError("");setShowConnectionAlert(true);setConnectionState("connecting");setSession({token:data.token,serverUrl:data.server_url,meeting});
    }catch(e){setError(e.message||"Unable to prepare the meeting room.");}
    setBusy(false);
  };

  const respond=async(meeting,accepted)=>{
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setError("Please sign in first.");return;}
    const {error:e}=await supabase.from("meeting_participants").update({invitation_status:accepted?"accepted":"declined",responded_at:new Date().toISOString()}).eq("meeting_id",meeting.id).eq("user_id",user.id);
    if(e)setError(e.message);else{setNotice(accepted?"Invitation accepted.":"Invitation declined.");loadMeetings();}
  };

  const openMeetingRecords=async meeting=>{
    setRecordMeeting(meeting);setRecordTab("attendance");setError("");setNotice("");
    if(!supabase)return;
    setAttendanceLoading(true);
    const {data,error:e}=await supabase.from("meeting_attendance").select("*").eq("meeting_id",meeting.id).order("joined_at",{ascending:false});
    if(e)setError(e.message);else setAttendance(data||[]);
    setAttendanceLoading(false);
  };

  const addAttendee=async e=>{
    e.preventDefault();if(!recordMeeting||!attendeeForm.attendee_name.trim())return;
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setError("Please sign in first.");return;}
    setRecordBusy(true);
    const {error:e2}=await supabase.from("meeting_attendance").insert({
      meeting_id:recordMeeting.id,user_id:null,attendee_name:attendeeForm.attendee_name.trim(),
      attendee_phone:attendeeForm.attendee_phone.trim()||null,attendance_status:attendeeForm.attendance_status,
      attendance_source:"manual",recorded_by:user.id
    });
    setRecordBusy(false);
    if(e2){setError(e2.message);return;}
    setAttendeeForm({attendee_name:"",attendee_phone:"",attendance_status:"present"});
    setNotice("Attendee added to the meeting register.");
    openMeetingRecords(recordMeeting);
  };

  const saveMeetingRecord=async e=>{
    e.preventDefault();if(!recordMeeting)return;
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setError("Please sign in first.");return;}
    setRecordBusy(true);setError("");setNotice("");
    let result;
    if(recordTab==="agenda"){
      const {count}=await supabase.from("meeting_agenda_items").select("id",{count:"exact",head:true}).eq("meeting_id",recordMeeting.id);
      result=await supabase.from("meeting_agenda_items").insert({meeting_id:recordMeeting.id,title:recordForm.agenda_title.trim(),description:recordForm.agenda_description.trim()||null,sequence_no:(count||0)+1});
    }else if(recordTab==="minutes"){
      result=await supabase.from("meeting_minutes").upsert({meeting_id:recordMeeting.id,content:recordForm.minutes.trim(),status:"draft",prepared_by:user.id},{onConflict:"meeting_id"});
    }else if(recordTab==="resolutions"){
      result=await supabase.from("meeting_resolutions").insert({meeting_id:recordMeeting.id,resolution_text:recordForm.resolution.trim(),decision_status:"proposed",recorded_by:user.id});
    }else if(recordTab==="highlights"){
      result=await supabase.from("meeting_highlights").insert({meeting_id:recordMeeting.id,title:recordForm.highlight_title.trim(),summary:recordForm.highlight_summary.trim(),highlight_type:"summary",visibility:"members",status:"draft",created_by:user.id});
    }
    setRecordBusy(false);
    if(result?.error){setError(result.error.message);return;}
    setNotice("Meeting record saved successfully.");
    setRecordForm({agenda_title:"",agenda_description:"",minutes:"",resolution:"",highlight_title:"",highlight_summary:""});
  };

  const visible=meetings.filter(m=>filter==="all"||(filter==="upcoming"&&["draft","scheduled"].includes(m.status))||(filter==="live"&&m.status==="live")||(filter==="past"&&["completed","cancelled"].includes(m.status)));
  const stats=[["Total meetings",meetings.length],["Upcoming",meetings.filter(m=>["draft","scheduled"].includes(m.status)).length],["Live now",meetings.filter(m=>m.status==="live").length],["Past records",meetings.filter(m=>["completed","cancelled"].includes(m.status)).length]];

  if(session)return <div className="iy-meeting-call"><div className="iy-call-top"><div><span>LIVE CONFERENCE · {connectionState==="connected"?"CONNECTED":connectionState==="disconnected"?"CONNECTION INTERRUPTED":"CONNECTING"}</span><h2>{session.meeting.title}</h2></div><button onClick={()=>{setSession(null);setCallError("");setConnectionState("connecting");}}>Leave meeting</button></div>{showConnectionAlert&&(connectionState!=="connected"||callError)&&<div className="iy-call-connection-alert" role="status"><b>{connectionState==="disconnected"?"Connection interrupted":"Connecting to meeting"}</b><span>{callError||"The meeting interface will remain open while LiveKit attempts to reconnect. If the server reports an invalid token, the LiveKit URL, API key and API secret must all belong to the same LiveKit project."}</span><button onClick={()=>setShowConnectionAlert(false)}>Dismiss notice</button></div>}<LiveKitRoom token={session.token} serverUrl={session.serverUrl} connect={true} video={session.meeting.modality!=="voice"} audio={true} onConnected={()=>{setConnectionState("connected");setCallError("");setShowConnectionAlert(false);}} onDisconnected={()=>{setConnectionState("disconnected");setShowConnectionAlert(true);}} onError={error=>{const detail=error?.message||"LiveKit reported a meeting connection error.";setCallError(/token|unauthori[sz]ed|401/i.test(detail)?detail+" Check that LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are from the same LiveKit project, then redeploy this Edge Function.":detail);setShowConnectionAlert(true);setConnectionState("disconnected");}} data-lk-theme="default" className="iy-livekit-room"><VideoConference /></LiveKitRoom></div>;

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
    {loading?<div className="iy-meeting-empty">Loading your meeting schedule…</div>:visible.length===0?<div className="iy-meeting-empty"><span>▣</span><h3>No meetings to display</h3><p>Meetings you host or are invited to will appear here. Create a meeting to get started.</p><button onClick={()=>setShowCreate(true)}>Schedule your first meeting</button></div>:<div className="iy-meeting-list">{visible.map(m=><article className="iy-meeting-card" key={m.id}><div className="iy-meeting-card-icon">{m.modality==="voice"?"🎙️":"▣"}</div><div className="iy-meeting-card-main"><div className="iy-meeting-card-top"><span className={"iy-meeting-status status-"+m.status}>{m.status.replace("_"," ")}</span><span>{m.access_level==="invitation"?"Invitation only":m.access_level}</span>{m.office_meeting_id&&<span className="iy-meeting-office-origin">EXECUTIVE OFFICE</span>}</div><h3>{m.title}</h3><p>{m.description||"No description provided."}</p><div className="iy-meeting-meta"><span>◷ {fmt(m.starts_at)}</span><span>{m.modality==="voice"?"Voice meeting":m.modality==="hybrid"?"Hybrid meeting":"Video meeting"}</span><span>{m.meeting_type.replaceAll("_"," ")}</span>{m.office_meeting_id&&<span>Official office meeting</span>}</div></div><div className="iy-meeting-card-actions"><button disabled={busy||m.status==="completed"||m.status==="cancelled"} onClick={()=>joinMeeting(m)}>{busy?"Please wait…":m.status==="live"?"Join live room":"Open meeting"}</button><button className="iy-record-button" onClick={()=>openMeetingRecords(m)}>Meeting records</button></div></article>)}</div>}
    {recordMeeting&&<section className="iy-record-workspace">
      <div className="iy-record-workspace-head"><div><span className="iy-meeting-eyebrow">OFFICIAL MEETING REGISTER</span><h2>{recordMeeting.title}</h2><p>Attendance, agenda, minutes, resolutions and publishable highlights.</p></div><button onClick={()=>setRecordMeeting(null)}>Close ×</button></div>
      <div className="iy-record-tabs">{[["attendance","Attendance register"],["agenda","Agenda"],["minutes","Minutes"],["resolutions","Resolutions"],["highlights","Highlights"]].map(([id,label])=><button key={id} className={recordTab===id?"active":""} onClick={async()=>{setRecordTab(id);if(id==="attendance")openMeetingRecords(recordMeeting);}}>{label}</button>)}</div>
      {recordTab==="attendance"?<>
        <form className="iy-attendance-form" onSubmit={addAttendee}>
          <label>Attendee full name<input required value={attendeeForm.attendee_name} onChange={e=>setAttendeeForm({...attendeeForm,attendee_name:e.target.value})} placeholder="Enter member or guest name"/></label>
          <label>Phone (optional)<input value={attendeeForm.attendee_phone} onChange={e=>setAttendeeForm({...attendeeForm,attendee_phone:e.target.value})} placeholder="Phone number"/></label>
          <label>Attendance status<select value={attendeeForm.attendance_status} onChange={e=>setAttendeeForm({...attendeeForm,attendance_status:e.target.value})}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label>
          <button disabled={recordBusy}>{recordBusy?"Saving…":"＋ Add attendee"}</button>
        </form>
        <div className="iy-attendance-summary"><b>{attendance.length} register entries</b><span>{attendance.filter(a=>a.attendance_status==="present"||a.attendance_status==="late").length} present / late</span></div>
        {attendanceLoading?<p>Loading register…</p>:attendance.length?<div className="iy-attendance-list">{attendance.map(a=><article key={a.id}><div><b>{a.attendee_name||"Registered member"}</b><small>{a.attendee_phone||a.user_id||"Guest / member"}</small></div><span className={"iy-attendance-status "+a.attendance_status}>{(a.attendance_status||"present").replace("_"," ")}</span><time>{a.joined_at?new Date(a.joined_at).toLocaleString(): "Manual entry"}</time></article>)}</div>:<p className="iy-record-empty">No attendance entries recorded for this meeting yet.</p>}
      </>:<form className="iy-record-entry-form" onSubmit={saveMeetingRecord}>
        {recordTab==="agenda"&&<><label>Agenda item<input required value={recordForm.agenda_title} onChange={e=>setRecordForm({...recordForm,agenda_title:e.target.value})}/></label><label>Description / notes<textarea rows="3" value={recordForm.agenda_description} onChange={e=>setRecordForm({...recordForm,agenda_description:e.target.value})}/></label></>}
        {recordTab==="minutes"&&<label>Meeting minutes<textarea required rows="8" value={recordForm.minutes} onChange={e=>setRecordForm({...recordForm,minutes:e.target.value})} placeholder="Opening, attendance, matters arising, discussions, decisions and closing…"/></label>}
        {recordTab==="resolutions"&&<label>Resolution / decision text<textarea required rows="4" value={recordForm.resolution} onChange={e=>setRecordForm({...recordForm,resolution:e.target.value})}/></label>}
        {recordTab==="highlights"&&<><label>Highlight title<input required value={recordForm.highlight_title} onChange={e=>setRecordForm({...recordForm,highlight_title:e.target.value})}/></label><label>Summary<textarea required rows="5" value={recordForm.highlight_summary} onChange={e=>setRecordForm({...recordForm,highlight_summary:e.target.value})}/></label><small>Highlights are saved as drafts. Publishing permissions remain with the meeting host or Super Administrator.</small></>}
        <button disabled={recordBusy}>{recordBusy?"Saving…":"Save "+recordTab}</button>
      </form>}
    </section>}
    <section className="iy-meeting-records"><div><span className="iy-meeting-eyebrow">ACCOUNTABILITY & CONTINUITY</span><h2>Every meeting leaves a record.</h2><p>Agendas, attendance, approved minutes, resolutions and assigned actions remain part of IYCON's institutional record — not tied to one officeholder.</p></div><div className="iy-record-pills"><span>Agenda & papers</span><span>Attendance register</span><span>Minutes & resolutions</span><span>Action tracking</span></div></section>
    <p className="iy-meeting-footnote">Live voice and video are powered by LiveKit. Joining uses a secure, signed meeting token and the meeting access rules.</p>
  </div>;
}
