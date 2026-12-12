import { useMemo, useState } from "react";
import { formatDate, resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";

export default function HealthyRequestsView({
  recipes = [],
  onOpenRecipe,
  onDecision,
}) {
  const [activeTab, setActiveTab] = useState("pending"); // pending | approved | rejected | all
  const [query, setQuery] = useState("");
  const [vegFilter, setVegFilter] = useState("all");
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Group recipes by HealthyStatus
  const { pending, approved, rejected, optedOut, allHealthy } = useMemo(() => {
    const pend = [];
    const appr = [];
    const rej = [];
    const opt = [];
    const all = [];

    (recipes || []).forEach((r) => {
      const status = String(r.healthyStatus || (r.isHealthy ? "Approved" : "None")).toLowerCase();
      if (status === "pending" || (!r.isHealthy && r.requestHealthy)) {
        pend.push(r);
        all.push(r);
      } else if (status === "approved" || r.isHealthy) {
        appr.push(r);
        all.push(r);
      } else if (status === "rejected") {
        rej.push(r);
        all.push(r);
      } else if (status === "optedout" || status === "withdrawn") {
        opt.push(r);
        all.push(r);
      }
    });

    return { pending: pend, approved: appr, rejected: rej, optedOut: opt, allHealthy: all };
  }, [recipes]);

  const displayedList = useMemo(() => {
    let base =
      activeTab === "pending"
        ? pending
        : activeTab === "approved"
        ? approved
        : activeTab === "rejected"
        ? rejected
        : activeTab === "optedout"
        ? optedOut
        : allHealthy;

    const q = query.trim().toLowerCase();
    return base.filter((r) => {
      if (vegFilter === "veg" && String(r.type).toLowerCase() !== "veg") return false;
      if (vegFilter === "nonveg" && String(r.type).toLowerCase() === "veg") return false;
      if (!q) return true;
      const hay = `${r.id} ${r.slug || ""} ${r.name} ${r.category} ${r.userName || ""} ${r.chef || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeTab, pending, approved, rejected, optedOut, allHealthy, query, vegFilter]);

  const handleApprove = async (r) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      await onDecision(r.id, "Approved", "Meets healthy nutrition standards");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmReject = async (r) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const reason = rejectReason.trim() || "High calorie/fat ratio for healthy certification. Adjust ingredients and re-apply.";
      await onDecision(r.id, "Rejected", reason);
      setRejectingId(null);
      setRejectReason("");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 24 }}>🥗</span>
            <div>
              <h2 className="rc-section-title">Healthy Recipe Requests &amp; Certification Hub</h2>
              <p className="rc-section-sub">
                Review chef requests for the public 🌱 Healthy Choice certification badge. Approved dishes automatically publish to the public Healthy Recipes section.
              </p>
            </div>
          </div>
        </div>

        <div className="rc-toolbar-right">
          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search recipe, chef, category..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="rc-pills">
            <button
              type="button"
              className={`rc-pill ${vegFilter === "all" ? "active" : ""}`}
              onClick={() => setVegFilter("all")}
            >
              All Diet
            </button>
            <button
              type="button"
              className={`rc-pill ${vegFilter === "veg" ? "active veg" : ""}`}
              onClick={() => setVegFilter("veg")}
            >
              Veg
            </button>
            <button
              type="button"
              className={`rc-pill ${vegFilter === "nonveg" ? "active nonveg" : ""}`}
              onClick={() => setVegFilter("nonveg")}
            >
              Non-Veg
            </button>
          </div>
        </div>
      </div>

      {/* Primary Status Tabs with high-contrast notification badges */}
      <div className="rc-pills" style={{ marginBottom: 20, gap: 10 }}>
        <button
          type="button"
          className={`rc-pill ${activeTab === "pending" ? "active" : ""}`}
          onClick={() => setActiveTab("pending")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px" }}
        >
          <span>⏳ Under Review</span>
          <span
            className="rc-nav-badge"
            style={{
              background: pending.length > 0 ? "linear-gradient(135deg, #f59e0b, #d97706)" : "rgba(255,255,255,0.1)",
              color: "#fff",
              border: "none",
              padding: "2px 8px",
              fontSize: 11,
              fontWeight: 800,
              boxShadow: pending.length > 0 ? "0 0 8px rgba(245, 158, 11, 0.5)" : "none"
            }}
          >
            {pending.length}
          </span>
        </button>

        <button
          type="button"
          className={`rc-pill ${activeTab === "approved" ? "active" : ""}`}
          onClick={() => setActiveTab("approved")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px" }}
        >
          <span>🌱 Certified Healthy (Live)</span>
          <span
            className="rc-nav-badge"
            style={{
              background: "linear-gradient(135deg, #10b981, #059669)",
              color: "#fff",
              border: "none",
              padding: "2px 8px",
              fontSize: 11,
              fontWeight: 800
            }}
          >
            {approved.length}
          </span>
        </button>

        <button
          type="button"
          className={`rc-pill ${activeTab === "rejected" ? "active" : ""}`}
          onClick={() => setActiveTab("rejected")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px" }}
        >
          <span>❌ Rejected / Revision</span>
          <span
            className="rc-nav-badge"
            style={{
              background: "rgba(239, 68, 68, 0.2)",
              color: "#f87171",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              padding: "2px 8px",
              fontSize: 11,
              fontWeight: 700
            }}
          >
            {rejected.length}
          </span>
        </button>

        <button
          type="button"
          className={`rc-pill ${activeTab === "optedout" ? "active" : ""}`}
          onClick={() => setActiveTab("optedout")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px" }}
        >
          <span>⏸️ Opted Out by Chef</span>
          <span
            className="rc-nav-badge"
            style={{
              background: "rgba(148, 163, 184, 0.2)",
              color: "#94a3b8",
              border: "1px solid rgba(148, 163, 184, 0.4)",
              padding: "2px 8px",
              fontSize: 11,
              fontWeight: 700
            }}
          >
            {optedOut.length}
          </span>
        </button>

        <button
          type="button"
          className={`rc-pill ${activeTab === "all" ? "active" : ""}`}
          onClick={() => setActiveTab("all")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px" }}
        >
          <span>All Submissions</span>
          <span
            className="rc-nav-badge"
            style={{
              background: "var(--bg-elev-2)",
              color: "var(--text-muted)",
              border: "1px solid var(--border)",
              padding: "2px 8px",
              fontSize: 11
            }}
          >
            {allHealthy.length}
          </span>
        </button>
      </div>

      {/* Review Queue Cards */}
      {displayedList.length === 0 ? (
        <div className="rc-empty-card" style={{ textAlign: "center", padding: "48px 24px", background: "var(--bg-elev)", borderRadius: 12, border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 42, marginBottom: 12 }}>
            {activeTab === "pending" ? "🎉" : activeTab === "approved" ? "🌱" : activeTab === "optedout" ? "⏸️" : "📋"}
          </div>
          <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: 6 }}>
            {activeTab === "pending"
              ? "All Healthy Requests Reviewed!"
              : activeTab === "approved"
              ? "No Certified Healthy Recipes Found"
              : activeTab === "optedout"
              ? "No Opted Out Recipes"
              : "No Recipe Records in This View"}
          </h3>
          <p className="rc-muted-xs" style={{ maxWidth: 440, margin: "0 auto" }}>
            {activeTab === "pending"
              ? "No pending healthy certification requests from chefs. When a chef tags a recipe as Healthy Choice, it will appear here for your review."
              : activeTab === "optedout"
              ? "When a chef updates an approved recipe and turns off Healthy Choice, it will appear here for historical tracking."
              : "Recipes approved by admin will appear here and on the public website's Healthy section."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {displayedList.map((r) => {
            const status = String(r.healthyStatus || (r.isHealthy ? "Approved" : "None")).toLowerCase();
            const isVeg = String(r.type).toLowerCase() === "veg";
            const isRejecting = rejectingId === r.id;

            return (
              <div
                key={r.id}
                className="rc-panel"
                style={{
                  display: "grid",
                  gridTemplateColumns: "140px 1fr auto",
                  gap: 20,
                  alignItems: "center",
                  padding: 18,
                  borderRadius: 12,
                  border: status === "pending" ? "1px solid rgba(245, 158, 11, 0.4)" : "1px solid var(--border)",
                  background: status === "pending" ? "rgba(245, 158, 11, 0.04)" : "var(--bg-elev)"
                }}
              >
                {/* Photo Thumbnail */}
                <div
                  style={{
                    position: "relative",
                    width: 140,
                    height: 105,
                    borderRadius: 8,
                    overflow: "hidden",
                    cursor: "pointer",
                    background: "var(--bg-elev-2)"
                  }}
                  onClick={() => onOpenRecipe(r)}
                  title="Click to view recipe details"
                >
                  <img
                    src={resolveImg(r.imageUrl)}
                    alt={r.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&auto=format&fit=crop&q=80";
                    }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      top: 6,
                      left: 6,
                      padding: "2px 6px",
                      borderRadius: 4,
                      fontSize: 10,
                      fontWeight: 700,
                      background: isVeg ? "#16a34a" : "#dc2626",
                      color: "#fff"
                    }}
                  >
                    {isVeg ? "VEG" : "NON-VEG"}
                  </span>
                </div>

                {/* Content & Nutrition Profiler */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                    <h3
                      style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, cursor: "pointer" }}
                      onClick={() => onOpenRecipe(r)}
                    >
                      {r.name}
                    </h3>
                    <span className="rc-badge" style={{ textTransform: "capitalize" }}>
                      {r.category || "General"}
                    </span>
                    <span className="rc-badge accent">{r.section || "Main Course"}</span>

                    {status === "pending" ? (
                      <span
                        className="rc-badge"
                        style={{
                          background: "rgba(245, 158, 11, 0.15)",
                          color: "#f59e0b",
                          border: "1px solid rgba(245, 158, 11, 0.3)",
                          fontWeight: 700
                        }}
                      >
                        ⏳ Under Review
                      </span>
                    ) : status === "approved" ? (
                      <span
                        className="rc-badge"
                        style={{
                          background: "rgba(16, 185, 129, 0.15)",
                          color: "#10b981",
                          border: "1px solid rgba(16, 185, 129, 0.3)",
                          fontWeight: 700
                        }}
                      >
                        ✅ Certified Healthy (Live)
                      </span>
                    ) : status === "optedout" || status === "withdrawn" ? (
                      <span
                        className="rc-badge"
                        style={{
                          background: "rgba(148, 163, 184, 0.15)",
                          color: "#94a3b8",
                          border: "1px solid rgba(148, 163, 184, 0.3)",
                          fontWeight: 700
                        }}
                      >
                        ⏸️ Opted Out by Chef
                      </span>
                    ) : (
                      <span
                        className="rc-badge"
                        style={{
                          background: "rgba(239, 68, 68, 0.15)",
                          color: "#ef4444",
                          border: "1px solid rgba(239, 68, 68, 0.3)",
                          fontWeight: 700
                        }}
                      >
                        ❌ Rejected
                      </span>
                    )}
                  </div>

                  <p className="rc-muted-xs" style={{ marginBottom: 10 }}>
                    Chef: <strong>{r.userName || r.chef || "Home Cook"}</strong> • ID: #{r.id} • Submitted: {formatDate(r.createdAt)}
                    {r.healthyReviewedAt ? ` • Reviewed: ${formatDate(r.healthyReviewedAt)}` : ""}
                  </p>

                  {/* 4 Nutritional Macro Boxes */}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                    <div style={{ padding: "4px 10px", borderRadius: 6, background: "var(--bg-elev-2)", border: "1px solid var(--border)", textAlign: "center", minWidth: 70 }}>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", display: "block" }}>Calories</span>
                      <strong style={{ fontSize: 13, color: "#f97316" }}>{r.calories || 0} <small>kcal</small></strong>
                    </div>
                    <div style={{ padding: "4px 10px", borderRadius: 6, background: "var(--bg-elev-2)", border: "1px solid var(--border)", textAlign: "center", minWidth: 70 }}>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", display: "block" }}>Protein</span>
                      <strong style={{ fontSize: 13, color: "#10b981" }}>{r.protein || 0}g</strong>
                    </div>
                    <div style={{ padding: "4px 10px", borderRadius: 6, background: "var(--bg-elev-2)", border: "1px solid var(--border)", textAlign: "center", minWidth: 70 }}>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", display: "block" }}>Fat</span>
                      <strong style={{ fontSize: 13, color: "#eab308" }}>{r.fat || 0}g</strong>
                    </div>
                    <div style={{ padding: "4px 10px", borderRadius: 6, background: "var(--bg-elev-2)", border: "1px solid var(--border)", textAlign: "center", minWidth: 70 }}>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", display: "block" }}>Carbs</span>
                      <strong style={{ fontSize: 13, color: "#38bdf8" }}>{r.carbs || 0}g</strong>
                    </div>
                  </div>

                  {r.healthyReviewNote && (
                    <div style={{ fontSize: 12, color: status === "rejected" ? "#f87171" : (status === "optedout" || status === "withdrawn") ? "#94a3b8" : "#10b981", marginTop: 4 }}>
                      <strong>Review Note:</strong> {r.healthyReviewNote}
                    </div>
                  )}

                  {/* Inline Rejection Reason Prompt */}
                  {isRejecting && (
                    <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239, 68, 68, 0.3)" }}>
                      <label style={{ fontSize: 12, fontWeight: 700, color: "#f87171", display: "block", marginBottom: 6 }}>
                        Reason for Rejection (Shown to Chef):
                      </label>
                      <input
                        type="text"
                        className="rc-input"
                        placeholder="e.g. Excessive fat/oil content. Reduce butter and re-apply."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        style={{ marginBottom: 8 }}
                      />
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="rc-btn rc-btn-sm"
                          style={{ background: "#dc2626", color: "#fff" }}
                          disabled={actionLoading}
                          onClick={() => handleConfirmReject(r)}
                        >
                          Confirm Rejection
                        </button>
                        <button
                          type="button"
                          className="rc-btn rc-btn-ghost rc-btn-sm"
                          onClick={() => setRejectingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Side Action Buttons */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 160 }}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenRecipe(r)}
                  >
                    <NavIcon name="recipes" size={14} />
                    <span>Inspect Recipe</span>
                  </button>

                  {status !== "approved" && (
                    <button
                      type="button"
                      className="rc-btn rc-btn-sm"
                      style={{
                        background: "linear-gradient(135deg, #10b981, #059669)",
                        color: "#fff",
                        border: "none",
                        fontWeight: 700,
                        boxShadow: "0 2px 8px rgba(16, 185, 129, 0.35)"
                      }}
                      disabled={actionLoading}
                      onClick={() => handleApprove(r)}
                    >
                      <NavIcon name="healthy" size={14} />
                      <span>{status === "pending" ? "✅ Approve Healthy" : "Re-Approve"}</span>
                    </button>
                  )}

                  {status !== "rejected" && status !== "optedout" && status !== "withdrawn" && !isRejecting && (
                    <button
                      type="button"
                      className="rc-btn rc-btn-ghost rc-btn-sm"
                      style={{ color: "#f87171", border: "1px solid rgba(239, 68, 68, 0.3)" }}
                      disabled={actionLoading}
                      onClick={() => {
                        setRejectingId(r.id);
                        setRejectReason("");
                      }}
                    >
                      <span>❌ Reject Request</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
