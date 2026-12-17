import {useEffect,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./FaceOfWeek.css";

export default function FaceOfWeek(){
 const [person,setPerson]=useState(null);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase){setLoading(false);return;}
  const {data,error}=await supabase.from("iycon_face_of_week").select("id,full_name,display_title,biography,photo_path,week_start,week_end,created_at").eq("status","published").order("week_start",{ascending:false}).limit(1).maybeSingle();
  if(!live)return;
  if(!error&&data){const {data:asset}=supabase.storage.from("iycon-public-files").getPublicUrl(data.photo_path);setPerson({...data,photo_url:asset?.publicUrl||""});}
  setLoading(false);
 })();return()=>{live=false};},[]);
 if(loading)return <section className="iy-face-week"><div className="iy-face-copy"><span>COMMUNITY RECOGNITION</span><h2>Face of the Week</h2><p>Loading this week's community feature…</p></div></section>;
 if(!person)return <section className="iy-face-week iy-face-empty"><div className="iy-face-copy"><span>COMMUNITY RECOGNITION</span><h2>Face of the Week</h2><p>Celebrating the people making positive contributions to IYCON and our community. This week's feature will appear here when published.</p></div><div className="iy-face-placeholder">IYCON</div></section>;
 return <section className="iy-face-week"><div className="iy-face-photo">{person.photo_url?<img src={person.photo_url} alt={person.full_name}/>:<div className="iy-face-placeholder">{person.full_name.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div>}</div><div className="iy-face-copy"><span>COMMUNITY RECOGNITION · FACE OF THE WEEK</span><h2>{person.full_name}</h2>{person.display_title&&<h3>{person.display_title}</h3>}<p>{person.biography||"Recognising dedication, service and positive contributions to our community."}</p><small>{new Date(person.week_start+"T00:00:00").toLocaleDateString()} – {new Date(person.week_end+"T00:00:00").toLocaleDateString()}</small></div></section>;
}