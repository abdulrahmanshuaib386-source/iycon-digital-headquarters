import { useEffect, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";

const emptyForm = { office_key:"", appointee_name:"", appointee_email:"", appointment_reference:"", tenure_label:"", starts_at:"", ends_at:"", decision_note:"" };

export default function AppointmentManagementCentre({ offices }) {
  const [rows,setRows] = useState([]);
  const [history,setHistory] = useState([]);
  const [form,setForm] = useState(emptyForm);
  const [notes,setNotes] = useState({});
  const [tenures,setTenures] = useState({});
  const [tenureEditor,setTenureEditor] = useState({});
  const [filter,setFilter] = useState("all");
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const a = await supabase.from("executive_appointment_records").select("*").order("created_at",{ascending:false});
      if(a.error) throw a.error;
      const h = await supabase.from("executive_appointment_history").select("*").order("created_at",{ascending:false}).limit(100);
      if(h.error) throw h.error;
      setRows(a.data || []); setHistory(h.data || []);
    } catch(e) { setError(e.message || "Could not load appointment records."); }
    finally { setLoading(false); }
  };
  useEffect(()=>{load();},[]);

  const create = async e => {
    e.preventDefault();
    if(!form.office_key || !form.appointee_name.trim() || !form.appointee_email.trim()) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const office = offices.find(o=>o.office_key===form.office_key);
      const result = await supabase.rpc("iycon_create_appointment_with_tenure", {
        p_email:form.appointee_email.trim().toLowerCase(),
        p_office_key:form.office_key,
        p_office_title:office?.office_name || form.office_key,
        p_name:form.appointee_name.trim(),
        p_note:form.decision_note.trim() || null,
        p_tenure_label:form.tenure_label.trim() || null,
        p_starts_at:form.starts_at || null,
        p_ends_at:form.ends_at || null,
        p_reference:form.appointment_reference.trim() || null
      });
      if(result.error) throw result.error;
      setForm(emptyForm);
      setNotice("Appointment proposal recorded as pending. It grants no office access.");
      await load();
    } catch(e) { setError(e.message || "Could not record appointment."); }
    finally { setSaving(false); }
  };

  const decide = async (row,status) => {
    if (!row?.id) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const decisionNote = (notes[row.id] || "").trim() || null;
      const tenure = tenures[row.id] || {};
      const result = status === "confirmed"
        ? await supabase.rpc("iycon_decide_appointment_with_tenure", {
            p_appointment_id: row.id,
            p_decision: status,
            p_note: decisionNote,
            p_tenure_label: (tenure.label || "").trim() || null,
            p_starts_at: tenure.starts_at || null,
            p_ends_at: tenure.ends_at || null
          })
        : await supabase.rpc("iycon_decide_appointment", {
            p_appointment_id: row.id,
            p_decision: status,
            p_note: decisionNote
          });
      if (result.error) throw result.error;
      if (result.data?.success === false) {
        throw new Error(result.data.message || result.data.error || "The database did not accept this appointment decision.");
      }

      const verify = await supabase
        .from("executive_appointment_records")
        .select("appointment_status, decided_at")
        .eq("id", row.id)
        .single();
      if (verify.error) throw verify.error;
      if (verify.data?.appointment_status !== status) {
        throw new Error("The decision request returned, but the appointment is still " + (verify.data?.appointment_status || "unchanged") + ". Refresh and try again; no confirmation has been recorded.");
      }

      setNotice(status === "confirmed"
        ? "Confirmed successfully. The appointment status is confirmed and office access synchronisation has completed."
        : "Appointment decision recorded successfully.");
      await load();
    } catch(e) {
      setError(e?.message || "Could not update appointment. No change has been confirmed.");
    } finally {
      setSaving(false);
    }
  };

  const count = status => rows.filter(r=>r.appointment_status===status).length;
  const visible = rows.filter(r=>filter==="all" || r.appointment_status===filter);

  return <section className="iy-appointment-centre">
    <header><div><span className="iy-office-eyebrow">SUPER ADMIN • INSTITUTIONAL APPOINTMENTS</span><h3>Appointment Management Centre</h3><p>Formal appointment records, tenure dates, decisions and appointment history.</p></div><button onClick={load} disabled={loading}>↻ Refresh</button></header>
    {error && <div className="iy-office-alert error">{error}</div>}
    {notice && <div className="iy-office-alert success">{notice}</div>}
    <div className="iy-appointment-kpis">
      <article><small>TOTAL RECORDS</small><b>{rows.length}</b></article>
      <article><small>PENDING</small><b>{count("pending")}</b></article>
      <article><small>CONFIRMED</small><b>{count("confirmed")}</b></article>
      <article><small>DECLINED</small><b>{count("rejected")+count("declined")}</b></article>
      <article><small>COMPLETED TENURES</small><b>{count("completed")+count("ended")}</b></article>
    </div>
    <div className="iy-appointment-layout">
      <form className="iy-appointment-form" onSubmit={create}>
        <h4>Record appointment proposal</h4><p>Pending proposals never grant office access.</p>
        <select required value={form.office_key} onChange={e=>setForm(v=>({...v,office_key:e.target.value}))}><option value="">Select office</option>{offices.map(o=><option key={o.id} value={o.office_key}>{o.office_name}</option>)}</select>
        <input required placeholder="Appointee full name" value={form.appointee_name} onChange={e=>setForm(v=>({...v,appointee_name:e.target.value}))}/>
        <input required type="email" placeholder="Appointee email" value={form.appointee_email} onChange={e=>setForm(v=>({...v,appointee_email:e.target.value}))}/>
        <input placeholder="Appointment reference" value={form.appointment_reference} onChange={e=>setForm(v=>({...v,appointment_reference:e.target.value}))}/>
        <input placeholder="Tenure label e.g. 2026–2028" value={form.tenure_label} onChange={e=>setForm(v=>({...v,tenure_label:e.target.value}))}/>
        <label>Tenure begins<input type="date" value={form.starts_at} onChange={e=>setForm(v=>({...v,starts_at:e.target.value}))}/></label>
        <label>Tenure ends<input type="date" value={form.ends_at} onChange={e=>setForm(v=>({...v,ends_at:e.target.value}))}/></label>
        <textarea rows="3" placeholder="Appointment basis / note" value={form.decision_note} onChange={e=>setForm(v=>({...v,decision_note:e.target.value}))}/>
        <button type="submit" disabled={saving}>{saving?"Saving…":"＋ Record pending appointment"}</button>
      </form>
      <div className="iy-appointment-register">
        <div className="iy-appointment-register-head"><h4>Appointment register</h4><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option>{["pending","confirmed","rejected","declined","completed","ended","withdrawn"].map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        {loading ? <p>Loading appointments…</p> : visible.length===0 ? <p>No appointment records in this view.</p> : visible.map(row=><article key={row.id}>
          <div className="iy-appointment-record-top"><b>{row.office_title || row.office_key}</b><span>{row.appointment_status}</span></div>
          <h5>{row.appointee_name || "Unnamed appointee"}</h5><small>{row.appointee_email} · {row.appointment_reference || "No reference"}</small>
          <p>Tenure: {row.tenure_label || "Not specified"} {row.starts_at ? "· "+new Date(row.starts_at).toLocaleDateString() : ""} {row.ends_at ? "– "+new Date(row.ends_at).toLocaleDateString() : ""}</p>
          {row.decision_note && <blockquote>{row.decision_note}</blockquote>}
          {row.appointment_status==="pending" && <div className="iy-appointment-decision">
            <button type="button" className="iy-tenure-toggle" onClick={()=>setTenureEditor(v=>({...v,[row.id]:!v[row.id]}))}>
              {tenureEditor[row.id] ? "− Hide tenure specification" : "＋ Specify appointment tenure"}
            </button>
            {tenureEditor[row.id] && <div className="iy-tenure-editor">
              <strong>Appointment tenure specification</strong>
              <p>Set the official service period before confirming this appointment.</p>
              <input value={tenures[row.id]?.label ?? row.tenure_label ?? ""} onChange={e=>setTenures(v=>({...v,[row.id]:{...v[row.id],label:e.target.value}}))} placeholder="Tenure label e.g. 2026–2028"/>
              <label>Tenure begins<input type="date" value={tenures[row.id]?.starts_at ?? (row.starts_at ? String(row.starts_at).slice(0,10) : "")} onChange={e=>setTenures(v=>({...v,[row.id]:{...v[row.id],starts_at:e.target.value}}))}/></label>
              <label>Tenure ends<input type="date" value={tenures[row.id]?.ends_at ?? (row.ends_at ? String(row.ends_at).slice(0,10) : "")} onChange={e=>setTenures(v=>({...v,[row.id]:{...v[row.id],ends_at:e.target.value}}))}/></label>
            </div>}
            <input value={notes[row.id] ?? ""} onChange={e=>setNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="Decision note / reason"/>
            <button disabled={saving || !(tenures[row.id]?.starts_at || row.starts_at) || !(tenures[row.id]?.ends_at || row.ends_at)} onClick={()=>decide(row,"confirmed")}>Confirm appointment</button>
            <button disabled={saving} className="reject" onClick={()=>decide(row,"rejected")}>Decline</button>
          </div>}
        </article>)}
      </div>
    </div>
    <div className="iy-appointment-history"><h4>Recent appointment audit events</h4>{history.length===0?<p>No appointment events recorded yet.</p>:history.slice(0,12).map(event=><article key={event.id}><b>{event.event_type.replace(/_/g," ")}</b><small>{event.previous_status ? event.previous_status+" → " : ""}{event.new_status || ""} · {new Date(event.created_at).toLocaleString()}</small><p>{event.event_details?.office_title || event.event_details?.office_key || "Executive appointment record"}</p></article>)}</div>
    <p className="iy-appointment-foot">History begins when migration 007 is activated. Existing appointments remain intact. Confirmed appointments use the existing workspace synchronisation automation.</p>
  </section>;
}
