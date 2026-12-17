import { useEffect, useState } from "react";
import CulturalHeritage from "./CulturalHeritage.jsx";
import HeritageReviewDesk from "./HeritageReviewDesk.jsx";
import ConstitutionCentre from "./ConstitutionCentre.jsx";
import ChatRooms from "./ChatRooms.jsx";
import MeetingCentre from "./MeetingCentre.jsx";
import FinanceCentre from "./FinanceCentre.jsx";
import ExecutiveHeadquarters from "./ExecutiveHeadquarters.jsx";
import ExecutiveOffices from "./executive/ExecutiveOffices.jsx";
import ExecutiveConnect from "./ExecutiveConnect.jsx";
import AdministrationCentre from "./AdministrationCentre.jsx";
import SoftwareDevelopmentOffice from "./executive/SoftwareDevelopmentOffice.jsx";
import SignIn from "./auth/SignIn.jsx";
import Register from "./auth/Register.jsx";
import ForgotPassword from "./auth/ForgotPassword.jsx";
import MemberDirectory from "./auth/MemberDirectory.jsx";
import MemberProfile from "./auth/MemberProfile.jsx";
import PublicProfile from "./auth/PublicProfile.jsx";
import MemberServices from "./MemberServices.jsx";
import IYCONAI from "./IYCONAI.jsx";
import { supabase } from "./auth/AuthContext.jsx";
import "./auth/auth.css";

const palaceImage = "/images/iwo-palace.svg";
const commissioningImage = "/images/iycon-development-illustration.svg";
const primaryLinks = ["Home", "Community", "Events", "Projects", "IYCON AI"];
const secondaryLinks = ["IYCON AI", "Chat Rooms", "Meeting Centre", "Executive Connect", "Executive Headquarters", "Executive Offices", "Member Directory", "My Profile", "My Membership", "Departments", "Finance", "IYCON Voice", "Cultural Heritage", "Constitution & Governance", "Design & Graphics", "Documents", "Reports", "Settings", "Help & Support", "Heritage Review Desk", "Administration Centre", "Software & Development Office"];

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
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}

