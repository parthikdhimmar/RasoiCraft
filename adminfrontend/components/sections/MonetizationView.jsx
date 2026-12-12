import { useMemo, useState } from "react";
import { formatDateTime, formatRupee } from "../../lib/api";
import SelectDropdown from "../SelectDropdown";

export default function MonetizationView({ monetizationData, onOpenUserById }) {
  const [membershipFilter, setMembershipFilter] = useState("all");
  const [query, setQuery] = useState("");

  const summary = monetizationData?.companySummary || {};
  const chefs = monetizationData?.chefLeaderboard || [];
  const memberships = monetizationData?.passes || [];

  const filterOptions = [
    { value: "all", label: "All Memberships" },
    { value: "Active", label: "Active Memberships" },
    { value: "Expired", label: "Expired Memberships" },
  ];

  const filteredMemberships = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memberships.filter((p) => {
      if (membershipFilter !== "all" && p.status !== membershipFilter) return false;
      if (!q) return true;
      return `${p.buyerName} ${p.buyerEmail} ${p.targetChefNames} ${p.paymentRef}`
        .toLowerCase()
        .includes(q);
    });
  }, [memberships, membershipFilter, query]);

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Company Revenue &amp; Chef Monetization</h2>
          <p className="rc-section-sub">
            Live platform maintenance fees (20%), Chef Channel Royalties (80%), Verified Recipe Views (₹10/100), and Subscriber Bonuses (₹30/100).
          </p>
        </div>
      </div>

      {/* Company Earnings KPI Grid */}
      <div className="rc-kpi-grid">
        <div className="rc-kpi-card tone-emerald">
          <span>Company Net Profit</span>
          <strong>{formatRupee(summary.netCompanyProfit)}</strong>
          <small>Platform Commission (20%) minus View &amp; Sub Rewards</small>
        </div>
        <div className="rc-kpi-card tone-blue">
          <span>Gross Membership Revenue</span>
          <strong>{formatRupee(summary.grossPassRevenue)}</strong>
          <small>{summary.activePassesCount ?? 0} active / {summary.totalPassesCount ?? 0} total memberships</small>
        </div>
        <div className="rc-kpi-card tone-orange">
          <span>Platform Maintenance Share (20%)</span>
          <strong>{formatRupee(summary.companyPassShare)}</strong>
          <small>20% platform share retained for ops &amp; ad-free hosting</small>
        </div>
        <div className="rc-kpi-card tone-amber">
          <span>Chef Channel Royalties (80%)</span>
          <strong>{formatRupee(summary.creatorPassPool)}</strong>
          <small>80% net creator royalties directly credited to chefs</small>
        </div>
        <div className="rc-kpi-card tone-teal">
          <span>View &amp; Sub Milestone Rewards</span>
          <strong>{formatRupee((summary.totalViewRewards || 0) + (summary.totalSubBonuses || 0))}</strong>
          <small>Views: {formatRupee(summary.totalViewRewards)} • Subs: {formatRupee(summary.totalSubBonuses)}</small>
        </div>
      </div>

      {/* Chef Leaderboard */}
      <div className="rc-panel" style={{ marginTop: 20 }}>
        <div className="rc-panel-head">
          <div>
            <h3 className="rc-panel-title">Chef Earnings Breakdown ({chefs.length})</h3>
            <p className="rc-panel-sub">Real verified views (₹0.10/view), subscribers (₹0.30/sub), and 80% direct channel membership royalties.</p>
          </div>
        </div>

        {chefs.length === 0 ? (
          <div className="rc-empty">No chef earnings records yet. Once chefs publish recipes and users engage or join memberships, earnings appear automatically here.</div>
        ) : (
          <div className="rc-table-wrap">
            <table className="rc-table">
              <thead>
                <tr>
                  <th>Chef</th>
                  <th>Published Recipes</th>
                  <th>Views (₹10/100)</th>
                  <th>Subs (₹30/100)</th>
                  <th>Membership Royalties (80%)</th>
                  <th>Total Earned</th>
                  <th>Paid Out</th>
                  <th>Available Balance</th>
                </tr>
              </thead>
              <tbody>
                {chefs.map((c) => (
                  <tr key={c.chefId}>
                    <td>
                      <button
                        type="button"
                        className="rc-link-btn"
                        onClick={() => onOpenUserById && onOpenUserById(c.chefId)}
                      >
                        <strong>#{c.chefId} {c.chefName}</strong>
                      </button>
                      <div className="rc-muted-xs">{c.chefEmail}</div>
                    </td>
                    <td>{c.totalRecipes} ({c.vipRecipesCount} Exclusive)</td>
                    <td>
                      <div>{c.verifiedViews} views</div>
                      <small className="rc-muted-xs">{formatRupee(c.viewsEarned)}</small>
                    </td>
                    <td>
                      <div>{c.subscribersCount} subs</div>
                      <small className="rc-muted-xs">{formatRupee(c.subscribersEarned)}</small>
                    </td>
                    <td><strong>{formatRupee((c.vipPassEarned || 0) + (c.comboPassEarned || 0))}</strong></td>
                    <td><strong style={{ color: "var(--rc-primary, #ea580c)" }}>{formatRupee(c.totalEarned)}</strong></td>
                    <td>{formatRupee(c.paidOut)}</td>
                    <td><span className="rc-badge veg">{formatRupee(c.availableBalance)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Channel Memberships Log */}
      <div className="rc-panel" style={{ marginTop: 20 }}>
        <div className="rc-panel-head" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 className="rc-panel-title">Chef Channel Memberships ({filteredMemberships.length})</h3>
            <p className="rc-panel-sub">Every channel membership transaction with 80% chef royalty and 20% platform maintenance fee.</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="search"
              className="rc-input"
              placeholder="Search member, chef, payment ref..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ minWidth: 220 }}
            />
            <SelectDropdown value={membershipFilter} onChange={setMembershipFilter} options={filterOptions} />
          </div>
        </div>

        {filteredMemberships.length === 0 ? (
          <div className="rc-empty">No channel memberships recorded yet.</div>
        ) : (
          <div className="rc-table-wrap">
            <table className="rc-table">
              <thead>
                <tr>
                  <th>Membership ID</th>
                  <th>Member (User)</th>
                  <th>Chef Channel</th>
                  <th>Amount Paid</th>
                  <th>Platform Cut (20%)</th>
                  <th>Chef Share (80%)</th>
                  <th>Payment Method &amp; Ref</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredMemberships.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div><strong>#{p.id}</strong></div>
                      <span className="rc-badge neutral">👑 Membership</span>
                    </td>
                    <td>
                      <div><strong>{p.buyerName}</strong></div>
                      <div className="rc-muted-xs">{p.buyerEmail}</div>
                    </td>
                    <td><strong>{p.targetChefNames}</strong></td>
                    <td><strong>{formatRupee(p.amountPaid)}</strong></td>
                    <td><span style={{ color: "#10b981", fontWeight: 700 }}>{formatRupee(p.companyShare)}</span></td>
                    <td><span style={{ color: "#f59e0b", fontWeight: 700 }}>{formatRupee(p.creatorShare)}</span></td>
                    <td>
                      <div>{p.paymentMethod || "UPI"}</div>
                      <small className="rc-muted-xs">{p.paymentRef}</small>
                    </td>
                    <td>
                      <div>{formatDateTime(p.expiresAt)}</div>
                      <small className="rc-muted-xs">Joined {formatDateTime(p.purchasedAt)}</small>
                    </td>
                    <td>
                      <span className={`rc-badge ${p.status === "Active" ? "veg" : "nonveg"}`}>
                        {p.status === "Active" ? "● Active Member" : "● Expired"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
