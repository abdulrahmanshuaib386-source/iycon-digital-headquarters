import { useCallback, useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./HeritageReviewDesk.css";

export default function HeritageReviewDesk({ onBack }) {
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [notes, setNotes] = useState({});
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setMessage("");
    const { data, error } = await supabase
      .from("cultural_heritage_submissions")
      .select("id,submitted_by,title,caption,location,captured_at,category,media_path,media_type,credit,source_url,created_at")
      .in("status", ["pending", "changes_requested"]).order("created_at", { ascending: true });
    if (error) setMessage(error.message);
    else {
      const enriched = await Promise.all((data || []).map(async item => {
        const { data: signed } = await supabase.storage.from("cultural-heritage").createSignedUrl(item.media_path, 1800);
        return { ...item, previewUrl: signed?.signedUrl || "" };
      }));
      setItems(enriched);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    async function initialise() {
      if (!supabase) { setMessage("Supabase is not configured."); setChecking(false); return; }
      const { data, error } = await supabase.rpc("has_platform_role", { required_role: "super_admin" });
      if (!active) return;
      if (error) setMessage("Could not verify administrator access. Apply Migration 013 and confirm your role assignment.");
      setAllowed(Boolean(data));
      setChecking(false);
      if (data) load();
    }
    initialise();
    return () => { active = false; };
  }, [load]);

  async function review(item, decision) {
    setBusy(item.id); setMessage("");
    const { data, error } = await supabase.rpc("iycon_review_heritage_submission", {
      submission_id: item.id, decision, decision_note: notes[item.id] || null
    });
    if (error) setMessage(error.message);
    else {
      setMessage(decision === "approve" ? "Contribution approved and published." : decision === "reject" ? "Contribution rejected; contributor notified." : "Changes requested; contributor notified.");
      setItems(current => current.filter(row => row.id !== item.id));
    }
    setBusy(""); 
  }

  return <section className="heritage-review">
    <div className="hr-top"><button onClick={onBack} className="hr-back">← Back to headquarters</button><span>EDITORIAL CONTROL · CULTURAL HERITAGE</span></div>
    <div className="hr-heading"><div><p className="hr-kicker">ADMINISTRATION / CONTENT GOVERNANCE</p><h1>Heritage Review Desk</h1><p>Review community-contributed photographs and videos before they enter IYCON's public-to-members archive.</p></div><div className="hr-count"><strong>{items.length}</strong><span>Pending review</span></div></div>
    {checking ? <div className="hr-state">Verifying administrator privileges…</div> : !allowed ? <div className="hr-denied"><strong>Restricted administrative area</strong><p>This desk is available only to an assigned global Super Administrator. Your account has not been granted that role, or the role check could not be completed.</p></div> : <>
      {message && <div className="hr-message" role="status">{message}</div>}
      <div className="hr-toolbar"><span>Oldest submissions appear first.</span><button onClick={load} disabled={loading}>{loading ? "Refreshing…" : "↻ Refresh queue"}</button></div>
      {loading ? <div className="hr-state">Loading submissions…</div> : items.length === 0 ? <div className="hr-empty"><strong>Queue is clear.</strong><p>New member submissions will appear here when they are received.</p></div> :
        <div className="hr-list">{items.map(item => <article className="hr-card" key={item.id}>
          <div className="hr-media">{item.previewUrl ? item.media_type === "video" ? <video src={item.previewUrl} controls /> : <img src={item.previewUrl} alt={item.title} /> : <span>Preview unavailable</span>}</div>
          <div className="hr-content"><div className="hr-meta"><span>{item.category} · {item.status === "changes_requested" ? "Changes requested" : "New submission"}</span><span>{new Date(item.created_at).toLocaleString()}</span></div><h2>{item.title}</h2><p>{item.caption}</p>
            <dl><div><dt>Location</dt><dd>{item.location || "Not supplied"}</dd></div><div><dt>Date / period</dt><dd>{item.captured_at || "Not supplied"}</dd></div><div><dt>Credit</dt><dd>{item.credit || "Not supplied"}</dd></div><div><dt>Source / permission</dt><dd>{item.source_url ? <a href={item.source_url} target="_blank" rel="noreferrer">Open source</a> : "No source URL supplied"}</dd></div></dl>
            <label className="hr-note">Editorial note (required for rejection or change request)<textarea value={notes[item.id] || ""} onChange={e => setNotes(v => ({...v,[item.id]:e.target.value}))} placeholder="Explain the decision clearly and respectfully…" /></label>
            <div className="hr-actions"><button disabled={busy===item.id} onClick={() => review(item,"approve")}>Approve & publish</button><button className="hr-change" disabled={busy===item.id || !(notes[item.id] || "").trim()} onClick={() => review(item,"request_changes")}>Request changes</button><button className="hr-reject" disabled={busy===item.id || !(notes[item.id] || "").trim()} onClick={() => review(item,"reject")}>Reject</button></div>
          </div>
        </article>)}</div>}
    </>}
  </section>;
}
