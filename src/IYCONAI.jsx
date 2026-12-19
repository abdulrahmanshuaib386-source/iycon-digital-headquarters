import { useEffect, useMemo, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./IYCONAI.css";

const ASSISTANTS = [
  { id:"events", name:"Event Assistant", icon:"▦", description:"Event details, schedules and participation", prompt:"Help me understand an IYCON event and how I can participate." },
  { id:"welfare", name:"Welfare Guide", icon:"♡", description:"Understand welfare support and how to request help", prompt:"Guide me through the IYCON welfare support process." },
  { id:"translation", name:"Translation Assistant", icon:"文", description:"Translate messages and bridge language gaps", prompt:"Help me translate a message." },
  { id:"development", name:"Personal Development Coach", icon:"↗", description:"Set goals, build habits and track progress", prompt:"Help me create a realistic personal development plan." }
];

const WELCOME = {
  events:"I can help you understand IYCON events, prepare to participate and find the right event information. What would you like to know?",
  welfare:"I can explain the welfare support process and help you understand the next steps. Share only what you feel comfortable sharing. Sensitive requests should be handled through the official, private welfare channel.",
  translation:"Tell me what you want translated and the language you want it translated into. I’ll help make the meaning clear and natural.",
  development:"Let’s turn your goals into practical steps. Tell me what you want to improve, and we can build a realistic plan together."
};

export default function IYCONAI({ onBack }) {
  const [assistantId,setAssistantId]=useState(()=>localStorage.getItem("iycon-ai-assistant")||"events");
  const [draft,setDraft]=useState("");
  const [messages,setMessages]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [fontSize,setFontSize]=useState(15);
  const [conversationId,setConversationId]=useState(()=>localStorage.getItem("iycon-ai-last-conversation")||null);
  const [user,setUser]=useState(null),[agents,setAgents]=useState([]),[history,setHistory]=useState([]),[historySearch,setHistorySearch]=useState(""),[showArchived,setShowArchived]=useState(false),[historyOpen,setHistoryOpen]=useState(false),[historyLoading,setHistoryLoading]=useState(true);
  const active=useMemo(()=>ASSISTANTS.find(a=>a.id===assistantId)||ASSISTANTS[0],[assistantId]);
  const activeAgent=agents.find(a=>a.agent_key===assistantId);
  const visibleHistory=history.filter(c=>c.agent_id===activeAgent?.id&&(showArchived?c.status==="archived":c.status!=="archived")&&(c.title||"").toLowerCase().includes(historySearch.toLowerCase()));
  async function refreshHistory(uid=user?.id){if(!uid)return;const {data,error:e}=await supabase.from("iycon_ai_conversations").select("id,user_id,agent_id,title,status,created_at,updated_at").eq("user_id",uid).order("updated_at",{ascending:false}).limit(100);if(e)setError("Chat history: "+e.message);else setHistory(data||[]);}
  async function openConversation(id){if(!user||!id)return;setHistoryLoading(true);setError("");const {data:row,error:e}=await supabase.from("iycon_ai_conversations").select("id,agent_id,status").eq("id",id).eq("user_id",user.id).maybeSingle();if(e||!row){setError(e?.message||"Conversation not found.");setHistoryLoading(false);return;}const agent=agents.find(a=>a.id===row.agent_id);if(agent){setAssistantId(agent.agent_key);localStorage.setItem("iycon-ai-assistant",agent.agent_key);}const {data:rows,error:me}=await supabase.from("iycon_ai_messages").select("id,role,content,created_at").eq("conversation_id",id).order("created_at",{ascending:true}).limit(300);if(me)setError(me.message);else{setConversationId(id);localStorage.setItem("iycon-ai-last-conversation",id);setMessages((rows||[]).filter(m=>m.role==="user"||m.role==="assistant"));}setHistoryLoading(false);setHistoryOpen(false);}
  function newConversation(){setConversationId(null);localStorage.removeItem("iycon-ai-last-conversation");setMessages([]);setDraft("");setError("");setHistoryOpen(false);}
  async function archiveConversation(row){if(!window.confirm("Archive this conversation?"))return;const {error:e}=await supabase.from("iycon_ai_conversations").update({status:"archived"}).eq("id",row.id).eq("user_id",user.id);if(e){setError(e.message);return;}setHistory(old=>old.map(x=>x.id===row.id?{...x,status:"archived"}:x));if(conversationId===row.id)newConversation();}
  async function deleteConversation(row){if(!window.confirm("Permanently delete this conversation and all its messages?"))return;const {error:e}=await supabase.from("iycon_ai_conversations").delete().eq("id",row.id).eq("user_id",user.id);if(e){setError(e.message);return;}setHistory(old=>old.filter(x=>x.id!==row.id));if(conversationId===row.id)newConversation();}
  async function renameConversation(row){const title=window.prompt("Rename conversation",row.title||"New conversation");if(title===null||!title.trim())return;const clean=title.trim().slice(0,100);const {error:e}=await supabase.from("iycon_ai_conversations").update({title:clean}).eq("id",row.id).eq("user_id",user.id);if(e)setError(e.message);else setHistory(old=>old.map(x=>x.id===row.id?{...x,title:clean}:x));}
  useEffect(()=>{let live=true;(async()=>{if(!supabase){setHistoryLoading(false);return;}const [{data:{user:u}},{data:a,error:ae}]=await Promise.all([supabase.auth.getUser(),supabase.from("iycon_ai_agents").select("id,agent_key,name,audience").eq("is_active",true).order("sort_order")]);if(!live)return;if(!u){setHistoryLoading(false);return;}setUser(u);if(ae){setError(ae.message);setHistoryLoading(false);return;}setAgents(a||[]);const {data:h,error:he}=await supabase.from("iycon_ai_conversations").select("id,user_id,agent_id,title,status,created_at,updated_at").eq("user_id",u.id).order("updated_at",{ascending:false}).limit(100);if(!live)return;if(he){setError(he.message);setHistoryLoading(false);return;}setHistory(h||[]);const saved=localStorage.getItem("iycon-ai-last-conversation"),chosen=(h||[]).find(x=>x.id===saved&&x.status!=="archived")||(h||[]).find(x=>x.status!=="archived"&&a?.find(z=>z.id===x.agent_id)?.agent_key===(localStorage.getItem("iycon-ai-assistant")||"events"));if(chosen){const ag=(a||[]).find(x=>x.id===chosen.agent_id);if(ag){setAssistantId(ag.agent_key);localStorage.setItem("iycon-ai-assistant",ag.agent_key);}const {data:m,error:me}=await supabase.from("iycon_ai_messages").select("id,role,content,created_at").eq("conversation_id",chosen.id).order("created_at",{ascending:true}).limit(300);if(!live)return;if(me)setError(me.message);else{setConversationId(chosen.id);localStorage.setItem("iycon-ai-last-conversation",chosen.id);setMessages((m||[]).filter(x=>x.role==="user"||x.role==="assistant"));}}setHistoryLoading(false);})();return()=>{live=false;};},[]);


  async function chooseAssistant(id){
    setAssistantId(id);localStorage.setItem("iycon-ai-assistant",id);setMessages([]);setConversationId(null);setError("");setDraft("");
    const agent=agents.find(a=>a.agent_key===id),recent=history.find(x=>x.agent_id===agent?.id&&x.status!=="archived");
    if(recent)await openConversation(recent.id);else newConversation();
  }

  async function sendMessage(value=draft){
    const text=value.trim();
    if(!text||busy)return;
    if(!supabase){setError("The secure IYCON connection is unavailable. Please refresh and sign in again.");return;}
    const userMessage={id:Date.now(),role:"user",content:text};
    const next=[...messages,userMessage];
    setMessages(next);setDraft("");setError("");setBusy(true);
    try{
      const {data,error:invokeError}=await supabase.functions.invoke("iycon-ai-hydrogen",{
        body:{assistant:assistantId,message:text,conversation_id:conversationId}
      });
      if(invokeError)throw invokeError;
      if(data?.conversation_id){setConversationId(data.conversation_id);localStorage.setItem("iycon-ai-last-conversation",data.conversation_id);await refreshHistory(user?.id);}
      const answer=data?.reply||data?.message||data?.response;
      if(!answer)throw new Error(data?.error||"The assistant returned an empty response.");
      setMessages(current=>[...current,{id:Date.now()+1,role:"assistant",content:String(answer)}]);
    }catch(err){
      // Supabase FunctionsHttpError carries the Edge Function response in context.
      // Read that response so members see the real configuration/provider error.
      let detail = "";
      try {
        const response = err?.context;
        if (response && typeof response.clone === "function") {
          const payload = await response.clone().json();
          detail = payload?.error || payload?.message || payload?.detail || "";
        }
      } catch {}
      const raw = String(detail || err?.message || "");
      const friendly = raw.includes("OPENROUTER_API_KEY")
        ? "IYCON AI is not connected yet. The platform administrator needs to add the OpenRouter API key in Supabase secrets."
        : raw.includes("401") || raw.toLowerCase().includes("invalid api key") || raw.toLowerCase().includes("unauthorized")
          ? "OpenRouter rejected the API key. The platform administrator needs to check the OPENROUTER_API_KEY secret in Supabase."
          : raw.includes("429") || raw.toLowerCase().includes("quota") || raw.toLowerCase().includes("rate")
            ? "IYCON AI has reached the provider's usage limit. Please try again later."
            : raw.includes("404") && raw.toLowerCase().includes("model")
              ? "IYCON AI's selected OpenRouter model is unavailable. The platform administrator needs to check OPENROUTER_MODEL."
              : raw || "Unable to reach IYCON AI. Please try again.";
      setError(friendly);
    }finally{setBusy(false);}
  }

  return <section className="iyai-page">
    <header className="iyai-topbar">
      <button className="iyai-back" onClick={onBack} aria-label="Go back">←</button>
      <div className="iyai-brand-mark">I</div>
      <div className="iyai-brand-copy"><strong>IYCON AI</strong><span>Your community assistant</span></div>
      <span className="iyai-secure-label">MEMBER SPACE</span>
    </header>
    <div className="iyai-layout">
      <aside className={"iyai-sidebar "+(historyOpen?"open":"")}>
        <button className="iyai-new-chat" onClick={newConversation}>＋ New chat</button>
        <div className="iyai-sidebar-title">YOUR ASSISTANTS</div>
        {ASSISTANTS.map(a=><button key={a.id} className={assistantId===a.id?"iyai-assistant active":"iyai-assistant"} onClick={()=>chooseAssistant(a.id)}>
          <span className="iyai-assistant-icon">{a.icon}</span><span className="iyai-assistant-copy"><b>{a.name}</b><small>{a.description}</small></span>
        </button>)}
        <div className="iyai-history-head"><b>{showArchived?"ARCHIVED CHATS":"RECENT CHATS"}</b><button onClick={()=>setShowArchived(v=>!v)}>{showArchived?"Active":"Archived"}</button></div>
        <input className="iyai-history-search" value={historySearch} onChange={e=>setHistorySearch(e.target.value)} placeholder="Search conversations…" aria-label="Search conversations"/>
        <div className="iyai-history-list">{visibleHistory.map(row=><div className={"iyai-history-item "+(conversationId===row.id?"selected":"")} key={row.id}><button className="iyai-history-open" onClick={()=>openConversation(row.id)}><span>{row.title||"New conversation"}</span><small>{new Date(row.updated_at).toLocaleDateString()}</small></button><details className="iyai-history-menu"><summary aria-label="Conversation actions">⋮</summary><div><button onClick={()=>renameConversation(row)}>Rename</button>{row.status!=="archived"&&<button onClick={()=>archiveConversation(row)}>Archive</button>}<button className="danger" onClick={()=>deleteConversation(row)}>Delete</button></div></details></div>)}{!visibleHistory.length&&<p className="iyai-history-empty">{historyLoading?"Loading history…":"No conversations here yet."}</p>}</div>
        <div className="iyai-sidebar-note"><b>Private by design</b><p>Your conversations are for your member experience. Restricted organisational records are not available to Member AI.</p></div>
      </aside>
      <main className="iyai-chat">
        <div className="iyai-chat-heading"><button className="iyai-mobile-history" onClick={()=>setHistoryOpen(v=>!v)}>☰ Chats</button>
          <div><span className="iyai-eyebrow">IYCON MEMBER AI</span><h1>{active.name}</h1><p>{active.description}</p></div>
          <div className="iyai-font-controls" aria-label="Response text size">
            <span>Text size</span><button onClick={()=>setFontSize(s=>Math.max(12,s-1))} aria-label="Decrease response text size" disabled={fontSize<=12}>A−</button><button onClick={()=>setFontSize(s=>Math.min(22,s+1))} aria-label="Increase response text size" disabled={fontSize>=22}>A+</button><button onClick={()=>setFontSize(15)} aria-label="Reset response text size">Reset</button>
          </div>
        </div>
        <div className="iyai-conversation" aria-live="polite">
          {messages.length===0?<div className="iyai-welcome">
            <div className="iyai-welcome-symbol">{active.icon}</div>
            <span className="iyai-eyebrow">HERE TO HELP</span><h2>What can I help you with?</h2><p>{WELCOME[assistantId]}</p>
            <button className="iyai-suggestion" onClick={()=>sendMessage(active.prompt)}>{active.prompt}<span>↗</span></button>
          </div>:<div className="iyai-message-stack">{messages.map(m=><article key={m.id} className={m.role==="user"?"iyai-message user":"iyai-message assistant"}>
            <span className="iyai-message-avatar">{m.role==="user"?"Y":"I"}</span><div className="iyai-message-body"><b>{m.role==="user"?"You":"IYCON AI"}</b><div className="iyai-message-text" style={{fontSize:fontSize+"px"}}>{m.content.split("\n").map((line,i)=><p key={i}>{line||" "}</p>)}</div></div>
          </article>)}{busy&&<div className="iyai-thinking"><span/><span/><span/> IYCON AI is preparing a response…</div>}</div>}
        </div>
        {error&&<div className="iyai-error" role="alert">{error}</div>}
        <form className="iyai-composer" onSubmit={e=>{e.preventDefault();sendMessage();}}>
          <textarea value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}}} placeholder={"Message "+active.name+"…"} rows="1" aria-label="Message IYCON AI"/>
          <button type="submit" disabled={!draft.trim()||busy} aria-label="Send message">↑</button>
          <small>Enter to send · Shift + Enter for a new line</small>
        </form>
      </main>
    </div>
  </section>;
}
