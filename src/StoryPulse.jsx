import {useCallback,useEffect,useRef,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./StoryPulse.css";

const ago=value=>{const mins=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/60000));return mins<1?"Just now":mins<60?mins+"m ago":Math.floor(mins/60)+"h ago";};
const initials=name=>(name||"IYCON Member").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();

export default function StoryPulse(){
 const [user,setUser]=useState(null),[stories,setStories]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[caption,setCaption]=useState(""),[file,setFile]=useState(null),[viewer,setViewer]=useState(null),[viewCount,setViewCount]=useState(0),[seen,setSeen]=useState(false);
 const fileRef=useRef(null);
 const load=useCallback(async()=>{
  if(!supabase)return;
  const {data:{user:u}}=await supabase.auth.getUser();setUser(u||null);
  if(!u){setStories([]);return;}
  const {data,error}=await supabase.from("iycon_member_stories").select("id,user_id,caption,media_path,media_type,created_at,expires_at").is("deleted_at",null).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(100);
  if(error){setNotice(error.message);return;}
  const rows=await Promise.all((data||[]).map(async s=>{
   const [{data:media},{data:profile},{data:viewed}]=await Promise.all([
    supabase.storage.from("iycon-stories").createSignedUrl(s.media_path,3600),
    supabase.from("member_directory").select("id,full_name,avatar_url").eq("id",s.user_id).maybeSingle(),
    supabase.from("iycon_member_story_views").select("id").eq("story_id",s.id).eq("viewer_id",u.id).maybeSingle()
   ]);
   return {...s,url:media?.signedUrl||"",profile,viewed:!!viewed};
  }));
  setStories(rows.filter(x=>x.url));
 },[]);
 useEffect(()=>{load();const timer=setInterval(load,60000);return()=>clearInterval(timer);},[load]);
 const publish=async e=>{
  e.preventDefault();if(!user||!file)return;
  if(file.size>50*1024*1024){setNotice("Choose a file under 50 MB.");return;}
  if(!file.type.startsWith("image/")&&!file.type.startsWith("video/")){setNotice("Choose an image or video.");return;}
  setBusy(true);setNotice("");
  const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=user.id+"/"+crypto.randomUUID()+"."+ext;
  const {error:uploadError}=await supabase.storage.from("iycon-stories").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){setNotice(uploadError.message);setBusy(false);return;}
  const {error}=await supabase.from("iycon_member_stories").insert({user_id:user.id,caption:caption.trim(),media_path:path,media_type:file.type.startsWith("video/")?"video":"image"});
  if(error){await supabase.storage.from("iycon-stories").remove([path]);setNotice(error.message);}
  else{setCaption("");setFile(null);if(fileRef.current)fileRef.current.value="";await load();setNotice("Your Pulse is live for the next 24 hours.");}
  setBusy(false);
 };
 const openStory=async story=>{
  setViewer(story);setSeen(story.viewed);setViewCount(0);
  if(story.user_id!==user?.id){
   const {error}=await supabase.from("iycon_member_story_views").upsert({story_id:story.id,viewer_id:user.id},{onConflict:"story_id,viewer_id",ignoreDuplicates:true});
   if(error)setNotice(error.message);
   else setStories(old=>old.map(x=>x.id===story.id?{...x,viewed:true}:x));
  }
  if(story.user_id===user?.id){
   const {count,error}=await supabase.from("iycon_member_story_views").select("id",{count:"exact",head:true}).eq("story_id",story.id);
   if(!error)setViewCount(count||0);
  }
 };
 const removeStory=async story=>{
  if(!window.confirm("Delete this Pulse now? It will disappear for everyone."))return;
  const {error}=await supabase.from("iycon_member_stories").delete().eq("id",story.id).eq("user_id",user.id);
  if(error){setNotice(error.message);return;}
  await supabase.storage.from("iycon-stories").remove([story.media_path]);
  setStories(old=>old.filter(x=>x.id!==story.id));setViewer(null);setNotice("Your Pulse has been deleted.");
 };
 return <section className="iy-pulse-wrap">
  <div className="iy-pulse-heading"><div><span className="iy-pulse-eyebrow">THE COMMUNITY IS ALIVE</span><h2>Pulse <i>by IYCON</i></h2><p>Small moments. One living community. Gone in 24 hours.</p></div><span className="iy-pulse-live"><i/> LIVE CIRCLE</span></div>
  {user&&<form className="iy-pulse-create" onSubmit={publish}>
   <button type="button" className="iy-pulse-add" onClick={()=>fileRef.current?.click()} aria-label="Choose a photo or video"><span>＋</span></button>
   <div className="iy-pulse-create-copy"><b>Drop a moment into the circle</b><small>{file?file.name:"A photo or short video · visible for 24 hours"}</small></div>
   <input ref={fileRef} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0]||null)} hidden/>
   <input className="iy-pulse-caption" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Add a thought (optional)" maxLength={500}/>
   <button className="iy-pulse-publish" disabled={busy||!file}>{busy?"Posting…":"Share Pulse ↗"}</button>
  </form>}
  <div className="iy-pulse-track">
   {user&&<button className="iy-pulse-own" onClick={()=>fileRef.current?.click()}><span className="iy-pulse-own-ring"><b>＋</b></span><strong>Your Pulse</strong><small>Make a moment</small></button>}
   {stories.map((s,i)=><button key={s.id} className={"iy-pulse-person "+(s.viewed?"seen":"unseen")} onClick={()=>openStory(s)}><span className="iy-pulse-ring"><span>{s.media_type==="video"?<video src={s.url} muted/>:<img src={s.url} alt=""/>}</span><em>{initials(s.profile?.full_name)}</em></span><strong>{s.user_id===user?.id?"Your Pulse":(s.profile?.full_name||"Member").split(" ")[0]}</strong><small>{ago(s.created_at)}</small></button>)}
   {!stories.length&&<div className="iy-pulse-empty">The circle is quiet. Be the first to share a moment.</div>}
  </div>
  {notice&&<div className="iy-pulse-notice" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
  {viewer&&<div className="iy-pulse-overlay" role="dialog" aria-modal="true" onClick={()=>setViewer(null)}><div className="iy-pulse-viewer" onClick={e=>e.stopPropagation()}>
   <div className="iy-pulse-progress"><span/></div><header><div className="iy-pulse-viewer-author"><b>{viewer.user_id===user?.id?"Your Pulse":viewer.profile?.full_name||"IYCON Member"}</b><small>{ago(viewer.created_at)} · expires in 24h</small></div><button onClick={()=>setViewer(null)} aria-label="Close story">×</button></header>
   {viewer.media_type==="video"?<video className="iy-pulse-viewer-media" src={viewer.url} controls autoPlay/>:<img className="iy-pulse-viewer-media" src={viewer.url} alt="Community story"/>}
   {viewer.caption&&<p className="iy-pulse-viewer-caption">{viewer.caption}</p>}
   <footer>{viewer.user_id===user?.id?<><span>◉ {viewCount} {viewCount===1?"view":"views"}</span><button className="iy-pulse-delete" onClick={()=>removeStory(viewer)}>Delete Pulse</button></>:<span>✦ A moment from the IYCON circle</span>}</footer>
  </div></div>}
 </section>;
}
