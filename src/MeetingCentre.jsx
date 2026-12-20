import { useCallback, useEffect, useState } from "react";
import AgoraMeetingRoom from "./AgoraMeetingRoom.jsx";
import { supabase } from "./auth/AuthContext.jsx";
import "./MeetingCentre.css";

const fmt = value => value ? new Date(value).toLocaleString([], { dateStyle:"medium", timeStyle:"short" }) : "Time to be confirmed";

export default function MeetingCentre({ onBack, active = true }) {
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
  const [centreMode,setCentreMode]=useState("all");
  const [recordMeeting,setRecordMeeting]=useState(null);
  const [attendance,setAttendance]=useState([]);
  const [recordRows,setRecordRows]=useState([]);
  const [attendanceLoading,setAttendanceLoading]=useState(false);
  const [attendeeForm,setAttendeeForm]=useState({attendee_name:"",attendee_phone:"",attendance_status:"present"});
  const [recordTab,setRecordTab]=useState("attendance");
  const [recordForm,setRecordForm]=useState({agenda_title:"",agenda_description:"",minutes:"",resolution:"",action_title:"",action_description:"",action_due:"",highlight_title:"",highlight_summary:""});
  const [recordBusy,setRecordBusy]=useState(false);
  const [minimized,setMinimized]=useState(false);
  const [alertDetails,setAlertDetails]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [pipPosition,setPipPosition]=useState({x:18,y:90});
  const [inviteMeeting,setInviteMeeting]=useState(null);
  const [inviteDirectory,setInviteDirectory]=useState([]);
  const [inviteSearch,setInviteSearch]=useState("");
  const [selectedInvitees,setSelectedInvitees]=useState([]);
  const [inviteBusy,setInviteBusy]=useState(false);
  const [inviteLoading,setInviteLoading]=useState(false);


  const loadMeetings=useCallback(async()=>{
    if(!supabase){setError("Supabase is not configured yet. Connect Vercel to Supabase before using live meeting records.");setLoading(false);return;}
    setLoading(true);setError("");
    const {data,error:queryError}=await supabase.from("meetings").select("id,title,description,meeting_type,access_level,modality,status,starts_at,ends_at,provider,provider_room_name,host_id,created_at,office_meeting_id,archived_at,meeting_participants(user_id,participant_role,invitation_status)").order("starts_at",{ascending:false});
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
    const payload={title:form.title.trim(),description:form.description.trim()||null,meeting_type:form.meeting_type,access_level:form.access_level,modality:form.modality,status:form.starts_at?"scheduled":"draft",starts_at:form.starts_at?new Date(form.starts_at).toISOString():null,ends_at:form.ends_at?new Date(form.ends_at).toISOString():null,timezone:"Africa/Lagos",provider:"agora",provider_room_name:roomName,host_id:user.id};
    const {error:insertError}=await supabase.from("meetings").insert(payload);
    setBusy(false);
    if(insertError){setError(insertError.message);return;}
    setNotice("Meeting created with a secure Agora room. Invitees can join according to the meeting access settings.");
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
      const {data,error:roomError}=await supabase.functions.invoke("meeting-token",{body:{meeting_id:meeting.id}});
      if(roomError)throw roomError;
      if(!data?.channel||!data?.token||!data?.app_id||!data?.uid)throw new Error(data?.error||"The meeting service did not return complete Agora authentication details.");
      setCallError("");setShowConnectionAlert(true);setConnectionState("connecting");setSession({channel:data.channel,displayName:data.display_name,appId:data.app_id,uid:data.uid,token:data.token,modality:data.modality,meeting});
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

  const loadRecordRows=async(tab=recordTab,meeting=recordMeeting)=>{
    if(!meeting)return;
    const table={agenda:"meeting_agenda_items",minutes:"meeting_minutes",resolutions:"meeting_resolutions",actions:"meeting_action_items",highlights:"meeting_highlights"}[tab];
    if(!table){setRecordRows([]);return;}
    const {data,error:e}=await supabase.from(table).select("*").eq("meeting_id",meeting.id).order("created_at",{ascending:false});
    if(e){setError(e.message);setRecordRows([]);}else setRecordRows(data||[]);
  };
  const editMeetingRecord=async row=>{
    const fields={agenda:["title","description"],minutes:["content"],resolutions:["resolution_text"],actions:["title","description"],highlights:["title","summary"]}[recordTab]||[];
    const changes={};
    for(const field of fields){const value=window.prompt("Edit "+field.replaceAll("_"," "),row[field]||"");if(value===null)return;if(field==="title"||field==="content"||field==="resolution_text"||field==="summary"){if(!value.trim()){setError("This field cannot be empty.");return;}}changes[field]=value.trim()||null;}
    if(recordTab==="minutes"&&row.status==="approved"||recordTab==="resolutions"&&["adopted","approved"].includes(row.decision_status)||recordTab==="highlights"&&row.status==="published"){setError("Approved or published institutional records cannot be edited here. Use the formal correction process.");return;}
    setRecordBusy(true);const table={agenda:"meeting_agenda_items",minutes:"meeting_minutes",resolutions:"meeting_resolutions",actions:"meeting_action_items",highlights:"meeting_highlights"}[recordTab];
    const {error:e}=await supabase.from(table).update(changes).eq("id",row.id);
    setRecordBusy(false);if(e){setError(e.message);return;}setNotice("Meeting record updated.");loadRecordRows();
  };
  const deleteMeetingRecord=async row=>{
    const protectedRecord=recordTab==="minutes"&&row.status==="approved"||recordTab==="resolutions"&&["adopted","approved"].includes(row.decision_status)||recordTab==="highlights"&&row.status==="published";
    if(protectedRecord){setError("Approved minutes, adopted resolutions and published highlights are protected as official records.");return;}
    if(!window.confirm("Delete this "+recordTab+" entry?"))return;
    const table={agenda:"meeting_agenda_items",minutes:"meeting_minutes",resolutions:"meeting_resolutions",actions:"meeting_action_items",highlights:"meeting_highlights"}[recordTab];
    const {error:e}=await supabase.from(table).delete().eq("id",row.id);
    if(e){setError(e.message);return;}setRecordRows(old=>old.filter(x=>x.id!==row.id));setNotice("Meeting entry deleted.");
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

  const deleteAttendance=async row=>{if(!window.confirm("Remove this attendance entry from the register?"))return;const {error:e}=await supabase.from("meeting_attendance").delete().eq("id",row.id);if(e){setError(e.message);return;}setAttendance(old=>old.filter(x=>x.id!==row.id));setNotice("Attendance entry removed.");};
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
    }else if(recordTab==="actions"){
      result=await supabase.from("meeting_action_items").insert({meeting_id:recordMeeting.id,title:recordForm.action_title.trim(),description:recordForm.action_description.trim()||null,due_at:recordForm.action_due?new Date(recordForm.action_due).toISOString():null,created_by:user.id,assigned_to:user.id,status:"open"});
    }else if(recordTab==="highlights"){
      result=await supabase.from("meeting_highlights").insert({meeting_id:recordMeeting.id,title:recordForm.highlight_title.trim(),summary:recordForm.highlight_summary.trim(),highlight_type:"summary",visibility:"members",status:"draft",created_by:user.id});
    }
    setRecordBusy(false);
    if(result?.error){setError(result.error.message);return;}
    setNotice("Meeting record saved successfully.");
    await loadRecordRows(recordTab,recordMeeting);
    setRecordForm({agenda_title:"",agenda_description:"",minutes:"",resolution:"",action_title:"",action_description:"",action_due:"",highlight_title:"",highlight_summary:""});
  };


  const openInvitePanel=async meeting=>{
    setInviteMeeting(meeting);setInviteSearch("");setSelectedInvitees([]);setInviteLoading(true);setError("");
    const {data,error:e}=await supabase.from("member_directory").select("id,full_name,avatar_url").order("full_name",{ascending:true}).limit(1500);
    if(e)setError("Member directory unavailable: "+e.message);else setInviteDirectory((data||[]).filter(m=>m.id!==meeting.host_id));
    setInviteLoading(false);
  };
  const manageParticipantRole=async(participantId,role)=>{
    if(!inviteMeeting)return;
    const {error:e}=await supabase.rpc("iycon_host_set_meeting_participant_role",{p_meeting_id:inviteMeeting.id,p_user_id:participantId,p_role:role});
    if(e){setError("Could not update participant role: "+e.message);return;}
    setInviteMeeting(old=>old?({...old,meeting_participants:(old.meeting_participants||[]).map(p=>p.user_id===participantId?{...p,participant_role:role}:p)}):old);
    setNotice(role==="co_host"?"Participant promoted to co-host.":role==="presenter"?"Presenter role updated.":"Participant role updated.");
    await loadMeetings();
  };
  const removeMeetingParticipant=async participantId=>{
    if(!inviteMeeting||!window.confirm("Remove this person from the meeting? Their invitation history will be retained."))return;
    const {error:e}=await supabase.rpc("iycon_host_remove_meeting_participant",{p_meeting_id:inviteMeeting.id,p_user_id:participantId});
    if(e){setError("Could not remove participant: "+e.message);return;}
    setInviteMeeting(old=>old?({...old,meeting_participants:(old.meeting_participants||[]).map(p=>p.user_id===participantId?{...p,invitation_status:"removed"}:p)}):old);
    setNotice("Participant removed. Their meeting access has been revoked.");
    await loadMeetings();
  };
  const sendMeetingInvitations=async()=>{
    if(!inviteMeeting||!selectedInvitees.length)return;
    setInviteBusy(true);setError("");setNotice("");
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setInviteBusy(false);setError("Please sign in first.");return;}
    const existing=(inviteMeeting.meeting_participants||[]).map(p=>p.user_id);
    const fresh=selectedInvitees.filter(id=>!existing.includes(id));
    if(!fresh.length){setInviteBusy(false);setNotice("Those members are already on the invitation list.");return;}
    const {error:e}=await supabase.from("meeting_participants").insert(fresh.map(id=>({meeting_id:inviteMeeting.id,user_id:id,participant_role:"participant",invitation_status:"invited",invited_by:user.id})));
    setInviteBusy(false);
    if(e){setError("Invitations could not be saved: "+e.message);return;}
    setNotice(fresh.length+" meeting invitation(s) created.");
    setInviteMeeting(null);setSelectedInvitees([]);loadMeetings();
  };
  const visible=meetings.filter(m=>(centreMode==="all"||(centreMode==="voice"&&m.modality==="voice")||(centreMode==="video"&&m.modality!=="voice"))&&(filter==="archived"?!!m.archived_at:!m.archived_at)&&(filter==="all"||filter==="archived"||(filter==="upcoming"&&["draft","scheduled"].includes(m.status))||(filter==="live"&&m.status==="live")||(filter==="past"&&["completed","cancelled"].includes(m.status))));
  const stats=[["Total meetings",meetings.filter(m=>!m.archived_at).length],["Upcoming",meetings.filter(m=>!m.archived_at&&["draft","scheduled"].includes(m.status)).length],["Live now",meetings.filter(m=>!m.archived_at&&m.status==="live").length],["Archived",meetings.filter(m=>!!m.archived_at).length]];
  const archiveMeeting=async meeting=>{if(!window.confirm("Archive this meeting? Its official attendance, agenda, minutes, resolutions and actions will be preserved."))return;setBusy(true);const {data:{user}}=await supabase.auth.getUser();const {error:e}=await supabase.from("meetings").update({archived_at:new Date().toISOString(),archived_by:user?.id||null}).eq("id",meeting.id);setBusy(false);if(e){setError(e.message);return;}setNotice("Meeting archived. Its official records remain preserved.");if(recordMeeting?.id===meeting.id)setRecordMeeting(null);loadMeetings();};
  const deleteMeeting=async meeting=>{if(!window.confirm("Remove this meeting from the active Meeting Centre? The meeting and ALL its attendance, agenda, minutes, resolutions, actions, recordings and chat records will be preserved in Archived meetings."))return;setBusy(true);const {data:{user}}=await supabase.auth.getUser();const {error:e}=await supabase.from("meetings").update({archived_at:new Date().toISOString(),archived_by:user?.id||null}).eq("id",meeting.id);setBusy(false);if(e){setError(e.message);return;}setNotice("Meeting removed from the active list. All historical records have been preserved in Archived meetings.");if(recordMeeting?.id===meeting.id)setRecordMeeting(null);loadMeetings();};

  useEffect(()=>{document.body.classList.toggle("iylys-call-expanded",!!session&&expanded);return()=>document.body.classList.remove("iylys-call-expanded");},[session,expanded]);
  useEffect(()=>{const sync=()=>{if(!document.fullscreenElement)setExpanded(false);};document.addEventListener("fullscreenchange",sync);return()=>document.removeEventListener("fullscreenchange",sync);},[]);

  const maximizeCall=async()=>{setMinimized(false);if(!active){window.location.hash="/meeting-centre";}setExpanded(true);try{await document.documentElement.requestFullscreen?.();}catch{}};
  const minimizeCall=()=>{setExpanded(false);setMinimized(true);if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});};

  const retryMeetingConnection=async()=>{
    if(!session?.meeting||busy)return;
    const meeting=session.meeting;
    setSession(null);
    setCallError("");
    setConnectionState("connecting");
    setShowConnectionAlert(true);
    await new Promise(resolve=>setTimeout(resolve,120));
    await joinMeeting(meeting);
  };

  if(session)return <AgoraMeetingRoom key={session.channel} session={session} minimized={minimized} onConnectionChange={setConnectionState} onError={message=>{setCallError(message);setShowConnectionAlert(true);setConnectionState("disconnected");}} onMaximize={maximizeCall} onMinimize={minimizeCall} onLeave={async()=>{try{await supabase.functions.invoke("meeting-token",{body:{meeting_id:session.meeting.id,action:"leave"}});}catch{}setSession(null);setMinimized(false);setExpanded(false);setCallError("");setConnectionState("connecting");}} />;

  if(!active)return null;
  return <div className="iy-meeting-centre">
    <section className="iy-meeting-hero">
      <button className="iy-meeting-back" onClick={onBack}>← Back to Dashboard</button>
      <div className="iy-meeting-hero-content"><div><span className="iy-meeting-eyebrow">IYCON DIGITAL HEADQUARTERS · CONFERENCING</span><h1>Meeting Centre</h1><p>A coordinated space for community gatherings, committee sessions and meetings — with account-checked entry and voice or video conferencing.</p><div className="iy-meeting-hero-tags"><span>● Account-checked entry</span><span>HD voice & video</span><span>Meeting records</span></div></div><div className="iy-meeting-hero-art"> <span>◉</span><small>CONNECT<br/>WITH PURPOSE</small></div></div>
    </section>
    <div className="iy-meeting-stats">{stats.map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
    <div className="iy-meeting-centre-switch" role="tablist" aria-label="Meeting centre"><button className={centreMode==="video"?"active":""} onClick={()=>{setCentreMode("video");setForm(v=>({...v,modality:"video"}));}}>▣ Video Meeting Centre <small>Camera, screen sharing & collaboration</small></button><button className={centreMode==="voice"?"active":""} onClick={()=>{setCentreMode("voice");setForm(v=>({...v,modality:"voice"}));}}>◖ Voice Meeting Centre <small>Audio-first, focused conversations</small></button><button className={centreMode==="all"?"active":""} onClick={()=>setCentreMode("all")}>All meetings</button></div><div className="iy-meeting-toolbar"><div><span className="iy-meeting-eyebrow">YOUR MEETING SPACE</span><h2>{centreMode==="voice"?"Voice meetings":centreMode==="video"?"Video meetings":"Meetings & invitations"}</h2></div><button className="iy-create-meeting" onClick={()=>{setForm(v=>({...v,modality:centreMode==="voice"?"voice":centreMode==="video"?"video":v.modality}));setShowCreate(v=>!v);}}>＋ Schedule a meeting</button></div>
    {showCreate&&<form className="iy-meeting-form" onSubmit={createMeeting}><div className="iy-form-title"><div><span>NEW CONFERENCE</span><h3>Set up a meeting</h3></div><button type="button" onClick={()=>setShowCreate(false)}>×</button></div><label>Meeting title<input required maxLength="120" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. IYCON Executive Coordination Meeting"/></label><label>Description<textarea rows="3" maxLength="1200" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Purpose, background and expected outcomes"/></label><div className="iy-meeting-form-grid"><label>Meeting category<select value={form.meeting_type} onChange={e=>setForm({...form,meeting_type:e.target.value})}><option value="community">Community meeting</option><option value="executive_council">Executive council</option><option value="emergency_executive">Emergency executive</option><option value="committee">Committee meeting</option><option value="project_review">Project review</option><option value="finance_administration">Finance & administration</option><option value="voice">Voice session</option><option value="video">Video conference</option></select></label><label>Meeting format<select value={form.modality} onChange={e=>setForm({...form,modality:e.target.value})}><option value="video">Video conference</option><option value="voice">Voice only</option><option value="hybrid">Hybrid meeting</option></select></label><label>Who can access?<select value={form.access_level} onChange={e=>setForm({...form,access_level:e.target.value})}><option value="invitation">Invitation only</option><option value="executives">Executive participants</option><option value="members">Active members</option><option value="public">Public (signed-in users)</option></select></label><label>Start date & time<input type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>End date & time<input type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label></div><p className="iy-meeting-form-note">Times are interpreted in West Africa Time (Africa/Lagos). Invitation-only meetings require participants to be added by the host before they can join. Agora access is checked by IYCON before a participant receives a secure meeting token. Meetings support up to 25 connected participants, including the host.</p><button className="iy-meeting-submit" disabled={busy}>{busy?"Creating meeting…":"Create meeting →"}</button></form>}
    {notice&&<div className="iy-meeting-notice">{notice}</div>}{error&&<div className="iy-meeting-error" role="alert">{error}</div>}
    <div className="iy-meeting-filters">{[["all","All meetings"],["upcoming","Upcoming"],["live","Live now"],["past","Past records"],["archived","Archived"]].map(([id,label])=><button key={id} className={filter===id?"active":""} onClick={()=>setFilter(id)}>{label}</button>)}</div>
    {loading?<div className="iy-meeting-empty">Loading your meeting schedule…</div>:visible.length===0?<div className="iy-meeting-empty"><span>▣</span><h3>No meetings to display</h3><p>Meetings you host or are invited to will appear here. Create a meeting to get started.</p><button onClick={()=>setShowCreate(true)}>Schedule your first meeting</button></div>:<div className="iy-meeting-list">{visible.map(m=><article className="iy-meeting-card" key={m.id}><div className="iy-meeting-card-icon">{m.modality==="voice"?"🎙️":"▣"}</div><div className="iy-meeting-card-main"><div className="iy-meeting-card-top"><span className={"iy-meeting-status status-"+m.status}>{m.status.replace("_"," ")}</span><span>{m.access_level==="invitation"?"Invitation only":m.access_level}</span>{m.office_meeting_id&&<span className="iy-meeting-office-origin">EXECUTIVE OFFICE</span>}</div><h3>{m.title}</h3><p>{m.description||"No description provided."}</p><div className="iy-meeting-meta"><span>◷ {fmt(m.starts_at)}</span><span>{m.modality==="voice"?"Voice meeting":m.modality==="hybrid"?"Hybrid meeting":"Video meeting"}</span><span>{m.meeting_type.replaceAll("_"," ")}</span>{m.office_meeting_id&&<span>Official office meeting</span>}</div></div><div className="iy-meeting-card-actions"><button disabled={busy||m.status==="completed"||m.status==="cancelled"} onClick={()=>joinMeeting(m)}>{busy?"Please wait…":m.status==="live"?"Join live room":"Open meeting"}</button><button className="iy-record-button" onClick={()=>openMeetingRecords(m)}>Meeting records</button><button className="iy-record-button" onClick={()=>openInvitePanel(m)}>＋ Invite / manage</button><details className="iy-meeting-actions-menu"><summary aria-label="Meeting actions">⋮</summary><div>{!m.archived_at&&<button type="button" onClick={()=>archiveMeeting(m)}>Archive meeting</button>}<button type="button" className="danger" onClick={()=>deleteMeeting(m)}>Delete meeting</button></div></details>{m.archived_at&&<span className="iy-meeting-archived-label">Archived</span>}</div></article>)}</div>}

    {inviteMeeting&&<section className="iy-record-workspace iy-invite-workspace">
      <div className="iy-record-workspace-head"><div><span className="iy-meeting-eyebrow">MEETING INVITATIONS</span><h2>{inviteMeeting.title}</h2><p>Select members from the official IYCON member directory.</p></div><button onClick={()=>setInviteMeeting(null)}>Close ×</button></div>
      <input className="iy-invite-search" value={inviteSearch} onChange={e=>setInviteSearch(e.target.value)} placeholder="Search members by name…"/>
      {inviteLoading?<p>Loading member directory…</p>:<div className="iy-invite-grid">{inviteDirectory.filter(m=>(m.full_name||"").toLowerCase().includes(inviteSearch.toLowerCase())&&!(inviteMeeting.meeting_participants||[]).some(p=>p.user_id===m.id)).map(m=><label className="iy-invite-person" key={m.id}><input type="checkbox" checked={selectedInvitees.includes(m.id)} onChange={e=>setSelectedInvitees(old=>e.target.checked?[...old,m.id]:old.filter(id=>id!==m.id))}/>{m.avatar_url?<img src={m.avatar_url} alt=""/>:<span>{(m.full_name||"I").slice(0,1).toUpperCase()}</span>}<b>{m.full_name||"IYCON Member"}</b></label>)}</div>}
      {!inviteLoading&&!inviteDirectory.length&&<p className="iy-record-empty">No directory members were returned.</p>}
      <div className="iy-invite-footer"><span>{selectedInvitees.length} member(s) selected</span><button disabled={inviteBusy||!selectedInvitees.length} onClick={sendMeetingInvitations}>{inviteBusy?"Sending…":"Send invitations →"}</button></div>
      <div className="iy-participant-management">
        <div className="iy-record-entry-list-head"><b>Current participants & access</b><span>{(inviteMeeting.meeting_participants||[]).filter(p=>p.invitation_status!=="removed").length} active invitation(s)</span></div>
        {(inviteMeeting.meeting_participants||[]).filter(p=>p.invitation_status!=="removed").map(p=>{
          const person=inviteDirectory.find(m=>m.id===p.user_id);
          return <article className="iy-managed-participant" key={p.user_id}>
            <div><b>{person?.full_name||"IYCON member"}</b><small>{p.invitation_status||"invited"}</small></div>
            <select aria-label="Participant role" value={p.participant_role||"participant"} onChange={e=>manageParticipantRole(p.user_id,e.target.value)}>
              <option value="participant">Participant</option><option value="presenter">Presenter</option><option value="co_host">Co-host</option>
            </select>
            <button type="button" className="iy-remove-participant" onClick={()=>removeMeetingParticipant(p.user_id)}>Remove</button>
          </article>;
        })}
        {!(inviteMeeting.meeting_participants||[]).length&&<p className="iy-record-empty">No invited participants yet.</p>}
      </div>
    </section>}
    {recordMeeting&&<section className="iy-record-workspace">
      <div className="iy-record-workspace-head"><div><span className="iy-meeting-eyebrow">OFFICIAL MEETING REGISTER</span><h2>{recordMeeting.title}</h2><p>Attendance, agenda, minutes, resolutions and publishable highlights.</p></div><button onClick={()=>setRecordMeeting(null)}>Close ×</button></div>
      <div className="iy-record-tabs">{[["attendance","Attendance register"],["agenda","Agenda"],["minutes","Minutes"],["resolutions","Resolutions"],["actions","Action tracking"],["highlights","Highlights"]].map(([id,label])=><button key={id} className={recordTab===id?"active":""} onClick={async()=>{setRecordTab(id);if(id==="attendance")openMeetingRecords(recordMeeting);else loadRecordRows(id,recordMeeting);}}>{label}</button>)}</div>
      {recordTab==="attendance"?<>
        <form className="iy-attendance-form" onSubmit={addAttendee}>
          <label>Attendee full name<input required value={attendeeForm.attendee_name} onChange={e=>setAttendeeForm({...attendeeForm,attendee_name:e.target.value})} placeholder="Enter member or guest name"/></label>
          <label>Phone (optional)<input value={attendeeForm.attendee_phone} onChange={e=>setAttendeeForm({...attendeeForm,attendee_phone:e.target.value})} placeholder="Phone number"/></label>
          <label>Attendance status<select value={attendeeForm.attendance_status} onChange={e=>setAttendeeForm({...attendeeForm,attendance_status:e.target.value})}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label>
          <button disabled={recordBusy}>{recordBusy?"Saving…":"＋ Add attendee"}</button>
        </form>
        <div className="iy-attendance-summary"><b>{attendance.length} register entries</b><span>{attendance.filter(a=>a.attendance_status==="present"||a.attendance_status==="late").length} present / late</span></div>
        {attendanceLoading?<p>Loading register…</p>:attendance.length?<div className="iy-attendance-list">{attendance.map(a=><article key={a.id}><div><b>{a.attendee_name||"Registered member"}</b><small>{a.attendee_phone||a.user_id||"Guest / member"}</small></div><span className={"iy-attendance-status "+a.attendance_status}>{(a.attendance_status||"present").replace("_"," ")}</span><time>{a.joined_at?new Date(a.joined_at).toLocaleString(): "Manual entry"}</time><details className="iy-record-entry-menu"><summary aria-label="Attendance actions">⋮</summary><div><button type="button" className="danger" onClick={()=>deleteAttendance(a)}>Remove entry</button></div></details></article>)}</div>:<p className="iy-record-empty">No attendance entries recorded for this meeting yet.</p>}
      </>:<form className="iy-record-entry-form" onSubmit={saveMeetingRecord}>
        {recordTab==="agenda"&&<><label>Agenda item<input required value={recordForm.agenda_title} onChange={e=>setRecordForm({...recordForm,agenda_title:e.target.value})}/></label><label>Description / notes<textarea rows="3" value={recordForm.agenda_description} onChange={e=>setRecordForm({...recordForm,agenda_description:e.target.value})}/></label></>}
        {recordTab==="minutes"&&<label>Meeting minutes<textarea required rows="8" value={recordForm.minutes} onChange={e=>setRecordForm({...recordForm,minutes:e.target.value})} placeholder="Opening, attendance, matters arising, discussions, decisions and closing…"/></label>}
        {recordTab==="resolutions"&&<label>Resolution / decision text<textarea required rows="4" value={recordForm.resolution} onChange={e=>setRecordForm({...recordForm,resolution:e.target.value})}/></label>}{recordTab==="actions"&&<><label>Action / task<input required value={recordForm.action_title} onChange={e=>setRecordForm({...recordForm,action_title:e.target.value})} placeholder="What must be completed?"/></label><label>Action details<textarea rows="3" value={recordForm.action_description} onChange={e=>setRecordForm({...recordForm,action_description:e.target.value})}/></label><label>Due date<input type="datetime-local" value={recordForm.action_due} onChange={e=>setRecordForm({...recordForm,action_due:e.target.value})}/></label><small>This action will be assigned to your account. You can update its status in the action register.</small></>}
        {recordTab==="highlights"&&<><label>Highlight title<input required value={recordForm.highlight_title} onChange={e=>setRecordForm({...recordForm,highlight_title:e.target.value})}/></label><label>Summary<textarea required rows="5" value={recordForm.highlight_summary} onChange={e=>setRecordForm({...recordForm,highlight_summary:e.target.value})}/></label><small>Highlights are saved as drafts. Publishing permissions remain with the meeting host or Super Administrator.</small></>}
        <button disabled={recordBusy}>{recordBusy?"Saving…":"Save "+recordTab}</button>
      </form>}
      {recordTab!=="attendance"&&<div className="iy-record-entry-list"><div className="iy-record-entry-list-head"><b>Saved {recordTab} entries</b><span>{recordRows.length} record(s)</span></div>{recordRows.map(row=><article key={row.id}><div><b>{row.title||row.resolution_text||row.content?.slice(0,90)||row.summary||"Meeting entry"}</b><p>{row.description||row.summary||row.content||row.due_at||row.status||row.decision_status||""}</p></div><details className="iy-record-entry-menu"><summary aria-label="Record actions">⋮</summary><div><button type="button" onClick={()=>editMeetingRecord(row)}>Edit</button><button type="button" className="danger" onClick={()=>deleteMeetingRecord(row)}>Delete</button></div></details></article>)}{!recordRows.length&&<p className="iy-record-empty">No saved entries in this section yet.</p>}</div>}
    </section>}
    <section className="iy-meeting-records"><div><span className="iy-meeting-eyebrow">ACCOUNTABILITY & CONTINUITY</span><h2>Every meeting leaves a record.</h2><p>Agendas, attendance, approved minutes, resolutions and assigned actions remain part of IYCON's institutional record — not tied to one officeholder.</p></div><div className="iy-record-pills"><button type="button" onClick={()=>{const m=meetings.find(x=>!x.archived_at)||meetings[0];if(m){openMeetingRecords(m);setRecordTab("agenda");}else setShowCreate(true);}}>Agenda & papers <small>Open agenda workspace</small></button><button type="button" onClick={()=>{const m=meetings.find(x=>!x.archived_at)||meetings[0];if(m){openMeetingRecords(m);setRecordTab("attendance");}else setShowCreate(true);}}>Attendance register <small>Open attendance records</small></button><button type="button" onClick={()=>{const m=meetings.find(x=>!x.archived_at)||meetings[0];if(m){openMeetingRecords(m);setRecordTab("minutes");}else setShowCreate(true);}}>Minutes & resolutions <small>Open official minutes</small></button><button type="button" onClick={()=>{const m=meetings.find(x=>!x.archived_at)||meetings[0];if(m){openMeetingRecords(m);setRecordTab("actions");}else setShowCreate(true);}}>Action tracking <small>Open decisions workspace</small></button></div></section>
    <p className="iy-meeting-footnote">Live voice and video are provided by the free public Jitsi Meet service. IYCON verifies your account and meeting access before sharing the room name. Public Jitsi rooms are not suitable for confidential executive or financial discussions.</p>
  </div>;
}
