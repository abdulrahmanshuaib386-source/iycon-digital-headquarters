import { useEffect, useMemo, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";
import "./executive-register.css";

const blank = { office_id:"", executive_user_id:"", attendance_title:"", attendance_type:"meeting", attendance_date:new Date().toISOString().slice(0,10), attendance_status:"present", remarks:"" };
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}) : "—";

export default function ExecutiveRegister({ onBack }) {
  const [overview,setOverview]=useState(null), [attendance,setAttendance]=useState([]), [appointments,setAppointments]=useState([]);
  const [offices,setOffices]=useState([]), [form,setForm]=useState(blank), [filter,setFilter]=useState("all");
  const [loading,setLoading]=useState(true), [saving,setSaving]=useState(false), [error,setError]=useState(""), [notice,setNotice]=useState("");

  const load=async()=>{
    setLoading(true);setError("");
    try{
      const [summary,officeRows,attendanceRows,appointmentRows]=await Promise.all([
        supabase.rpc("iycon_get_executive_register"),
        supabase.from("executive_offices").select("id,office_key,office_name").eq("is_active",true).order("display_order"),
        supabase.from("executive_attendance_records").select("*,executive_offices(office_name)").order("attendance_date",{ascending:false}).limit(150),
        supabase.from("executive_appointment_records").select("id,office_key,office_title,appointee_user_id,appointee_name,appointment_status,starts_at,ends_at").eq("appointment_status","confirmed").order("created_at",{ascending:false})
      ]);
      if(summary.error)throw summary.error;
      if(officeRows.error)throw officeRows.error;
      if(attendanceRows.error)throw attendanceRows.error;
      if(appointmentRows.error)throw appointmentRows.error;
      setOverview(summary.data||{});setOffices(officeRows.data||[]);setAttendance(attendanceRows.data||[]);setAppointments(appointmentRows.data||[]);
    }catch(e){setError(e.message||"Unable to load Executive Register.");}
    finally{setLoading(false);}
  };
  useEffect(()=>{load();},[]);
  const officeSummary=overview?.office_directory||[];
  const activeAppointments=appointments.filter(a=>(!a.starts_at||new Date(a.starts_at)<=new Date())&&(!a.ends_at||new Date(a.ends_at)>=new Date()));
  const selectedOffice=offices.find(o=>o.id===form.office_id);
  const eligible=useMemo(()=>activeAppointments.filter(a=>!selectedOffice||a.office_key===selectedOffice.office_key),[activeAppointments,selectedOffice]);
  const visibleAttendance=attendance.filter(a=>filter==="all"||a.attendance_status===filter);

  const submit=async e=>{
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const {data:{user}}=await supabase.auth.getUser();
      const {error:saveError}=await supabase.from("executive_attendance_records").insert({...form,remarks:form.remarks.trim()||null,recorded_by:user.id});
      if(saveError)throw saveError;
      setNotice("Executive attendance has been recorded and added to the audit history.");
      setForm({...blank,attendance_date:form.attendance_date});
      await load();
    }catch(e){setError(e.message||"Could not save attendance record.");}
    finally{setSaving(false);}
  };

  return <section className="iy-exec-register">
    <header className="iy-er-hero">
      <div><span className="iy-er-kicker">IYCON • GOVERNANCE & INSTITUTIONAL RECORDS</span><h1>Executive Register</h1><p>A consolidated record of offices, appointments, responsibilities, delivery, reports and official attendance.</p></div>
      <div className="iy-er-seal">IYCON<span>EXECUTIVE<br/>REGISTER</span></div>
      <div className="iy-er-actions"><button onClick={onBack}>← Back</button><button onClick={load} disabled={loading}>↻ Refresh</button></div>
    </header>
    {error&&<div className="iy-er-alert error">{error}</div>}{notice&&<div className="iy-er-alert success">{notice}</div>}
    <div className="iy-er-kpis">
      {[["Active offices",overview?.offices],["Current officeholders",overview?.current_officeholders],["Vacant offices",overview?.vacant_offices],["Pending appointments",overview?.pending_appointments],["Open tasks",overview?.open_tasks],["Completed tasks",overview?.completed_tasks],["Reports awaiting review",overview?.submitted_reports],["Attendance records",overview?.attendance_records]].map(([label,value])=><article key={label}><small>{label}</small><b>{loading?"—":value??0}</b></article>)}
    </div>
    <section className="iy-er-panel"><div className="iy-er-section-title"><div><span>INSTITUTIONAL STRUCTURE</span><h2>Executive Office Directory</h2><p>Current appointment and operational record snapshots.</p></div><b>{officeSummary.length} offices</b></div>
      <div className="iy-er-office-grid">{officeSummary.map((o,i)=><article key={o.office_id}><div className="iy-er-office-top"><span>{String(i+1).padStart(2,"0")}</span><i>{o.current_executive?"OFFICEHOLDER":"VACANT"}</i></div><h3>{o.office_name}</h3><p>{o.current_executive?.name||"No current confirmed appointment"}</p>{o.current_executive?.tenure&&<small>{o.current_executive.tenure}</small>}<div className="iy-er-office-stats"><span>Tasks <b>{o.task_count||0}</b></span><span>Done <b>{o.completed_tasks||0}</b></span><span>Reports <b>{o.report_count||0}</b></span><span>Attendance <b>{o.attendance_count||0}</b></span></div></article>)}</div>
    </section>
    <div className="iy-er-two-col">
      <section className="iy-er-panel"><div className="iy-er-section-title"><div><span>OFFICIAL RECORD KEEPING</span><h2>Record Executive Attendance</h2><p>Only authorised office heads, the President and Super Admin can record attendance.</p></div></div>
        <form className="iy-er-form" onSubmit={submit}>
          <label>Executive office<select required value={form.office_id} onChange={e=>setForm(v=>({...v,office_id:e.target.value,executive_user_id:""}))}><option value="">Select office</option>{offices.map(o=><option key={o.id} value={o.id}>{o.office_name}</option>)}</select></label>
          <label>Confirmed officeholder<select required value={form.executive_user_id} onChange={e=>setForm(v=>({...v,executive_user_id:e.target.value}))}><option value="">Select executive</option>{eligible.map(a=><option key={a.id} value={a.appointee_user_id}>{a.appointee_name||a.office_title}</option>)}</select></label>
          <label>Activity / meeting title<input required value={form.attendance_title} onChange={e=>setForm(v=>({...v,attendance_title:e.target.value}))} placeholder="e.g. Monthly Executive Council Meeting"/></label>
          <div className="iy-er-form-row"><label>Type<select value={form.attendance_type} onChange={e=>setForm(v=>({...v,attendance_type:e.target.value}))}>{["meeting","official_event","field_activity","training","other"].map(x=><option key={x} value={x}>{x.replaceAll("_"," ")}</option>)}</select></label><label>Date<input type="date" required value={form.attendance_date} onChange={e=>setForm(v=>({...v,attendance_date:e.target.value}))}/></label></div>
          <label>Attendance status<select value={form.attendance_status} onChange={e=>setForm(v=>({...v,attendance_status:e.target.value}))}>{["present","late","absent","excused"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Remarks<textarea rows="3" value={form.remarks} onChange={e=>setForm(v=>({...v,remarks:e.target.value}))} placeholder="Optional supporting note"/></label>
          <button disabled={saving||!eligible.length}>{saving?"Saving record…":"Save official attendance"}</button>
          {!eligible.length&&<small className="iy-er-muted">No current confirmed officeholder is available for this office.</small>}
        </form>
      </section>
      <section className="iy-er-panel"><div className="iy-er-section-title"><div><span>TRACEABLE HISTORY</span><h2>Recent Attendance</h2><p>Attendance entries recorded in the official register.</p></div></div>
        <div className="iy-er-filter">{["all","present","late","absent","excused"].map(x=><button className={filter===x?"active":""} key={x} onClick={()=>setFilter(x)}>{x}</button>)}</div>
        <div className="iy-er-attendance-list">{visibleAttendance.map(a=><article key={a.id}><div><b>{a.attendance_title}</b><small>{a.executive_offices?.office_name||"Executive office"} · {dateLabel(a.attendance_date)}</small><small>{a.attendance_type.replaceAll("_"," ")}</small></div><span className={"iy-er-status "+a.attendance_status}>{a.attendance_status}</span></article>)}{!visibleAttendance.length&&<p className="iy-er-empty">{loading?"Loading records…":"No attendance records match this filter."}</p>}</div>
      </section>
    </div>
    <p className="iy-er-foot">Institutional record integrity: attendance and status changes are audit-trailed. This register does not infer executive performance from login activity. Historical records begin when the relevant systems were activated.</p>
  </section>;
}
