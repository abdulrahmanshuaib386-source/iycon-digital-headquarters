import { useCallback, useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./FinanceSummaryCard.css";

const money = value => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 0
}).format(Number(value || 0));

export default function FinanceSummaryCard({ onOpen }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  const refresh = useCallback(async () => {
    if (!supabase) { setUnavailable(true); setLoading(false); return; }
    const { data, error } = await supabase
      .from("iycon_public_finance_summary")
      .select("total_verified_contributions,total_expenditure,available_balance,pending_contributions")
      .maybeSingle();
    if (error) {
      setUnavailable(true);
    } else {
      setSummary(data || {
        total_verified_contributions: 0,
        total_expenditure: 0,
        available_balance: 0,
        pending_contributions: 0
      });
      setUnavailable(false);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const items = [
    ["TOTAL COMMUNITY FUNDS", summary?.available_balance, "Available balance after approved expenditure"],
    ["VERIFIED CONTRIBUTIONS", summary?.total_verified_contributions, "Payments officially verified"],
    ["TOTAL EXPENDITURE", summary?.total_expenditure, "Approved community spending"],
    ["PENDING CONTRIBUTIONS", summary?.pending_contributions, "Awaiting verification; excluded from balance"]
  ];

  return <section className="iy-finance-home" aria-label="IYCON public financial summary">
    <div className="iy-finance-home-head">
      <div><span>COMMUNITY FINANCIAL TRANSPARENCY</span><h2>Our Community Funds</h2>
        <p>Verified income and approved expenditure, presented as community-wide totals.</p></div>
      <button type="button" onClick={onOpen}>Open Finance Centre <b>→</b></button>
    </div>
    {unavailable
      ? <div className="iy-finance-home-state">The financial summary will appear here once the Finance database update has been applied.</div>
      : <div className="iy-finance-home-grid">{items.map(([title,value,description],index)=>
        <article className={index===0?"featured":""} key={title}>
          <small>{title}</small>
          <strong>{loading?"—":money(value)}</strong>
          <span>{description}</span>
        </article>
      )}</div>}
    <div className="iy-finance-home-foot">Individual member transactions and payment evidence remain private to authorised finance officers and the relevant member.</div>
  </section>;
}
