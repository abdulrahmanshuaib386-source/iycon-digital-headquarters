import { useState } from "react";

const primaryLinks = ["Home", "Community", "Events", "Projects", "About"];
const secondaryLinks = [
  "My Profile", "My Membership", "Departments", "Finance", "IYCON Voice",
  "Cultural Heritage", "Design & Graphics", "Documents", "Reports", "Settings", "Help & Support"
];

function Mark() {
  return <div className="brand-mark" aria-hidden="true"><span>I</span></div>;
}

function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [active, setActive] = useState("Home");

  const select = (item) => {
    setActive(item);
    setDrawerOpen(false);
    if (item !== "Home") {
      document.getElementById("coming-soon")?.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" onClick={() => select("Home")}>
          <Mark />
          <span className="brand-copy"><strong>IYCON</strong><small>DIGITAL HEADQUARTERS</small></span>
        </a>

        <nav className="desktop-nav" aria-label="Main navigation">
          {primaryLinks.map((item) => (
            <button key={item} className={active === item ? "nav-link active" : "nav-link"} onClick={() => select(item)}>{item}</button>
          ))}
        </nav>

        <div className="header-actions">
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => select("Notifications")}>
            <span className="bell">♧</span><i />
          </button>
          <button className="profile-trigger" onClick={() => setDrawerOpen(true)} aria-label="Open account menu">
            <span className="avatar">G</span><span className="profile-label">Account</span><span className="chevron">⌄</span>
          </button>
        </div>
      </header>

      {drawerOpen && <button className="scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />}
      <aside className={drawerOpen ? "account-drawer open" : "account-drawer"} aria-hidden={!drawerOpen}>
        <div className="drawer-head">
          <div><span className="eyebrow">YOUR SPACE</span><h2>Account menu</h2></div>
          <button className="close-button" onClick={() => setDrawerOpen(false)} aria-label="Close menu">×</button>
        </div>
        <div className="drawer-identity"><span className="avatar large">G</span><div><strong>Welcome to IYCON</strong><small>Sign in to access your account</small></div></div>
        <button className="drawer-signin" onClick={() => select("Sign In")}>Sign in / Create account <span>→</span></button>
        <p className="drawer-section-label">MEMBER SERVICES</p>
        {secondaryLinks.map((item) => <button key={item} className="drawer-link" onClick={() => select(item)}><span>{item}</span><b>›</b></button>)}
        <div className="drawer-bottom"><span>Institutional access</span><small>Account settings and sign out will appear here after authentication is enabled.</small></div>
      </aside>

      <main id="home">
        <section className="hero">
          <div className="hero-pattern" />
          <div className="hero-content">
            <div className="hero-tag"><span className="status-dot" /> THE OFFICIAL IYCON PLATFORM</div>
            <h1>One Community.<br /><em>One Vision.</em><br />One Organised Future.</h1>
            <p className="hero-description">Connecting Iwo youth, empowering our community, preserving our heritage and creating opportunities for generations.</p>
            <div className="hero-actions">
              <button className="button button-light" onClick={() => select("Community")}>Explore the community <span>→</span></button>
              <button className="button button-outline" onClick={() => setDrawerOpen(true)}>Member access</button>
            </div>
            <div className="hero-note"><span className="note-line" /> Built for connection, service and the progress of Iwo.</div>
          </div>
          <div className="hero-side-note"><span>EST.</span><strong>IYCON</strong><small>IWO YOUTH COMMUNITY<br />OF NIGERIA</small></div>
        </section>

        <section className="welcome-section section-wrap">
          <div className="section-heading">
            <div><span className="eyebrow">WELCOME TO OUR HEADQUARTERS</span><h2>A stronger community<br /><span>starts with connection.</span></h2></div>
            <p>This is the digital home of IYCON — a shared space to stay informed, organise meaningful work, support one another and keep our community records in one place.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card feature-blue"><div className="feature-icon">01</div><span className="card-kicker">CONNECT</span><h3>One connected community</h3><p>Stay informed, take part in conversations and build stronger relationships across Iwo and the diaspora.</p><button onClick={() => select("Community")}>Discover community <b>↗</b></button></article>
            <article className="feature-card"><div className="feature-icon">02</div><span className="card-kicker">ORGANISE</span><h3>Ideas into action</h3><p>Coordinate departments, events and community projects with clear responsibilities and shared records.</p><button onClick={() => select("Projects")}>Explore projects <b>↗</b></button></article>
            <article className="feature-card"><div className="feature-icon">03</div><span className="card-kicker">PRESERVE</span><h3>Keep our heritage alive</h3><p>Celebrate Iwo identity, preserve approved cultural resources and pass our heritage to the next generation.</p><button onClick={() => select("Cultural Heritage")}>Explore heritage <b>↗</b></button></article>
          </div>
        </section>

        <section className="community-band">
          <div className="section-wrap band-inner">
            <div><span className="eyebrow light-eyebrow">OUR SHARED COMMITMENT</span><h2>Organise. Connect. Document.<br /><span>Execute. Evaluate. Improve.</span></h2></div>
            <p>Progress is built through trust, accountability and consistent service. This platform will grow with the needs and approved structure of IYCON.</p>
          </div>
        </section>

        <section className="updates-section section-wrap" id="coming-soon">
          <div className="updates-copy"><span className="eyebrow">THE HEADQUARTERS IS TAKING SHAPE</span><h2>Built with purpose.<br /><span>Growing with our people.</span></h2><p>Member services, official announcements, events and project spaces will become available as each part is properly established and approved.</p></div>
          <div className="updates-panel"><div className="panel-top"><span className="panel-indicator" /> PLATFORM DEVELOPMENT</div><h3>Our digital foundation</h3><div className="progress-track"><span /></div><div className="progress-meta"><strong>Phase 1</strong><span>Foundation & experience</span></div><p>We are building the platform in stages, with security, governance and member experience at the centre.</p></div>
        </section>
      </main>

      <footer className="footer">
        <div className="section-wrap footer-main">
          <div className="footer-brand"><a className="brand brand-footer" href="#home"><Mark /><span className="brand-copy"><strong>IYCON</strong><small>DIGITAL HEADQUARTERS</small></span></a><p>One Community. One Vision.<br />One Organised Future.</p></div>
          <div className="footer-column"><strong>EXPLORE</strong><button onClick={() => select("Community")}>Community</button><button onClick={() => select("Events")}>Events & programmes</button><button onClick={() => select("Projects")}>Community projects</button></div>
          <div className="footer-column"><strong>INFORMATION</strong><button onClick={() => select("About")}>About IYCON</button><button onClick={() => select("Cultural Heritage")}>Cultural heritage</button><button onClick={() => select("Help & Support")}>Help & support</button></div>
          <div className="footer-column"><strong>MEMBERS</strong><button onClick={() => select("Sign In")}>Member access</button><button onClick={() => select("My Membership")}>Membership</button><button onClick={() => select("IYCON Voice")}>IYCON Voice</button></div>
        </div>
        <div className="footer-bottom section-wrap"><span>© {new Date().getFullYear()} Iwo Youth Community of Nigeria (IYCON).</span><span>Built for community. Guided by purpose.</span></div>
      </footer>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {[["⌂", "Home"], ["◎", "Community"], ["▣", "Events"], ["◇", "Projects"]].map(([icon, item]) => <button key={item} className={active === item ? "mobile-active" : ""} onClick={() => select(item)}><span>{icon}</span>{item}</button>)}
        <button onClick={() => setDrawerOpen(true)}><span>☰</span>Menu</button>
      </nav>
    </div>
  );
}

export default App;