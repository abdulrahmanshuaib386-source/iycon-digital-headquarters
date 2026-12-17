import { useCallback, useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";

const today = () => new Date().toISOString().slice(0, 10);
const initialForm = () => ({ member_id:"", display_name:"", story:"", week_start:today(), week_end:"" });
const MAX_FILE = 1024 * 1024 * 1024;

export default function FaceOfWeekManager() {
  const [access,setAccess]=useState("checking"),[accessMessage,setAccessMessage]=useState("");
  const [rows,setRows]=useState([]),[members,setMembers]=useState([]),[busy,setBusy]=useState(false);
  const [notice,setNotice]=useState(""),[form,setForm]=useState(initialForm),[photo,setPhoto]=useState(null);

  const load=useCallback(async()=>{
    const {data,error}=await supabase.from("iycon_face_of_week").select("*").order("week_start",{ascending:false}).limit(100);
    if(error)setNotice("Could not load Face of the Week records: "+error.message);else setRows(data||[]);
  },[]);

  useEffect(()=>{
    let active=true;
    (async()=>{
      const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
      if(!active)return;
      const user=sessionData?.session?.user;
      if(sessionError||!user){setAccess("error");setAccessMessage(sessionError?.message||"Please sign in again to manage Face of the Week.");return;}
      const [adminCheck,mediaCheck]=await Promise.all([
        supabase.rpc("has_platform_role",{required_role:"super_admin"}),
        supabase.rpc("has_platform_role",{required_role:"media_manager"})
      ]);
      if(!active)return;
      if(adminCheck.error||mediaCheck.error){setAccess("error");setAccessMessage("Role verification failed: "+(adminCheck.error?.message||mediaCheck.error?.message));return;}
      if(!(adminCheck.data===true||mediaCheck.data===true)){setAccess("denied");setAccessMessage("This account is not authorised to manage Face of the Week.");return;}
      setAccess("allowed");
      const {data:memberRows,error:memberError}=await supabase.from("member_directory").select("id,full_name").order("full_name").limit(1000);
      if(!active)return;
      if(memberError)setNotice("Member list unavailable: "+memberError.message);else setMembers(memberRows||[]);
      await load();
    })();
    return()=>{active=false;};
  },[load]);

  const create=async event=>{
    event.preventDefault();if(access!=="allowed")return;
    setBusy(true);setNotice("");
    try{
      const {data:userData,error:userError}=await supabase.auth.getUser();
      const user=userData?.user;
      if(userError||!user)throw new Error(userError?.message||"Your sign-in session has expired.");
      let photoPath=null;
      if(photo){
        if(photo.size>MAX_FILE)throw new Error("Photo exceeds the 1 GB per-file limit.");
        const ext=(photo.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
        photoPath=user.id+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await supabase.storage.from("iycon-public-files").upload(photoPath,photo,{contentType:photo.type||"image/jpeg",upsert:false});
        if(uploadError)throw new Error("Photo upload failed: "+uploadError.message);
      }
      const {error}=await supabase.from("iycon_face_of_week").insert({
        member_id:form.member_id||null,display_name:form.display_name.trim(),story:form.story.trim(),
        photo_path:photoPath,week_start:form.week_start,week_end:form.week_end,status:"draft",created_by:user.id
      });
      if(error){if(photoPath)await supabase.storage.from("iycon-public-files").remove([photoPath]);throw error;}
      setNotice("Draft saved successfully. Review it below and publish when ready.");
      setForm(initialForm());setPhoto(null);
      const input=document.getElementById("iy-face-photo");if(input)input.value="";
      await load();
    }catch(error){setNotice(error.message||"Could not save the Face of the Week draft.");}
    finally{setBusy(false);}
  };

  const changeStatus=async(row,status)=>{
    if(access!=="allowed")return;
    setBusy(true);setNotice("");
    try{
      const updates=status==="published"
        ?{status,published_by:(await supabase.auth.getUser()).data.user.id,published_at:new Date().toISOString()}
        :{status};
      const {error}=await supabase.from("iycon_face_of_week").update(updates).eq("id",row.id);
      if(error)throw error;
      setNotice(status==="published"?"Face of the Week published successfully.":"Honouree moved to the archive.");
      await load();
    }catch(error){setNotice(error.message||"Could not update this record.");}
    finally{setBusy(false);}
  };

  const remove=async row=>{
    if(access!=="allowed"||!window.confirm("Permanently delete this Face of the Week record and its photograph? This cannot be undone."))return;
    setBusy(true);setNotice("");
    try{
      const {error}=await supabase.from("iycon_face_of_week").delete().eq("id",row.id);
      if(error)throw error;
      if(row.photo_path){
        const {error:storageError}=await supabase.storage.from("iycon-public-files").remove([row.photo_path]);
        if(storageError)throw new Error("Record deleted, but its photo could not be removed: "+storageError.message);
      }
      setNotice("Face of the Week record deleted.");await load();
    }catch(error){setNotice(error.message||"Could not delete this record.");}
    finally{setBusy(false);}
  };

  return <section className="iy-face-manager">
    <div className="iy-face-manager-heading"><small>RESTRICTED MANAGEMENT · SUPER ADMIN / MEDIA MANAGER</small><h3>Manage Face of the Week</h3><p>Create a draft, publish the selected honouree and preserve previous selections in the archive.</p></div>
    {access==="checking"&&<p role="status">Verifying your management permissions…</p>}
    {(access==="error"||access==="denied")&&<div className="iy-face-manager-notice" role="alert"><b>{access==="denied"?"Management access not confirmed":"Could not verify management access"}</b><p>{accessMessage}</p></div>}
    {access==="allowed"&&<>
      <form className="iy-face-manager-form" onSubmit={create}>
        <label>Choose member<select value={form.member_id} onChange={event=>{const selected=members.find(member=>member.id===event.target.value);setForm(current=>({...current,member_id:event.target.value,display_name:selected?.full_name||current.display_name}));}}><option value="">Select a member (optional)</option>{members.map(member=><option key={member.id} value={member.id}>{member.full_name}</option>)}</select></label>
        <label>Display name<input required minLength="2" maxLength="120" value={form.display_name} onChange={event=>setForm(current=>({...current,display_name:event.target.value}))}/></label>
        <label>Story / reason for recognition<textarea required value={form.story} onChange={event=>setForm(current=>({...current,story:event.target.value}))}/></label>
        <div className="iy-face-manager-dates"><label>Week starts<input required type="date" value={form.week_start} onChange={event=>setForm(current=>({...current,week_start:event.target.value}))}/></label><label>Week ends<input required type="date" min={form.week_start} value={form.week_end} onChange={event=>setForm(current=>({...current,week_end:event.target.value}))}/></label></div>
        <label>Member photograph<input id="iy-face-photo" type="file" accept="image/*" onChange={event=>setPhoto(event.target.files?.[0]||null)}/><small>{photo?photo.name+" · "+(photo.size/1024/1024).toFixed(1)+" MB":"Maximum 1 GB"}</small></label>
        <button type="submit" disabled={busy}>{busy?"Saving…":"Save draft"}</button>
      </form>
      {notice&&<p className="iy-face-manager-notice" role="status">{notice}</p>}
      <div className="iy-face-manager-list"><h4>Recent selections & archive</h4>{rows.length===0&&<p>No Face of the Week records yet. Create the first draft above.</p>}
        {rows.map(row=><article key={row.id}><span><b>{row.display_name}</b><small>{row.week_start} – {row.week_end} · {row.status}</small></span>
          {row.status==="draft"&&<button type="button" disabled={busy} onClick={()=>changeStatus(row,"published")}>Publish</button>}
          {row.status==="published"&&<button type="button" disabled={busy} onClick={()=>changeStatus(row,"archived")}>Archive</button>}
          {row.status==="archived"&&<small>Archived</small>}
          <button type="button" className="iy-face-delete" disabled={busy} onClick={()=>remove(row)}>Delete</button>
        </article>)}
      </div>
    </>}
  </section>;
}
