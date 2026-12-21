import {useEffect,useRef,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./DesignGraphicsCentre.css";

const looks=[
 {id:"executive",name:"Executive Notice",bg:"#082f5b",accent:"#d9edff",tag:"OFFICIAL IYCON COMMUNICATION"},
 {id:"campaign",name:"Community Campaign",bg:"#075b91",accent:"#ffffff",tag:"ONE COMMUNITY. ONE VISION."},
 {id:"youth",name:"Youth Programme",bg:"#123d70",accent:"#f4d58b",tag:"THE FUTURE IS OURS"},
 {id:"heritage",name:"Heritage & Culture",bg:"#15365a",accent:"#c9e5f7",tag:"OUR HERITAGE. OUR IDENTITY."},
 {id:"alert",name:"Public Awareness",bg:"#173c61",accent:"#ffd9d9",tag:"COMMUNITY AWARENESS"},
 {id:"celebration",name:"Celebration",bg:"#164d78",accent:"#ffe6b0",tag:"CELEBRATING OUR PEOPLE"}
];
const initial={title:"",category:"Announcement",headline:"",message:"",date:"",venue:"",contact:"",template:"executive"};
const categories=["Announcement","Community Campaign","Youth Programme","Public Awareness","Heritage & Culture","Celebration","Executive Notice","Other"];
const wrap=(ctx,value,max)=>{const lines=[];let line="";for(const word of String(value||"").split(/\s+/)){const test=line?line+" "+word:word;if(ctx.measureText(test).width>max&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);return lines;};
export default function DesignGraphicsCentre({onBack}){
 const [form,setForm]=useState(initial),[items,setItems]=useState([]),[tab,setTab]=useState("designer"),[user,setUser]=useState(null),[canApprove,setCanApprove]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState(""),[error,setError]=useState(""),[editing,setEditing]=useState(null),[background,setBackground]=useState("");
 const canvas=useRef(null);
 useEffect(()=>{let live=true;(async()=>{const [{data:{user:u}},{data:role},{data,error:e}]=await Promise.all([supabase.auth.getUser(),supabase.rpc("has_platform_role",{required_role:"super_admin"}),supabase.from("iycon_graphic_designs").select("*").order("updated_at",{ascending:false})]);if(!live)return;setUser(u);setCanApprove(role===true);if(e)setError(e.message);else setItems(data||[]);setLoading(false);})();return()=>{live=false};},[]);
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 const draw=(target=canvas.current)=>{if(!target)return;const c=target.getContext("2d"),w=1080,h=1350,theme=looks.find(x=>x.id===form.template)||looks[0];target.width=w;target.height=h;
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,theme.bg);g.addColorStop(1,"#041a34");c.fillStyle=g;c.fillRect(0,0,w,h);
  c.save();c.globalAlpha=.10;c.strokeStyle="#fff";c.lineWidth=3;for(let i=0;i<8;i++){c.beginPath();c.arc(w/2,h/2,140+i*78,0,Math.PI*2);c.stroke();}c.restore();
  const paint=()=>{c.textAlign="center";c.fillStyle="rgba(255,255,255,.12)";c.fillRect(45,45,w-90,h-90);c.clearRect(58,58,w-116,h-116);c.strokeStyle=theme.accent;c.lineWidth=3;c.strokeRect(58,58,w-116,h-116);
   c.fillStyle=theme.accent;c.font="bold 34px Georgia";c.fillText("IYCON",w/2,155);c.fillStyle="#fff";c.font="bold 19px Arial";c.fillText("IWO YOUTH COMMUNITY OF NIGERIA",w/2,195);
   c.fillStyle=theme.accent;c.font="bold 22px Arial";c.fillText(theme.tag,w/2,300);
   c.fillStyle="#fff";c.font="bold 68px Georgia";wrap(c,form.title||"YOUR DESIGN TITLE",850).slice(0,3).forEach((line,i)=>c.fillText(line,w/2,440+i*82));
   c.fillStyle=theme.accent;c.fillRect(390,700,300,5);
   c.fillStyle="#fff";c.font="bold 38px Georgia";wrap(c,form.headline||"A MESSAGE FOR OUR COMMUNITY",820).slice(0,3).forEach((line,i)=>c.fillText(line,w/2,805+i*55));
   c.font="26px Arial";wrap(c,form.message||"Your message will appear here.",820).slice(0,5).forEach((line,i)=>c.fillText(line,w/2,1010+i*42));
   c.fillStyle=theme.accent;c.font="bold 25px Arial";let details=[form.date,form.venue,form.contact].filter(Boolean);details.forEach((v,i)=>c.fillText(v.slice(0,70),w/2,1190+i*38));
   c.fillStyle="#fff";c.font="bold 19px Arial";c.fillText("ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.",w/2,1300);
  };
  if(background){const img=new Image();img.onload=()=>{c.save();c.globalAlpha=.22;c.drawImage(img,0,0,w,h);c.restore();paint();};img.src=background;}else paint();
 };
 useEffect(()=>{draw();},[form,background]);
 const save=async status=>{if(!form.title.trim()){setError("Enter a design title before saving.");return;}setBusy(true);setError("");setNotice("");const payload={...form,status,created_by:user.id,updated_at:new Date().toISOString()};const result=editing?await supabase.from("iycon_graphic_designs").update({...payload,created_by:undefined}).eq("id",editing).select().single():await supabase.from("iycon_graphic_designs").insert(payload).select().single();if(result.error)setError(result.error.message);else{setItems(old=>editing?old.map(x=>x.id===editing?result.data:x):[result.data,...old]);setEditing(result.data.id);setNotice(status==="pending_approval"?"Artwork submitted to the approval desk.":"Design draft saved.");}setBusy(false);};
 const open=item=>{setEditing(item.id);setForm({...initial,...item});setBackground("");setTab("designer");};
 const review=async(item,status)=>{setBusy(true);const {data,error:e}=await supabase.from("iycon_graphic_designs").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",item.id).select().single();if(e)setError(e.message);else{setItems(old=>old.map(x=>x.id===item.id?data:x));setNotice("Artwork "+status.replaceAll("_"," ")+".");}setBusy(false);};
 const download=()=>{draw();const a=document.createElement("a");a.download=(form.title||"iycon-design").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".png";a.href=canvas.current.toDataURL("image/png");a.click();};
 const upload=e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith("image/")){setError("Choose an image file.");return;}if(f.size>5*1024*1024){setError("Background image must be 5 MB or smaller.");return;}const reader=new FileReader();reader.onload=()=>setBackground(reader.result);reader.readAsDataURL(f);};
 const counts={draft:items.filter(x=>x.status==="draft").length,pending:items.filter(x=>x.status==="pending_approval").length,published:items.filter(x=>x.status==="published").length};
 return <section className="iy-graphics">
  <button className="iy-graphics-back" onClick={onBack}>← IYCON Headquarters</button>
  <header className="iy-graphics-hero"><div><span>CREATIVE & PUBLIC COMMUNICATIONS</span><h1>Design & <em>Graphics Centre</em></h1><p>Create official IYCON posters, campaign artwork and community announcements. Save drafts and submit official designs for approval.</p></div><div className="iy-graphics-seal">IYCON<small>CREATIVE<br/>STUDIO</small></div></header>
  <div className="iy-graphics-stats"><article><small>MY DESIGNS</small><b>{items.length}</b></article><article><small>DRAFTS</small><b>{counts.draft}</b></article><article><small>AWAITING APPROVAL</small><b>{counts.pending}</b></article><article><small>PUBLISHED</small><b>{counts.published}</b></article></div>
  <nav className="iy-graphics-tabs">{[["designer","Poster Designer"],["library","My Designs"],["approval","Approval Desk"]].map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {notice&&<p className="iy-graphics-notice">{notice}</p>}{error&&<p className="iy-graphics-error">{error}</p>}
  {tab==="designer"&&<div className="iy-graphics-workspace"><div className="iy-graphics-editor"><div className="iy-graphics-section"><span>01 / CONTENT</span><h2>Build your artwork</h2><p>Use clear, verified information. Official designs should be reviewed before public release.</p></div>
   <label>Design title<input value={form.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. IYCON Youth Leadership Forum"/></label>
   <div className="iy-graphics-two"><label>Category<select value={form.category} onChange={e=>set("category",e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></label><label>Event date / deadline<input value={form.date} onChange={e=>set("date",e.target.value)} placeholder="e.g. 12 January 2027"/></label></div>
   <label>Main headline<input value={form.headline} onChange={e=>set("headline",e.target.value)} placeholder="A bold supporting headline"/></label>
   <label>Message / details<textarea rows="5" value={form.message} onChange={e=>set("message",e.target.value)} placeholder="Write the key information members should know."/></label>
   <div className="iy-graphics-two"><label>Venue / location<input value={form.venue} onChange={e=>set("venue",e.target.value)}/></label><label>Contact / RSVP<input value={form.contact} onChange={e=>set("contact",e.target.value)}/></label></div>
   <div className="iy-graphics-section"><span>02 / IYCON VISUAL IDENTITY</span><h2>Choose a template</h2></div>
   <div className="iy-graphics-templates">{looks.map(x=><button key={x.id} type="button" className={form.template===x.id?"selected":""} onClick={()=>set("template",x.id)}><span style={{background:x.bg}}><i style={{background:x.accent}}/></span><b>{x.name}</b></button>)}</div>
   <label className="iy-graphics-upload">＋ Add background image<input type="file" accept="image/*" onChange={upload}/><small>Optional · JPG, PNG or WebP · max 5 MB · applied to this editing session</small></label>
   <div className="iy-graphics-actions"><button className="secondary" disabled={busy} onClick={()=>save("draft")}>Save draft</button><button className="primary" disabled={busy} onClick={()=>save("pending_approval")}>Submit for approval →</button></div>
  </div><aside className="iy-graphics-preview"><div className="iy-graphics-preview-head"><div><span>LIVE POSTER PREVIEW</span><b>1080 × 1350 px</b></div><small>Portrait format</small></div><canvas ref={canvas} className="iy-graphics-canvas"/><button className="iy-graphics-download" onClick={download}>↓ Download high-resolution PNG</button><p>Download a high-resolution poster image ready for sharing or printing.</p></aside></div>}
  {tab==="library"&&<section className="iy-graphics-library"><div className="iy-graphics-section"><span>YOUR WORKSPACE</span><h2>Saved designs</h2></div>{loading?<p>Loading…</p>:items.length===0?<p className="iy-graphics-empty">No saved designs yet. Create your first poster.</p>:items.map(x=><article key={x.id}><div><b>{x.title}</b><small>{x.category} · {x.status?.replaceAll("_"," ")}</small></div><button onClick={()=>open(x)}>Open / Edit</button></article>)}</section>}
  {tab==="approval"&&<section className="iy-graphics-library"><div className="iy-graphics-section"><span>OFFICIAL REVIEW</span><h2>Artwork approval desk</h2><p>{canApprove?"Review artwork submitted for official release.":"Only authorised reviewers can approve or publish artwork."}</p></div>{items.filter(x=>canApprove?["pending_approval","approved"].includes(x.status):x.status==="pending_approval").map(x=><article key={x.id}><div><b>{x.title}</b><small>{x.category} · Submitted {new Date(x.updated_at).toLocaleDateString()} · {x.status}</small></div><button onClick={()=>open(x)}>Preview</button>{canApprove&&x.status==="pending_approval"&&<button disabled={busy} onClick={()=>review(x,"approved")}>Approve</button>}{canApprove&&x.status==="approved"&&<button disabled={busy} onClick={()=>review(x,"published")}>Publish</button>}</article>)}{items.filter(x=>x.status==="pending_approval").length===0&&<p className="iy-graphics-empty">No artwork is awaiting approval.</p>}</section>}
 </section>;
}
