import { useEffect, useState } from "react";
import { supabase } from "../auth/AuthContext.jsx";

const dateLabel = value => value ? new Date(value).toLocaleString() : "—";
export default function ExecutiveAccountabilityCentre({ offices }) {
  const [history,setHistory] = useState([]);
  const [resolutions,setResolutions] = useState([]);
  const [audit,setAudit] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [saving,setSaving] = useState(false);
  const [form,setForm] = useState({office_id:"",title:"",decision:"",meeting_date:"",resolution_number:""});
  const refresh = async () => {
    setLoading(true); setError("");
    try {
      const [h,r,a] = await Promise.all([
        supabase.from("executive_task_history").select("id,office_id,task_id,actor_id,event_type,previous_status,new_status,previous_assignee,new_assignee,due_at,details,created_at").order("created_at",{ascending:false}).limit(150),
        supabase.from("executive_resolutions").select("*,executive_offices(office_name)").order("created_at",{ascending:false}).limit(100),
        supabase.from("admin_audit_logs").select("id,admin_id,action,target_type,target_id,details,created_at").order("created_at",{ascending:false}).limit(100)
      ]);
      if(h.error) throw h.error;
      if(r.error) throw r.error;
      setHistory(h.data||[]); setResolutions(r.data||[]); setAudit(a.error?[]:(a.data||[]));
    } catch(e) { setError(e.message||"Could not load accountability records."); }
    finally { setLoading(false); }
  };
  useEffect(()=>{refresh();},[]);
  const createResolution = async e => {
    e.preventDefault();
    if(!form.title.trim()||!form.decision.trim()||!form.resolution_number.trim()) return;
    setSaving(true);setError("");
    try {
      const {data:{user}} = await supabase.auth.getUser();
      const {error:saveError}=await supabase.from("executive_resolutions").insert({
        office_id:form.office_id||null,resolution_number:form.resolution_number.trim(),
        title:form.title.trim(),decision:form.decision.trim(),meeting_date:form.meeting_date||null,recorded_by:user.id
      });
      if(saveError) throw saveError;
      setForm({office_id:"",title:"",decision:"",meeting_date:"",resolution_number:""});
      await refresh();
    } catch(e) { setError(e.message||"Could not record resolution."); }
    finally { setSaving(false); }
  };
  const overdue = history.filter(x=>x.due_at&&new Date(x.due_at)<new Date()&&x.new_status!=="completed");
  return <section className="iy-accountability">
    <header><div><span className="iy-office-eyebrow">SUPER ADMIN • GOVERNANCE & CONTROL</span><h3>Executive Accountability & Audit Centre</h3><p>Traceable task changes, deadlines, official resolutions and administrative audit entries.</p></div><button onClick={refresh} disabled={loading}>↻ {loading?"Refreshing…":"Refresh records"}</button></header>
    {error&&<div className="iy-office-alert error">{error}</div>}
    <div className="iy-accountability-kpis"><article><small>TASK EVENTS CAPTURED</small><b>{history.length}</b></article><article><small>COMPLETION EVENTS</small><b>{history.filter(x=>x.event_type==="task_completed").length}</b></article><article><small>DEADLINE-RELATED EVENTS</small><b>{history.filter(x=>x.event_type==="task_deadline_changed").length}</b></article><article><small>REGISTERED RESOLUTIONS</small><b>{resolutions.length}</b></article><article><small>ADMIN AUDIT ENTRIES</small><b>{audit.length}</b></article></div>
    <div className="iy-accountability-grid">
      <section className="iy-accountability-panel"><h4>Official resolution register</h4><p>Record decisions formally adopted by the organisation. Enter the approved resolution reference.</p>
        <form onSubmit={createResolution}>
          <input required placeholder="Resolution reference (e.g. IYCON/RES/001)" value={form.resolution_number} onChange={e=>setForm({...form,resolution_number:e.target.value})}/>
          <input required placeholder="Resolution title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/>
          <select value={form.office_id} onChange={e=>setForm({...form,office_id:e.target.value})}><option value="">Organisation-wide</option>{offices.map(o=><option key={o.id} value={o.id}>{o.office_name}</option>)}</select>
          <input type="date" value={form.meeting_date} onChange={e=>setForm({...form,meeting_date:e.target.value})}/>
          <textarea required rows="4" placeholder="Approved decision / resolution text" value={form.decision} onChange={e=>setForm({...form,decision:e.target.value})}/>
          <button disabled={saving}>{saving?"Saving…":"Register approved resolution"}</button>
        </form>
        <div className="iy-accountability-list">{resolutions.map(r=><article key={r.id}><b>{r.resolution_number} · {r.title}</b><small>{r.executive_offices?.office_name||"Organisation-wide"} · {r.status} · {dateLabel(r.created_at)}</small><p>{r.decision}</p></article>)}{!resolutions.length&&!loading&&<small>No resolutions registered yet.</small>}</div>
      </section>
      <section className="iy-accountability-panel"><h4>Task accountability timeline</h4><p>Task creation, status changes, reassignment and deadline changes recorded from migration activation onward.</p>
        <div className="iy-accountability-list">{history.map(x=><article key={x.id}><b>{x.details?.title||"Executive task"} · {x.event_type.replaceAll("_"," ")}</b><small>{offices.find(o=>o.id===x.office_id)?.office_name||"Executive office"} · {dateLabel(x.created_at)}</small><p>{x.previous_status&&x.new_status?x.previous_status+" → "+x.new_status:""}{x.previous_assignee&&x.new_assignee?" · Assignment changed":""}</p></article>)}{!history.length&&!loading&&<small>No task events captured yet. New changes will appear here.</small>}</div>
      </section>
    </div>
    <section className="iy-accountability-panel iy-accountability-audit"><h4>Administrative audit trail</h4><p>Recent platform administrative actions available to the Super Admin account.</p><div className="iy-accountability-list">{audit.map(x=><article key={x.id}><b>{x.action||"Administrative action"} · {x.target_type||"record"}</b><small>{dateLabel(x.created_at)} · {x.admin_id||"Admin"}</small><p>{typeof x.details==="string"?x.details:JSON.stringify(x.details||{})}</p></article>)}{!audit.length&&!loading&&<small>No audit entries available.</small>}</div></section>
    <p className="iy-accountability-foot">Audit history begins when the task-history migration is activated. It does not reconstruct earlier events. Overdue status is calculated from current task deadlines in the Executive Intelligence Centre; historical missed deadlines require deadline snapshots.</p>
  </section>;
}
