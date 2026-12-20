import {useEffect,useMemo,useState} from "react";
import {supabase} from "./AuthContext.jsx";
import "./MembershipIdentity.css";

export default function MembershipIdentity(){
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[card,setCard]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  try{
   const {data:{user:u},error:authError}=await supabase.auth.getUser();
   if(authError)throw authError;
   if(!u)throw new Error("Please sign in to view your membership identity.");
   const [{data:p,error:pe},{data:c,error:ce}]=await Promise.all([
    supabase.from("profiles").select("full_name,display_name,avatar_url,membership_status,occupation,clan_name,lga,state_of_residence,locality").eq("id",u.id).maybeSingle(),
    supabase.from("iycon_membership_cards").select("membership_number,status,issued_at").eq("user_id",u.id).maybeSingle()
   ]);
   if(pe)throw pe;if(ce)throw ce;
   if(live){setUser(u);setProfile(p);setCard(c);}
  }catch(e){if(live)setError(e.message||"Unable to load membership identity.");}
  finally{if(live)setLoading(false);}
 })();return()=>{live=false}},[]);
 const name=profile?.full_name||profile?.display_name||user?.user_metadata?.full_name||"IYCON Member";
 const verifyUrl=useMemo(()=>card?.membership_number?window.location.origin+"/?verify="+encodeURIComponent(card.membership_number):"",[card]);
 const qrUrl=verifyUrl?"https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data="+encodeURIComponent(verifyUrl):"";
 if(loading)return <section className="iy-membership-page"><div className="iy-membership-panel">Preparing your membership identity…</div></section>;
 if(error)return <section className="iy-membership-page"><div className="iy-membership-panel iy-membership-error">{error}</div></section>;
 if(!card)return <section className="iy-membership-page"><div className="iy-membership-panel"><span className="iy-membership-kicker">IYCON MEMBERSHIP IDENTITY</span><h2>Your membership card is not yet available</h2><p>Your card is automatically issued when your membership status is approved or active. Current status: <b>{profile?.membership_status||"Pending"}</b>.</p></div></section>;
 const active=card.status==="active";
 return <section className="iy-membership-page">
  <div className="iy-membership-heading"><div><span className="iy-membership-kicker">OFFICIAL MEMBER IDENTIFICATION</span><h1>Digital Membership Card</h1><p>Your recognised digital identity within Iwo Youth Community of Nigeria.</p></div><span className={"iy-membership-status "+(active?"is-active":"is-inactive")}>{active?"● ACTIVE":"● "+card.status.toUpperCase()}</span></div>
  <article className="iy-membership-card">
   <div className="iy-membership-card-top"><div className="iy-membership-seal iy-membership-logo"><img src="/iycon-kaduna-logo.jpg" alt="IYCON Kaduna Branch official logo" /></div><div><b>IYCON</b><small>IWO YOUTH COMMUNITY OF NIGERIA</small></div><span>OFFICIAL IDENTITY</span></div>
   <div className="iy-membership-card-body"><div className="iy-membership-photo">{profile?.avatar_url?<img src={profile.avatar_url} alt={name}/>:<span>{name.trim().charAt(0).toUpperCase()}</span>}</div><div className="iy-membership-details"><small>MEMBER NAME</small><h2>{name}</h2><div className="iy-membership-identity-grid"><span><small>OCCUPATION</small><b>{profile?.occupation||"Not provided"}</b></span><span><small>CLAN</small><b>{profile?.clan_name||"Not provided"}</b></span><span><small>LOCAL GOVERNMENT</small><b>{profile?.lga||"Not provided"}</b></span><span><small>STATE OF RESIDENCE</small><b>{profile?.state_of_residence||"Not provided"}</b></span></div><small>MEMBERSHIP NUMBER</small><strong>{card.membership_number}</strong><div className="iy-membership-card-meta"><span>STATUS <b>{card.status.toUpperCase()}</b></span><span>ISSUED <b>{new Date(card.issued_at).toLocaleDateString()}</b></span></div></div><div className="iy-membership-card-qr">{active?<img src={qrUrl} alt={"Scan to verify "+card.membership_number}/>:<span>INACTIVE</span>}<small>SCAN TO VERIFY</small></div></div>
   <div className="iy-membership-card-bottom"><span>ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</span><b>IYCON • {new Date(card.issued_at).getFullYear()}</b></div>
  </article>
  <div className="iy-membership-tools"><article className="iy-membership-panel"><span className="iy-membership-kicker">SECURE VERIFICATION</span><h2>Verify membership</h2><p>Verification checks the live membership record, not just the printed card details.</p><a className="iy-membership-link" href={verifyUrl} target="_blank" rel="noreferrer">Open verification page ↗</a><button className="iy-membership-print" onClick={()=>window.print()}>Print / Save card</button></article>
  </div>
  <p className="iy-membership-footnote">This digital card remains subject to IYCON membership approval and administrative status updates. Keep your occupation, clan and residence details accurate in My Profile.</p>
 </section>;
}
