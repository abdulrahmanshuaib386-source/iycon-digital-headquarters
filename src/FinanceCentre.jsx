import { useCallback, useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./FinanceCentre.css";

const FINANCE_ROLES = ["super_admin","treasurer","financial_secretary","auditor"];
const money = value => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(Number(value||0));
const label = value => ({pending:"Pending",paid:"Paid",rejected:"Rejected",clarification_required:"Clarification required"}[value]||value);

export default function FinanceCentre({onBack}) {
  const [user,setUser]=useState(null),[roles,setRoles]=useState([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [tab,setTab]=useState("submit"),[accounts,setAccounts]=useState([]),[payments,setPayments]=useState([]);
  const [form,setForm]=useState({payment_purpose:"Membership dues",description:"",amount:"",payment_date:new Date().toISOString().slice(0,10),transaction_reference:"",bank_account_id:""});
  const [receipt,setReceipt]=useState(null),[accountForm,setAccountForm]=useState({account_name:"",bank_name:"",account_number:"",account_label:"Official IYCON account",payment_instructions:"",is_active:false});
  const [notes,setNotes]=useState({}),[receiptUrls,setReceiptUrls]=useState({}),[members,setMembers]=useState([]),[manual,setManual]=useState({user_id:"",amount:"",payment_date:new Date().toISOString().slice(0,10),transaction_reference:"",payment_purpose:"Membership dues",description:""});
  const isAdmin=roles.includes("super_admin"),isTreasurer=roles.includes("treasurer"),isFinance=roles.some(r=>FINANCE_ROLES.includes(r));
  const canManageAccounts=isAdmin||isTreasurer,canReview=isAdmin||isTreasurer,canSeeReports=isAdmin||isTreasurer||roles.includes("financial_secretary")||roles.includes("auditor");

  const load=useCallback(async()=>{
    if(!supabase)return;
    const {data:{user:u}}=await supabase.auth.getUser();setUser(u);
    if(!u){setLoading(false);return;}
    const checks=await Promise.all(FINANCE_ROLES.map(async role=>{const {data,error}=await supabase.rpc("has_platform_role",{required_role:role});return !error&&data?role:null;}));
    setRoles(checks.filter(Boolean));
    const [a,p]=await Promise.all([
      supabase.from("iycon_bank_accounts").select("*").order("created_at",{ascending:false}),
      supabase.from("iycon_payment_submissions").select("*").order("submitted_at",{ascending:false})
    ]);
    if(a.error)setNotice("Account details could not be loaded: "+a.error.message);else setAccounts(a.data||[]);
    if(p.error)setNotice("Payment records could not be loaded: "+p.error.message);else setPayments(p.data||[]);
    if(checks.some(Boolean)){const {data:memberData,error:memberError}=await supabase.from("member_directory").select("id,full_name").order("full_name",{ascending:true}).limit(1000);if(!memberError)setMembers(memberData||[]);else setNotice("Member register unavailable: "+memberError.message);}
    setLoading(false);
  },[]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{if(!accounts.length)return;setForm(old=>({...old,bank_account_id:old.bank_account_id||accounts.find(a=>a.is_active)?.id||""}));},[accounts]);
  const activeAccounts=accounts.filter(a=>a.is_active);
  const refresh=async()=>{const {data,error}=await supabase.from("iycon_payment_submissions").select("*").order("submitted_at",{ascending:false});if(error)setNotice(error.message);else setPayments(data||[]);};
  const submitPayment=async e=>{
    e.preventDefault();if(!user||!receipt)return setNotice("Sign in and attach your payment receipt before submitting.");
    if(!form.bank_account_id)return setNotice("No active IYCON account is available yet. Please contact the Treasurer.");
    setBusy(true);setNotice("");
    const ext=(receipt.name.split(".").pop()||"file").toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=user.id+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
    const upload=await supabase.storage.from("iycon-payment-receipts").upload(path,receipt,{upsert:false,contentType:receipt.type||"application/octet-stream"});
    if(upload.error){setNotice("Receipt upload failed: "+upload.error.message);setBusy(false);return;}
    const {error}=await supabase.from("iycon_payment_submissions").insert({
      user_id:user.id,payment_purpose:form.payment_purpose,description:form.description.trim()||null,
      amount:Number(form.amount),currency:"NGN",payment_date:form.payment_date,
      transaction_reference:form.transaction_reference.trim(),bank_account_id:form.bank_account_id,
      receipt_path:path,status:"pending"
    });
    if(error){setNotice("Submission failed: "+error.message);setBusy(false);return;}
    setNotice("Payment receipt submitted successfully. The Treasurer will verify the payment.");
    setForm(old=>({...old,description:"",amount:"",transaction_reference:""}));setReceipt(null);
    await refresh();setTab("my-payments");setBusy(false);
  };
  const saveAccount=async e=>{
    e.preventDefault();setBusy(true);setNotice("");
    const payload={...accountForm,account_name:accountForm.account_name.trim(),bank_name:accountForm.bank_name.trim(),account_number:accountForm.account_number.trim(),created_by:user.id,updated_by:user.id};
    if(payload.is_active){const {error:disableError}=await supabase.from("iycon_bank_accounts").update({is_active:false,updated_by:user.id}).neq("id","00000000-0000-0000-0000-000000000000");if(disableError){setNotice(disableError.message);setBusy(false);return;}}
    const {error}=await supabase.from("iycon_bank_accounts").insert(payload);
    if(error)setNotice("Could not save account: "+error.message);else{setNotice("IYCON bank account saved.");setAccountForm({account_name:"",bank_name:"",account_number:"",account_label:"Official IYCON account",payment_instructions:"",is_active:false});await load();}
    setBusy(false);
  };
  const review=async(payment,status)=>{
    if(!canReview)return;
    setBusy(true);setNotice("");
    const now=new Date().toISOString();
    const patch={status,treasurer_note:(notes[payment.id]||"").trim()||null,verified_by:["paid","rejected"].includes(status)?user.id:null,verified_at:["paid","rejected"].includes(status)?now:null};
    const {error}=await supabase.from("iycon_payment_submissions").update(patch).eq("id",payment.id);
    if(error)setNotice("Review failed: "+error.message);else{setNotice("Payment status updated to "+label(status)+".");await refresh();}
    setBusy(false);
  };
  const openReceipt=async payment=>{
    if(!payment.receipt_path){setNotice("This payment was recorded by the Treasurer; no receipt file was uploaded.");return;}
    const {data,error}=await supabase.storage.from("iycon-payment-receipts").createSignedUrl(payment.receipt_path,300);
    if(error){setNotice("Could not open receipt: "+error.message);return;}
    setReceiptUrls(old=>({...old,[payment.id]:data.signedUrl}));window.open(data.signedUrl,"_blank","noopener,noreferrer");
  };

  const recordManualPayment=async e=>{e.preventDefault();if(!canReview||!manual.user_id)return;setBusy(true);setNotice("");const now=new Date().toISOString();const {error}=await supabase.from("iycon_payment_submissions").insert({user_id:manual.user_id,payment_purpose:manual.payment_purpose,description:manual.description.trim()||"Recorded by Treasurer",amount:Number(manual.amount),currency:"NGN",payment_date:manual.payment_date,transaction_reference:manual.transaction_reference.trim()||("OFFLINE-"+Date.now()),bank_account_id:null,receipt_path:null,status:"paid",verified_by:user.id,verified_at:now,payment_source:"manual_entry"});if(error)setNotice("Could not record payment: "+error.message);else{setNotice("Verified payment recorded for the selected member.");setManual({user_id:"",amount:"",payment_date:new Date().toISOString().slice(0,10),transaction_reference:"",payment_purpose:"Membership dues",description:""});await load();}setBusy(false);};
  const mine=payments.filter(p=>p.user_id===user?.id),visiblePayments=canReview?payments:mine;
  const totalPaid=payments.filter(p=>p.status==="paid").reduce((n,p)=>n+Number(p.amount||0),0);
  const pending=payments.filter(p=>p.status==="pending").length;

  if(loading)return <section className="iy-finance"><p className="iy-finance-loading">Opening the secure Finance Centre…</p></section>;
  if(!user)return <section className="iy-finance"><button onClick={onBack}>← Back</button><h1>Sign-in required</h1><p>Please sign in to access IYCON Finance Centre.</p></section>;
  const tabs=[["submit","Make a payment"],["my-payments",canReview?"Payment records":"My submissions"],...(canManageAccounts?[["accounts","Bank accounts"]]:[]),...(canReview?[["treasurer","Treasurer inbox"],["member-register","Member payment register"]]:[]),...(canSeeReports?[["reports","Finance overview"]]:[])];
  return <section className="iy-finance">
    <button className="iy-finance-back" onClick={onBack}>← IYCON Headquarters</button>
    <header className="iy-finance-hero"><div><span>IYCON · FINANCIAL OPERATIONS</span><h1>Finance <em>Centre</em></h1><p>Official payment submissions, receipt verification and accountable financial records.</p><div className="iy-finance-secure">🔒 Authenticated member workspace · Role-controlled access</div></div><div className="iy-finance-seal">IYCON<small>FINANCE<br/>OFFICE</small></div></header>
    <div className="iy-finance-notice"><b>Important:</b> Submitting a receipt does not mean a payment has been received. Only the Treasurer or Super Administrator can verify and mark a submission as paid.</div>
    <nav className="iy-finance-tabs">{tabs.map(([id,name])=><button key={id} className={tab===id?"active":""} onClick={()=>{setTab(id);setNotice("");}}>{name}</button>)}</nav>
    {notice&&<div className="iy-finance-alert" role="status">{notice}</div>}
    {tab==="submit"&&<div className="iy-finance-grid">
      <main className="iy-finance-panel"><div className="iy-finance-heading"><span>PAYMENT SUBMISSION</span><h2>Submit a payment receipt</h2><p>Enter the transaction details accurately and attach your bank receipt or transfer evidence.</p></div>
      {activeAccounts.length===0&&<div className="iy-finance-empty"><b>Official account details are not published yet.</b><p>The Treasurer must publish and activate the official receiving account before members transfer money. Do not pay into an unverified account.</p></div>}<form className="iy-finance-form" onSubmit={submitPayment}>
        <div className="iy-finance-account-list"><b>Pay to an official IYCON account</b>{activeAccounts.map(a=><label className="iy-finance-account" key={a.id}><input type="radio" name="bank_account_id" checked={form.bank_account_id===a.id} onChange={()=>setForm({...form,bank_account_id:a.id})}/><span><strong>{a.account_name}</strong><b>{a.bank_name} · {a.account_number}</b><small>{a.account_label}</small>{a.payment_instructions&&<em>{a.payment_instructions}</em>}</span></label>)}</div>
        <div className="iy-finance-fields"><label>Payment purpose<select value={form.payment_purpose} onChange={e=>setForm({...form,payment_purpose:e.target.value})}><option>Membership dues</option><option>Registration</option><option>Project contribution</option><option>Event fee</option><option>Donation</option><option>Other</option></select></label><label>Amount (₦)<input required min="1" step="0.01" type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>Payment date<input required type="date" value={form.payment_date} onChange={e=>setForm({...form,payment_date:e.target.value})}/></label><label>Transaction reference<input required value={form.transaction_reference} onChange={e=>setForm({...form,transaction_reference:e.target.value})} placeholder="Bank transfer reference"/></label><label className="wide">Additional details<textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Optional explanation"/></label><label className="wide">Upload receipt<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setReceipt(e.target.files?.[0]||null)}/><small>JPG, PNG, WebP or PDF · Maximum 10 MB</small>{receipt&&<small className="iy-finance-file">{receipt.name}</small>}</label></div>
        <button className="iy-finance-primary" disabled={busy}>{busy?"Submitting…":"Submit payment receipt →"}</button>
      </form>
      </main><aside className="iy-finance-side"><h3>Before you submit</h3><ul><li>Use only the active account displayed above.</li><li>Check the amount and transaction reference.</li><li>Upload a clear receipt showing the transaction.</li><li>Keep your transfer confirmation until verification.</li></ul><div className="iy-finance-side-note">Your receipt is stored in a private bucket. Access is restricted by the Finance Centre's database and storage policies.</div></aside>
    </div>}
    {(tab==="my-payments"||tab==="treasurer")&&<section className="iy-finance-panel"><div className="iy-finance-heading"><span>{tab==="treasurer"?"TREASURER REVIEW DESK":"PAYMENT HISTORY"}</span><h2>{tab==="treasurer"?"Incoming payment submissions":canReview?"All payment submissions":"My payment submissions"}</h2><p>{tab==="treasurer"?"Review the receipt and transaction details before recording a decision.":"Track the current status of payment receipts submitted to IYCON."}</p></div><div className="iy-finance-payment-list">{visiblePayments.filter(p=>tab!=="treasurer"||p.status==="pending"||p.status==="clarification_required").map(p=><article className="iy-finance-payment" key={p.id}><div className="iy-finance-payment-top"><span className={"iy-finance-status "+p.status}>{label(p.status)}</span><b>{money(p.amount)}</b></div><h3>{p.payment_purpose}</h3><p>{p.description||"No additional description."}</p><div className="iy-finance-payment-meta"><span>Submitted {new Date(p.submitted_at).toLocaleString()}</span><span>Reference: {p.transaction_reference}</span><span>Payment date: {p.payment_date}</span></div><button className="iy-finance-secondary" onClick={()=>openReceipt(p)}>View receipt ↗</button>{p.treasurer_note&&<div className="iy-finance-review-note"><b>Treasurer's note</b><p>{p.treasurer_note}</p></div>}{canReview&&<div className="iy-finance-review"><textarea rows="2" value={notes[p.id]??p.treasurer_note??""} onChange={e=>setNotes(old=>({...old,[p.id]:e.target.value}))} placeholder="Add a note for the member (optional)"/><div><button disabled={busy} onClick={()=>review(p,"paid")}>Mark Paid</button><button disabled={busy} onClick={()=>review(p,"clarification_required")}>Request clarification</button><button disabled={busy} className="reject" onClick={()=>review(p,"rejected")}>Reject</button></div></div>}</article>)}</div>{visiblePayments.length===0&&<div className="iy-finance-empty">No payment submissions have been recorded yet.</div>}</section>}

    {tab==="member-register"&&canReview&&<section className="iy-finance-panel"><div className="iy-finance-heading"><span>TREASURER · MEMBERSHIP PAYMENT REGISTER</span><h2>Member payment register</h2><p>See each member's recorded membership-dues position and record verified offline payments.</p></div><form className="iy-finance-form" onSubmit={recordManualPayment}><div className="iy-finance-fields"><label className="wide">Select member<select required value={manual.user_id} onChange={e=>setManual({...manual,user_id:e.target.value})}><option value="">Choose a member</option>{members.map(m=><option key={m.id} value={m.id}>{m.full_name||"Unnamed member"}</option>)}</select></label><label>Amount (₦)<input type="number" min="1" step="0.01" required value={manual.amount} onChange={e=>setManual({...manual,amount:e.target.value})}/></label><label>Payment date<input type="date" required value={manual.payment_date} onChange={e=>setManual({...manual,payment_date:e.target.value})}/></label><label>Payment purpose<select value={manual.payment_purpose} onChange={e=>setManual({...manual,payment_purpose:e.target.value})}><option>Membership dues</option><option>Registration</option><option>Project contribution</option><option>Event fee</option><option>Donation</option></select></label><label>Transaction reference<input value={manual.transaction_reference} onChange={e=>setManual({...manual,transaction_reference:e.target.value})} placeholder="Bank reference or receipt number"/></label><label className="wide">Treasurer note<textarea rows="2" value={manual.description} onChange={e=>setManual({...manual,description:e.target.value})}/></label></div><button className="iy-finance-primary" disabled={busy||!members.length}>{busy?"Recording…":"Record verified payment"}</button></form><div className="iy-finance-payment-list">{members.map(m=>{const records=payments.filter(p=>p.user_id===m.id&&p.payment_purpose==="Membership dues");const paid=records.filter(p=>p.status==="paid");const pendingRecords=records.filter(p=>p.status==="pending");return <article className="iy-finance-payment" key={m.id}><div className="iy-finance-payment-top"><h3>{m.full_name||"Unnamed member"}</h3><span className={"iy-finance-status "+(paid.length?"paid":pendingRecords.length?"pending":"rejected")}>{paid.length?"Paid":pendingRecords.length?"Awaiting verification":"No verified payment"}</span></div><p>{paid.length?money(paid.reduce((n,p)=>n+Number(p.amount||0),0))+" verified":pendingRecords.length?pendingRecords.length+" submission(s) awaiting review":"No membership-dues payment recorded"}</p></article>;})}</div></section>}
    {tab==="accounts"&&canManageAccounts&&<div className="iy-finance-grid"><main className="iy-finance-panel"><div className="iy-finance-heading"><span>SUPER ADMINISTRATOR</span><h2>Official bank account manager</h2><p>Add or activate the official IYCON receiving account. Members only see active accounts.</p></div><form className="iy-finance-form" onSubmit={saveAccount}><div className="iy-finance-fields"><label>Account name<input required value={accountForm.account_name} onChange={e=>setAccountForm({...accountForm,account_name:e.target.value})}/></label><label>Bank name<input required value={accountForm.bank_name} onChange={e=>setAccountForm({...accountForm,bank_name:e.target.value})}/></label><label>Account number<input required inputMode="numeric" maxLength="20" value={accountForm.account_number} onChange={e=>setAccountForm({...accountForm,account_number:e.target.value})}/></label><label>Account label<input value={accountForm.account_label} onChange={e=>setAccountForm({...accountForm,account_label:e.target.value})}/></label><label className="wide">Payment instructions<textarea rows="3" value={accountForm.payment_instructions} onChange={e=>setAccountForm({...accountForm,payment_instructions:e.target.value})}/></label><label className="iy-finance-check"><input type="checkbox" checked={accountForm.is_active} onChange={e=>setAccountForm({...accountForm,is_active:e.target.checked})}/> Activate this account for member payments</label></div><button className="iy-finance-primary" disabled={busy}>Save official account</button></form></main><aside className="iy-finance-side"><h3>Saved accounts</h3>{accounts.map(a=><div className="iy-finance-saved-account" key={a.id}><b>{a.bank_name}</b><span>{a.account_name} · {a.account_number}</span><small>{a.is_active?"Active":"Inactive"}</small></div>)}</aside></div>}
    {tab==="reports"&&canSeeReports&&<div className="iy-finance-report-grid"><article><small>VERIFIED PAYMENTS</small><b>{money(totalPaid)}</b><span>Records marked paid</span></article><article><small>PENDING REVIEW</small><b>{pending}</b><span>Awaiting Treasurer action</span></article><article><small>SUBMISSIONS</small><b>{payments.length}</b><span>All accessible records</span></article><article><small>PAID RECORDS</small><b>{payments.filter(p=>p.status==="paid").length}</b><span>Verified transactions</span></article><section className="iy-finance-panel"><h2>Recent financial submissions</h2>{payments.slice(0,12).map(p=><div className="iy-finance-report-row" key={p.id}><span>{p.payment_purpose}<small>{p.transaction_reference}</small></span><b>{money(p.amount)}</b><i className={"iy-finance-status "+p.status}>{label(p.status)}</i></div>)}</section></div>}
    <footer className="iy-finance-footer">IYCON DIGITAL HEADQUARTERS · FINANCE CENTRE · FINANCIAL RECORDS ARE SUBJECT TO AUTHORISED REVIEW</footer>
  </section>;
}
