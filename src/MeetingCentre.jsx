import { useCallback, useEffect, useState } from "react";
import { LiveKitRoom, RoomAudioRenderer, VideoTrack, useTracks, useParticipants, useLocalParticipant, useRoomContext } from "@livekit/components-react";
import { Track } from "livekit-client";
import "@livekit/components-styles";
import { supabase } from "./auth/AuthContext.jsx";
import "./MeetingCentre.css";

const fmt = value => value ? new Date(value).toLocaleString([], { dateStyle:"medium", timeStyle:"short" }) : "Time to be confirmed";


function MeetingRoomExperience({meeting,connectionState,callError,showConnectionAlert,dismissAlert,alertDetails,setAlertDetails,expanded,minimized,pipPosition,setPipPosition,onMinimize,onMaximize,onLeave,busy,retryMeetingConnection}){
  const participants=useParticipants();
  const tracks=useTracks([Track.Source.Camera,Track.Source.ScreenShare],{onlySubscribed:false});
  const {localParticipant,isMicrophoneEnabled,isCameraEnabled,isScreenShareEnabled}=useLocalParticipant();
  const room=useRoomContext();
  const leaveMeeting=async()=>{try{await room.disconnect();}finally{onLeave();}};
  const [privacyVeil,setPrivacyVeil]=useState(false);
  const [magnify,setMagnify]=useState(false);
  const [focusMode,setFocusMode]=useState(false);
  const [view,setView]=useState("gallery");
  const [reaction,setReaction]=useState("");
  const [elapsed,setElapsed]=useState(0);
  const [localMediaError,setLocalMediaError]=useState("");
  const [cameraStarting,setCameraStarting]=useState(false);
  useEffect(()=>{const id=setInterval(()=>setElapsed(v=>v+1),1000);return()=>clearInterval(id);},[]);
  const clock=(Math.floor(elapsed/60)).toString().padStart(2,"0")+":"+(elapsed%60).toString().padStart(2,"0");
  const voice=meeting.modality==="voice";
  const screenTracks=tracks.filter(t=>t.source===Track.Source.ScreenShare&&t.publication?.track);
  const cameraTracks=tracks.filter(t=>t.source===Track.Source.Camera&&t.publication?.track);
  const toggleMic=()=>localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  const toggleCamera=async()=>{
    if(isCameraEnabled){await localParticipant.setCameraEnabled(false);setLocalMediaError("");return;}
    setCameraStarting(true);setLocalMediaError("");
    try{await localParticipant.setCameraEnabled(true);}
    catch(e){setLocalMediaError(e?.message||"Camera could not start. Allow camera permission in your browser and try again.");}
    finally{setCameraStarting(false);}
  };
  useEffect(()=>{
    if(voice||connectionState!=="connected"||isCameraEnabled)return;
    let alive=true;setCameraStarting(true);
    localParticipant.setCameraEnabled(true).catch(e=>{if(alive)setLocalMediaError(e?.message||"Camera permission is unavailable. Tap Start video to retry.");}).finally(()=>{if(alive)setCameraStarting(false);});
    return()=>{alive=false;};
  },[connectionState,voice,localParticipant]);
  const toggleShare=async()=>{try{await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);}catch(e){setReaction("Screen sharing was not started. Check browser permission.");}};
  return <section className={"iylys-room "+(voice?"iylys-voice":"iylys-video")+(focusMode?" iylys-focus":"")}>
    {minimized?<div className="iylys-pip" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>{if(e.buttons===1)setPipPosition({x:Math.max(8,window.innerWidth-e.clientX-170),y:Math.max(8,window.innerHeight-e.clientY-35)});}} style={{right:pipPosition.x,bottom:pipPosition.y}}><div className="iylys-pip-avatar">{(participants.find(p=>p.isSpeaking)?.name||"Y").slice(0,1).toUpperCase()}</div><div className="iylys-pip-info"><b>{participants.find(p=>p.isSpeaking)?.name||"IYCON Meeting"}</b><small>● {connectionState==="connected"?"Connected":"Reconnecting"}</small></div><button onClick={toggleMic} aria-label="Toggle microphone">{isMicrophoneEnabled?"Mic":"Muted"}</button><button onClick={onMaximize} aria-label="Maximize call">□</button><button className="pip-leave" onClick={leaveMeeting}>×</button></div>:<><header className="iylys-topbar"><div className="iylys-brand"><span className="iylys-mark">I</span><div><b>iylys</b><small>IYCON MEETING SPACE</small></div></div><div className="iylys-meeting-title"><b>{meeting.title}</b><span><i/> {connectionState==="connected"?"Connected":connectionState==="disconnected"?"Reconnecting":"Connecting"} · {clock}</span></div><div className="iylys-mode-switch"><span className={!voice?"selected":""}>Video</span><span className={voice?"selected":""}>Voice</span></div><div className="iylys-window-actions"><button className={"iylys-focus-button "+(focusMode?"on":"")} onClick={()=>setFocusMode(v=>!v)}>✧ Focus mode</button><button className="iylys-window-button" onClick={onMaximize} aria-label="Full screen">⛶</button><button className="iylys-window-button" onClick={onMinimize} aria-label="Minimize">—</button><button className="iylys-exit-button" onClick={leaveMeeting}>Exit meeting</button></div></header>
    {showConnectionAlert&&(connectionState!=="connected"||callError)&&<div className="iylys-alert"><b>{connectionState==="disconnected"?"Connection interrupted":"Connecting to your room"}</b><span>{connectionState==="disconnected"?"Connection interrupted — Retrying...":"Connecting to your meeting..."}</span><button onClick={dismissAlert}>Dismiss</button>{connectionState==="disconnected"&&<button disabled={busy} onClick={retryMeetingConnection}>{busy?"Reconnecting…":"Reconnect"}</button>}<button onClick={()=>setAlertDetails(v=>!v)}>Details</button>{alertDetails&&<small className="iylys-alert-details">{callError||"LiveKit is attempting to restore your secure meeting connection."}</small>}</div>}
    <div className="iylys-stage-wrap">
      <main className={"iylys-stage "+(view==="screen"?"screen-view":"")+(magnify?" magnified":"")}>
        {screenTracks.length>0&&<div className="iylys-screen-stage"><div className="iylys-screen-label">▣ LIVE SCREEN SHARE · {screenTracks[0].participant.isLocal?"You":(screenTracks[0].participant.name||"Presenter")}</div><VideoTrack trackRef={screenTracks[0]} /></div>}
        {!voice&&localMediaError&&<div className="iylys-camera-warning"><b>Your camera is not active</b><span>{localMediaError}</span><button onClick={toggleCamera} disabled={cameraStarting}>{cameraStarting?"Starting camera…":"Allow camera & retry"}</button></div>}
        {!voice&&view!=="screen"&&<div className="iylys-participant-grid">{cameraTracks.map(track=><article className="iylys-participant-tile" key={track.publication.trackSid||track.participant.identity}><VideoTrack trackRef={track}/><span>{track.participant.isLocal?"You":(track.participant.name||"IYCON member")}</span></article>)}{participants.filter(p=>!cameraTracks.some(t=>t.participant.identity===p.identity)).map(p=><article className="iylys-participant-tile iylys-avatar-tile" key={p.identity}><div>{(p.isLocal?"Y":(p.name||"M")).slice(0,1).toUpperCase()}</div><b>{p.isLocal?"You":(p.name||"IYCON member")}</b><small>{p.isLocal&&cameraStarting?"Starting camera…":p.isLocal?"Your camera is off":"Camera off"}</small>{p.isLocal&&!isCameraEnabled&&<button className="iylys-camera-inline" onClick={toggleCamera}>{cameraStarting?"Starting…":"Turn camera on"}</button>}</article>)}</div>}
        {voice&&<div className="iylys-voice-stage"><div className="iylys-voice-orbit"><span>◖</span></div><span className="iylys-live-pill">● LIVE VOICE ROOM</span><h2>{meeting.title}</h2><p>{participants.length} participant{participants.length===1?"":"s"} connected</p><div className="iylys-voice-people">{participants.map(p=><div key={p.identity}><span>{(p.isLocal?"Y":(p.name||"M")).slice(0,1).toUpperCase()}</span><b>{p.isLocal?"You":(p.name||"Member")}</b><small>{p.isLocal?"You": "Connected"}</small></div>)}</div></div>}
        {privacyVeil&&<div className="iylys-privacy-veil"><span>◈</span><b>Privacy veil enabled</b><small>Your local view is covered. This does not hide content from other participants.</small><button onClick={()=>setPrivacyVeil(false)}>Return to meeting</button></div>}
        <div className="iylys-stage-caption">{voice?"VOICE-ONLY SESSION":"IYCON · SECURE COMMUNITY CONFERENCE"} <span>{participants.length} IN ROOM</span></div>
      </main>
      <aside className="iylys-side-panel"><div className="iylys-side-heading"><b>In this room</b><span>{participants.length}</span></div>{participants.map(p=><div className="iylys-person" key={p.identity}><span>{(p.isLocal?"Y":(p.name||"M")).slice(0,1).toUpperCase()}</span><div><b>{p.isLocal?"You":(p.name||"Member")}</b><small>{p.isLocal?"You": "Participant"}</small></div><i>●</i></div>)}<div className="iylys-side-note"><b>Meeting tools</b><p>Use focus mode to reduce distractions. Screen sharing and camera controls are available in video meetings.</p></div></aside>
    </div>
    <footer className="iylys-controls"><div className="iylys-control-status"><span className={isMicrophoneEnabled?"":"muted"}>● {isMicrophoneEnabled?"Mic on":"Mic off"}</span>{!voice&&<span className={isCameraEnabled?"":"muted"}>● {isCameraEnabled?"Camera on":"Camera off"}</span>}</div><div className="iylys-control-buttons"><button className={!isMicrophoneEnabled?"disabled":""} onClick={toggleMic}><b>♩</b><small>{isMicrophoneEnabled?"Mute":"Unmute"}</small></button>{!voice&&<button className={!isCameraEnabled?"disabled":""} onClick={toggleCamera}><b>▣</b><small>{isCameraEnabled?"Stop video":"Start video"}</small></button>}{!voice&&<button className={isScreenShareEnabled?"sharing":""} onClick={toggleShare}><b>▧</b><small>{isScreenShareEnabled?"Stop share":"Share screen"}</small></button>}<button className={privacyVeil?"sharing":""} onClick={()=>setPrivacyVeil(v=>!v)}><b>◈</b><small>Privacy veil</small></button>{!voice&&<button className={magnify?"sharing":""} onClick={()=>setMagnify(v=>!v)}><b>⌕</b><small>Magnify</small></button>}<button onClick={()=>setReaction(v=>v?"":"✋") }><b>✋</b><small>React</small></button><button className="iylys-leave" onClick={()=>{room.disconnect();onLeave();}}><b>↗</b><small>Exit meeting</small></button></div></footer>
    </>}
    {reaction&&<div className="iylys-reaction-toast">{reaction==="✋"?"Hand raised locally":reaction}<button onClick={()=>setReaction("")}>×</button></div>}
    <RoomAudioRenderer/>
  </section>;
}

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

  const visible=meetings.filter(m=>(centreMode==="all"||(centreMode==="voice"&&m.modality==="voice")||(centreMode==="video"&&m.modality!=="voice"))&&(filter==="archived"?!!m.archived_at:!m.archived_at)&&(filter==="all"||filter==="archived"||(filter==="upcoming"&&["draft","scheduled"].includes(m.status))||(filter==="live"&&m.status==="live")||(filter==="past"&&["completed","cancelled"].includes(m.status))));
  const stats=[["Total meetings",meetings.filter(m=>!m.archived_at).length],["Upcoming",meetings.filter(m=>!m.archived_at&&["draft","scheduled"].includes(m.status)).length],["Live now",meetings.filter(m=>!m.archived_at&&m.status==="live").length],["Archived",meetings.filter(m=>!!m.archived_at).length]];
  const archiveMeeting=async meeting=>{if(!window.confirm("Archive this meeting? Its official attendance, agenda, minutes, resolutions and actions will be preserved."))return;setBusy(true);const {data:{user}}=await supabase.auth.getUser();const {error:e}=await supabase.from("meetings").update({archived_at:new Date().toISOString(),archived_by:user?.id||null}).eq("id",meeting.id);setBusy(false);if(e){setError(e.message);return;}setNotice("Meeting archived. Its official records remain preserved.");if(recordMeeting?.id===meeting.id)setRecordMeeting(null);loadMeetings();};
  const deleteMeeting=async meeting=>{if(!window.confirm("Permanently delete this meeting? This is allowed only when it has no official records. Meetings with records must be archived to protect IYCON's institutional history."))return;setBusy(true);const tables=["meeting_attendance","meeting_agenda_items","meeting_minutes","meeting_resolutions","meeting_action_items","meeting_recordings","meeting_chat_messages","meeting_highlights","meeting_participants"];const checks=await Promise.all(tables.map(table=>supabase.from(table).select("id",{count:"exact",head:true}).eq("meeting_id",meeting.id)));if(checks.some(x=>x.error||x.count>0)){setBusy(false);setError("This meeting contains official records and cannot be permanently deleted. Use Archive to preserve its history.");return;}const {error:e}=await supabase.from("meetings").delete().eq("id",meeting.id);setBusy(false);if(e){setError(e.message);return;}setNotice("Empty meeting entry permanently deleted.");loadMeetings();};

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

  if(session)return <LiveKitRoom key={session.token} token={session.token} serverUrl={session.serverUrl} connect={true} video={session.meeting.modality!=="voice"} audio={true} onConnected={()=>{setConnectionState("connected");setCallError("");setShowConnectionAlert(false);}} onDisconnected={reason=>{setConnectionState("disconnected");setCallError(reason?`LiveKit disconnected (${reason.toString?.()||String(reason)}).`:"LiveKit ended the connection. Check your network and try reconnecting.");setShowConnectionAlert(true);}} onError={error=>{const detail=error?.message||"LiveKit reported a meeting connection error.";setCallError(/token|unauthori[sz]ed|401/i.test(detail)?detail+" Check that LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are from the same LiveKit project, then redeploy this Edge Function.":detail);setShowConnectionAlert(true);setConnectionState("disconnected");}} data-lk-theme="default" className="iy-livekit-room">
    <MeetingRoomExperience busy={busy} retryMeetingConnection={retryMeetingConnection} meeting={session.meeting} connectionState={connectionState} callError={callError} showConnectionAlert={showConnectionAlert} dismissAlert={()=>setShowConnectionAlert(false)} alertDetails={alertDetails} setAlertDetails={setAlertDetails} expanded={expanded} minimized={minimized} pipPosition={pipPosition} setPipPosition={setPipPosition} onMinimize={minimizeCall} onMaximize={maximizeCall} onLeave={()=>{setSession(null);setMinimized(false);setExpanded(false);setCallError("");setConnectionState("connecting");}} />
  </LiveKitRoom>;

  if(!active)return null;
  return <div className="iy-meeting-centre">
    <section className="iy-meeting-hero">
      <button className="iy-meeting-back" onClick={onBack}>← Back to Dashboard</button>
      <div className="iy-meeting-hero-content"><div><span className="iy-meeting-eyebrow">IYCON DIGITAL HEADQUARTERS · CONFERENCING</span><h1>Meeting Centre</h1><p>A secure space for community gatherings, committee sessions and executive meetings — in voice or video.</p><div className="iy-meeting-hero-tags"><span>● Private meeting rooms</span><span>HD voice & video</span><span>Meeting records</span></div></div><div className="iy-meeting-hero-art"> <span>◉</span><small>CONNECT<br/>WITH PURPOSE</small></div></div>
    </section>
    <div className="iy-meeting-stats">{stats.map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
    <div className="iy-meeting-centre-switch" role="tablist" aria-label="Meeting centre"><button className={centreMode==="video"?"active":""} onClick={()=>{setCentreMode("video");setForm(v=>({...v,modality:"video"}));}}>▣ Video Meeting Centre <small>Camera, screen sharing & collaboration</small></button><button className={centreMode==="voice"?"active":""} onClick={()=>{setCentreMode("voice");setForm(v=>({...v,modality:"voice"}));}}>◖ Voice Meeting Centre <small>Audio-first, focused conversations</small></button><button className={centreMode==="all"?"active":""} onClick={()=>setCentreMode("all")}>All meetings</button></div><div className="iy-meeting-toolbar"><div><span className="iy-meeting-eyebrow">YOUR MEETING SPACE</span><h2>{centreMode==="voice"?"Voice meetings":centreMode==="video"?"Video meetings":"Meetings & invitations"}</h2></div><button className="iy-create-meeting" onClick={()=>{setForm(v=>({...v,modality:centreMode==="voice"?"voice":centreMode==="video"?"video":v.modality}));setShowCreate(v=>!v);}}>＋ Schedule a meeting</button></div>
    {showCreate&&<form className="iy-meeting-form" onSubmit={createMeeting}><div className="iy-form-title"><div><span>NEW CONFERENCE</span><h3>Set up a meeting</h3></div><button type="button" onClick={()=>setShowCreate(false)}>×</button></div><label>Meeting title<input required maxLength="120" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. IYCON Executive Coordination Meeting"/></label><label>Description<textarea rows="3" maxLength="1200" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Purpose, background and expected outcomes"/></label><div className="iy-meeting-form-grid"><label>Meeting category<select value={form.meeting_type} onChange={e=>setForm({...form,meeting_type:e.target.value})}><option value="community">Community meeting</option><option value="executive_council">Executive council</option><option value="emergency_executive">Emergency executive</option><option value="committee">Committee meeting</option><option value="project_review">Project review</option><option value="finance_administration">Finance & administration</option><option value="voice">Voice session</option><option value="video">Video conference</option></select></label><label>Meeting format<select value={form.modality} onChange={e=>setForm({...form,modality:e.target.value})}><option value="video">Video conference</option><option value="voice">Voice only</option><option value="hybrid">Hybrid meeting</option></select></label><label>Who can access?<select value={form.access_level} onChange={e=>setForm({...form,access_level:e.target.value})}><option value="invitation">Invitation only</option><option value="executives">Executive participants</option><option value="members">Active members</option><option value="public">Public (signed-in users)</option></select></label><label>Start date & time<input type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>End date & time<input type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label></div><p className="iy-meeting-form-note">Times are interpreted in West Africa Time (Africa/Lagos). Invitation-only meetings require participants to be added by the host before they can join.</p><button className="iy-meeting-submit" disabled={busy}>{busy?"Creating meeting…":"Create meeting →"}</button></form>}
    {notice&&<div className="iy-meeting-notice">{notice}</div>}{error&&<div className="iy-meeting-error" role="alert">{error}</div>}
    <div className="iy-meeting-filters">{[["all","All meetings"],["upcoming","Upcoming"],["live","Live now"],["past","Past records"],["archived","Archived"]].map(([id,label])=><button key={id} className={filter===id?"active":""} onClick={()=>setFilter(id)}>{label}</button>)}</div>
    {loading?<div className="iy-meeting-empty">Loading your meeting schedule…</div>:visible.length===0?<div className="iy-meeting-empty"><span>▣</span><h3>No meetings to display</h3><p>Meetings you host or are invited to will appear here. Create a meeting to get started.</p><button onClick={()=>setShowCreate(true)}>Schedule your first meeting</button></div>:<div className="iy-meeting-list">{visible.map(m=><article className="iy-meeting-card" key={m.id}><div className="iy-meeting-card-icon">{m.modality==="voice"?"🎙️":"▣"}</div><div className="iy-meeting-card-main"><div className="iy-meeting-card-top"><span className={"iy-meeting-status status-"+m.status}>{m.status.replace("_"," ")}</span><span>{m.access_level==="invitation"?"Invitation only":m.access_level}</span>{m.office_meeting_id&&<span className="iy-meeting-office-origin">EXECUTIVE OFFICE</span>}</div><h3>{m.title}</h3><p>{m.description||"No description provided."}</p><div className="iy-meeting-meta"><span>◷ {fmt(m.starts_at)}</span><span>{m.modality==="voice"?"Voice meeting":m.modality==="hybrid"?"Hybrid meeting":"Video meeting"}</span><span>{m.meeting_type.replaceAll("_"," ")}</span>{m.office_meeting_id&&<span>Official office meeting</span>}</div></div><div className="iy-meeting-card-actions"><button disabled={busy||m.status==="completed"||m.status==="cancelled"} onClick={()=>joinMeeting(m)}>{busy?"Please wait…":m.status==="live"?"Join live room":"Open meeting"}</button><button className="iy-record-button" onClick={()=>openMeetingRecords(m)}>Meeting records</button><details className="iy-meeting-actions-menu"><summary aria-label="Meeting actions">⋮</summary><div>{!m.archived_at&&<button type="button" onClick={()=>archiveMeeting(m)}>Archive meeting</button>}<button type="button" className="danger" onClick={()=>deleteMeeting(m)}>Delete empty entry</button></div></details>{m.archived_at&&<span className="iy-meeting-archived-label">Archived</span>}</div></article>)}</div>}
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
    <p className="iy-meeting-footnote">Live voice and video are powered by LiveKit. Joining uses a secure, signed meeting token and the meeting access rules.</p>
  </div>;
}
