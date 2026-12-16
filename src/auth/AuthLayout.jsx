export default function AuthLayout({ eyebrow = "IYCON MEMBERSHIP", title, subtitle, children, onBack }) {
  return <main className="iy-auth-page"><div className="iy-auth-orb iy-auth-orb-one"/><div className="iy-auth-orb iy-auth-orb-two"/>
    <div className="iy-auth-shell"><header className="iy-auth-brand"><button className="iy-auth-seal" onClick={onBack} aria-label="Back to IYCON">I</button><div><b>IYCON <span>MEMBER PORTAL</span></b><small>ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</small></div><button className="iy-auth-back" onClick={onBack}>← Home</button></header>
      <section className="iy-auth-card"><div className="iy-auth-heading"><span>{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div>{children}</section>
      <footer className="iy-auth-footer">© {new Date().getFullYear()} Iwo Youth Community of Nigeria <span>Secure member access</span></footer>
    </div></main>;
}
