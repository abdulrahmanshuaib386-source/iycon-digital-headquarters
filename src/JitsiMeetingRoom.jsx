import { useEffect, useRef, useState } from "react";

let jitsiScriptPromise;
function loadJitsiScript() {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  if (!jitsiScriptPromise) {
    jitsiScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://meet.jit.si/external_api.js";
      script.async = true;
      script.dataset.iyconJitsi = "true";
      script.onload = resolve;
      script.onerror = () => {
        jitsiScriptPromise = null;
        reject(new Error("Jitsi could not load. Check your internet connection and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return jitsiScriptPromise;
}

export default function JitsiMeetingRoom({ session, minimized, onLeave, onConnectionChange, onError, onMaximize, onMinimize }) {
  const mountRef = useRef(null);
  const apiRef = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  const [loadState, setLoadState] = useState("loading");
  const [details, setDetails] = useState("");
  const voice = session.meeting.modality === "voice";

  useEffect(() => {
    const id = setInterval(() => setElapsed(value => value + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let alive = true;
    let api = null;
    const start = async () => {
      try {
        await loadJitsiScript();
        if (!alive || !mountRef.current) return;
        api = new window.JitsiMeetExternalAPI("meet.jit.si", {
          roomName: session.roomName,
          parentNode: mountRef.current,
          width: "100%",
          height: "100%",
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
        api.addListener("videoConferenceLeft", () => { if (alive) onLeave(); });
        api.addListener("readyToClose", () => { if (alive) onLeave(); });
        api.addListener("errorOccurred", event => {
          if (alive) {
            const message = event?.message || "Jitsi reported a meeting error.";
            setDetails(message);
            setLoadState("error");
            onError(message);
          }
        });
      } catch (error) {
        if (alive) {
          const message = error?.message || "Unable to open the Jitsi meeting room.";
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
  }, [session.roomName, session.displayName, voice]);

  const leave = () => {
    try { apiRef.current?.executeCommand("hangup"); } catch {}
    onLeave();
  };
  const clock = Math.floor(elapsed / 60).toString().padStart(2, "0") + ":" + String(elapsed % 60).padStart(2, "0");

  return <section className={"iylys-room iylys-jitsi-room" + (voice ? " iylys-voice" : " iylys-video") + (minimized ? " iylys-minimized" : "")}>
    <header className="iylys-topbar">
      <div className="iylys-brand"><span className="iylys-mark">I</span><div><b>iycon</b><small>IYCON MEETING SPACE · JITSI</small></div></div>
      <div className="iylys-meeting-title"><b>{session.meeting.title}</b><span><i className={loadState === "connected" ? "" : "iylys-status-pending"} />{loadState === "connected" ? "Connected" : loadState === "error" ? "Connection error" : "Connecting"} · {clock}</span></div>
      <div className="iylys-window-actions">
        <button className="iylys-focus-button" onClick={onMaximize}>⛶ Full screen</button>
        <button className="iylys-window-button" onClick={onMinimize} aria-label="Minimize meeting">—</button>
        <button className="iylys-exit-button" onClick={leave}>Exit meeting</button>
      </div>
    </header>
    {loadState === "loading" && <div className="iylys-jitsi-status">Preparing your meeting room…</div>}
    {loadState === "error" && <div className="iylys-alert"><b>Unable to connect</b><span>{details}</span><button onClick={() => window.location.reload()}>Reload page</button><button onClick={leave}>Close meeting</button></div>}
    <div className="iylys-jitsi-frame" ref={mountRef} aria-label="Jitsi video conference" />
    <footer className="iylys-jitsi-footer"><span>Powered by Jitsi Meet</span><span>Use the controls inside the meeting window for microphone, camera, chat and screen sharing.</span></footer>
    {minimized && <div className="iylys-pip iylys-jitsi-pip"><div className="iylys-pip-avatar">I</div><div className="iylys-pip-info"><b>{session.meeting.title}</b><small>Meeting is still open</small></div><button onClick={onMaximize}>Return</button><button className="pip-leave" onClick={leave}>×</button></div>}
  </section>;
}