function App() {
  const routeName = () => {
    const slug = window.location.hash.replace(/^#\/?/, "");
    if (!slug) return "Home";
    const value = decodeURIComponent(slug).replace(/-/g, " ").toLowerCase();
    const routes = ["Home", "Community", "Events", "Projects", "IYCON AI", "Chat Rooms", "Meeting Centre", "Executive Connect", "Executive Headquarters", "Executive Offices", "Member Directory", "My Profile", "My Membership", "Departments", "Finance", "IYCON Voice", "Cultural Heritage", "Constitution & Governance", "Design & Graphics", "Documents", "Reports", "Settings", "Help & Support", "Sign In", "Register", "Forgot Password", "Notifications", "Heritage Review Desk", "Administration Centre", "Software & Development Office"];
    return routes.find(item => item.toLowerCase() === value) || "Home";
  };
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [active, setActive] = useState(routeName);
  const [track, setTrack] = useState("Iwo Anthem");
  const [playing, setPlaying] = useState(false);
  const [profileUserId, setProfileUserId] = useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      setAuthReady(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.error("Unable to restore IYCON session:", error);
      const currentSession = data?.session || null;
      setSession(currentSession);
      setActive(currentSession ? routeName() : "Sign In");
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setActive("Sign In");
        if (window.location.hash !== "#/sign-in") window.location.hash = "/sign-in";
      } else if (event === "SIGNED_IN") {
        setActive("Home");
        if (window.location.hash !== "#/home") window.location.hash = "/home";
      }
    });
    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const syncRoute = () => {
      const requested = routeName();
      if (!session) {
        setActive("Sign In");
        if (!["Sign In", "Register", "Forgot Password"].includes(requested)) window.location.hash = "/sign-in";
        return;
      }
      setActive(["Sign In", "Register", "Forgot Password"].includes(requested) ? "Home" : requested);
    };
    window.addEventListener("hashchange", syncRoute);
    syncRoute();
    return () => window.removeEventListener("hashchange", syncRoute);
  }, [authReady, session]);

  const select = (item) => {
    const authPages = ["Sign In", "Register", "Forgot Password"];
    if (authReady && !session && !authPages.includes(item)) item = "Sign In";
    if (authReady && session && authPages.includes(item)) item = "Home";
    setActive(item);
    setDrawerOpen(false);
    const slug = item.toLowerCase().replace(/\s+/g, "-");
    if (window.location.hash !== `#/${slug}`) window.location.hash = `/${slug}`;
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  if (!authReady) return <div className="iy-auth-loading" role="status">Securing your IYCON member space…</div>;

  if (!session) {
    return <div className="iy-auth-gate">
      {active === "Register"
        ? <Register onBack={() => select("Sign In")} onSignIn={() => select("Sign In")} onRegistered={() => select("Sign In")} />
        : active === "Forgot Password"
          ? <ForgotPassword onBack={() => select("Sign In")} onSignIn={() => select("Sign In")} />
          : <SignIn onBack={() => {}} onRegister={() => select("Register")} onForgot={() => select("Forgot Password")} onSignedIn={() => { setActive("Home"); window.location.hash = "/home"; }} />}
    </div>;
  }

  const quick = [
    ["Chat Rooms", "message", "Chat Rooms"], ["Meeting Centre", "calendar", "Meeting Centre"], ["Make Payment", "wallet", "Finance"],
    ["Submit Project", "folder", "Projects"], ["IYCON Voice", "megaphone", "IYCON Voice"],
    ["View Documents", "file", "Documents"], ["Our Gallery", "image", "Cultural Heritage"], ["Constitution & Governance", "landmark", "Constitution & Governance"]
  ];
  return <div className={active === "Community" || active === "Chat Rooms" ? "app-shell app-shell-community" : "app-shell"}>
    <header className="utility-header">
      <a className="identity" href="#home" onClick={() => select("Home")}><span className="seal">I</span><span className="identity-text"><strong>IYCON <small>— IWO YOUTH COMMUNITY OF NIGERIA</small></strong><em>ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</em></span></a>
      <nav className="top-links">{primaryLinks.map((item,index) => <button key={item} className={active === item ? "top-link selected" : "top-link"} onClick={() => select(item)}><span className={`top-link-icon top-icon-${index}`}><Icon name={["users2","calendar","calendar","folder","zap"][index]} size={15}/></span>{item}</button>)}</nav>
      <div className="utility-actions"><label className="search-box"><Icon name="search" size={17}/><input aria-label="Search IYCON" placeholder="Search IYCON..."/></label><button className="header-icon" aria-label="Notifications" onClick={() => select("Notifications")}><Icon name="bell"/><span className="notification-dot"/></button><button className="account-pill" onClick={() => setDrawerOpen(true)}><span className="account-avatar">I</span><span><b>My Account</b><small>Member access</small></span><span className="down">⌄</span></button><button className="mobile-menu" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Icon name="menu"/></button></div>
    </header>
    {drawerOpen && <button className="drawer-scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)}/>}
    <aside className={drawerOpen ? "account-drawer open" : "account-drawer"} aria-hidden={!drawerOpen}>
      <div className="drawer-head"><div><span className="eyebrow">YOUR SPACE</span><h2>Account & services</h2></div><button className="close-button" onClick={() => setDrawerOpen(false)}>×</button></div>
      <div className="drawer-identity"><span className="account-avatar big">I</span><div><strong>Welcome to IYCON</strong><small>Sign in to access your account</small></div></div>
      <button className="drawer-signin" onClick={() => select("Sign In")}>Sign in / Create account <span>→</span></button>
      <p className="drawer-label">MEMBER SERVICES</p>{secondaryLinks.map(item => <button key={item} className="drawer-link" onClick={() => select(item)}><span className={`drawer-icon drawer-icon-${secondaryLinks.indexOf(item)%8}`}><Icon name={({"Executive Headquarters":"landmark","Executive Offices":"landmark","Executive Connect":"message","My Profile":"users","My Membership":"users2","Departments":"landmark","Finance":"wallet","IYCON Voice":"megaphone","Cultural Heritage":"image","Constitution & Governance":"file","Design & Graphics":"image","Documents":"file","Reports":"calendar","Settings":"zap","Help & Support":"message"})[item] || "file"} size={17}/></span><span className="drawer-link-label">{item}</span><b>›</b></button>)}
      <button className="drawer-signin" onClick={async () => { await supabase?.auth.signOut(); setDrawerOpen(false); }}>Sign out of IYCON <span>↗</span></button>
      <div className="drawer-note">Institutional access <small>Settings and sign-out options will be available after secure authentication is connected.</small></div>
    </aside>
    <main id="home" className="dashboard" style={{ display: active === "Cultural Heritage" || active === "Constitution & Governance" || active === "Community" || active === "Chat Rooms" || active === "Meeting Centre" || active === "Finance" || active === "Executive Headquarters" || active === "Executive Offices" || active === "Executive Connect" || active === "Heritage Review Desk" || active === "Administration Centre" || active === "Software & Development Office" || active === "IYCON AI" || ["Sign In","Register","Forgot Password","Member Directory","My Profile","Member Profile","Documents","Reports","Settings","Help & Support"].includes(active) ? "none" : undefined }}>
      <section className="hero-banner">
        <img src={palaceImage} alt="Illustrative architectural artwork inspired by the Oluwo Palace in Iwo" className="hero-photo"/><span className="hero-art-label">IWOLAND HERITAGE · ILLUSTRATIVE ARTWORK</span>
        <div className="hero-shade"/>
        <div className="hero-copy"><span className="hero-kicker">THE DIGITAL HOME OF IWO YOUTH</span><h1>Welcome to <span>IYCON</span></h1><h2>One Community. One Vision. One Organised Future.</h2><p>Together, we build a stronger Iwo, a greater community and a brighter future.</p><button className="white-cta" onClick={() => select("Cultural Heritage")}>Explore Our Heritage <Icon name="arrow" size={16}/></button></div>
        <div className="identity-panel"><span className="panel-kicker">OUR CULTURAL IDENTITY</span><h3>Our Roots.<br/>Our Identity.<br/>Our Future.</h3><p>Iwo Anthem · Iwo Pledge<br/>Oduduwa Anthem · Our Heritage</p><button onClick={() => select("Cultural Heritage")}>Learn More <Icon name="arrow" size={15}/></button></div>
      </section>
      <section className="metrics-grid" aria-label="Community overview">
        <article className="metric-card"><span className="metric-icon metric-icon-members"><Icon name="users"/></span><div><small>Total Members</small><strong>—</strong><em>Live membership data</em></div></article>
        <article className="metric-card"><span className="metric-icon metric-icon-events"><Icon name="calendar"/></span><div><small>Upcoming Events</small><strong>—</strong><button onClick={() => select("Events")}>View Calendar <Icon name="arrow" size={13}/></button></div></article>
        <article className="metric-card"><span className="metric-icon metric-icon-projects"><Icon name="folder"/></span><div><small>Active Projects</small><strong>—</strong><button onClick={() => select("Projects")}>View Projects <Icon name="arrow" size={13}/></button></div></article>
        <article className="metric-card"><span className="metric-icon metric-icon-finance"><Icon name="handshake"/></span><div><small>Contributions</small><strong>₦ —</strong><em>Verified records only</em></div></article>
      </section>
      <div className="dashboard-grid" id="dashboard-content">
        <div className="left-column">
          <section className="panel announcements"><div className="panel-heading"><div className="heading-title"><span className="heading-icon"><Icon name="megaphone"/></span><h2>Important Announcements</h2></div><button onClick={() => select("Community")}>View All <Icon name="arrow" size={14}/></button></div><div className="empty-state"><span className="empty-symbol">i</span><div><strong>Official updates will appear here</strong><p>Announcements published by authorised IYCON representatives will be displayed in this space.</p></div></div></section>
          <section className="heritage-card"><div className="heritage-heading"><div className="heritage-title"><Icon name="landmark" size={27}/><div><h2>Our Cultural Heritage</h2><p>Our Roots. Our Identity. Our Future.</p></div></div><button onClick={() => select("Cultural Heritage")}>Explore Heritage <Icon name="arrow" size={14}/></button></div><div className="heritage-body"><img src="/images/iwo-palace.svg" alt="Illustrative artwork inspired by the Oluwo Palace in Iwo" loading="lazy" /><div className="audio-area"><span className="audio-label">CULTURAL AUDIO COLLECTION</span><div className="audio-player"><button className="play-button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button><div className="audio-track"><strong>{track}</strong><span>Audio will be available when approved recordings are added.</span><div className="audio-line"/></div><span className="audio-time">—:—</span></div><div className="track-pills">{["Iwo Anthem","Iwo Pledge","Oduduwa Anthem"].map(t => <button key={t} className={track === t ? "track-pill active-track" : "track-pill"} onClick={() => {setTrack(t);setPlaying(false);}}>{t}</button>)}</div></div></div></section>
          <section className="panel activity-panel"><div className="panel-heading"><div className="heading-title"><span className="heading-icon"><Icon name="users2"/></span><h2>Community Activities</h2></div><button onClick={() => select("Community")}>View More <Icon name="arrow" size={14}/></button></div><div className="empty-state"><span className="empty-symbol"><Icon name="users2" size={18}/></span><div><strong>Community stories will appear here</strong><p>Verified activities and updates shared by IYCON will be shown here.</p></div></div></section>
        </div>
        <div className="right-column">
          <section className="panel events-panel"><div className="panel-heading"><div className="heading-title"><span className="heading-icon"><Icon name="calendar"/></span><h2>Upcoming Events</h2></div><button onClick={() => select("Events")}>View Calendar <Icon name="arrow" size={14}/></button></div><div className="empty-state compact"><span className="empty-symbol"><Icon name="calendar" size={18}/></span><div><strong>No events published yet</strong><p>Approved events will be listed here once scheduled.</p></div></div></section>
          <section className="panel" style={{overflow:"hidden",padding:0}}><div style={{padding:"18px 20px 12px"}}><span className="eyebrow">DEVELOPMENT IN ACTION</span><h2 style={{margin:"6px 0 4px",fontSize:"19px",color:"#102b4e"}}>Oluwo Commissions a New Landmark in Iwo</h2><p style={{margin:0,fontSize:"13px",color:"#66758a"}}>Right Time Shopping Mall · Iwo</p></div><img src={commissioningImage} alt="Illustration of a royal project commissioning in Iwo; not a documentary photograph" loading="lazy" style={{display:"block",width:"100%",height:"190px",objectFit:"cover"}}/><div style={{padding:"10px 20px 16px",fontSize:"10px",color:"#718096"}}>Illustrative artwork — not a documentary photograph. <a href="https://citymirrornews.com/news/2026/03/oluwo-commissions-right-time-shopping-mall-vip-lounge-game-house-others-in-iwo/" target="_blank" rel="noreferrer" style={{color:"#245b91"}}>Read the commissioning report</a></div></section>
          <section className="panel quick-panel"><div className="panel-heading"><div className="heading-title"><span className="heading-icon"><Icon name="zap"/></span><h2>Quick Access</h2></div></div><div className="quick-grid">{quick.map(([label,icon,target])=><button className="quick-tile" key={label} onClick={()=>select(target)}><span><Icon name={icon}/></span><b>{label}</b><Icon name="arrow" size={14}/></button>)}</div></section>
          <section className="together-banner"><div><span>ONE PEOPLE. ONE PURPOSE.</span><h2>Stronger Together</h2><p>Building a Greater Iwo.</p></div><div className="hands-art" aria-hidden="true">✦</div></section>
        </div>
      </div>
    </main>
    {active === "IYCON AI" && <main className="dashboard iycon-ai-page"><IYCONAI onBack={() => select("Community")} /></main>}
    {active === "Cultural Heritage" && <main className="dashboard heritage-centre-page"><CulturalHeritage onBack={() => select("Home")} /></main>}
    {active === "Heritage Review Desk" && <main className="dashboard heritage-centre-page"><HeritageReviewDesk onBack={() => select("Home")} /></main>}
    {active === "Administration Centre" && <main className="dashboard administration-centre-page"><AdministrationCentre onBack={() => select("Home")} /></main>}
    {active === "Software & Development Office" && <main className="dashboard executive-centre-page"><SoftwareDevelopmentOffice onBack={() => select("Home")} /></main>}
    {active === "Constitution & Governance" && <main className="dashboard constitution-centre-page"><ConstitutionCentre onBack={() => select("Home")} /></main>}
    {active === "Meeting Centre" && <main className="dashboard meeting-centre-page"><MeetingCentre onBack={() => select("Home")} /></main>}
    {active === "Finance" && <main className="dashboard finance-centre-page"><FinanceCentre onBack={() => select("Home")} /></main>}
    {(active === "Community" || active === "Chat Rooms") && <main className="dashboard chatrooms-centre-page"><ChatRooms onBack={() => select("Home")} onOpenMeetingCentre={() => select("Meeting Centre")} /></main>}
    {active === "Executive Headquarters" && <main className="dashboard executive-centre-page"><ExecutiveHeadquarters onBack={() => select("Home")} /></main>}
    {active === "Executive Offices" && <main className="dashboard executive-offices-page"><ExecutiveOffices onBack={() => select("Home")} /></main>}
    {active === "Executive Connect" && <main className="dashboard executive-connect-page"><ExecutiveConnect onBack={() => select("Home")} /></main>}
    {active === "Sign In" && <SignIn onBack={() => select("Home")} onRegister={() => select("Register")} onForgot={() => select("Forgot Password")} onSignedIn={() => select("My Profile")} />}
    {active === "Register" && <Register onBack={() => select("Home")} onSignIn={() => select("Sign In")} onRegistered={() => select("My Profile")} />}
    {active === "Forgot Password" && <ForgotPassword onBack={() => select("Home")} onSignIn={() => select("Sign In")} />}
    {active === "Member Directory" && <MemberDirectory onBack={() => select("Home")} onOpenProfile={(id) => { setProfileUserId(id); select("Member Profile"); }} />}
    {active === "My Profile" && <MemberProfile onBack={() => select("Home")} />}
    {active === "Member Profile" && <PublicProfile userId={profileUserId} onBack={() => select("Member Directory")} />}
    {["Documents","Reports","Settings","Help & Support"].includes(active) && <main className="dashboard member-services-page"><MemberServices page={active} onBack={() => select("Home")} onNavigate={select} /></main>}
    {active !== "Community" && active !== "Chat Rooms" && <footer className="dashboard-footer"><span className="footer-brand"><span className="footer-brand-icon"><Icon name="landmark" size={18}/></span><span>© {new Date().getFullYear()} Iwo Youth Community of Nigeria (IYCON)</span></span><span className="footer-motto">One Community. One Vision. One Organised Future.</span><button className="footer-help-button" onClick={() => select("Help & Support")}><span className="footer-help-icon"><Icon name="message" size={15}/></span>Help &amp; Support</button></footer>}
    {active !== "Community" && active !== "Chat Rooms" && <nav className="mobile-bottom-nav">{[["Home","landmark"],["Community","users2"],["Events","calendar"],["Projects","folder"]].map(([label,icon],index)=><button key={label} onClick={()=>select(label)} className={active===label?"current":""}><span className={`mobile-nav-icon mobile-nav-icon-${index}`}><Icon name={icon} size={18}/></span>{label}</button>)}<button onClick={()=>setDrawerOpen(true)}><span className="mobile-nav-icon mobile-nav-icon-menu"><Icon name="menu" size={18}/></span>Menu</button></nav>}
  </div>;
}
export default App;
