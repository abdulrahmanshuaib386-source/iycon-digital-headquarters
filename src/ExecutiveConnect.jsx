import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import "./ExecutiveConnect.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

export default function ExecutiveConnect({ onBack }) {
  const [user,setUser]=useState(null);
  const [offices,setOffices]=useState([]);
  const [threads,setThreads]=useState([]);
  const [selectedOffice,setSelectedOffice]=useState(null);
  const [selectedThread,setSelectedThread]=useState(null);
  const [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState("");
  const [subject,setSubject]=useState("General enquiry");
  const [search,setSearch]=useState("");
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);
  const [notice,setNotice]=useState("");
  const [mode,setMode]=useState("member");
  const [filter,setFilter]=useState("all");

  const loadThreads=async(uid)=>{
    if(!supabase||!uid)return;
    const {data,error}=await supabase.from("executive_contact_threads")
      .select("*, executive_contact_offices(office_title,office_key)")
      .order("last_message_at",{ascending:false});
    if(error){setNotice(error.message);return;}
    setThreads(data||[]);
  };

  useEffect(()=>{
    let channel;
    const boot=async()=>{
      if(!supabase){setNotice("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel.");setLoading(false);return;}
      const {data:{user:current}}=await supabase.auth.getUser();
      if(!current){setNotice("Please sign in to use Executive Connect.");setLoading(false);return;}
      setUser(current);
      const [{data:officeData,error:officeError},{data:accessData}] = await Promise.all([
        supabase.from("executive_contact_offices").select("*").eq("is_active",true).order("office_title"),
        supabase.from("executive_contact_access").select("office_id").eq("user_id",current.id).eq("is_active",true)
      ]);
      if(officeError)setNotice(officeError.message);
      setOffices(officeData||[]);
      const {data:roleRows}=await supabase.from("user_role_assignments").select("platform_roles(role_key)").eq("user_id",current.id).is("revoked_at",null);
      const isAdmin=(roleRows||[]).some(r=>r.platform_roles?.role_key==="super_admin");
      setMode(isAdmin||accessData?.length?"executive":"member");
      await loadThreads(current.id);
      channel=supabase.channel("executive-connect-"+current.id)
        .on("postgres_changes",{event:"*",schema:"public",table:"executive_contact_messages"},()=>loadThreads(current.id))
        .subscribe();
      setLoading(false);
    };
    boot();
    return ()=>{if(channel)supabase.removeChannel(channel);};
  },[]);

  useEffect(()=>{
    if(!supabase||!selectedThread)return;
    let channel;
    const load=async()=>{
      const {data,error}=await supabase.from("executive_contact_messages").select("*")
        .eq("thread_id",selectedThread.id).order("created_at",{ascending:true});
      if(error){setNotice(error.message);return;}
      setMessages(data||[]);
      const unread=(data||[]).filter(m=>m.sender_id!==user?.id&&!m.read_at).map(m=>m.id);
      if(unread.length)await supabase.from("executive_contact_messages").update({read_at:new Date().toISOString()}).in("id",unread);
    };
    load();
    channel=supabase.channel("executive-thread-"+selectedThread.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"executive_contact_messages",filter:"thread_id=eq."+selectedThread.id},load)
      .subscribe();
    return ()=>{if(channel)supabase.removeChannel(channel);};
  },[selectedThread?.id,user?.id]);

  const myThreads=useMemo(()=>threads.filter(t=>t.member_id===user?.id),[threads,user]);
  const officeThreads=useMemo(()=>threads.filter(t=>offices.some(o=>o.id===t.office_id)),[threads,offices]);
  const shownThreads=(mode==="executive"?officeThreads:myThreads).filter(t=>(filter==="all"||t.status===filter));
  const visibleOffices=offices.filter(o=>o.office_title.toLowerCase().includes(search.toLowerCase()));

  const startConversation=async()=>{
    if(!selectedOffice||!subject.trim())return;
    setNotice("");
    const {data:existing,error:lookupError}=await supabase.from("executive_contact_threads")
      .select("*").eq("office_id",selectedOffice.id).eq("member_id",user.id)
      .eq("subject",subject.trim()).maybeSingle();
    if(lookupError){setNotice(lookupError.message);return;}
    if(existing){setSelectedThread(existing);return;}
    const {data,error}=await supabase.from("executive_contact_threads").insert({
      office_id:selectedOffice.id,member_id:user.id,subject:subject.trim()
    }).select().single();
    if(error){setNotice(error.message);return;}
    setSelectedThread(data);
    await loadThreads(user.id);
  };

  const sendMessage=async()=>{
    if(!draft.trim()||!selectedThread||!user)return;
    setSending(true);setNotice("");
    const {error}=await supabase.from("executive_contact_messages").insert({
      thread_id:selectedThread.id,sender_id:user.id,body:draft.trim()
    });
    if(error)setNotice(error.message);
    else{setDraft("");const {data}=await supabase.from("executive_contact_messages").select("*").eq("thread_id",selectedThread.id).order("created_at");setMessages(data||[]);await loadThreads(user.id);}
    setSending(false);
  };

  const updateStatus=async(status)=>{
    if(!selectedThread)return;
    const {error}=await supabase.from("executive_contact_threads").update({status}).eq("id",selectedThread.id);
    if(error)setNotice(error.message);else{setSelectedThread({...selectedThread,status});await loadThreads(user.id);}
  };

  if(loading)return <div className="exec-connect"><div className="ecc-loading">Opening Executive Connect…</div></div>;
  return <section className="exec-connect">
    <header className="ecc-hero">
      <button className="ecc-back" onClick={onBack}>← Dashboard</button>
      <span className="ecc-kicker">IYCON OFFICIAL COMMUNICATION</span>
      <h1>Executive Connect</h1>
      <p>A direct, private communication channel between members and IYCON executive offices.</p>
      <div className="ecc-pills"><span>Private office inboxes</span><span>Official responses</span><span>Institutional message history</span></div>
    </header>
    {notice&&<div className="ecc-notice">{notice}</div>}
    {!user?<div className="ecc-empty"><b>Sign in required</b><p>Members must sign in before contacting an executive office.</p></div>:<div className="ecc-layout">
      <aside className="ecc-sidebar">
        <div className="ecc-sidebar-head"><div><small>{mode==="executive"?"OFFICIAL INBOX":"CONTACT AN EXECUTIVE"}</small><h2>{mode==="executive"?"Office Inbox":"Executive Offices"}</h2></div><span>✦</span></div>
        {mode==="executive"?<>
          <div className="ecc-filters">{["all","open","in_progress","resolved"].map(x=><button className={filter===x?"active":""} key={x} onClick={()=>setFilter(x)}>{x==="all"?"All":x.replace("_"," ")}</button>)}</div>
          <div className="ecc-thread-list">{shownThreads.map(t=><button key={t.id} className={selectedThread?.id===t.id?"ecc-thread active":"ecc-thread"} onClick={()=>setSelectedThread(t)}><b>{"Member · "+t.member_id.slice(0,8)}</b><small>{t.executive_contact_offices?.office_title} · {t.subject}</small><i>{t.status.replace("_"," ")}</i></button>)}{!shownThreads.length&&<p className="ecc-empty-small">No enquiries in this inbox yet.</p>}</div>
        </>:<>
          <label className="ecc-search">⌕ <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find an executive office"/></label>
          <div className="ecc-office-list">{visibleOffices.map(o=><button key={o.id} className={selectedOffice?.id===o.id?"ecc-office active":"ecc-office"} onClick={()=>{setSelectedOffice(o);setSelectedThread(null);setMessages([]);}}><span>{o.office_title.slice(0,1)}</span><div><b>{o.office_title}</b><small>{o.executive_name||"Official office channel"}</small></div><i>›</i></button>)}</div>
          <div className="ecc-start"><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Enquiry subject"/><button disabled={!selectedOffice||!subject.trim()} onClick={startConversation}>Start / open conversation</button><small>Select an office above, then open a private conversation.</small></div>
          <div className="ecc-thread-list member-threads">{myThreads.map(t=><button key={t.id} className={selectedThread?.id===t.id?"ecc-thread active":"ecc-thread"} onClick={()=>setSelectedThread(t)}><b>{t.executive_contact_offices?.office_title||"Executive Office"}</b><small>{t.subject}</small><i>{t.status.replace("_"," ")}</i></button>)}</div>
        </>}
      </aside>
      <main className="ecc-chat">
        {selectedThread?<><div className="ecc-chat-head"><div><span className="ecc-chat-avatar">I</span><div><b>{mode==="executive"?("Member · "+selectedThread.member_id.slice(0,8)):(selectedThread.executive_contact_offices?.office_title||"Executive Office")}</b><small>{selectedThread.subject} · Private conversation</small></div></div>{mode==="executive"&&<select value={selectedThread.status} onChange={e=>updateStatus(e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select>}</div>
          <div className="ecc-messages">{messages.map(m=><article key={m.id} className={m.sender_id===user.id?"mine":""}><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString()}</time></article>)}{!messages.length&&<div className="ecc-empty"><span>🔐</span><b>This is the beginning of your conversation.</b><small>Only you and authorised office personnel can read these messages.</small></div>}</div>
          <div className="ecc-compose"><textarea rows="2" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write an official message…"/><button disabled={!draft.trim()||sending} onClick={sendMessage}>{sending?"Sending…":"Send ↑"}</button></div>
        </>:<div className="ecc-empty ecc-welcome"><span>✉</span><h2>{mode==="executive"?"Select a member enquiry":"Choose an executive office"}</h2><p>{mode==="executive"?"Your office inbox displays conversations assigned to this office.":"Select an office on the left to start a private conversation with its official team."}</p></div>}
      </main>
    </div>}
    <footer className="ecc-foot">Official IYCON communication · Be respectful and do not share sensitive personal information.</footer>
  </section>;
}
