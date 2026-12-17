import { useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./office-reports-records.css";

const EMPTY = { title:"", report_type:"monthly", reporting_period:"", period_start:"", period_end:"", executive_summary:"", activities_completed:"", achievements:"", challenges:"", financial_summary:"", next_steps:"" };
const label = value => String(value || "").replaceAll("_"," ").replace(/\b\w/g, c => c.toUpperCase());


export function ExecutiveReportsOverview() {
  const [rows,setRows] = useState([]);
  const [offices,setOffices] = useState([]);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const load = async () => {
    setLoading(true); setError("");
    const [reportsResult,officesResult] = await Promise.all([
      supabase.from("office_reports").select("*").order("created_at",{ascending:false}).limit(250),
      supabase.from("executive_offices").select("id,office_name")
    ]);
    if(reportsResult.error || officesResult.error) setError((reportsResult.error || officesResult.error).message);
    else { setRows(reportsResult.data || []); setOffices(officesResult.data || []); }
    setLoading(false);
  };
  useEffect(()=>{load();},[]);
  const officeName = id => offices.find(o=>o.id===id)?.office_name || "Executive office";
  const count = status => rows.filter(r=>r.status===status).length;
  return <section className="iy-report-global">
    <header><div><span className="iy-office-eyebrow">SUPER ADMIN • ORGANISATION-WIDE REPORTING</span><h3>Institutional Reporting Overview</h3><p>Submission and approval pipeline across all executive offices.</p></div><button onClick={load} disabled={loading}>↻ Refresh</button></header>
    {error && <div className="iy-office-alert error">{error}</div>}
    <div className="iy-report-global-kpis"><article><small>TOTAL REPORTS</small><b>{rows.length}</b></article><article><small>AWAITING REVIEW</small><b>{count("submitted")+count("under_review")}</b></article><article><small>APPROVED</small><b>{count("approved")}</b></article><article><small>RETURNED</small><b>{count("returned")}</b></article><article><small>ARCHIVED</small><b>{count("archived")}</b></article></div>
    <div className="iy-report-global-list"><h4>Recent office submissions</h4>{loading?<p>Loading reporting overview…</p>:rows.length===0?<p>No office reports have been submitted yet.</p>:rows.slice(0,12).map(r=><article key={r.id}><div><b>{r.title}</b><small>{officeName(r.office_id)} · {r.reporting_period} · {r.report_reference}</small></div><span className={"status "+r.status}>{label(r.status)}</span></article>)}</div>
    <p className="iy-report-foot">This overview aggregates reports visible to Super Admin across the organisation. Detailed review and attachments are managed inside each office workspace.</p>
  </section>;
}

export default function OfficeReportsRecordsCentre({ office, user, isSuperAdmin, canManageOffice }) {
  const [reports,setReports] = useState([]);
  const [history,setHistory] = useState([]);
  const [documents,setDocuments] = useState([]);
  const [form,setForm] = useState(EMPTY);
  const [filter,setFilter] = useState("all");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [attachment,setAttachment] = useState(null);
  const [selectedReport,setSelectedReport] = useState("");
  const [reviewNotes,setReviewNotes] = useState({});

  const load = async () => {
    if (!office?.id) return;
    setError("");
    const [r,h,d] = await Promise.all([
      supabase.from("office_reports").select("*").eq("office_id",office.id).order("created_at",{ascending:false}),
      supabase.from("office_report_history").select("*").eq("office_id",office.id).order("created_at",{ascending:false}).limit(100),
      supabase.from("office_documents").select("*").eq("office_id",office.id).order("created_at",{ascending:false})
    ]);
    const failure = r.error || h.error || d.error;
    if (failure) { setError(failure.message); return; }
    setReports(r.data || []); setHistory(h.data || []); setDocuments(d.data || []);
  };
  useEffect(()=>{load();},[office?.id]);

  const stats = useMemo(()=>({
    total:reports.length,
    submitted:reports.filter(x=>["submitted","under_review"].includes(x.status)).length,
    approved:reports.filter(x=>x.status==="approved").length,
    returned:reports.filter(x=>x.status==="returned").length
  }),[reports]);
  const visible = reports.filter(r=>filter==="all" || r.status===filter);

  const saveReport = async e => {
    e.preventDefault();
    if (!canManageOffice) return;
    if (!form.title.trim() || !form.reporting_period.trim()) { setError("Enter a report title and reporting period."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const ref = "IYCON-" + (office.office_key || "OFFICE").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8) + "-" + Date.now().toString().slice(-8);
      const {data,error:saveError} = await supabase.from("office_reports").insert({
        ...form, office_id:office.id, report_reference:ref,
        period_start:form.period_start || null, period_end:form.period_end || null,
        submitted_by:user?.id || null
      }).select("*").single();
      if(saveError) throw saveError;
      setForm(EMPTY); setNotice("Draft report saved. Review it and submit when ready."); await load();
      setSelectedReport(data.id);
    } catch(e) { setError(e.message || "Could not save report."); }
    finally { setBusy(false); }
  };

  const updateStatus = async (report,status) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const changes = {status};
      if (status==="submitted") changes.submitted_at = new Date().toISOString();
      if (["approved","returned","under_review","archived"].includes(status)) {
        changes.reviewed_by = user?.id || null;
        changes.reviewed_at = new Date().toISOString();
        changes.review_note = reviewNotes[report.id] || report.review_note || null;
      }
      const {error:updateError} = await supabase.from("office_reports").update(changes).eq("id",report.id);
      if(updateError) throw updateError;
      setNotice("Report status updated."); await load();
    } catch(e) { setError(e.message || "Could not update report status."); }
    finally { setBusy(false); }
  };

  const uploadAttachment = async e => {
    e.preventDefault();
    if(!attachment || !selectedReport) { setError("Select a report and choose a file."); return; }
    const report = reports.find(x=>x.id===selectedReport);
    if(!report) return;
    setBusy(true); setError(""); setNotice("");
    const safe = attachment.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const path = office.id + "/office/" + crypto.randomUUID() + "-" + safe;
    try {
      const {error:uploadError} = await supabase.storage.from("iycon-office-documents").upload(path,attachment,{contentType:attachment.type || "application/octet-stream",upsert:false});
      if(uploadError) throw uploadError;
      const {error:insertError} = await supabase.from("office_documents").insert({
        office_id:office.id, report_id:report.id, title:attachment.name, description:"Supporting attachment for " + report.report_reference,
        document_type:"report_attachment", storage_path:path, file_name:attachment.name,
        mime_type:attachment.type || null, file_size:attachment.size, visibility:"office", uploaded_by:user?.id
      });
      if(insertError) { await supabase.storage.from("iycon-office-documents").remove([path]); throw insertError; }
      setAttachment(null); setNotice("Supporting document attached to report."); await load();
    } catch(e) { setError(e.message || "Attachment upload failed."); }
    finally { setBusy(false); }
  };

  const openDocument = async doc => {
    try {
      const {data,error:linkError} = await supabase.storage.from("iycon-office-documents").createSignedUrl(doc.storage_path,300);
      if(linkError) throw linkError;
      window.open(data.signedUrl,"_blank","noopener,noreferrer");
    } catch(e) { setError(e.message || "Could not open this file."); }
  };

  return <section className="iy-report-records">
    <header className="iy-report-records-head">
      <div><span className="iy-office-eyebrow">OFFICIAL OFFICE RECORDS • REPORTING & ARCHIVE</span><h3>Office Reports & Records Centre</h3><p>Prepare reports, submit them for institutional review, attach evidence and preserve approved records.</p></div>
      <button type="button" onClick={load}>↻ Refresh</button>
    </header>
    {error && <div className="iy-office-alert error">{error}</div>}
    {notice && <div className="iy-office-alert success">{notice}</div>}
    <div className="iy-report-kpis">
      <article><small>ALL REPORTS</small><b>{stats.total}</b></article>
      <article><small>AWAITING REVIEW</small><b>{stats.submitted}</b></article>
      <article><small>APPROVED</small><b>{stats.approved}</b></article>
      <article><small>RETURNED</small><b>{stats.returned}</b></article>
    </div>
    {canManageOffice && <form className="iy-report-form" onSubmit={saveReport}>
      <div className="iy-report-form-title"><div><span>NEW OFFICIAL SUBMISSION</span><h4>Prepare an office report</h4></div><small>Saved as draft first</small></div>
      <label>Report title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Q1 Office Activities Report"/></label>
      <div className="iy-report-grid">
        <label>Report category<select value={form.report_type} onChange={e=>setForm({...form,report_type:e.target.value})}>{["monthly","quarterly","annual","project","activity","financial","welfare","other"].map(x=><option key={x} value={x}>{label(x)}</option>)}</select></label>
        <label>Reporting period<input required value={form.reporting_period} onChange={e=>setForm({...form,reporting_period:e.target.value})} placeholder="e.g. January 2027 / Q1 2027"/></label>
        <label>Period begins<input type="date" value={form.period_start} onChange={e=>setForm({...form,period_start:e.target.value})}/></label>
        <label>Period ends<input type="date" value={form.period_end} onChange={e=>setForm({...form,period_end:e.target.value})}/></label>
      </div>
      {[["executive_summary","Executive summary"],["activities_completed","Activities completed"],["achievements","Achievements"],["challenges","Challenges and constraints"],["financial_summary","Financial summary (if applicable)"],["next_steps","Next steps and recommendations"]].map(([key,title])=><label key={key}>{title}<textarea rows="3" value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} placeholder={"Enter "+title.toLowerCase()+"…"} /></label>)}
      <button type="submit" disabled={busy}>{busy?"Saving…":"＋ Save report draft"}</button>
    </form>}
    <div className="iy-report-register">
      <div className="iy-report-register-head"><div><span>INSTITUTIONAL REPORT REGISTER</span><h4>{office.office_name}</h4></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option>{["draft","submitted","under_review","approved","returned","archived"].map(x=><option key={x} value={x}>{label(x)}</option>)}</select></div>
      {visible.length===0 ? <div className="iy-office-no-records">No reports match this view.</div> : visible.map(report=><article className="iy-report-card" key={report.id}>
        <div className="iy-report-card-top"><span>{report.report_reference}</span><b className={"status "+report.status}>{label(report.status)}</b></div>
        <h5>{report.title}</h5><p>{label(report.report_type)} · {report.reporting_period}</p>
        <small>{report.period_start || "Start date not set"} {report.period_end ? "— "+report.period_end : ""} · Created {new Date(report.created_at).toLocaleDateString()}</small>
        {report.executive_summary && <p className="iy-report-summary">{report.executive_summary}</p>}
        {report.review_note && <blockquote>{report.review_note}</blockquote>}
        <div className="iy-report-card-actions">
          {report.status==="draft" && canManageOffice && <button disabled={busy} onClick={()=>updateStatus(report,"submitted")}>Submit for review</button>}
          {report.status==="returned" && canManageOffice && <button disabled={busy} onClick={()=>updateStatus(report,"submitted")}>Resubmit report</button>}
          {isSuperAdmin && report.status==="submitted" && <button disabled={busy} onClick={()=>updateStatus(report,"under_review")}>Mark under review</button>}
          {isSuperAdmin && ["submitted","under_review"].includes(report.status) && <><input value={reviewNotes[report.id] ?? ""} onChange={e=>setReviewNotes(v=>({...v,[report.id]:e.target.value}))} placeholder="Review note / correction required"/><button disabled={busy} onClick={()=>updateStatus(report,"approved")}>Approve</button><button className="return" disabled={busy} onClick={()=>updateStatus(report,"returned")}>Return</button></>}
          {isSuperAdmin && report.status==="approved" && <button disabled={busy} onClick={()=>updateStatus(report,"archived")}>Archive</button>}
        </div>
        <div className="iy-report-attachments"><b>Supporting records</b>{documents.filter(d=>d.report_id===report.id).map(doc=><button key={doc.id} onClick={()=>openDocument(doc)}>↗ {doc.file_name || doc.title}</button>)}{!documents.some(d=>d.report_id===report.id)&&<small>No attachments yet.</small>}</div>
        {canManageOffice && ["draft","returned"].includes(report.status) && <form className="iy-report-attach" onSubmit={uploadAttachment}><select value={selectedReport} onChange={e=>setSelectedReport(e.target.value)}><option value={report.id}>{report.report_reference}</option></select><input type="file" onChange={e=>{setSelectedReport(report.id);setAttachment(e.target.files?.[0]||null);}}/><button disabled={busy||!attachment||selectedReport!==report.id}>Attach file</button></form>}
      </article>)}
    </div>
    <div className="iy-report-history"><h4>Report audit trail</h4>{history.length===0?<p>No report events have been recorded.</p>:history.slice(0,15).map(event=><article key={event.id}><b>{label(event.event_type)}</b><small>{event.previous_status ? label(event.previous_status)+" → " : ""}{label(event.new_status)} · {new Date(event.created_at).toLocaleString()}</small>{event.note&&<p>{event.note}</p>}</article>)}</div>
    <p className="iy-report-foot">Office heads prepare and submit reports. Super Admin reviews, approves, returns or archives them. Report visibility follows the office workspace permissions.</p>
  </section>;
}