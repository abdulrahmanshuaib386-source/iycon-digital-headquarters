import { useEffect,useState } from "react";
import { supabase } from "./AuthContext.jsx";

export default function PublicProfile({userId,onBack}) {
 const [profile,setProfile]=useState(null);
 const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase||!userId)return;
  const {data,error}=await supabase.from("member_directory").select("*").eq("id",userId).maybeSingle();
  if(!live)return;
  if(error)setError(error.message);
  else if(!data)setError("This member's profile is unavailable or has been made private.");
  else setProfile(data);
 })();return()=>{live=false;};},[userId]);
 if(error)return <section className="iy-directory"><button className="iy-auth-back" onClick={onBack}>← Back to directory</button><p className="iy-auth-error">{error}</p></section>;
 if(!profile)return <section className="iy-directory">Loading member profile…</section>;
 const name=profile.full_name||"IYCON Member";
 const initials=name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 return <section className="iy-directory">
  <button className="iy-auth-back" onClick={onBack}>← Back to directory</button>
  <article className="iy-public-profile">
   <div className="iy-public-profile-photo">
    {profile.avatar_url?<img src={profile.avatar_url} alt={name+" profile picture"}/>:<span className="iy-member-avatar large">{initials||"I"}</span>}
   </div>
   <span className="iy-directory-kicker">IYCON MEMBER PROFILE</span>
   <h1>{name}</h1>
   <p>{profile.bio||"No personal description added."}</p>
   <dl>{[["Occupation",profile.occupation],["Residence",[profile.locality,profile.lga,profile.state_of_residence].filter(Boolean).join(", ")],["Clan",profile.clan_name],["Family",profile.family_name],["Phone",profile.phone_number]].filter(x=>x[1]).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
   <small className="iy-auth-privacy">Email address and date of birth are private and are not shown here. Contact details appear only when the member allows them.</small>
  </article>
 </section>;
}
