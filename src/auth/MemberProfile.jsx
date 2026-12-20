import { useEffect,useState } from "react";
import { supabase } from "./AuthContext.jsx";
import LocationSelector from "./LocationSelector.jsx";
import MembershipIdentity from "./MembershipIdentity.jsx";
import MembershipApplicationForm from "./MembershipApplicationForm.jsx";
import "./MemberProfile.css";

export default function MemberProfile({onBack}) {
 const [user,setUser]=useState(null);
 const [form,setForm]=useState({});
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [avatarFile,setAvatarFile]=useState(null);
 const [tab,setTab]=useState("posts");

 useEffect(()=>{let live=true;(async()=>{
  if(!supabase)return;
  const {data:{user:u}}=await supabase.auth.getUser();
  if(!live)return;
  setUser(u);
  if(u){
   const {data}=await supabase.from("profiles").select("id,display_name,full_name,avatar_url,phone_number,state_of_residence,area_of_residence,lga,locality,clan_name,family_name,date_of_birth,occupation,bio").eq("id",u.id).maybeSingle();
   if(live&&data)setForm({...data,state:data.state_of_residence||"",lga:data.lga||"",locality:data.locality||""});
  }
 })();return()=>{live=false;};},[]);

 const set=(k,v)=>setForm(p=>({...p,[k]:v}));
 const displayName=form.full_name||form.display_name||user?.user_metadata?.full_name||"IYCON Member";
 const initials=displayName.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 const uploadAvatar=async()=>{
  if(!avatarFile||!user)return null;
  if(avatarFile.size>5*1024*1024)throw new Error("Profile picture must be 5 MB or smaller.");
  const ext=(avatarFile.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=user.id+"/avatar-"+Date.now()+"."+ext;
  const {error}=await supabase.storage.from("iycon-profile-avatars").upload(path,avatarFile,{upsert:false,contentType:avatarFile.type});
  if(error)throw error;
  const {data}=supabase.storage.from("iycon-profile-avatars").getPublicUrl(path);
  return data.publicUrl;
 };
 const save=async e=>{
  e.preventDefault();setBusy(true);setNotice("");
  try{
   const avatar_url=await uploadAvatar();
   const payload={id:user.id,display_name:form.full_name||form.display_name,full_name:form.full_name||form.display_name,phone_number:form.phone_number,state_of_residence:form.state,area_of_residence:form.area_of_residence,lga:form.lga,locality:form.locality,clan_name:form.clan_name,family_name:form.family_name,date_of_birth:form.date_of_birth||null,occupation:form.occupation,bio:form.bio,...(avatar_url?{avatar_url}:{})};
   const {error}=await supabase.from("profiles").upsert(payload,{onConflict:"id"});
   if(error)throw error;
   if(avatar_url)setForm(old=>({...old,avatar_url}));
   setAvatarFile(null);setNotice("Your profile has been updated.");
  }catch(error){setNotice(error.message||"Profile update failed.");}
  finally{setBusy(false);}
 };

 return <section className="iy-fb-profile">
  <button className="iy-fb-back" onClick={onBack}>← Back to Headquarters</button>
  <div className="iy-fb-cover"><div className="iy-fb-cover-label">IWO YOUTH COMMUNITY OF NIGERIA</div><div className="iy-fb-cover-mark">IYCON</div></div>
  <div className="iy-fb-profile-head">
   <div className="iy-fb-avatar">{form.avatar_url?<img src={form.avatar_url} alt={displayName}/>:<span>{initials||"I"}</span>}</div>
   <div className="iy-fb-profile-identity"><h1>{displayName}</h1><p>{form.occupation||"IYCON Member"}{form.state? " · "+form.state:""}</p><small>Member profile · You control your personal information</small></div>
   <button className="iy-fb-edit-top" onClick={()=>setTab("edit")}>✎ Edit profile</button>
  </div>
  <nav className="iy-fb-profile-tabs" aria-label="Profile sections">
   <button className={tab==="posts"?"active":""} onClick={()=>setTab("posts")}>Overview</button>
   <button className={tab==="about"?"active":""} onClick={()=>setTab("about")}>About</button>
   <button className={tab==="edit"?"active":""} onClick={()=>setTab("edit")}>Edit profile</button>
   <button className={tab==="membership"?"active":""} onClick={()=>setTab("membership")}>Membership ID</button>
  </nav>
  <div className="iy-fb-profile-body">
   {tab==="posts"&&<><aside className="iy-fb-profile-left"><article className="iy-fb-card"><h2>Intro</h2><p className="iy-fb-bio">{form.bio||"Add a short introduction so fellow members can get to know you."}</p>{form.occupation&&<p>▣ {form.occupation}</p>}{form.state&&<p>⌖ Lives in {form.state}{form.lga?", "+form.lga:""}</p>}{form.clan_name&&<p>⌂ {form.clan_name} clan</p>}<button onClick={()=>setTab("edit")}>Edit details</button></article><article className="iy-fb-card"><h2>Personal information</h2><p><span>Member name</span><b>{displayName}</b></p><p><span>Occupation</span><b>{form.occupation||"Not added"}</b></p><p><span>Residence</span><b>{[form.locality,form.lga,form.state].filter(Boolean).join(", ")||"Not added"}</b></p></article></aside><main className="iy-fb-profile-main"><article className="iy-fb-card iy-fb-profile-prompt"><div className="iy-fb-mini-avatar">{initials||"I"}</div><div><b>Welcome to your IYCON profile</b><p>Your profile is your personal space within the community. Keep your details accurate and share only what you are comfortable making available.</p></div></article><article className="iy-fb-card"><h2>About your profile</h2><p className="iy-fb-muted">Your profile information is managed by you. Email address and other authentication credentials are not displayed here.</p><button onClick={()=>setTab("about")}>View profile details →</button></article></main></>}
   {tab==="about"&&<main className="iy-fb-card iy-fb-about"><h2>About {displayName}</h2><p>{form.bio||"No introduction has been added yet."}</p><div className="iy-fb-about-grid">{[["Occupation",form.occupation],["Phone number",form.phone_number],["State of residence",form.state],["LGA",form.lga],["Locality",form.locality],["Clan",form.clan_name],["Family",form.family_name],["Date of birth",form.date_of_birth]].map(([label,value])=><div key={label}><small>{label}</small><b>{value||"Not added"}</b></div>)}</div><p className="iy-fb-private-note">These details are shown here in your own account view. Public visibility depends on IYCON's approved profile and privacy rules.</p><button onClick={()=>setTab("edit")}>Edit information</button></main>}
   {tab==="membership"&&<main className="iy-fb-about"><MembershipApplicationForm profile={form}/><MembershipIdentity/></main>}
   {tab==="edit"&&<main className="iy-fb-card iy-fb-edit"><div className="iy-fb-edit-title"><div><span>PROFILE SETTINGS</span><h2>Edit your profile</h2><p>Update your photo and member information.</p></div></div>
    <form onSubmit={save}>
     <div className="iy-fb-photo-row"><div className="iy-fb-photo-preview">{form.avatar_url?<img src={form.avatar_url} alt="Profile preview"/>:<span>{initials||"I"}</span>}</div><div><b>Profile picture</b><p>Use a clear photo. JPG, PNG or WebP · Maximum 5 MB.</p><label className="iy-fb-upload">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setAvatarFile(e.target.files?.[0]||null)}/></label>{avatarFile&&<small>{avatarFile.name}</small>}</div></div>
     <div className="iy-fb-form-grid">{[["full_name","Full name"],["phone_number","Phone number"],["clan_name","Clan name"],["family_name","Family name"],["occupation","Occupation"],["area_of_residence","Area of residence"],["date_of_birth","Date of birth"]].map(([k,label])=><label key={k}>{label}<input type={k==="date_of_birth"?"date":"text"} value={form[k]||""} onChange={e=>set(k,e.target.value)}/></label>)}<label className="wide">Introduction<textarea rows="4" maxLength="500" value={form.bio||""} onChange={e=>set("bio",e.target.value)} placeholder="Tell the IYCON community a little about yourself…"/></label></div>
     <LocationSelector value={form} onChange={v=>setForm(p=>({...p,...v}))}/>
     <p className="iy-fb-private-note">Your email address is private and cannot be changed here.</p>
     {notice&&<p className={notice.includes("updated")?"iy-fb-success":"iy-fb-error"} role="status">{notice}</p>}
     <div className="iy-fb-form-actions"><button type="button" onClick={()=>setTab("posts")}>Cancel</button><button type="submit" disabled={busy}>{busy?"Saving…":"Save changes"}</button></div>
    </form>
   </main>}
  </div>
 </section>;
}
