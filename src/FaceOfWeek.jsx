import { useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./FaceOfWeek.css";

const BUCKET = "iycon-public-files";

export default function FaceOfWeek({ onBack = () => { } }) {
  const [person, setPerson] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) { if (active) setLoading(false); return; }
      const { data, error } = await supabase
        .from("iycon_face_of_week")
        .select("id,display_name,story,photo_path,week_start,week_end")
        .eq("status", "published")
        .order("week_start", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!active) return;
      if (!error && data) {
        let photoUrl = "";
        if (data.photo_path) {
          const { data: signed, error: photoError } = await supabase.storage
            .from(BUCKET).createSignedUrl(data.photo_path, 3600);
          if (!photoError) photoUrl = signed?.signedUrl || "";
        }
        if (active) setPerson({ ...data, photoUrl });
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  const initials = person?.display_name?.split(/\\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase() || "IY";
  const dateRange = person?.week_start && person?.week_end
    ? new Date(person.week_start + "T00:00:00").toLocaleDateString(undefined, {day:"numeric",month:"long"})
      + " — " + new Date(person.week_end + "T00:00:00").toLocaleDateString(undefined, {day:"numeric",month:"long",year:"numeric"})
    : "";

  return (
    <section className="iy-face-stage">
      <div className="iy-face-stage-top">
        <button className="iy-face-back" onClick={onBack}>← Back to community</button>
        <span>IWO YOUTH COMMUNITY OF NIGERIA</span>
      </div>
      {loading ? (
        <div className="iy-face-stage-empty"><span>COMMUNITY RECOGNITION</span><h1>Face of the Week</h1><p>Loading this week's featured member…</p></div>
      ) : !person ? (
        <div className="iy-face-stage-empty"><span>COMMUNITY RECOGNITION</span><h1>Face of the Week</h1><p>We celebrate the people who make IYCON stronger. This week's featured member will appear here once published.</p><b>IYCON · ONE COMMUNITY, ONE VISION</b></div>
      ) : (
        <div className="iy-face-feature">
          <div className="iy-face-feature-photo">
            {person.photoUrl ? <img src={person.photoUrl} alt={person.display_name}/> : <div className="iy-face-feature-initials">{initials}</div>}
            <div className="iy-face-photo-caption"><span>THIS WEEK'S FEATURED MEMBER</span><b>✦ FACE OF THE WEEK</b></div>
          </div>
          <div className="iy-face-feature-copy">
            <span className="iy-face-eyebrow">✦ COMMUNITY RECOGNITION</span>
            <h1>Meet<br/><em>{person.display_name}</em></h1>
            <div className="iy-face-gold-rule"/>
            <p>{person.story || "Recognising dedication, service and positive contributions to our community."}</p>
            {dateRange && <small className="iy-face-date">{dateRange}</small>}
            <div className="iy-face-signoff"><b>IYCON</b><span>Celebrating our people. Inspiring our future.</span></div>
          </div>
        </div>
      )}
    </section>
  );
}
