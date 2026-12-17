import { useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./SettingsCentre.css";

const defaults = {
  notifications: { announcements:true, messages:true, events:true, meetings:true, community:true, account:true },
  privacy: { showProfile:true, showOnlineStatus:true, searchable:true, showContact:false },
};

export default function SettingsCentre({ onBack, onNavigate }) {
  const [user,setUser] = useState(null);
  const [tab,setTab] = useState("account");
  const [prefs,setPrefs] = useState(defaults);
  const [theme,setTheme] = useState(localStorage.getItem("iycon-theme") || "system");
  const [textSize,setTextSize] = useState(localStorage.getItem("iycon-text-size") || "normal");
  const [reducedMotion,setReducedMotion] = useState(localStorage.getItem("iycon-reduced-motion") === "true");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [loading,setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data:{user:u} } = await supabase.auth.getUser();
      if (!live) return;
      setUser(u || null);
      if (u) {
        const { data, error } = await supabase.from("iycon_member_settings").select("notification_preferences,privacy_preferences").eq("user_id",u.id).maybeSingle();
        if (!live) return;
        if (data) setPrefs({
          notifications:{...defaults.notifications,...(data.notification_preferences||{})},
          privacy:{...defaults.privacy,...(data.privacy_preferences||{})}
        });
        else if (error && error.code !== "PGRST116") setNotice("Settings could not be loaded: "+error.message);
      }
      setLoading(false);
    })();
    return () => { live=false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.iyconTheme = theme;
    document.documentElement.dataset.iyconTextSize = textSize;
    document.documentElement.dataset.iyconReducedMotion = reducedMotion ? "true" : "false";
    localStorage.setItem("iycon-theme",theme);
    localStorage.setItem("iycon-text-size",textSize);
    localStorage.setItem("iycon-reduced-motion",String(reducedMotion));
  },[theme,textSize,reducedMotion]);

  const savePrefs = async () => {
    if (!user) return;
    setBusy(true); setNotice("");
    const { error } = await supabase.from("iycon_member_settings").upsert({
      user_id:user.id,
      notification_preferences:prefs.notifications,
      privacy_preferences:prefs.privacy,
      updated_at:new Date().toISOString()
    },{onConflict:"user_id"});
    setBusy(false);
    setNotice(error ? "Could not save settings: "+error.message : "Your preferences have been saved.");
  };

  const updatePassword = async e => {
    e.preventDefault();
    if (password.length < 8) { setNotice("Use at least 8 characters."); return; }
    setBusy(true); setNotice("");
    const { error } = await supabase.auth.updateUser({password});
    setBusy(false);
    setNotice(error ? error.message : "Password updated successfully.");
    if (!error) setPassword("");
  };

  const signOut = async scope => {
    const label = scope === "global" ? "all devices" : "this device";
    if (!window.confirm("Sign out of "+label+"?")) return;
    setBusy(true);
    const { error } = await supabase.auth.signOut({scope});
    setBusy(false);
    setNotice(error ? error.message : "Sign-out request completed.");
  };

  const sections = [
    ["account","Account","Profile and membership details"],
    ["privacy","Privacy","Control what other members can see"],
    ["notifications","Notifications","Choose which updates reach you"],
    ["appearance","Appearance","Theme and display preferences"],
    ["accessibility","Accessibility","Readability and motion preferences"],
    ["security","Security","Password and sign-in sessions"],
    ["support","Support","Get help with your account"]
  ];
  const toggle = (group,key) => setPrefs(p=>({...p,[group]:{...p[group],[key]:!p[group][key]}}));
  const switchRow = (label,description,checked,onChange) => <label className="iy-settings-switch-row"><span><b>{label}</b><small>{description}</small></span><input type="checkbox" checked={!!checked} onChange={onChange}/><i aria-hidden="true"/></label>;

  return <section className="iy-settings">
    <button className="iy-settings-back" onClick={onBack}>← Headquarters</button>
    <header className="iy-settings-hero"><span>MEMBER CONTROL PANEL</span><h1>General Settings</h1><p>Manage your IYCON account, privacy, notifications and experience from one place.</p><div className="iy-settings-account">{user?.email||"Signed-in member"} <small>Personal settings</small></div></header>
    <div className="iy-settings-layout">
      <nav className="iy-settings-nav" aria-label="Settings sections">{sections.map(([id,label,desc])=><button key={id} className={tab===id?"active":""} onClick={()=>{setTab(id);setNotice("");}}><b>{label}</b><small>{desc}</small><span>›</span></button>)}</nav>
      <div className="iy-settings-content">
        {loading ? <div className="iy-settings-panel">Loading your settings…</div> : <>
          {tab==="account"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">YOUR IDENTITY</span><h2>Account & profile</h2><p>Keep your member information accurate and up to date.</p><div className="iy-settings-info"><span>Account email</span><b>{user?.email||"Not available"}</b></div><div className="iy-settings-info"><span>Account created</span><b>{user?.created_at?new Date(user.created_at).toLocaleDateString():"—"}</b></div><button className="iy-settings-primary" onClick={()=>onNavigate("My Profile")}>Edit member profile →</button><p className="iy-settings-footnote">Your profile editor manages your name, picture, contact details and biography.</p></div>}
          {tab==="privacy"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">VISIBILITY & DISCOVERABILITY</span><h2>Privacy preferences</h2><p>These preferences are stored with your member account. They become effective across profile surfaces as those controls are connected.</p>{switchRow("Show my profile in member spaces","Allow your profile to appear in member-facing directories.",prefs.privacy.showProfile,()=>toggle("privacy","showProfile"))}{switchRow("Show online status","Allow members to see when you are active, where supported.",prefs.privacy.showOnlineStatus,()=>toggle("privacy","showOnlineStatus"))}{switchRow("Allow member search","Let other signed-in members find your profile.",prefs.privacy.searchable,()=>toggle("privacy","searchable"))}{switchRow("Show contact information","Allow approved member surfaces to display contact details.",prefs.privacy.showContact,()=>toggle("privacy","showContact"))}<button className="iy-settings-primary" disabled={busy} onClick={savePrefs}>{busy?"Saving…":"Save privacy preferences"}</button></div>}
          {tab==="notifications"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">YOUR UPDATES</span><h2>Notification preferences</h2><p>Choose the categories of IYCON updates you want to receive in the platform.</p>{switchRow("Official announcements","Important notices and published organisational updates.",prefs.notifications.announcements,()=>toggle("notifications","announcements"))}{switchRow("Messages & mentions","Direct messages and member mentions.",prefs.notifications.messages,()=>toggle("notifications","messages"))}{switchRow("Events & programmes","Event publications, reminders and changes.",prefs.notifications.events,()=>toggle("notifications","events"))}{switchRow("Meetings","Meeting invitations, schedules and records.",prefs.notifications.meetings,()=>toggle("notifications","meetings"))}{switchRow("Community activity","Community posts and participation updates.",prefs.notifications.community,()=>toggle("notifications","community"))}{switchRow("Account & security","Important account and security notices.",prefs.notifications.account,()=>toggle("notifications","account"))}<button className="iy-settings-primary" disabled={busy} onClick={savePrefs}>{busy?"Saving…":"Save notification preferences"}</button></div>}
          {tab==="appearance"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">DISPLAY</span><h2>Appearance</h2><p>Choose how IYCON Headquarters looks on this device.</p><div className="iy-settings-choice-grid">{[["system","System default"],["light","Light mode"],["dark","Dark mode"]].map(([v,l])=><button key={v} className={theme===v?"selected":""} onClick={()=>setTheme(v)}><span className={"iy-settings-theme-preview "+v}/><b>{l}</b>{theme===v&&<small>Selected</small>}</button>)}</div><p className="iy-settings-footnote">Appearance is saved on this device.</p></div>}
          {tab==="accessibility"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">READABILITY</span><h2>Accessibility</h2><p>Adjust display comfort on this device.</p><label className="iy-settings-field">Text size<select value={textSize} onChange={e=>setTextSize(e.target.value)}><option value="normal">Standard</option><option value="large">Large</option><option value="largest">Extra large</option></select></label>{switchRow("Reduce motion","Reduce non-essential interface movement and transitions.",reducedMotion,()=>setReducedMotion(v=>!v))}<p className="iy-settings-footnote">These display preferences are saved on this device.</p></div>}
          {tab==="security"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">ACCOUNT PROTECTION</span><h2>Password & sessions</h2><form className="iy-settings-password" onSubmit={updatePassword}><label>New password<input type="password" minLength="8" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" required/></label><button className="iy-settings-primary" disabled={busy}>{busy?"Updating…":"Update password"}</button></form><div className="iy-settings-session"><b>Current device</b><span>Sign out of the session on this device.</span><button onClick={()=>signOut("local")} disabled={busy}>Sign out here</button></div><div className="iy-settings-session"><b>All devices</b><span>End all active sessions for this account.</span><button className="danger" onClick={()=>signOut("global")} disabled={busy}>Sign out everywhere</button></div><p className="iy-settings-footnote">For security, this page does not display passwords or session tokens.</p></div>}
          {tab==="support"&&<div className="iy-settings-panel"><span className="iy-settings-eyebrow">WE ARE HERE TO HELP</span><h2>Account support</h2><p>Contact the IYCON administration team for account access, profile, privacy or technical issues.</p><button className="iy-settings-primary" onClick={()=>onNavigate("Help & Support")}>Open Help & Support →</button></div>}
          {notice&&<p className={notice.includes("success")||notice.includes("saved")||notice.includes("completed")?"iy-settings-notice success":"iy-settings-notice"}>{notice}</p>}
        </>}
      </div>
    </div>
  </section>;
}
