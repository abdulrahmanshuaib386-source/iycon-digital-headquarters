import { useEffect, useRef, useState } from "react";

let jaasScriptPromise;
function loadJaasScript(appId) {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  if (!jaasScriptPromise) {
    jaasScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://8x8.vc/${encodeURIComponent(appId)}/external_api.js`;
      script.async = true;
      script.dataset.iyconJaas = "true";
      script.onload = resolve;
      script.onerror = () => {
        jaasScriptPromise = null;
        reject(new Error("JaaS could not load. Check your internet connection and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return jaasScriptPromise;
}

export default function JitsiMeetingRoom({ session, minimized, onLeave, onConnectionChange, onError, onMaximize, onMinimize }) {
  const mountRef = useRef(null);
  const apiRef = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  const [loadState, setLoadState] = useState("loading");
  const [details, setDetails] = useState("");
  const [controlsOpen, setControlsOpen] = useState(true);
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(session.meeting.modality === "voice");
  const [sharing, setSharing] = useState(false);
  const voice = session.meeting.modality === "voice";

  const command = name => {
    try { apiRef.current?.executeCommand(name); }
    catch (error) { setDetails(error?.message || "That meeting control is unavailable."); }
  };

  useEffect(() => {
    const id = setInterval(() => setElapsed(value => value + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let alive = true;
    let api = null;
    const start = async () => {
      try {
        if (!session.appId || !session.token) throw new Error("JaaS authentication is missing. Please check the meeting-token Edge Function and Supabase secrets.");
        await loadJaasScript(session.appId);
        if (!alive || !mountRef.current) return;
        api = new window.JitsiMeetExternalAPI("8x8.vc", {
          roomName: session.roomName,
          parentNode: mountRef.current,
          width: "100%",
          height: "100%",
          jwt: session.token,
          userInfo: { displayName: session.displayName || "IYCON member" },
          configOverwrite: {
            prejoinPageEnabled: true,
            startWithAudioMuted: false,
            startWithVideoMuted: voice,
            disableDeepLinking: true,
            enableWelcomePage: false,
            enableClosePage: false,
            toolbarButtons: voice
              ? ["microphone", "chat", "participants-pane", "hangup", "raisehand", "settings", "fullscreen"]
              : ["microphone", "camera", "desktop", "chat", "participants-pane", "tileview", "hangup", "raisehand", "settings", "fullscreen"]
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: true,
            MOBILE_APP_PROMO: false,
            TOOLBAR_BUTTONS: voice
              ? ["microphone", "chat", "participants-pane", "hangup", "raisehand", "settings", "fullscreen"]
              : ["microphone", "camera", "desktop", "chat", "participants-pane", "tileview", "hangup", "raisehand", "settings", "fullscreen"]
          }
        });
        apiRef.current = api;
        api.addListener("videoConferenceJoined", () => {
          if (alive) {
            setLoadState("connected");
            onConnectionChange("connected");
            setDetails("");
          }
        });
        api.addListener("audioMuteStatusChanged", event => { if (alive) setAudioMuted(!!event?.muted); });
        api.addListener("videoMuteStatusChanged", event => { if (alive) setVideoMuted(!!event?.muted); });
        api.addListener("screenSharingStatusChanged", event => { if (alive) setSharing(!!event?.on); });
        api.addListener("videoConferenceLeft", () => { if (alive) onLeave(); });
        api.addListener("readyToClose", () => { if (alive) onLeave(); });
        api.addListener("errorOccurred", event => {
          if (alive) {
            const message = event?.message || "JaaS reported a meeting error.";
            setDetails(message);
            setLoadState("error");
            onError(message);
          }
        });
      } catch (error) {
        if (alive) {
          const message = error?.message || "Unable to open the JaaS meeting room.";
          setDetails(message);
          setLoadState("error");
          onError(message);
        }
      }
    };
    start();
    return () => {
      alive = false;
      try { api?.dispose(); } catch {}
      apiRef.current = null;
    };
  }, [session.roomName, session.displayName, session.token, session.appId, voice]);

  const leave = () => {
    try { apiRef.current?.executeCommand("hangup"); } catch {}
    onLeave();
  };
  const clock = Math.floor(elapsed / 60).toString().padStart(2, "0") + ":" + String(elapsed % 60).padStart(2, "0");

  return <section className={"iylys-room iylys-jitsi-room" + (voice ? " iylys-voice" : " iylys-video") + (minimized ? " iylys-minimized" : "")}>
    <header className="iylys-topbar">
      <div className="iylys-brand"><span className="iylys-mark">I</span><div><b>iycon</b><small>IYCON MEETING SPACE · JAAS</small></div></div>
      <div className="iylys-meeting-title"><b>{session.meeting.title}</b><span><i className={loadState === "connected" ? "" : "iylys-status-pending"} />{loadState === "connected" ? "Connected" : loadState === "error" ? "Connection error" : "Connecting"} · {clock}</span></div>
      <div className="iylys-window-actions">
        <button className="iylys-focus-button" onClick={onMaximize}>⛶ Full screen</button>
        <button className="iylys-window-button" onClick={onMinimize} aria-label="Minimize meeting">—</button>
        <button className="iylys-exit-button" onClick={leave}>Exit meeting</button>
      </div>
    </header>
    {loadState === "loading" && <div className="iylys-jitsi-status">Preparing your secure IYCON meeting room…</div>}
    {loadState === "error" && <div className="iylys-alert"><b>Unable to connect</b><span>{details}</span><button onClick={() => window.location.reload()}>Reload page</button><button onClick={leave}>Close meeting</button></div>}
    <div className="iylys-jitsi-frame" ref={mountRef} aria-label="IYCON JaaS video conference" />
    {!minimized && <section className={"iylys-control-drawer" + (controlsOpen ? " is-open" : " is-closed")} aria-label="Video call controls">
      <button type="button" className="iylys-drawer-handle" onClick={() => setControlsOpen(value => !value)} aria-expanded={controlsOpen}>
        <span className="iylys-drawer-grip" /><b>{controlsOpen ? "Hide call controls" : "Call controls"}</b><span>{controlsOpen ? "⌄" : "⌃"}</span>
      </button>
      <div className="iylys-drawer-buttons">
        <button type="button" className={audioMuted ? "is-off" : ""} onClick={() => command("toggleAudio")}><span>{audioMuted ? "🔇" : "🎙"}</span><small>{audioMuted ? "Unmute" : "Mute"}</small></button>
        {!voice && <button type="button" className={videoMuted ? "is-off" : ""} onClick={() => command("toggleVideo")}><span>{videoMuted ? "📷" : "🎥"}</span><small>{videoMuted ? "Camera on" : "Camera off"}</small></button>}
        <button type="button" onClick={() => command("toggleParticipantsPane")}><span>👥</span><small>People</small></button>
        <button type="button" onClick={() => command("toggleChat")}><span>💬</span><small>Chat</small></button>
        {!voice && <button type="button" className={sharing ? "is-active" : ""} onClick={() => command("toggleShareScreen")}><span>▣</span><small>{sharing ? "Stop share" : "Share screen"}</small></button>}
        <button type="button" onClick={() => command("toggleRaiseHand")}><span>✋</span><small>Raise hand</small></button>
        <button type="button" onClick={() => command("toggleSettings")}><span>⚙</span><small>Settings</small></button>
        <button type="button" onClick={onMaximize}><span>⛶</span><small>Full screen</small></button>
        <button type="button" className="iylys-drawer-leave" onClick={leave}><span>☎</span><small>Leave</small></button>
      </div>
    </section>}
    <footer className="iylys-jitsi-footer"><span>Powered by Jitsi as a Service</span><span>Use the controls inside the meeting window for microphone, camera, chat and screen sharing.</span></footer>
    {minimized && <div className="iylys-pip iylys-jitsi-pip"><div className="iylys-pip-avatar">I</div><div className="iylys-pip-info"><b>{session.meeting.title}</b><small>Meeting is still open</small></div><button onClick={onMaximize}>Return</button><button className="pip-leave" onClick={leave}>×</button></div>}
  </section>;
}
