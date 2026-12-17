import {useCallback,useEffect,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./NotificationCentre.css";

const stamp=value=>value?new Date(value).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}):"";
export default function NotificationCentre({onBack,onOpenChat}){
 const [user,setUser]=useState(null),[items,setItems]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const load=useCallback(async uid=>{
  const {data,error}=await supabase.from("iycon_notifications").select("id,sender_id,notification_type,title,body,data,read_at,created_at").eq("user_id",uid).order("created_at",{ascending:false}).limit(100);
  if(error){setNotice("Notifications could not be loaded: "+error.message);return;}
  setItems(data||[]);
 },[]);
 useEffect(()=>{let live=true;let channel;
 (async()=>{const {data:{user:u}}=await supabase.auth.getUser();if(!u){setNotice("Please sign in to view notifications.");setLoading(false);return;}if(!live)return;setUser(u);await load(u.id);if(!live)return;channel=supabase.channel("iycon-notifications-"+u.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"iycon_notifications",filter:"user_id=eq."+u.id},e=>setItems(old=>[e.new,...old.filter(x=>x.id!==e.new.id)].slice(0,100))).on("postgres_changes",{event:"UPDATE",schema:"public",table:"iycon_notifications",filter:"user_id=eq."+u.id},e=>setItems(old=>old.map(x=>x.id===e.new.id?e.new:x))).subscribe();setLoading(false);})();
 return()=>{live=false;if(channel)supabase.removeChannel(channel);};
 },[load]);
 const markRead=async id=>{const {error}=await supabase.from("iycon_notifications").update({read_at:new Date().toISOString()}).eq("id",id);if(error)setNotice(error.message);else setItems(old=>old.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x));};
 const markAll=async()=>{if(!user)return;setBusy(true);const {error}=await supabase.from("iycon_notifications").update({read_at:new Date().toISOString()}).eq("user_id",user.id).is("read_at",null);if(error)setNotice(error.message);else{setItems(old=>old.map(x=>({...x,read_at:x.read_at||new Date().toISOString()})));setNotice("All notifications marked as read.");}setBusy(false);};
 const remove=async id=>{const {error}=await supabase.from("iycon_notifications").delete().eq("id",id);if(error)setNotice(error.message);else setItems(old=>old.filter(x=>x.id!==id));};
 const unread=items.filter(x=>!x.read_at).length;
 return <section className="iy-notifications-page"><button className="iy-notifications-back" onClick={onBack}>← Headquarters</button><header className="iy-notifications-hero"><span>MEMBER COMMUNICATIONS</span><h1>Notifications</h1><p>Your IYCON updates, messages and important alerts in one place.</p><div className="iy-notifications-summary"><b>{unread}</b><span>unread notifications</span><button disabled={!unread||busy} onClick={markAll}>{busy?"Updating…":"Mark all as read"}</button></div></header>
 <div className="iy-notifications-list">{loading?<div className="iy-notifications-empty">Loading your notifications…</div>:items.length?items.map(item=><article key={item.id} className={"iy-notification-card "+(!item.read_at?"unread":"")}><span className="iy-notification-symbol">{item.notification_type==="message"?"✉":"•"}</span><div className="iy-notification-copy"><b>{item.title}</b><p>{item.body}</p><time>{stamp(item.created_at)}</time><div className="iy-notification-actions">{!item.read_at&&<button onClick={()=>markRead(item.id)}>Mark as read</button>}{item.notification_type==="message"&&<button onClick={()=>{markRead(item.id);onOpenChat?.();}}>Open communication centre →</button>}<button className="quiet" onClick={()=>remove(item.id)}>Remove</button></div></div>{!item.read_at&&<i aria-label="Unread"/>}</article>):<div className="iy-notifications-empty"><span>✓</span><b>You're all caught up.</b><p>New IYCON announcements and message alerts will appear here.</p></div>}</div>{notice&&<p className="iy-notifications-notice" role="status">{notice}</p>}
 <div className="iy-notifications-push-note"><b>Device notifications are next.</b><p>We're preparing free browser push notifications so supported devices can alert you when IYCON is not open.</p></div>
 </section>;
}
