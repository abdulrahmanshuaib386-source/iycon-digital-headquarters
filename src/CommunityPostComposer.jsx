import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./CommunityPostComposer.css";

const MAX_FILES=10,MAX_SIZE=50*1024*1024;
const initials=name=>(name||"Member").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();

export default function CommunityPostComposer({onBack,onPublished}){
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[members,setMembers]=useState([]),[caption,setCaption]=useState(""),[files,setFiles]=useState([]),[tagged,setTagged]=useState([]),[query,setQuery]=useState(null),[matches,setMatches]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const inputRef=useRef(null);
 useEffect(()=>{(async()=>{const {data:{user:u}}=await supabase.auth.getUser();setUser(u||null);if(!u)return;const [{data:p},{data:d,error}]=await Promise.all([supabase.from("profiles").select("full_name,display_name,avatar_url").eq("id",u.id).maybeSingle(),supabase.from("member_directory").select("id,full_name,avatar_url").order("full_name").limit(1500)]);setProfile(p||null);if(error)setNotice("Could not load member tagging: "+error.message);setMembers((d||[]).filter(m=>m.id!==u.id));})();},[]);
 const previews=useMemo(()=>files.map(file=>({file,url:URL.createObjectURL(file)})),[files]);
 useEffect(()=>()=>previews.forEach(p=>URL.revokeObjectURL(p.url)),[previews]);
 const addFiles=list=>{
  const selected=Array.from(list||[]);
  const valid=selected.filter(f=>f.type.startsWith("image/"));
  if(valid.length!==selected.length)setNotice("Only image files are supported in a multi-photo post.");
  if(files.length+valid.length>MAX_FILES){setNotice("You can add up to 10 photos to one post.");return;}
  if(valid.some(f=>f.size>MAX_SIZE)){setNotice("Each photo must be 50 MB or smaller.");return;}
  setFiles(old=>[...old,...valid]);
 };
 const updateCaption=value=>{
  setCaption(value);
  const match=value.match(/(?:^|\s)@([^\s@]*)$/);
  if(!match){setQuery(null);setMatches([]);return;}
  const q=match[1].toLowerCase();setQuery(q);
  setMatches(q?members.filter(m=>(m.full_name||"").toLowerCase().includes(q)&&!tagged.some(t=>t.id===m.id)).slice(0,7):[]);
 };
 const chooseMember=member=>{
  setCaption(old=>old.replace(/@[^\s@]*$/,"@"+member.full_name+" "));
  setTagged(old=>old.some(x=>x.id===member.id)?old:[...old,member]);
  setQuery(null);setMatches([]);
 };
 const removeTag=id=>setTagged(old=>old.filter(x=>x.id!==id));
 const publish=async e=>{
  e.preventDefault();
  if(!user){setNotice("Please sign in again to create a post.");return;}
  if(!caption.trim()&&!files.length){setNotice("Write something or add at least one photo.");return;}
  if(files.length>MAX_FILES)return;
  setBusy(true);setNotice("");
  const uploaded=[];
  try{
   for(let i=0;i<files.length;i++){
    const f=files[i],ext=(f.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
    const path=user.id+"/"+crypto.randomUUID()+"."+ext;
    const {error}=await supabase.storage.from("community-gallery").upload(path,f,{upsert:false,contentType:f.type});
    if(error)throw error;
    uploaded.push({path,type:"image",sort_order:i});
   }
   const first=uploaded[0];
   const title=(caption.trim().slice(0,150)||"Community Moment").slice(0,160);
   const {data:post,error:postError}=await supabase.from("community_gallery_posts").insert({
    submitted_by:user.id,title,caption:caption.trim(),post_type:"community",
    media_path:first?.path||"text-post-"+crypto.randomUUID(),
    media_type:"image",status:"approved"
   }).select("id").single();
   if(postError)throw postError;
   if(uploaded.length){
    const rows=uploaded.map(x=>({post_id:post.id,media_path:x.path,media_type:x.type,sort_order:x.sort_order}));
    const {error}=await supabase.from("community_gallery_post_media").insert(rows);
    if(error)throw error;
   }
   if(tagged.length){
    const rows=tagged.map(m=>({post_id:post.id,tagged_user_id:m.id,tagged_by:user.id}));
    const {error}=await supabase.from("community_gallery_post_tags").insert(rows);
    if(error)throw error;
   }
   setNotice("Your post is live on the IYCON Community homepage.");
   setCaption("");setFiles([]);setTagged([]);if(inputRef.current)inputRef.current.value="";
   setTimeout(()=>onPublished?.(),900);
  }catch(error){
   for(const item of uploaded)await supabase.storage.from("community-gallery").remove([item.path]);
   setNotice("Post could not be published: "+(error?.message||"Please try again."));
  }finally{setBusy(false);}
 };
 return <main className="iy-post-page">
  <header className="iy-post-top"><button type="button" onClick={onBack}>← Back to Community</button><div><span>IYCON COMMUNITY</span><h1>Create a post</h1><p>Share a moment with the people of IYCON.</p></div></header>
  <form className="iy-post-card" onSubmit={publish}>
   <div className="iy-post-author"><span className="iy-post-avatar">{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:initials(profile?.full_name||profile?.display_name)}</span><div><b>{profile?.display_name||profile?.full_name||"IYCON Member"}</b><small>Posting to the IYCON Community · Visible to members</small></div></div>
   <textarea className="iy-post-caption" value={caption} onChange={e=>updateCaption(e.target.value)} placeholder="What's happening in your world? Share it with the community…" maxLength={3000} rows={6}/>
   {matches.length>0&&<div className="iy-post-mention-menu">{matches.map(m=><button type="button" key={m.id} onClick={()=>chooseMember(m)}><span>{m.avatar_url?<img src={m.avatar_url} alt=""/>:initials(m.full_name)}</span><b>{m.full_name}</b><small>Tag member</small></button>)}</div>}
   {tagged.length>0&&<div className="iy-post-tags"><b>Tagged members</b>{tagged.map(m=><span key={m.id}>@{m.full_name}<button type="button" onClick={()=>removeTag(m.id)} aria-label={"Remove "+m.full_name}>×</button></span>)}</div>}
   <div className="iy-post-upload"><div><b>Photos</b><small>Add up to 10 images to one post.</small></div><button type="button" onClick={()=>inputRef.current?.click()}>＋ Add photos</button><input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={e=>{addFiles(e.target.files);e.target.value="";}}/></div>
   {previews.length>0&&<div className="iy-post-preview-grid">{previews.map((p,i)=><div key={p.url}><img src={p.url} alt={"Photo "+(i+1)}/><button type="button" onClick={()=>setFiles(old=>old.filter((_,n)=>n!==i))} aria-label="Remove photo">×</button><small>{i+1}</small></div>)}</div>}
   <div className="iy-post-footer"><span>{caption.length}/3000 · {files.length}/10 photos</span><button type="submit" disabled={busy||(!caption.trim()&&!files.length)}>{busy?"Publishing…":"Publish post ↗"}</button></div>
  </form>
  {notice&&<div className="iy-post-notice" role="status">{notice}</div>}
 </main>;
}
