import { useEffect, useRef, useState } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import { supabase } from "./auth/AuthContext.jsx";
import "./MeetingCentre.css";

function cameraErrorMessage(e) {
  const name=e?.name||"";
  if(name==="NotAllowedError"||name==="PermissionDeniedError"||name==="SecurityError")
    return "Camera permission is blocked. Allow Camera for the browser you are using (Chrome) in Android Settings, reload IYCON, then try Enable camera again.";
  if(name==="NotFoundError"||name==="DevicesNotFoundError")
    return "No camera was detected. Check that your phone has a working camera.";
  if(name==="NotReadableError"||name==="TrackStartError"||name==="AbortError")
    return "The camera is busy or could not start. Close other apps using the camera, then try Enable camera again.";
  if(name==="OverconstrainedError")
    return "The camera does not support the requested video settings. Try again or use another camera.";
  return "Camera could not start"+(name?" ("+name+")":"")+". Check browser camera permission and device availability, then try again.";
}

export default function AgoraMeetingRoom({session,minimized,onLeave,onConnectionChange,onError,onMaximize,onMinimize}) {
  const clientRef=useRef(null), localAudioRef=useRef(null), localVideoRef=useRef(null), screenTrackRef=useRef(null);
  const [remoteUsers,setRemoteUsers]=useState([]);
  const [audioTrack,setAudioTrack]=useState(null),[videoTrack,setVideoTrack]=useState(null);
  const [muted,setMuted]=useState(false),[cameraOff,setCameraOff]=useState(session.modality==="voice"),[cameraStarting,setCameraStarting]=useState(false);
  const [sharing,setSharing]=useState(false),[controlsOpen,setControlsOpen]=useState(true),[panel,setPanel]=useState("none");
  const [status,setStatus]=useState("Connecting"),[elapsed,setElapsed]=useState(0),[error,setError]=useState("");
  const callbacksRef=useRef({onConnectionChange,onError});
  useEffect(()=>{callbacksRef.current={onConnectionChange,onError};},[onConnectionChange,onError]);
  const voice=session.modality==="voice"||session.meeting.modality==="voice";
  useEffect(()=>{const t=setInterval(()=>setElapsed(x=>x+1),1000);return()=>clearInterval(t);},[]);
  useEffect(()=>{
    let alive=true,client=null,audio=null,video=null;
    const start=async()=>{
      try{
        if(!session.appId||!session.token||!session.channel||!session.uid)throw new Error("Agora authentication details are incomplete.");
        client=AgoraRTC.createClient({mode:"rtc",codec:"vp8"});clientRef.current=client;
        client.on("user-published",async(user,mediaType)=>{
          try{await client.subscribe(user,mediaType);if(!alive)return;
            setRemoteUsers(old=>old.some(x=>x.uid===user.uid)?old.map(x=>x.uid===user.uid?user:x):[...old,user]);
            if(mediaType==="audio")user.audioTrack?.play();
          }catch(e){console.warn("Agora subscribe:",e);}
        });
        client.on("user-unpublished",(user,mediaType)=>{if(mediaType==="video")user.videoTrack?.stop();setRemoteUsers(old=>old.map(x=>x.uid===user.uid?user:x));});
        client.on("user-left",user=>setRemoteUsers(old=>old.filter(x=>x.uid!==user.uid)));
        client.on("token-privilege-will-expire",()=>setError("Your secure meeting token is nearing expiry. Please leave and rejoin if the connection drops."));
        await client.join(session.appId,session.channel,session.token,session.uid);
        audio=await AgoraRTC.createMicrophoneAudioTrack();localAudioRef.current=audio;setAudioTrack(audio);
        const tracks=[audio];
        if(!voice){try{video=await AgoraRTC.createCameraVideoTrack({encoderConfig:"720p_1"});setVideoTrack(video);tracks.push(video);}catch(cameraError){console.warn("IYCON camera startup failed:",cameraError);setError(cameraErrorMessage(cameraError));}}
        await client.publish(tracks);
        if(alive){setStatus("Connected");callbacksRef.current.onConnectionChange("connected");}
      }catch(e){if(alive){const msg=e?.message||"Unable to connect to the Agora meeting.";setError(msg);setStatus("Connection error");callbacksRef.current.onConnectionChange("disconnected");callbacksRef.current.onError(msg);}}
    };
    start();
    const heartbeat=setInterval(async()=>{try{const {data,error}=await supabase.functions.invoke("meeting-token",{body:{meeting_id:session.meeting.id,action:"heartbeat"}});if(error||data?.error)throw error||new Error(data.error);}catch(e){if(alive)setError(e?.message||"Meeting connection check failed.");}},25000);
    return()=>{alive=false;clearInterval(heartbeat);try{screenTrackRef.current?.stop();screenTrackRef.current?.close();}catch{}try{audio?.stop();audio?.close();video?.stop();video?.close();}catch{}try{client?.leave();}catch{}clientRef.current=null;};
  },[session.appId,session.channel,session.token,session.uid,session.meeting.id,voice]);
  useEffect(()=>{const el=localVideoRef.current;if(el&&videoTrack&&!minimized){try{videoTrack.play(el);}catch(e){console.warn("Local camera render:",e);}}},[videoTrack,minimized]);
  const toggleAudio=async()=>{if(!audioTrack)return;await audioTrack.setEnabled(muted);setMuted(!muted);};
  const toggleVideo=async()=>{
    if(cameraStarting)return;
    if(!videoTrack){
      setCameraStarting(true);
      try{
        const track=await AgoraRTC.createCameraVideoTrack({encoderConfig:"720p_1"});
        if(!clientRef.current)throw new Error("The meeting connection is not ready. Please try again.");
        await clientRef.current.publish(track);
        videoTrack?.stop();
        setVideoTrack(track);
        setCameraOff(false);
        setError("");
      }catch(e){
        const name=e?.name||"";
        const detail=name==="NotAllowedError"||name==="PermissionDeniedError"
          ?"Camera permission was denied. Allow camera access for your browser in Android Settings, then tap Camera on again."
          :name==="NotFoundError"||name==="DevicesNotFoundError"
          ?"No camera was detected on this device."
          :e?.message||"The camera could not start. Check browser camera permission and try again.";
        setError(detail);
      }finally{setCameraStarting(false);}
      return;
    }
    try{await videoTrack.setEnabled(cameraOff);setCameraOff(!cameraOff);}
    catch(e){setError(e?.message||"Unable to change camera state.");}
  };
  const toggleScreen=async()=>{
    const client=clientRef.current;if(!client)return;
    try{
      if(sharing){await client.unpublish(screenTrackRef.current);screenTrackRef.current?.stop();screenTrackRef.current?.close();screenTrackRef.current=null;setSharing(false);return;}
      const track=await AgoraRTC.createScreenVideoTrack({encoderConfig:"1080p_1",optimizationMode:"detail"},"disable");
      const screen=Array.isArray(track)?track[0]:track;screenTrackRef.current=screen;await client.publish(screen);setSharing(true);
      screen.on("track-ended",async()=>{try{await client.unpublish(screen);screen.close();}catch{}screenTrackRef.current=null;setSharing(false);});
    }catch(e){setError(e?.message||"Screen sharing is unavailable on this device.");}
  };
  const leave=async()=>{try{await clientRef.current?.leave();}catch{}onLeave();};
  const clock=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
  return <section className={"iylys-room iylys-agora-room"+(voice?" iylys-voice":" iylys-video")+(minimized?" iylys-minimized":"")}>
    <header className="iylys-topbar"><div className="iylys-brand"><span className="iylys-mark">I</span><div><b>iycon</b><small>IYCON MEETING SPACE · AGORA</small></div></div><div className="iylys-meeting-title"><b>{session.meeting.title}</b><span><i className={status==="Connected"?"":"iylys-status-pending"}/>{status} · {clock} · {remoteUsers.length+1}/25</span></div><div className="iylys-window-actions"><button className="iylys-focus-button" onClick={onMaximize}>⛶ Full screen</button><button className="iylys-window-button" onClick={onMinimize}>—</button><button className="iylys-exit-button" onClick={leave}>Leave meeting</button></div></header>
    {error&&<div className="iylys-agora-error">{error}<button onClick={()=>setError("")}>Dismiss</button></div>}
    <main className="iylys-agora-stage">
      {!voice&&<div className="iylys-agora-tile iylys-agora-local"><div ref={el=>{localVideoRef.current=el;if(el&&videoTrack&&!minimized){try{videoTrack.play(el);}catch(e){console.warn("Local camera render:",e);}}}} className="iylys-agora-video"/>{(!videoTrack||cameraOff)&&<div className="iylys-agora-avatar">You</div>}<b>You</b></div>}
      {voice&&<div className="iylys-agora-voice"><div className="iylys-agora-orbit">I</div><h2>{session.meeting.title}</h2><p>Secure IYCON voice meeting</p></div>}
      {remoteUsers.map(user=><div className="iylys-agora-tile" key={user.uid}>{user.videoTrack?<div className="iylys-agora-video" ref={el=>{if(el)user.videoTrack.play(el);}}/>:<div className="iylys-agora-avatar">{String(user.uid).slice(-4)}</div>}<b>Participant {user.uid}</b></div>)}
      {remoteUsers.length===0&&<div className="iylys-agora-waiting">You are connected. Waiting for other participants to join…</div>}
    </main>
    {!minimized&&<section className={"iylys-control-drawer"+(controlsOpen?" is-open":" is-closed")}><button className="iylys-drawer-handle" onClick={()=>setControlsOpen(x=>!x)}><span className="iylys-drawer-grip"/><b>{controlsOpen?"Hide call controls":"Call controls"}</b><span>{controlsOpen?"⌄":"⌃"}</span></button><div className="iylys-drawer-buttons">
      <button className={muted?"is-off":""} onClick={toggleAudio}><span>{muted?"🔇":"🎙"}</span><small>{muted?"Unmute":"Mute"}</small></button>
      {!voice&&<button className={cameraOff||!videoTrack?"is-off":""} onClick={toggleVideo} disabled={cameraStarting}><span>📷</span><small>{cameraStarting?"Starting…":!videoTrack?"Enable camera":cameraOff?"Camera on":"Camera off"}</small></button>}
      {!voice&&<button className={sharing?"is-active":""} onClick={toggleScreen}><span>▣</span><small>{sharing?"Stop share":"Share screen"}</small></button>}
      <button onClick={()=>setPanel(panel==="people"?"none":"people")}><span>👥</span><small>People ({remoteUsers.length+1})</small></button>
      <button onClick={()=>setPanel(panel==="details"?"none":"details")}><span>ⓘ</span><small>Meeting info</small></button>
      <button onClick={onMaximize}><span>⛶</span><small>Full screen</small></button>
      <button className="iylys-drawer-leave" onClick={leave}><span>☎</span><small>Leave</small></button>
    </div></section>}
    {panel!=="none"&&<aside className="iylys-agora-panel"><button onClick={()=>setPanel("none")}>Close ×</button>{panel==="people"?<><h3>Participants ({remoteUsers.length+1}/25)</h3><p>You · Host</p>{remoteUsers.map(u=><p key={u.uid}>Participant {u.uid}</p>)}</>:<><h3>Meeting information</h3><p>{session.meeting.title}</p><p>{voice?"Voice only":"Video meeting"} · Maximum 25 participants</p></>}</aside>}
    {minimized&&<div className="iylys-pip iylys-jitsi-pip"><div className="iylys-pip-avatar">I</div><div className="iylys-pip-info"><b>{session.meeting.title}</b><small>{status} · {remoteUsers.length+1} participant(s)</small></div><button onClick={onMaximize}>Return</button><button className="pip-leave" onClick={leave}>×</button></div>}
  </section>;
}
