import { useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./FaceOfWeek.css";

const BUCKET = "iycon-public-files";

export default function FaceOfWeek() {
  const [person, setPerson] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) {
        if (active) setLoading(false);
        return;
      }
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

  if (loading) {
    return <section className="iy-face-week"><div className="iy-face-copy"><span>COMMUNITY RECOGNITION</span><h2>Face of the Week</h2><p>Loading this week's community feature…</p></div></section>;
  }
  if (!person) {
    return <section className="iy-face-week iy-face-empty">
      <div className="iy-face-copy"><span>COMMUNITY RECOGNITION</span><h2>Face of the Week</h2>
        <p>Celebrating members who make positive contributions to IYCON and our community. This week's feature will appear here when published.</p>
      </div><div className="iy-face-placeholder">IYCON</div>
    </section>;
  }

  const initials = person.display_name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <section className="iy-face-week">
      <div className="iy-face-photo">
        {person.photoUrl ? <img src={person.photoUrl} alt={person.display_name} /> : <div className="iy-face-placeholder">{initials}</div>}
      </div>
      <div className="iy-face-copy">
        <span>COMMUNITY RECOGNITION · FACE OF THE WEEK</span>
        <h2>{person.display_name}</h2>
        <p>{person.story || "Recognising dedication, service and positive contributions to our community."}</p>
        <small>{new Date(person.week_start + "T00:00:00").toLocaleDateString()} – {new Date(person.week_end + "T00:00:00").toLocaleDateString()}</small>
      </div>
    </section>
  );
}
