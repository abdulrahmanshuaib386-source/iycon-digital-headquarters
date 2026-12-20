import {useEffect,useState} from "react";
import {supabase} from "./AuthContext.jsx";
import "./MembershipIdentity.css";

export default function MembershipVerification({membershipNumber}){
 const [record,setRecord]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;(async()=>{
  const {data,error}=await supabase.rpc("iycon_verify_membership",{p_membership_number:membershipNumber});
  if(live){setRecord(error?{valid:false,status:"verification_unavailable",message:error.message}:data);setLoading(false);}
 })();return()=>{live=false}},[membershipNumber]);
 return <main className="iy-membership-verify"><div className="iy-membership-verify-card"><div className="iy-membership-seal">I</div><span className="iy-membership-kicker">IWO YOUTH COMMUNITY OF NIGERIA</span><h1>Membership Verification</h1>{loading?<p>Checking the official membership register…</p>:record?.valid?<><div className="iy-verify-valid">✓ VERIFIED ACTIVE MEMBER</div>{record.avatar_url&&<img className="iy-verify-photo" src={record.avatar_url} alt="Member"/>}<h2>{record.full_name}</h2><strong>{record.membership_number}</strong><p>This membership record is genuine and currently active in the IYCON register.</p><small>Issued {new Date(record.issued_at).toLocaleDateString()}</small></>:<><div className="iy-verify-invalid">✕ NOT VERIFIED</div><h2>{record?.status==="not_found"?"Membership record not found":"Membership is not active"}</h2><p>{record?.message||"This membership card is not currently valid. Please contact IYCON administration."}</p><strong>{membershipNumber}</strong></>}<footer>ONE COMMUNITY. ONE VISION. ONE ORGANISED FUTURE.</footer></div></main>;
}
