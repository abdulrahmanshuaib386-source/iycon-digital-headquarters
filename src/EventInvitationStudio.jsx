import {useEffect,useRef,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./EventInvitationStudio.css";

const templates=[
 {id:"formal",name:"Official Executive",eyebrow:"OFFICIAL IYCON INVITATION",accent:"#d8eaff",bg:"#092e57"},
 {id:"community",name:"Community Gathering",eyebrow:"LET'S COME TOGETHER",accent:"#d9f0ff",bg:"#075b91"},
 {id:"summit",name:"Conference & Summit",eyebrow:"A GATHERING OF IDEAS",accent:"#d7e8ff",bg:"#142b50"},
 {id:"celebration",name:"Celebration & Ceremony",eyebrow:"YOU ARE CORDIALLY INVITED",accent:"#fff0cf",bg:"#173f70"},
 {id:"youth",name:"Youth Programme",eyebrow:"THE FUTURE IS OURS",accent:"#d7f4ff",bg:"#064d78"},
 {id:"urgent",name:"Special Announcement",eyebrow:"COMMUNITY NOTICE",accent:"#ffe1e1",bg:"#17385c"}
];
const blank={title:"Community Engagement Programme",category:"Community Gathering",organiser:"Iwo Youth Community of Nigeria",date:"",time:"",venue:"",location:"",description:"Join us as we come together to strengthen our bonds and build a more organised future.",guests:"",rsvp:"",contact:"",template:"formal",background:""};
const dateText=v=>v?new Date(v+"T00:00:00").toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"}):"DATE TO BE ANNOUNCED";
function wrap(ctx,text,max){const words=String(text||"").split(/\s+/);const lines=[];let line="";for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>max&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);return lines;}
export default function EventInvitationStudio({onBack}){
 const [form,setForm]=useState(blank),[items,setItems]=useState([]),[tab,setTab]=useState("create"),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState(""),[canApprove,setCanApprove]=useState(false),[editingId,setEditingId]=useState(null);
 const canvasRef=useRef(null);
 useEffect(()=>{let live=true;(async()=>{if(!supabase){setLoading(false);setError("Invitation service is not connected.");return;}const [{data:{user}},{data:role},rows]=await Promise.all([supabase.auth.getUser(),supabase.rpc("has_platform_role",{required_role:"super_admin"}),supabase.from("iycon_event_invitations").select("*").order("updated_at",{ascending:false})]);if(!live)return;setCanApprove(role===true);if(rows.error)setError(rows.error.message);else setItems(rows.data||[]);setLoading(false);})();return()=>{live=false};},[]);
 const update=(key,value)=>setForm(v=>({...v,[key]:value}));
 const drawCard=(target=canvasRef.current)=>{
  if(!target)return;const c=target.getContext("2d"),w=1080,h=1350,t=templates.find(x=>x.id===form.template)||templates[0];target.width=w;target.height=h;
  const grad=c.createLinearGradient(0,0,w,h);grad.addColorStop(0,t.bg);grad.addColorStop(1,"#061c38");c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.save();c.globalAlpha=.12;c.strokeStyle="#fff";c.lineWidth=2;for(let r=0;r<9;r++){c.beginPath();c.arc(w/2,h/2,160+r*65,0,Math.PI*2);c.stroke();}c.restore();
  if(form.background){const img=new Image();img.onload=()=>{c.save();c.globalAlpha=.2;c.drawImage(img,0,0,w,h);c.restore();drawText();};img.src=form.background;return;}
  drawText();
  function drawText(){
   c.textAlign="center";c.fillStyle="#fff";c.strokeStyle="rgba(255,255,255,.35)";c.lineWidth=2;c.strokeRect(54,54,w-108,h-108);
   c.fillStyle=t.accent;c.font="bold 28px Georgia";c.fillText("IYCON",w/2,145);
   c.fillStyle="#fff";c.font="bold 19px Arial";c.fillText("IWO YOUTH COMMUNITY OF NIGERIA",w/2,184);\n   c.fillStyle=t.accent;c.font="italic 18px Georgia";c.fillText(form.organiser||"IYCON",w/2,220);
   c.fillStyle=t.accent;c.font="bold 23px Arial";c.fillText(t.eyebrow,w/2,300);
   c.fillStyle="#fff";c.font="bold 62px Georgia";let titleLines=wrap(c,form.title||"YOUR EVENT TITLE",850);titleLines.slice(0,3).forEach((line,i)=>c.fillText(line,w/2,430+i*78));
   c.fillStyle=t.accent;c.fillRect(390,690,300,4);
   c.fillStyle="#fff";c.font="28px Arial";let desc=wrap(c,form.description||"You are cordially invited.",820);desc.slice(0,4).forEach((line,i)=>c.fillText(line,w/2,760+i*43));
   c.font="bold 28px Arial";c.fillStyle=t.accent;c.fillText(dateText(form.date)+"  ·  "+(form.time||"TIME TBA"),w/2,990);
   c.fillStyle="#fff";c.font="bold 30px Arial";c.fillText(form.venue||"VENUE TO BE ANNOUNCED",w/2,1055);
   c.font="23px Arial";c.fillText(form.location||"",w/2,1095);
   if(form.guests){c.font="22px Arial";c.fillStyle=t.accent;c.fillText("SPECIAL GUESTS",w/2,1160);c.fillStyle="#fff";c.fillText(form.guests.slice(0,80),w/2,1195);}
   c.font="bold 20px Arial";c.fillStyle=t.accent;c.fillText("ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.",w/2,1265);
  }
 };
 useEffect(()=>{drawCard();},[form]);
 const save=async(status="draft")=>{setBusy(true);setError("");setNotice("");const {data:{user}}=await supabase.auth.getUser();if(!user){setError("Please sign in again.");setBusy(false);return;}const payload={...form,status,created_by:user.id,updated_at:new Date().toISOString()};delete payload.background;const result=editingId?await supabase.from("iycon_event_invitations").update({...payload,created_by:undefined}).eq("id",editingId).select().single():await supabase.from("iycon_event_invitations").insert(payload).select().single();if(result.error)setError(result.error.message);else{setItems(old=>editingId?old.map(x=>x.id===editingId?result.data:x):[result.data,...old]);setEditingId(result.data.id);setNotice(status==="pending_approval"?"Invitation submitted for approval.":"Draft saved successfully.");}setBusy(false);};
 const openItem=item=>{setEditingId(item.id);setForm({...blank,...item,background:""});setTab("create");};
 const action=async(item,status)=>{setBusy(true);const {data,error:e}=await supabase.from("iycon_event_invitations").update({status,reviewed_by:(await supabase.auth.getUser()).data.user?.id,reviewed_at:new Date().toISOString()}).eq("id",item.id).select().single();if(e)setError(e.message);else{setItems(old=>old.map(x=>x.id===item.id?data:x));setNotice("Invitation status updated: "+status.replaceAll("_"," ")+".");}setBusy(false);};
 const exportPng=()=>{drawCard();const a=document.createElement("a");a.download=(form.title||"iycon-invitation").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".png";a.href=canvasRef.current.toDataURL("image/png");a.click();};
 const exportPdf=()=>{drawCard();const url=canvasRef.current.toDataURL("image/png"),w=window.open("","_blank");if(!w){setError("Allow pop-ups to print or save the invitation as PDF.");return;}w.document.write("<html><head><title>IYCON Invitation</title><style>@page{size:A4 portrait;margin:10mm}body{margin:0;display:grid;place-items:center}img{width:100%;height:auto;max-height:277mm;object-fit:contain}@media print{body{display:block}}</style></head><body><img src='"+url+"' onload='setTimeout(()=>window.print(),300)'></body></html>");w.document.close();};
 const uploadBg=async file=>{if(!file)return;if(!file.type.startsWith("image/")){setError("Choose an image file.");return;}if(file.size>5*1024*1024){setError("Background image must be 5 MB or smaller.");return;}const reader=new FileReader();reader.onload=()=>update("background",reader.result);reader.readAsDataURL(file);};
 const counts={draft:items.filter(x=>x.status==="draft").length,pending:items.filter(x=>x.status==="pending_approval").length,approved:items.filter(x=>x.status==="approved"||x.status==="published").length};
 return <section className="iy-invite-studio">
  <button className="iy-invite-back" onClick={onBack}>← IYCON Headquarters</button>
  <header className="iy-invite-hero"><div><span>CREATIVE COMMUNICATIONS • IYCON</span><h1>Event Invitation <em>Studio</em></h1><p>Design official invitations, generate print-ready cards and route them through the approval process.</p></div><div className="iy-invite-seal">IYCON<small>OFFICIAL<br/>COMMUNITY</small></div></header>
  <div className="iy-invite-stats"><article><small>MY INVITATIONS</small><b>{items.length}</b></article><article><small>DRAFTS</small><b>{counts.draft}</b></article><article><small>AWAITING REVIEW</small><b>{counts.pending}</b></article><article><small>APPROVED / PUBLISHED</small><b>{counts.approved}</b></article></div>
  <nav className="iy-invite-tabs">{[["create","Card Designer"],["library","My Invitations"],["review","Approval Desk"]].map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {notice&&<p className="iy-invite-notice">{notice}</p>}{error&&<p className="iy-invite-error">{error}</p>}
  {tab==="create"&&<div className="iy-invite-workspace"><div className="iy-invite-editor">
   <div className="iy-invite-section-title"><span>01 / EVENT DETAILS</span><h2>Build your invitation</h2><p>Fill in the information that members need to attend.</p></div>
   <label>Event title<input value={form.title} onChange={e=>update("title",e.target.value)} placeholder="e.g. IYCON Annual Community Summit"/></label>
   <div className="iy-invite-two"><label>Event category<select value={form.category} onChange={e=>update("category",e.target.value)}>{["Community Gathering","Meeting","Conference & Summit","Celebration & Ceremony","Youth Programme","Outreach","Fundraising","Special Announcement"].map(x=><option key={x}>{x}</option>)}</select></label><label>Organiser<input value={form.organiser} onChange={e=>update("organiser",e.target.value)}/></label></div>
   <div className="iy-invite-two"><label>Date<input type="date" value={form.date} onChange={e=>update("date",e.target.value)}/></label><label>Starting time<input type="time" value={form.time} onChange={e=>update("time",e.target.value)}/></label></div>
   <label>Venue<input value={form.venue} onChange={e=>update("venue",e.target.value)} placeholder="Event venue"/></label>
   <label>Location / address<input value={form.location} onChange={e=>update("location",e.target.value)} placeholder="Town, landmark or full address"/></label>
   <label>Event description<textarea rows="4" value={form.description} onChange={e=>update("description",e.target.value)}/></label>
   <div className="iy-invite-two"><label>Special guests<input value={form.guests} onChange={e=>update("guests",e.target.value)} placeholder="Optional"/></label><label>RSVP / contact<input value={form.contact} onChange={e=>update("contact",e.target.value)} placeholder="Phone or email"/></label></div>
   <label>RSVP instructions<input value={form.rsvp} onChange={e=>update("rsvp",e.target.value)} placeholder="Optional response instructions"/></label>
   <div className="iy-invite-section-title"><span>02 / VISUAL IDENTITY</span><h2>Choose a design</h2></div>
   <div className="iy-invite-templates">{templates.map(t=><button type="button" key={t.id} className={form.template===t.id?"selected":""} onClick={()=>update("template",t.id)}><span style={{background:t.bg}}><i style={{background:t.accent}}/></span><b>{t.name}</b></button>)}</div>
   <label className="iy-invite-upload">Optional background image<input type="file" accept="image/*" onChange={e=>uploadBg(e.target.files?.[0])}/><small>JPG, PNG or WebP · maximum 5 MB</small></label>
   <div className="iy-invite-actions"><button className="secondary" disabled={busy} onClick={()=>save("draft")}>Save draft</button><button className="primary" disabled={busy} onClick={()=>save("pending_approval")}>Submit for approval →</button></div>
  </div><aside className="iy-invite-preview"><div className="iy-invite-preview-head"><div><span>LIVE PREVIEW</span><b>Your invitation card</b></div><small>1080 × 1350 px</small></div><canvas ref={canvasRef} className="iy-invite-canvas" aria-label="Live invitation card preview"/><div className="iy-invite-export"><button onClick={exportPng}>↓ Download PNG</button><button onClick={exportPdf}>Print / Save PDF</button></div><p>Export creates a real high-resolution image. PDF uses your device's print dialog.</p></aside></div>}
  {tab==="library"&&<section className="iy-invite-library"><div className="iy-invite-section-title"><span>YOUR WORKSPACE</span><h2>Saved invitations</h2></div>{loading?<p>Loading invitations…</p>:items.length===0?<p className="iy-invite-empty">No invitations yet. Create your first card in the designer.</p>:items.map(item=><article key={item.id}><div><b>{item.title}</b><small>{item.category} · {item.date||"Date TBA"} · <i>{item.status?.replaceAll("_"," ")}</i></small></div><button onClick={()=>openItem(item)}>Open / Edit</button>{item.status==="draft"&&<button onClick={()=>action(item,"pending_approval")}>Submit</button>}</article>)}</section>}
  {tab==="review"&&<section className="iy-invite-library"><div className="iy-invite-section-title"><span>OFFICIAL REVIEW</span><h2>Approval desk</h2><p>{canApprove?"Review submitted invitations and approve or publish official cards.":"Only authorised reviewers can approve or publish invitations."}</p></div>{items.filter(x=>canApprove?["pending_approval","approved"].includes(x.status):x.status==="pending_approval").map(item=><article key={item.id}><div><b>{item.title}</b><small>{item.organiser} · Submitted {new Date(item.updated_at).toLocaleDateString()} · {item.status}</small></div><button onClick={()=>openItem(item)}>Preview</button>{canApprove&&item.status==="pending_approval"&&<button onClick={()=>action(item,"approved")} disabled={busy}>Approve</button>}{canApprove&&item.status==="approved"&&<button onClick={()=>action(item,"published")} disabled={busy}>Publish</button>}</article>)}{items.filter(x=>x.status==="pending_approval").length===0&&<p className="iy-invite-empty">No invitations are awaiting approval.</p>}</section>}
 </section>;
}
