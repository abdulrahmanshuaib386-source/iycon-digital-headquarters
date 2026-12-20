import {useEffect,useMemo,useState} from "react";
import {supabase} from "../auth/AuthContext.jsx";
import "./executive-notifications.css";
export default function ExecutiveNotifications({onBack}){
 const [members,setMembers]=useState([]),[selected,setSelected]=useState([]),[history,setHistory]=useState([]),[query,setQuery]=useState("");
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=async()=>{
  setLoading(true);setError("");
  const [m,a]=await Promise.all([
   supabase.from("member_directory").select("id,full_name").order("full_name").limit(500),
   supabase.from("iycon_executive_announcements").select("id,title,body,audience_label,recipient_count,created_at").order("created_at",{ascending:false}).limit(40)
  ]);
  if(m.error)setError(m.error.message);else setMembers(m.data||[]);
  if(a.error)setError(v=>v?v+" · "+a.error.message:a.error.message);else{
   const rows=a.data||[];
   const counts=await Promise.all(rows.map(async x=>{
    const {count}=await supabase.from("iycon_executive_announcement_recipients").select("id",{count:"exact",head:true}).eq("announcement_id",x.id);
    const {count:read}=await supabase.from("iycon_executive_announcement_recipients").select("id",{count:"exact",head:true}).eq("announcement_id",x.id).not("read_at","is",null);
    return {...x,delivered:count||0,read:read||0};
   }));
   setHistory(counts);
  }
  setLoading(false);
 };
 useEffect(()=>{load();},[]);
 const visible=useMemo(()=>members.filter(m=>(m.full_name||"").toLowerCase().includes(query.toLowerCase())),[members,query]);
 const toggle=id=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const send=async e=>{
  e.preventDefault();setBusy(true);setError("");setNotice("");
  try{
   const {data,error:rpcError}=await supabase.rpc("iycon_send_executive_announcement",{p_title:title,p_body:body,p_recipient_ids:selected,p_audience_label:"Selected members"});
   if(rpcError)throw rpcError;
   setNotice("Announcement sent successfully to "+selected.length+" selected recipient(s).");
   setTitle("");setBody("");setSelected([]);await load();
  }catch(e){setError(e.message||"Announcement could not be sent.");}
  finally{setBusy(false);}
 };
 return <section className="iy-exec-notify">
  <header className="iy-en-hero"><div><span>IYCON • OFFICIAL COMMUNICATIONS</span><h1>Executive Notification Centre</h1><p>Issue targeted institutional announcements and monitor delivery and read receipts.</p></div><div className="iy-en-hero-mark">IYCON<br/><small>NOTICE OFFICE</small></div><div className="iy-en-buttons"><button onClick={onBack}>← Headquarters</button><button onClick={load}>↻ Refresh</button></div></header>
  {error&&<div className="iy-en-alert bad">{error}</div>}{notice&&<div className="iy-en-alert good">{notice}</div>}
  <div className="iy-en-layout">
   <section className="iy-en-panel"><div className="iy-en-heading"><span>NEW OFFICIAL MESSAGE</span><h2>Compose announcement</h2><p>Only the President and Super Admin can send announcements through this centre.</p></div>
    <form onSubmit={send} className="iy-en-form">
     <label>Announcement title<input required minLength="4" maxLength="160" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter a clear official subject"/></label>
     <label>Message<textarea required minLength="2" maxLength="5000" rows="6" value={body} onChange={e=>setBody(e.target.value)} placeholder="Write the official announcement…"/></label>
     <div className="iy-en-recipient-head"><div><b>Recipients</b><small>{selected.length} selected · {members.length} directory entries</small></div><button type="button" onClick={()=>setSelected(selected.length===visible.length?[]:visible.map(m=>m.id))}>{selected.length===visible.length?"Clear visible":"Select visible"}</button></div>
     <input className="iy-en-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search members by name"/>
     <div className="iy-en-member-list">{visible.map(m=><label key={m.id} className={selected.includes(m.id)?"chosen":""}><input type="checkbox" checked={selected.includes(m.id)} onChange={()=>toggle(m.id)}/><span>{(m.full_name||"IYCON Member").trim()}</span><small>{selected.includes(m.id)?"Selected":"Member"}</small></label>)}{!visible.length&&<p>No matching members found.</p>}</div>
     <button className="iy-en-send" disabled={busy||!selected.length||!title.trim()||!body.trim()}>{busy?"Sending…":`Send official announcement · ${selected.length}`}</button>
    </form>
   </section>
   <section className="iy-en-panel"><div className="iy-en-heading"><span>INSTITUTIONAL COMMUNICATION LOG</span><h2>Announcement history</h2><p>Recipient delivery and read-receipt totals for each notice.</p></div>
    <div className="iy-en-history">{loading?<p>Loading announcements…</p>:history.map(item=><article key={item.id}><div className="iy-en-history-top"><span>OFFICIAL NOTICE</span><time>{new Date(item.created_at).toLocaleString()}</time></div><h3>{item.title}</h3><p>{item.body}</p><div className="iy-en-receipt"><span>Delivered <b>{item.delivered}</b></span><span>Read <b>{item.read}</b></span><span>Unread <b>{Math.max(0,item.delivered-item.read)}</b></span></div></article>)}{!loading&&!history.length&&<div className="iy-en-empty">No executive announcements have been issued yet.</div>}</div>
   </section>
  </div>
  <p className="iy-en-foot">Announcements create individual in-app notifications. Read receipts update when recipients mark the corresponding notification as read. Device push notifications remain a separate future phase.</p>
 </section>;
}
