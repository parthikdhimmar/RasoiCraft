import { useMemo, useState } from "react";
import { formatDateTime, formatRupee } from "../../lib/api";
import NavIcon from "../NavIcon";

export default function ChefMembershipsView({ memberships = [], passes = [], creatorPlans = [], onOpenUserById }) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const rawList = memberships.length > 0 ? memberships : passes;

  const list = useMemo(() => {
    const userPasses = (Array.isArray(rawList) ? rawList : []).map((p) => ({
      ...p,
      id: p.id,
      keyId: `up-${p.id}`,
      membershipType: p.membershipType || "User Channel Pass",
      planBadge: p.planName || "👑 Channel Membership (₹49)",
      buyerUserId: p.buyerUserId,
      buyerName: p.buyerName || "Member",
      buyerEmail: p.buyerEmail || "",
      targetChefNames: p.targetChefNames || "Assigned Chef",
      amountPaid: Number(p.amountPaid || 0),
      companyShare: Number(p.companyShare || 0),
      creatorShare: Number(p.creatorShare || 0),
      durationDays: p.durationDays || 30,
      paymentMethod: p.paymentMethod || "UPI",
      paymentRef: p.paymentRef || "DEMO_PAY",
      purchasedAt: p.purchasedAt,
      expiresAt: p.expiresAt,
      status: p.status || (new Date(p.expiresAt) > new Date() ? "Active" : "Expired"),
      isChefCreatorPlan: Boolean(p.isChefCreatorPlan),
    }));

    const chefPlans = (Array.isArray(creatorPlans) ? creatorPlans : []).map((cp) => ({
      ...cp,
      id: cp.id,
      keyId: `cp-${cp.id}`,
      membershipType: "Chef Creator Exclusive License",
      planBadge: "👑 Chef Exclusive Membership (₹49)",
      buyerUserId: cp.chefUserId || cp.ChefUserId,
      buyerName: cp.chefName || cp.ChefName || "Chef",
      buyerEmail: cp.chefEmail || cp.ChefEmail || "",
      targetChefNames: `${cp.chefName || "Chef"} (Creator License)`,
      amountPaid: Number(cp.amountPaid || 49),
      companyShare: Number(cp.amountPaid || 49),
      creatorShare: 0,
      durationDays: cp.durationDays || 30,
      paymentMethod: cp.paymentMethod || "UPI",
      paymentRef: cp.paymentRef || "CREATOR_PLAN",
      purchasedAt: cp.purchasedAt,
      expiresAt: cp.expiresAt,
      status: cp.status || (new Date(cp.expiresAt) > new Date() ? "Active" : "Expired"),
      isChefCreatorPlan: true,
    }));

    // If rawList already merged them from backend
    const hasAlreadyMerged = userPasses.some((p) => p.isChefCreatorPlan);
    if (hasAlreadyMerged) return userPasses;

    return [...chefPlans, ...userPasses].sort(
      (a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0)
    );
  }, [rawList, creatorPlans]);

  const stats = useMemo(() => {
    const total = list.length;
    const active = list.filter((p) => p.status === "Active").length;
    const expired = total - active;
    const chefLicensesCount = list.filter((p) => p.isChefCreatorPlan).length;
    const userPassesCount = total - chefLicensesCount;
    const grossSales = list.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
    const companyShare = list.reduce((sum, p) => sum + Number(p.companyShare || 0), 0);
    const creatorShare = list.reduce((sum, p) => sum + Number(p.creatorShare || 0), 0);
    return { total, active, expired, chefLicensesCount, userPassesCount, grossSales, companyShare, creatorShare };
  }, [list]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((p) => {
      if (filter === "active" && p.status !== "Active") return false;
      if (filter === "expired" && p.status === "Active") return false;
      if (filter === "chef_licenses" && !p.isChefCreatorPlan) return false;
      if (filter === "user_passes" && p.isChefCreatorPlan) return false;
      if (!q) return true;
      return `${p.buyerName} ${p.buyerEmail} ${p.targetChefNames} ${p.paymentRef} ${p.paymentMethod} ${p.membershipType}`
        .toLowerCase()
        .includes(q);
    });
  }, [list, filter, query]);

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Membership Passes ({list.length})</h2>
          <p className="rc-section-sub">
            Complete registry of chef creator publishing licenses and user channel membership passes. Shows active members, rolling 30-day validity, 80% chef royalty distribution, and 20% platform maintenance fee.
          </p>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="rc-kpi-grid">
        <div className="rc-kpi-card tone-blue">
          <span>Active Memberships</span>
          <strong>{stats.active}</strong>
          <small>{stats.total} total registered members</small>
        </div>
        <div className="rc-kpi-card tone-emerald">
          <span>Gross Membership Sales</span>
          <strong>{formatRupee(stats.grossSales)}</strong>
          <small>Total user spend</small>
        </div>
        <div className="rc-kpi-card tone-orange">
          <span>Platform Maintenance (20%)</span>
          <strong>{formatRupee(stats.companyShare)}</strong>
          <small>20% platform fee retained</small>
        </div>
        <div className="rc-kpi-card tone-amber">
          <span>Chef Royalties (80%)</span>
          <strong>{formatRupee(stats.creatorShare)}</strong>
          <small>80% net creator royalties</small>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rc-panel" style={{ marginTop: 20 }}>
        <div className="rc-panel-head" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {[
              { id: "all", label: `All Memberships (${list.length})` },
              { id: "chef_licenses", label: `Chef Creator Licenses (${stats.chefLicensesCount})` },
              { id: "user_passes", label: `User Channel Passes (${stats.userPassesCount})` },
              { id: "active", label: `Active (${stats.active})` },
              { id: "expired", label: `Expired (${stats.expired})` },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                className={`rc-btn rc-btn-sm ${filter === btn.id ? "rc-btn-primary" : "rc-btn-ghost"}`}
                onClick={() => setFilter(btn.id)}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div style={{ minWidth: 260 }}>
            <input
              type="text"
              className="rc-input rc-input-sm"
              placeholder="Search by member, chef, ref, email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rc-empty">
            {list.length === 0
              ? "No chef memberships joined yet. When food lovers join channel memberships or chefs buy creator memberships on the website, their live records appear here."
              : "No chef memberships match the selected filter."}
          </div>
        ) : (
          <div className="rc-table-wrap">
            <table className="rc-table">
              <thead>
                <tr>
                  <th>Membership ID</th>
                  <th>Member / Chef</th>
                  <th>Membership Plan</th>
                  <th>Chef Channel</th>
                  <th>Amount</th>
                  <th>Platform Cut</th>
                  <th>Chef Share</th>
                  <th>Joined Date</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                  <th>Payment Ref</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const isActive = p.status === "Active";
                  return (
                    <tr key={p.keyId || p.id} className={!isActive ? "rc-row-muted" : ""}>
                      <td>
                        <span className="rc-id-pill" style={p.isChefCreatorPlan ? { background: "rgba(234, 88, 12, 0.15)", color: "#f97316" } : {}}>
                          {p.isChefCreatorPlan ? `CHEF-${p.id}` : `#${p.id}`}
                        </span>
                      </td>
                      <td>
                        <div>
                          <button
                            type="button"
                            className="rc-link-btn"
                            style={{ textAlign: "left" }}
                            onClick={() => onOpenUserById && onOpenUserById(p.buyerUserId)}
                          >
                            <strong>{p.buyerName}</strong>
                            {p.isChefCreatorPlan ? (
                              <span className="rc-badge" style={{ fontSize: "10px", marginLeft: 6, background: "rgba(234, 88, 12, 0.18)", color: "#ea580c" }}>
                                Chef Creator
                              </span>
                            ) : null}
                          </button>
                          <div className="rc-muted-xs">{p.buyerEmail}</div>
                        </div>
                      </td>
                      <td>
                        <span
                          className="rc-badge"
                          style={{
                            background: p.isChefCreatorPlan ? "rgba(234, 88, 12, 0.22)" : "rgba(234, 88, 12, 0.18)",
                            color: p.isChefCreatorPlan ? "#f97316" : "#ea580c",
                            borderColor: "rgba(234, 88, 12, 0.4)",
                            fontWeight: 700,
                          }}
                        >
                          {p.planBadge || (p.isChefCreatorPlan ? "👑 Chef Exclusive Membership (₹49)" : "👑 Channel Membership (₹49)")}
                        </span>
                      </td>
                      <td>
                        <div style={{ maxWidth: 190 }}>
                          <span style={{ fontWeight: 600, color: "var(--rc-text)" }}>
                            {p.targetChefNames || "Assigned Chef"}
                          </span>
                          {p.isChefCreatorPlan ? (
                            <div className="rc-muted-xs" style={{ color: "#10b981", fontWeight: 600 }}>
                              ✓ Exclusive Dishes Active
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <strong style={{ color: "var(--rc-text)", fontSize: "1.05rem" }}>{formatRupee(p.amountPaid)}</strong>
                        <div className="rc-muted-xs">{p.durationDays}d • {p.paymentMethod || "UPI"}</div>
                      </td>
                      <td>
                        <strong style={{ color: "#10b981" }}>{formatRupee(p.companyShare)}</strong>
                        <div className="rc-muted-xs">{p.isChefCreatorPlan ? "100% Platform Fee" : "20% retained"}</div>
                      </td>
                      <td>
                        {p.isChefCreatorPlan ? (
                          <div>
                            <strong style={{ color: "#10b981", fontSize: "0.85rem" }}>80% Royalties</strong>
                            <div className="rc-muted-xs">Earn on views &amp; subs</div>
                          </div>
                        ) : (
                          <div>
                            <strong style={{ color: "#f59e0b" }}>{formatRupee(p.creatorShare)}</strong>
                            <div className="rc-muted-xs">80% direct royalty</div>
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ whiteSpace: "nowrap" }}>
                          <span style={{ color: "var(--rc-text)", fontWeight: 600 }}>{formatDateTime(p.purchasedAt)}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ whiteSpace: "nowrap" }}>
                          <span style={{ color: isActive ? "#f59e0b" : "var(--rc-muted)", fontWeight: 600 }}>{formatDateTime(p.expiresAt)}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`rc-badge ${isActive ? "veg" : "nonveg"}`}>
                          {isActive ? "● Active" : "● Expired"}
                        </span>
                      </td>
                      <td>
                        <span className="rc-code-pill" title={p.paymentRef}>
                          {p.paymentRef ? (p.paymentRef.length > 18 ? `${p.paymentRef.slice(0, 16)}…` : p.paymentRef) : "DEMO_PAY"}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="rc-btn rc-btn-ghost rc-btn-sm"
                          onClick={() => onOpenUserById && onOpenUserById(p.buyerUserId)}
                        >
                          Inspect →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Visual Cards Layout */}
      <div style={{ marginTop: 24 }}>
        <h3 className="rc-section-title" style={{ fontSize: "1.1rem", marginBottom: 12 }}>Member Cards Snapshot</h3>
        <div className="rc-cards-grid">
          {filtered.slice(0, 8).map((p) => {
            const isActive = p.status === "Active";
            return (
              <div key={`membercard-${p.keyId || p.id}`} className={`rc-record-card ${!isActive ? "rc-card-expired" : ""}`}>
                <div className="rc-record-head">
                  <div className="rc-id-strip">
                    <span className="rc-id-pill">{p.isChefCreatorPlan ? `Chef License #${p.id}` : `Member #${p.id}`}</span>
                    <span className={`rc-badge ${isActive ? "veg" : "nonveg"}`}>
                      {isActive ? "Active" : "Expired"}
                    </span>
                  </div>
                  <h4 className="rc-record-title" style={{ margin: "4px 0 2px" }}>{p.buyerName}</h4>
                  <div className="rc-record-sub">{p.buyerEmail}</div>
                </div>

                <div style={{ margin: "10px 0" }}>
                  <span className="rc-badge" style={{ background: "rgba(234, 88, 12, 0.18)", color: "#ea580c", borderColor: "rgba(234, 88, 12, 0.4)", fontWeight: 700 }}>
                    {p.planBadge || (p.isChefCreatorPlan ? "👑 Chef Exclusive Membership (₹49)" : "👑 Chef Membership (₹49)")}
                  </span>
                </div>

                <div className="rc-card-metrics">
                  <div className="rc-metric-cell">
                    <span>Amount Paid</span>
                    <strong>{formatRupee(p.amountPaid)}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Platform Cut</span>
                    <strong style={{ color: "#10b981" }}>{formatRupee(p.companyShare)}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Chef Royalty</span>
                    <strong style={{ color: "#f59e0b" }}>{p.isChefCreatorPlan ? "80% Active" : formatRupee(p.creatorShare)}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Payment Mode</span>
                    <strong>{p.paymentMethod || "UPI"}</strong>
                  </div>
                </div>

                <div className="rc-timeline-box" style={{ padding: "10px 12px", borderRadius: 8, margin: "12px 0", fontSize: "0.82rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span className="rc-muted">Chef Channel:</span>
                    <strong style={{ color: "#ea580c" }}>{p.targetChefNames || "All Chefs"}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span className="rc-muted">Joined On:</span>
                    <strong>{formatDateTime(p.purchasedAt)}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className="rc-muted">Expires On:</span>
                    <strong style={{ color: isActive ? "#f59e0b" : "var(--rc-muted)" }}>{formatDateTime(p.expiresAt)}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, paddingTop: 6, borderTop: "1px dashed var(--border)" }}>
                    <span className="rc-muted">Ref:</span>
                    <span className="rc-code-pill">{p.paymentRef || "DEMO"}</span>
                  </div>
                </div>

                <div className="rc-record-foot">
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    style={{ width: "100%" }}
                    onClick={() => onOpenUserById && onOpenUserById(p.buyerUserId)}
                  >
                    Inspect User Profile →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
