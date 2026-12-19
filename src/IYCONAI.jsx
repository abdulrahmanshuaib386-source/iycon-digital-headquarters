import { useMemo, useState } from "react";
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
  const [assistantId,setAssistantId]=useState("events");
  const [draft,setDraft]=useState("");
  const [messages,setMessages]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [fontSize,setFontSize]=useState(15);
  const [conversationId,setConversationId]=useState(null);
  const active=useMemo(()=>ASSISTANTS.find(a=>a.id===assistantId)||ASSISTANTS[0],[assistantId]);

  function chooseAssistant(id){
    setAssistantId(id);setMessages([]);setConversationId(null);setError("");setDraft("");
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
      if(data?.conversation_id)setConversationId(data.conversation_id);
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
      const friendly = raw.includes("GEMINI_API_KEY") || raw.includes("AI_API_KEY")
        ? "IYCON AI is not connected to its AI provider yet. The platform administrator needs to configure the provider secret in Supabase."
        : raw.includes("401") || raw.toLowerCase().includes("invalid api key") || raw.toLowerCase().includes("api key not valid")
          ? "IYCON AI's provider rejected its API key. The platform administrator needs to check the Gemini API key in Supabase."
          : raw.includes("429") || raw.toLowerCase().includes("quota") || raw.toLowerCase().includes("rate")
            ? "IYCON AI has reached the provider's usage limit. Please try again later."
            : raw.includes("404") && raw.toLowerCase().includes("model")
              ? "IYCON AI's configured model is unavailable. The platform administrator needs to check the model setting."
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
      <aside className="iyai-sidebar">
        <div className="iyai-sidebar-title">YOUR ASSISTANTS</div>
        {ASSISTANTS.map(a=><button key={a.id} className={assistantId===a.id?"iyai-assistant active":"iyai-assistant"} onClick={()=>chooseAssistant(a.id)}>
          <span className="iyai-assistant-icon">{a.icon}</span><span className="iyai-assistant-copy"><b>{a.name}</b><small>{a.description}</small></span>
        </button>)}
        <div className="iyai-sidebar-note"><b>Private by design</b><p>Your conversations are for your member experience. Restricted organisational records are not available to Member AI.</p></div>
      </aside>
      <main className="iyai-chat">
        <div className="iyai-chat-heading">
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
