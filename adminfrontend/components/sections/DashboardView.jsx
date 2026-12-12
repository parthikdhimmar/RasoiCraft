import { useMemo } from "react";
import { formatDateTime, formatRupee, resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";

export default function DashboardView({
  stats,
  monetizationData,
  subscribersData = null,
  adsList = [],
  onNavigate,
  onOpenRecipeById,
  onOpenUserById,
  onOpenContact,
}) {
  if (!stats) {
    return (
      <div className="rc-loading-box">
        <div className="rc-spinner" />
        <p>Loading dashboard metrics...</p>
      </div>
    );
  }

  const summary = monetizationData?.companySummary || {};

  // Financial calculations
  const grossInflow = Number(summary.companyGrossInflow ?? (Number(summary.grossPassRevenue || 0) + Number(summary.adsRevenue || 0)));
  const netProfit = Math.max(0, Number(summary.netCompanyProfit || 0));
  const chefLiability = Number(summary.totalChefEarningsLiability || 0);
  const paidOut = Number(summary.totalPaidOut || 0);
  const pendingPayouts = Number(summary.totalPendingPayouts || 0);
  const adsRevenue = Number(summary.adsRevenue || 0);
  const companyPassShare = Number(summary.companyPassShare || 0);

  // Revenue Stream breakdown for SVG Donut / Bar
  const revenueStreams = useMemo(() => {
    return [
      { label: "Channel Memberships (20% Platform)", amount: companyPassShare, pct: 100, color: "#10b981" },
    ];
  }, [companyPassShare]);

  const kpis = [
    { key: "chef_memberships", icon: "chef_memberships", label: "Membership Passes", value: stats?.activeUserPassesCount ?? (stats?.activePassesCount ?? 0), tone: "amber", desc: "Active creator licenses & user passes" },
    { key: "user_subscriptions", icon: "user_subscriptions", label: "Chef Subscribers", value: (typeof subscribersData !== "undefined" && subscribersData ? subscribersData.totalSubscriptions : null) ?? (stats?.subscribersCount ?? 0), tone: "blue", desc: "Channel followers & subscribers" },
    { key: "payouts", icon: "payouts", label: "Pending Payouts", value: stats.pendingWithdrawalsCount ?? 0, tone: stats.pendingWithdrawalsCount > 0 ? "rose" : "emerald", desc: "Chef withdrawal requests" },
    { key: "recipes", icon: "recipes", label: "Total Recipes", value: stats.recipesCount ?? 0, tone: "orange", desc: "Catalog dishes" },
    { key: "users", icon: "users", label: "Users & Chefs", value: stats.usersCount ?? 0, tone: "blue", desc: "Registered accounts" },
    { key: "views", icon: "views", label: "Recipe Views", value: stats.viewsCount ?? 0, tone: "cyan", desc: "Unique recipe opens" },
    { key: "subscribers", icon: "subscribers", label: "Subscriptions", value: stats.subscribersCount ?? 0, tone: "purple", desc: "Channel follows" },
    { key: "trending", icon: "trending", label: "Trending", value: stats.trendingCount ?? 0, tone: "amber", desc: "Home featured" },
    {
      key: "contact",
      icon: "contact",
      label: "Contact Inbox",
      value: stats.contactCount ?? 0,
      badge: stats.unreadContactCount > 0 ? `${stats.unreadContactCount} unread` : null,
      tone: "teal",
      desc: "User inquiries",
    },
  ];

  return (
    <section className="rc-section">
      {/* Executive Financial Hero Banner */}
      <div className="rc-panel rc-finance-hero" style={{ marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span className="rc-badge" style={{ background: "rgba(16,185,129,0.18)", color: "#10b981", borderColor: "rgba(16,185,129,0.4)" }}>
                ● Live Financial Telemetry
              </span>
              <span className="rc-muted-xs">ASP.NET Core 8 &bull; Real-time Ledger</span>
            </div>
            <h2 style={{ fontSize: "1.45rem", fontWeight: 800, margin: "2px 0 6px" }}>
              Company Earnings &amp; Payout Dashboard
            </h2>
            <p className="rc-card-sub" style={{ margin: 0 }}>
              Live distribution of Channel Membership Royalties (20% Platform, 80% Chef), Verified Views, and Follower Rewards.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="rc-btn rc-btn-primary rc-btn-sm" onClick={() => onNavigate("monetization")}>
              Full Financial Sheet &rarr;
            </button>
            <button type="button" className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => onNavigate("payouts")}>
              Process Payouts ({pendingPayouts}) &rarr;
            </button>
          </div>
        </div>

        {/* 4 Core Financial Metrics */}
        <div className="rc-kpi-grid" style={{ marginTop: 18 }}>
          <div className="rc-kpi-card tone-emerald">
            <div className="rc-kpi-top">
              <span className="rc-kpi-icon">₹</span>
              <span className="rc-badge veg">Net Retained</span>
            </div>
            <div className="rc-kpi-value">{formatRupee(netProfit)}</div>
            <div className="rc-kpi-label">Company Net Profit</div>
            <div className="rc-kpi-sub">Total company retained earnings</div>
          </div>

          <div className="rc-kpi-card tone-orange">
            <div className="rc-kpi-top">
              <span className="rc-kpi-icon">↑</span>
              <span className="rc-badge accent">Gross Inflow</span>
            </div>
            <div className="rc-kpi-value">{formatRupee(grossInflow)}</div>
            <div className="rc-kpi-label">Total Platform Inflow</div>
            <div className="rc-kpi-sub">Active Channel Memberships</div>
          </div>

          <div className="rc-kpi-card tone-amber">
            <div className="rc-kpi-top">
              <span className="rc-kpi-icon">👥</span>
              <span className="rc-badge" style={{ color: "#d97706", borderColor: "rgba(217,119,6,0.35)", background: "rgba(217,119,6,0.12)" }}>Chef Share</span>
            </div>
            <div className="rc-kpi-value">{formatRupee(chefLiability)}</div>
            <div className="rc-kpi-label">Chef Royalty Liability</div>
            <div className="rc-kpi-sub">80% Channel Royalties + View/Sub bonuses</div>
          </div>

          <div className="rc-kpi-card tone-blue">
            <div className="rc-kpi-top">
              <span className="rc-kpi-icon">💳</span>
              <span className={`rc-badge ${pendingPayouts > 0 ? "nonveg" : "neutral"}`}>
                {pendingPayouts > 0 ? `${pendingPayouts} Pending` : "All Clear"}
              </span>
            </div>
            <div className="rc-kpi-value">{formatRupee(paidOut)}</div>
            <div className="rc-kpi-label">Total Paid Out</div>
            <div className="rc-kpi-sub">Pending: {formatRupee(summary.totalPendingPayouts || 0)}</div>
          </div>
        </div>
      </div>

      {/* Interactive Visual Charts Grid */}
      <div className="rc-dashboard-grid" style={{ marginBottom: 22 }}>
        {/* Chart 1: Revenue Stream Distribution */}
        <div className="rc-card">
          <div className="rc-card-head">
            <div>
              <h3>Company Revenue Streams</h3>
              <p className="rc-card-sub">Distribution of company inflow sources</p>
            </div>
            <button type="button" className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => onNavigate("monetization")}>
              Details &rarr;
            </button>
          </div>

          <div style={{ padding: "10px 0" }}>
            {/* Visual SVG Progress Segment Bar */}
            <div style={{ height: 18, width: "100%", borderRadius: 9, display: "flex", overflow: "hidden", background: "var(--bg-elev-2)", margin: "14px 0" }}>
              {revenueStreams.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    width: `${Math.max(item.pct, item.amount > 0 ? 15 : 0)}%`,
                    backgroundColor: item.color,
                    transition: "width 0.4s ease",
                  }}
                  title={`${item.label}: ${formatRupee(item.amount)} (${item.pct}%)`}
                />
              ))}
            </div>

            {/* Legend / Breakdown List */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14 }}>
              {revenueStreams.map((item, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.88rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: item.color, display: "inline-block" }} />
                    <span style={{ color: "var(--rc-text)", fontWeight: 500 }}>{item.label}</span>
                  </div>
                  <div>
                    <strong style={{ color: item.color }}>{formatRupee(item.amount)}</strong>
                    <span className="rc-muted-xs" style={{ marginLeft: 6 }}>({item.pct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 2: Financial Flow Comparison Bar */}
        <div className="rc-card">
          <div className="rc-card-head">
            <div>
              <h3>Inflow vs Outflow Financial Ratio</h3>
              <p className="rc-card-sub">Comparison of Gross Inflow, Chef Royalties &amp; Net Profit</p>
            </div>
          </div>

          <div style={{ padding: "10px 0" }}>
            {/* SVG Comparison Columns */}
            <div style={{ display: "flex", justifyContent: "space-around", alignItems: "flex-end", height: 140, padding: "10px 0 20px", borderBottom: "1px dashed var(--border)" }}>
              {[
                { label: "Gross Inflow", amount: grossInflow, color: "#ea580c" },
                { label: "Chef Liability", amount: chefLiability, color: "#f59e0b" },
                { label: "Net Profit", amount: netProfit, color: "#10b981" },
                { label: "Paid Out", amount: paidOut, color: "#3b82f6" },
              ].map((bar, idx) => {
                const max = Math.max(grossInflow, chefLiability, netProfit, paidOut, 1);
                const heightPct = Math.max(15, Math.min(100, Math.round((bar.amount / max) * 100)));
                return (
                  <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "22%" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: bar.color, marginBottom: 6 }}>
                      {formatRupee(bar.amount)}
                    </span>
                    <div
                      style={{
                        width: "100%",
                        maxWidth: 42,
                        height: `${heightPct}%`,
                        backgroundColor: bar.color,
                        borderRadius: "6px 6px 0 0",
                        opacity: 0.88,
                        transition: "height 0.3s ease",
                      }}
                    />
                    <span className="rc-muted-xs" style={{ marginTop: 8, textAlign: "center", whiteSpace: "nowrap" }}>
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: "0.82rem" }}>
              <span className="rc-muted">Target Margin: &gt; 40%</span>
              <span style={{ color: "#10b981", fontWeight: 700 }}>
                Actual Margin: {grossInflow > 0 ? `${Math.round((netProfit / grossInflow) * 100)}%` : "100%"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation KPI Grid */}
      <div className="rc-kpi-grid">
        {kpis.map((card) => (
          <button
            key={card.key}
            type="button"
            className={`rc-kpi-card tone-${card.tone}`}
            onClick={() => onNavigate(card.key)}
          >
            <div className="rc-kpi-top">
              <span className="rc-kpi-icon">
                <NavIcon name={card.icon} size={19} />
              </span>
              {card.badge ? <span className="rc-badge accent">{card.badge}</span> : null}
            </div>
            <div className="rc-kpi-value">{card.value}</div>
            <div className="rc-kpi-label">{card.label}</div>
            <div className="rc-kpi-sub">{card.desc} &rarr;</div>
          </button>
        ))}
      </div>

      {/* Top Viewed Recipes & Top Chefs */}
      <div className="rc-dashboard-grid" style={{ marginTop: 22 }}>
        <div className="rc-card">
          <div className="rc-card-head">
            <div>
              <h3>Top Viewed Recipes</h3>
              <p className="rc-card-sub">Click any recipe card to inspect full record details</p>
            </div>
            <button type="button" className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => onNavigate("views")}>
              All Views &rarr;
            </button>
          </div>

          {Array.isArray(stats.topViewedRecipes) && stats.topViewedRecipes.length > 0 ? (
            <div className="rc-mini-list">
              {stats.topViewedRecipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="rc-mini-item"
                  onClick={() => onOpenRecipeById(r.id)}
                >
                  {r.imageUrl ? (
                    <img src={resolveImg(r.imageUrl)} alt={r.name} className="rc-thumb-md" />
                  ) : (
                    <span className="rc-thumb-fallback-md">
                      <NavIcon name="recipes" size={20} />
                    </span>
                  )}
                  <div className="rc-mini-grow">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">id: {r.id}</span>
                      {r.slug ? <span className="rc-slug-pill">{r.slug}</span> : null}
                    </div>
                    <div className="rc-mini-title">{r.name}</div>
                    <div className="rc-mini-sub">
                      {r.category} &bull; {r.userName || "Chef"}
                    </div>
                  </div>
                  <span className="rc-badge accent">{r.viewsCount} views</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rc-empty">No recipe views recorded yet.</div>
          )}
        </div>

        <div className="rc-card">
          <div className="rc-card-head">
            <div>
              <h3>Top Subscribed Chefs</h3>
              <p className="rc-card-sub">Click a chef card to inspect profile, followers &amp; dishes</p>
            </div>
            <button type="button" className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => onNavigate("subscribers")}>
              All Channels &rarr;
            </button>
          </div>

          {Array.isArray(stats.topSubscribedChefs) && stats.topSubscribedChefs.length > 0 ? (
            <div className="rc-mini-list">
              {stats.topSubscribedChefs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="rc-mini-item"
                  onClick={() => onOpenUserById(c.id)}
                >
                  {c.profileImageUrl ? (
                    <img src={resolveImg(c.profileImageUrl)} alt={c.name} className="rc-avatar-md" />
                  ) : (
                    <span className="rc-avatar-fallback-md">
                      {(c.name || "C").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="rc-mini-grow">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">user id: {c.id}</span>
                      {c.city ? <span className="rc-slug-pill">{c.city}</span> : null}
                    </div>
                    <div className="rc-mini-title">{c.name}</div>
                    <div className="rc-mini-sub">{c.email}</div>
                  </div>
                  <span className="rc-badge accent">{c.subscriberCount} subscribers</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rc-empty">No channel subscriptions yet.</div>
          )}
        </div>
      </div>

      {/* Recent Support Messages */}
      <div className="rc-card" style={{ marginTop: 22 }}>
        <div className="rc-card-head">
          <div>
            <h3>Recent Contact Messages</h3>
            <p className="rc-card-sub">Click a message card to read full details</p>
          </div>
          <button type="button" className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => onNavigate("contact")}>
            Open Inbox &rarr;
          </button>
        </div>

        {Array.isArray(stats.recentContacts) && stats.recentContacts.length > 0 ? (
          <div className="rc-record-grid rc-record-grid-3">
            {stats.recentContacts.map((m) => (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                className={`rc-record-card rc-clickable-card ${!m.isRead ? "rc-card-unread" : ""}`}
                onClick={() => onOpenContact(m)}
                onKeyDown={(e) => e.key === "Enter" && onOpenContact(m)}
              >
                <div className="rc-record-top">
                  <span className="rc-id-pill">id: {m.id}</span>
                  <span className={`rc-badge ${m.isRead ? "neutral" : "accent"}`}>
                    {m.isRead ? "Read" : "Unread"}
                  </span>
                </div>
                <div className="rc-record-title">{m.subject || "Contact Inquiry"}</div>
                <div className="rc-record-sub">
                  {m.name} &bull; {m.email}
                </div>
                <div className="rc-record-foot">
                  <span className="rc-muted">{formatDateTime(m.createdAt)}</span>
                  <span className="rc-inline-link">Read Message &rarr;</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rc-empty">No contact messages yet.</div>
        )}
      </div>
    </section>
  );
}
