import React from "react";
import "./ExecutiveDirectory.css";

const destinations = [
  { title:"Executive Offices", description:"Open the 14 official offices and their individual workspaces.", route:"Executive Offices", tag:"14 OFFICES", icon:"building" },
  { title:"Executive Connect", description:"Private communication between members and authorised executive offices.", route:"Executive Connect", tag:"COMMUNICATION", icon:"message" },
  { title:"Executive Headquarters", description:"Central executive coordination and institutional oversight.", route:"Executive Headquarters", tag:"HEADQUARTERS", icon:"landmark" },
  { title:"Executive Register", description:"View the consolidated executive register and attendance records.", route:"Executive Register", tag:"RECORDS", icon:"register" },
  { title:"Executive Notifications", description:"Official notices, reminders and executive updates.", route:"Executive Notification Centre", tag:"UPDATES", icon:"bell" },
];

function ExecutiveIcon({name}) {
  const common={fill:"none",stroke:"currentColor",strokeWidth:"1.8",strokeLinecap:"round",strokeLinejoin:"round"};
  const shapes={
    building:<><path d="M4 20V7l8-4 8 4v13"/><path d="M2 20h20M8 20v-4h8v4M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01"/></>,
    message:<><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></>,
    landmark:<><path d="m3 9 9-6 9 6M4 10h16M5 10v9M9 10v9M15 10v9M19 10v9M3 20h18M2 22h20"/></>,
    register:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3M3 6v14"/></>,
    bell:<><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}>{shapes[name]||shapes.building}</svg>;
}

export default function ExecutiveDirectory({onNavigate,onBack}) {
  return <section className="iy-executive-directory">
    <button className="iy-exec-directory-back" type="button" onClick={onBack}>← Back to Community</button>
    <header className="iy-exec-directory-hero">
      <div className="iy-exec-directory-seal"><ExecutiveIcon name="landmark"/></div>
      <div><span className="iy-exec-directory-kicker">IYCON • INSTITUTIONAL OPERATIONS</span><h1>Executives</h1><p>Your central gateway to executive offices, official communication and institutional records.</p></div>
    </header>
    <div className="iy-exec-directory-section-head"><div><span>EXECUTIVE DIRECTORY</span><h2>Choose a workspace</h2><p>All executive destinations are organised in one place. Your existing access permissions still apply.</p></div><b>5 DESTINATIONS</b></div>
    <div className="iy-exec-directory-grid">
      {destinations.map((item,index)=><button type="button" className="iy-exec-directory-card" key={item.route} onClick={()=>onNavigate(item.route)}>
        <span className="iy-exec-directory-card-top"><span className="iy-exec-directory-icon"><ExecutiveIcon name={item.icon}/></span><span className="iy-exec-directory-arrow">↗</span></span>
        <span className="iy-exec-directory-tag">{item.tag}</span><strong>{item.title}</strong><span className="iy-exec-directory-description">{item.description}</span>
        <span className="iy-exec-directory-open">Open workspace <b>→</b></span>
      </button>)}
    </div>
    <div className="iy-exec-directory-foot"><ExecutiveIcon name="register"/><p><b>One directory. Connected executive workspaces.</b><span>Office records, communication history and permissions remain managed by their existing systems.</span></p></div>
  </section>;
}
