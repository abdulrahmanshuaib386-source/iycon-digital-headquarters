import { useEffect, useMemo, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./MeetTheExecutives.css";

const dateLabel = value => value
  ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
  : "";

function ExecutiveCard({ person, past = false }) {
  const initials = (person.appointee_name || "IYCON").trim().split(/\\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  return <article className="iy-exec-card">
    <div className="iy-exec-avatar">
      {person.avatar_url
        ? <img src={person.avatar_url} alt={person.appointee_name} />
        : <span>{initials}</span>}
    </div>
    <div className="iy-exec-card-copy">
      <span className={past ? "iy-exec-status past" : "iy-exec-status"}>{past ? "FORMER EXECUTIVE" : "CURRENT EXECUTIVE"}</span>
      <h3>{person.appointee_name}</h3>
      <p>{person.office_title}</p>
      <small>{person.tenure_label || [dateLabel(person.starts_at), dateLabel(person.ends_at)].filter(Boolean).join(" — ") || "Tenure dates not provided"}</small>
    </div>
  </article>;
}

export default function MeetTheExecutives({ onBack }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState("current");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const { data, error: loadError } = await supabase.rpc("iycon_public_executive_roster");
      if (!active) return;
      if (loadError) setError(loadError.message || "The executive directory could not be loaded.");
      else setPeople(data || []);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  const current = useMemo(() => people.filter(p => p.service_period === "current"), [people]);
  const past = useMemo(() => people.filter(p => p.service_period === "past"), [people]);
  const visible = view === "current" ? current : past;

  return <section className="iy-executives-page">
    <button className="iy-exec-back" onClick={onBack}>← Back to IYCON</button>
    <header className="iy-exec-hero">
      <span>LEADERSHIP · SERVICE · LEGACY</span>
      <h1>Meet the Executives</h1>
      <p>Recognising the people entrusted with serving Iwo Youth Community of Nigeria — today and across previous administrations.</p>
      <div className="iy-exec-hero-stats">
        <div><b>{current.length}</b><small>Serving now</small></div>
        <div><b>{past.length}</b><small>Past officeholders</small></div>
      </div>
    </header>
    <div className="iy-exec-directory-heading">
      <div><span>OFFICIAL LEADERSHIP DIRECTORY</span><h2>Our Executive Council</h2></div>
      <button onClick={() => setView("current")} className={view === "current" ? "selected" : ""}>Current</button>
      <button onClick={() => setView("past")} className={view === "past" ? "selected" : ""}>Past executives</button>
    </div>
    {loading ? <div className="iy-exec-empty">Loading verified appointments…</div>
      : error ? <div className="iy-exec-empty error">{error}<small>Ask the IYCON administrator to check that migration 038 has been run.</small></div>
      : visible.length ? <div className="iy-exec-grid">{visible.map(person =>
        <ExecutiveCard key={person.appointment_id} person={person} past={view === "past"} />
      )}</div>
      : <div className="iy-exec-empty">{view === "current"
        ? "No confirmed executive appointments are currently published. Newly confirmed appointments will appear here automatically."
        : "Past executive records will appear here as previous appointments are completed or ended."}</div>}
    <footer className="iy-exec-note">This directory reflects formal appointment records. Pending proposals and unconfirmed appointments are never presented as elected or appointed executives.</footer>
  </section>;
}
