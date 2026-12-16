import { useEffect,useState } from "react";
import { supabase } from "./AuthContext.jsx";
export default function PublicProfile({userId,onBack}) {
 const [profile,setProfile]=useState(null);const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{if(!supabase)return;const {data,error}=await supabase.from("member_directory").select("*").eq("id",userId).maybeSingle();if(!live)return;if(error)setError(error.message);else setProfile(data);})();return()=>{live=false;};},[userId]);
 if(error)return <section className="iy-directory"><button onClick={onBack}>← Back</button><p className="iy-auth-error">{error}</p></section>;
 if(!profile)return <section className="iy-directory">Loading member profile…</section>;
 return <section className="iy-directory"><button className="iy-auth-back" onClick={onBack}>← Back to directory</button><article className="iy-public-profile"><span className="iy-member-avatar large">{(profile.full_name||"I").slice(0,1).toUpperCase()}</span><span className="iy-directory-kicker">IYCON MEMBER PROFILE</span><h1>{profile.full_name}</h1><p>{profile.bio||"No personal description added."}</p><dl>{[["Residence",[profile.locality,profile.lga,profile.state_of_residence].filter(Boolean).join(", ")],["Clan",profile.clan_name],["Family",profile.family_name],["Occupation",profile.occupation],["Phone",profile.phone_number]].filter(x=>x[1]).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><small className="iy-auth-privacy">Email address and date of birth are private and are not shown here.</small></article></section>;
}
