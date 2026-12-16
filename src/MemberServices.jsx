import {useEffect,useState} from "react";
import {supabase} from "./auth/AuthContext.jsx";
import "./MemberServices.css";

export default function MemberServices({page,onBack,onNavigate}) {
 const [user,setUser]=useState(null),[items,setItems]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [form,setForm]=useState({subject:"",category:"General",message:""});
 useEffect(()=>{let live=true;(async()=>{const {data:{user:u}}=await supabase.auth.getUser();if(!live)return;setUser(u);
  if(page==="Documents"&&u){const {data,error}=await supabase.from("iycon_file_centre").select("*").eq("owner_id",u.id).order("created_at",{ascending:false});if(error)setNotice(error.message);else setItems(data||[]);}
  setLoading(false);
 })();return()=>{live=false;};},[page]);
 const upload=async e=>{const file=e.target.files?.[0];if(!file||!user)return;if(file.size>50*1024*1024){setNotice("Maximum file size is 50 MB.");return;}setBusy(true);setNotice("");
  const path=user.id+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const up=await supabase.storage.from("iycon-file-centre").upload(path,file,{contentType:file.type||"application/octet-stream"});
  if(up.error){setNotice(up.error.message);setBusy(false);return;}
  const {error}=await supabase.from("iycon_file_centre").insert({owner_id:user.id,storage_path:path,file_name:file.name,mime_type:file.type||"application/octet-stream",file_size:file.size});
  if(error){await supabase.storage.from("iycon-file-centre").remove([path]);setNotice(error.message);}else{setNotice("File uploaded to your private File Centre.");const {data}=await supabase.from("iycon_file_centre").select("*").eq("owner_id",user.id).order("created_at",{ascending:false});setItems(data||[]);}
  setBusy(false);e.target.value="";
 };
 const openFile=async f=>{const {data,error}=await supabase.storage.from("iycon-file-centre").createSignedUrl(f.storage_path,300);if(error)setNotice(error.message);else window.open(data.signedUrl,"_blank","noopener,noreferrer");};
 const sendSupport=async e=>{e.preventDefault();if(!form.subject.trim()||!form.message.trim())return;setBusy(true);setNotice("");const {error}=await supabase.from("iycon_support_requests").insert({user_id:user.id,subject:form.subject.trim(),category:form.category,message:form.message.trim()});setNotice(error?"Could not submit request: "+error.message:"Your support request has been sent to the IYCON administration team.");if(!error)setForm({subject:"",category:"General",message:""});setBusy(false);};
 const title=page==="Help & Support"?"Help & Support":page;
 return <section className="iy-services"><button className="iy-service-back" onClick={onBack}>← Back to Headquarters</button><header className="iy-service-hero"><span>IYCON MEMBER SERVICES</span><h1>{title}</h1><p>{page==="Documents"?"Upload, organise and retrieve your private member files.":page==="Reports"?"Access the financial and organisational reporting destinations available to your account.":page==="Settings"?"Manage your member profile and account security.":"Send a request directly to the IYCON support team."}</p></header>
 {loading?<p>Loading your workspace…</p>:null}
 {page==="Documents"&&<div className="iy-service-panel"><div className="iy-service-row"><div><h2>My File Centre</h2><p>Private files stored under your member account.</p></div><label className="iy-service-upload">{busy?"Uploading…":"＋ Upload a file"}<input type="file" disabled={busy} onChange={upload}/></label></div>{notice&&<p className="iy-service-notice">{notice}</p>}{items.map(f=><article className="iy-service-file" key={f.id}><span>▤</span><div><b>{f.file_name}</b><small>{(f.file_size/1024/1024).toFixed(2)} MB · {new Date(f.created_at).toLocaleDateString()}</small></div><button onClick={()=>openFile(f)}>Open ↗</button></article>)}{!items.length&&!loading&&<p className="iy-service-empty">No files uploaded yet. Your documents will appear here.</p>}</div>}
 {page==="Reports"&&<div className="iy-service-cards"><button onClick={()=>onNavigate("Finance")}><b>Finance Centre</b><span>Payment history, verified contributions and finance reports.</span><i>Open Finance Centre →</i></button><button onClick={()=>onNavigate("Executive Headquarters")}><b>Executive reports</b><span>Office-level reports and institutional activity.</span><i>Open Executive Headquarters →</i></button></div>}
 {page==="Settings"&&<div className="iy-service-cards"><button onClick={()=>onNavigate("My Profile")}><b>Member profile</b><span>Update your biography, profile picture and personal details.</span><i>Edit profile →</i></button><button onClick={()=>onNavigate("Sign In")}><b>Account access</b><span>Return to the secure sign-in page to manage access.</span><i>Account access →</i></button></div>}
 {page==="Help & Support"&&<div className="iy-service-panel"><h2>Contact IYCON Support</h2><p>Describe the issue clearly. Your request will be stored for the administration team.</p><form className="iy-service-form" onSubmit={sendSupport}><label>Subject<input required value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})}/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>General</option><option>Membership</option><option>Finance</option><option>Technical issue</option><option>Executive office</option><option>Report a concern</option></select></label><label>Message<textarea required rows="6" value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/></label><button disabled={busy}>{busy?"Sending…":"Submit support request →"}</button></form>{notice&&<p className="iy-service-notice">{notice}</p>}</div>}
 </section>;
}
