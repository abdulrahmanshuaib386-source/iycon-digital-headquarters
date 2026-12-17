import { useEffect, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";

const STATUSES = ["submitted","approved","rejected","deferred","implemented","withdrawn"];

export default function ExecutiveDecisionCentre({ offices }) {
  const [rows,setRows] = useState([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [officeId,setOfficeId] = useState("");
  const [title,setTitle] = useState("");
  const [reference,setReference] = useState("");
  const [type,setType] = useState("executive");
  const [proposal,setProposal] = useState("");
  const [effectiveDate,setEffectiveDate] = useState("");
  const [decisionNotes,setDecisionNotes] = useState({});

  const load = async () => {
    setLoading(true); setError("");
    try {
      const {data,error:queryError} = await supabase.from("executive_decisions")
        .select("*, executive_offices(office_name)")
        .order("submitted_at",{ascending:false});
      if(queryError) throw queryError;
      setRows(data || []);
    } catch(e) { setError(e.message || "Could not load executive decisions."); }
    finally { setLoading(false); }
  };

  useEffect(()=>{load();},[]);

  const create = async e => {
    e.preventDefault();
    if(!title.trim() || !reference.trim() || !proposal.trim()) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const {data:{user}} = await supabase.auth.getUser();
      if(!user) throw new Error("Your session has expired. Sign in again.");
      const {error:insertError} = await supabase.from("executive_decisions").insert({
        office_id:officeId || null,
        reference_number:reference.trim(),
        title:title.trim(),
        decision_type:type,
        proposal:proposal.trim(),
        status:"submitted",
        submitted_by:user.id,
        effective_date:effectiveDate || null
      });
      if(insertError) throw insertError;
      setTitle(""); setReference(""); setProposal(""); setEffectiveDate(""); setOfficeId("");
      setNotice("Decision proposal submitted to the official register.");
      await load();
    } catch(e) { setError(e.message || "Could not submit decision."); }
    finally { setSaving(false); }
  };

  const updateStatus = async (row,status) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const {data:{user}} = await supabase.auth.getUser();
      const {error:updateError} = await supabase.from("executive_decisions").update({
        status,
        decision_note:decisionNotes[row.id] ?? row.decision_note ?? "",
        decided_by:user?.id || null,
        decided_at:new Date().toISOString()
      }).eq("id",row.id);
      if(updateError) throw updateError;
      setNotice("Executive decision status updated and recorded.");
      await load();
    } catch(e) { setError(e.message || "Could not update decision."); }
    finally { setSaving(false); }
  };

  const count = status => rows.filter(r=>r.status===status).length;
  return <section className="iy-decision-centre">
    <header><div><span className="iy-office-eyebrow">SUPER ADMIN • FORMAL GOVERNANCE</span><h3>Executive Decision Centre</h3><p>Register proposals, record official decisions and track implementation status.</p></div><button type="button" onClick={load} disabled={loading}>↻ Refresh register</button></header>
    {error && <div className="iy-office-alert error">{error}</div>}
    {notice && <div className="iy-office-alert success">{notice}</div>}
    <div className="iy-decision-kpis">
      <article><small>TOTAL REGISTERED</small><b>{rows.length}</b></article>
      <article><small>AWAITING DECISION</small><b>{count("submitted")}</b></article>
      <article><small>APPROVED</small><b>{count("approved")}</b></article>
      <article><small>IMPLEMENTED</small><b>{count("implemented")}</b></article>
      <article><small>DECLINED</small><b>{count("rejected")}</b></article>
    </div>
    <div className="iy-decision-layout">
      <form className="iy-decision-form" onSubmit={create}>
        <h4>Register a decision proposal</h4>
        <p>Use a unique reference number approved for the organisation's records.</p>
        <input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Reference e.g. IYCON/EXCO/2026/001" required/>
        <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Decision title" required/>
        <select value={officeId} onChange={e=>setOfficeId(e.target.value)}><option value="">Organisation-wide decision</option>{offices.map(o=><option key={o.id} value={o.id}>{o.office_name}</option>)}</select>
        <select value={type} onChange={e=>setType(e.target.value)}><option value="executive">Executive decision</option><option value="administrative">Administrative authorisation</option><option value="policy">Policy proposal</option><option value="financial">Financial authorisation</option><option value="appointment">Appointment decision</option><option value="project">Project approval</option></select>
        <textarea rows="5" value={proposal} onChange={e=>setProposal(e.target.value)} placeholder="Proposal, background and requested action..." required/>
        <label>Proposed effective date<input type="date" value={effectiveDate} onChange={e=>setEffectiveDate(e.target.value)}/></label>
        <button type="submit" disabled={saving}>{saving?"Saving…":"＋ Submit proposal"}</button>
      </form>
      <div className="iy-decision-register">
        <h4>Official decision register</h4>
        {loading ? <p>Loading decision records…</p> : rows.length===0 ? <p>No executive decisions have been registered yet.</p> :
          rows.map(row=><article key={row.id}>
            <div className="iy-decision-record-head"><span>{row.reference_number}</span><b className={"status-"+row.status}>{row.status.replace(/_/g," ")}</b></div>
            <h5>{row.title}</h5>
            <small>{row.executive_offices?.office_name || "Organisation-wide"} · {row.decision_type} · {new Date(row.submitted_at).toLocaleDateString()}</small>
            <p>{row.proposal}</p>
            {row.decision_note && <blockquote>{row.decision_note}</blockquote>}
            {row.status!=="implemented" && row.status!=="withdrawn" && <div className="iy-decision-actions">
              <input value={decisionNotes[row.id] ?? row.decision_note ?? ""} onChange={e=>setDecisionNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="Decision note / reason (optional)"/>
              <select value={row.status} disabled={saving} onChange={e=>updateStatus(row,e.target.value)}>{STATUSES.map(s=><option key={s} value={s}>{s.replace(/_/g," ")}</option>)}</select>
            </div>}
          </article>)
        }
      </div>
    </div>
    <p className="iy-decision-foot">Governance control: office heads may submit proposals for their own office; decision approval and status control are reserved to Super Admin. The register records actions from the date this migration is activated.</p>
  </section>;
}
