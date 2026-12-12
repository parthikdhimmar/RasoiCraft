import { useMemo, useState } from "react";
import { formatDate, resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";
import SelectDropdown from "../SelectDropdown";

export default function UsersView({ users = [], onOpenUser, onRequestDelete }) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // 'all' | 'chefs' | 'users'
  const [sortBy, setSortBy] = useState("newest"); // 'newest' | 'recipes' | 'subscribers' | 'views' | 'name'

  // Metric aggregates
  const chefs = useMemo(() => (users || []).filter((u) => (u.recipesCount || 0) > 0), [users]);
  const regularUsers = useMemo(() => (users || []).filter((u) => (u.recipesCount || 0) === 0), [users]);
  const totalRecipes = useMemo(() => (users || []).reduce((sum, u) => sum + (u.recipesCount || 0), 0), [users]);
  const totalSubscribers = useMemo(() => (users || []).reduce((sum, u) => sum + (u.subscribersCount || 0), 0), [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = users || [];

    // 1. Role Filter
    if (roleFilter === "chefs") {
      list = list.filter((u) => (u.recipesCount || 0) > 0);
    } else if (roleFilter === "users") {
      list = list.filter((u) => (u.recipesCount || 0) === 0);
    }

    // 2. Search Query
    if (q) {
      list = list.filter((u) =>
        `${u.id} ${u.name || ""} ${u.email || ""} ${u.city || ""} ${u.phone || ""}`.toLowerCase().includes(q)
      );
    }

    // 3. Sorting
    return [...list].sort((a, b) => {
      if (sortBy === "recipes") return (b.recipesCount || 0) - (a.recipesCount || 0);
      if (sortBy === "subscribers") return (b.subscribersCount || 0) - (a.subscribersCount || 0);
      if (sortBy === "views") return (b.viewsCount || 0) - (a.viewsCount || 0);
      if (sortBy === "name") return (a.name || "").localeCompare(b.name || "");
      // Default: Newest (id desc)
      return (b.id || 0) - (a.id || 0);
    });
  }, [users, roleFilter, query, sortBy]);

  return (
    <section className="rc-section">
      {/* Page Title & Main Header */}
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Users &amp; Chef Channels ({filtered.length})</h2>
          <p className="rc-section-sub">
            Filter, inspect and manage verified chef creators and community food lovers registered in RasoiCraft.
          </p>
        </div>

        <div className="rc-toolbar-right">
          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search user id, name, email, city..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="rc-kpi-grid" style={{ marginBottom: 20 }}>
        <div className="rc-kpi-card tone-blue">
          <span>Total Accounts</span>
          <strong>{users.length}</strong>
          <small>Registered users in system</small>
        </div>
        <div className="rc-kpi-card tone-orange">
          <span>Master Chefs</span>
          <strong>{chefs.length}</strong>
          <small>Creators with published dishes</small>
        </div>
        <div className="rc-kpi-card tone-emerald">
          <span>Food Lovers / Users</span>
          <strong>{regularUsers.length}</strong>
          <small>Readers &amp; subscribers</small>
        </div>
        <div className="rc-kpi-card tone-amber">
          <span>Catalog Recipes</span>
          <strong>{totalRecipes}</strong>
          <small>{totalSubscribers} total chef subscriptions</small>
        </div>
      </div>

      {/* Interactive Filter Toolbar (Chefs vs Users & Sort) */}
      <div
        className="rc-panel"
        style={{
          padding: "14px 18px",
          marginBottom: 20,
          background: "var(--bg-elev-1)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        {/* Left: Role Filter Pills */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--text-muted)",
              marginRight: 4,
            }}
          >
            Filter:
          </span>

          <button
            type="button"
            className={`rc-btn rc-btn-sm ${roleFilter === "all" ? "rc-btn-primary" : "rc-btn-ghost"}`}
            onClick={() => setRoleFilter("all")}
          >
            All Accounts ({users.length})
          </button>

          <button
            type="button"
            className={`rc-btn rc-btn-sm ${roleFilter === "chefs" ? "rc-btn-primary" : "rc-btn-ghost"}`}
            onClick={() => setRoleFilter("chefs")}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span>👨‍🍳 Chefs ({chefs.length})</span>
          </button>

          <button
            type="button"
            className={`rc-btn rc-btn-sm ${roleFilter === "users" ? "rc-btn-primary" : "rc-btn-ghost"}`}
            onClick={() => setRoleFilter("users")}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span>👤 Regular Users ({regularUsers.length})</span>
          </button>

          {roleFilter !== "all" && (
            <button
              type="button"
              className="rc-btn rc-btn-ghost rc-btn-sm"
              onClick={() => setRoleFilter("all")}
              style={{ color: "var(--accent)", fontWeight: 700 }}
            >
              ✕ Clear Filter
            </button>
          )}
        </div>

        {/* Right: Sort Dropdown */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>Sort By:</span>
          <SelectDropdown
            value={sortBy}
            onChange={setSortBy}
            minWidth={170}
            options={[
              { value: "newest", label: "Newest Joined" },
              { value: "recipes", label: "Most Recipes" },
              { value: "subscribers", label: "Most Subscribers" },
              { value: "views", label: "Most Total Views" },
              { value: "name", label: "Name (A-Z)" },
            ]}
          />
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rc-card rc-empty">
          {roleFilter !== "all"
            ? `No records found under "${roleFilter === "chefs" ? "Chefs" : "Regular Users"}".`
            : "No user records match your search filter."}
        </div>
      ) : (
        <div className="rc-record-grid">
          {filtered.map((u) => {
            const isChef = (u.recipesCount || 0) > 0;
            return (
              <article
                key={u.id}
                className="rc-record-card rc-clickable-card"
                onClick={() => onOpenUser?.(u)}
                style={{
                  border: isChef
                    ? "1.5px solid rgba(234, 88, 12, 0.35)"
                    : "1px solid var(--border)",
                }}
              >
                <div className="rc-record-media-row">
                  {u.profileImageUrl ? (
                    <img src={resolveImg(u.profileImageUrl)} alt={u.name} className="rc-avatar-lg" />
                  ) : (
                    <div
                      className="rc-avatar-lg rc-avatar-fallback"
                      style={{
                        background: isChef
                          ? "linear-gradient(135deg, #f97316 0%, #ea580c 100%)"
                          : undefined,
                        color: "#fff",
                      }}
                    >
                      {(u.name || "U").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="rc-record-main">
                    <div className="rc-id-strip" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="rc-id-pill">id: {u.id}</span>
                      {u.city ? <span className="rc-slug-pill">{u.city}</span> : null}
                      {isChef ? (
                        <span
                          className="rc-badge"
                          style={{
                            background: "rgba(234, 88, 12, 0.16)",
                            color: "#ea580c",
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: 6,
                          }}
                        >
                          👨‍🍳 Chef Channel
                        </span>
                      ) : (
                        <span
                          className="rc-badge"
                          style={{
                            background: "rgba(59, 130, 246, 0.12)",
                            color: "#3b82f6",
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 6,
                          }}
                        >
                          👤 Food Lover
                        </span>
                      )}
                    </div>
                    <h3 className="rc-record-title">{u.name}</h3>
                    <div className="rc-record-sub">{u.email}</div>
                    {u.phone ? <div className="rc-muted">{u.phone}</div> : null}
                  </div>
                </div>

                <div className="rc-card-metrics">
                  <div className="rc-metric-cell">
                    <span>Recipes</span>
                    <strong>{u.recipesCount ?? 0}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Subscribers</span>
                    <strong>{u.subscribersCount ?? 0}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Total Views</span>
                    <strong>{u.viewsCount ?? 0}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Favourites</span>
                    <strong>{u.favouritesCount ?? 0}</strong>
                  </div>
                </div>

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <span className="rc-muted">Joined {formatDate(u.createdAt)}</span>
                  <div className="rc-btn-row">
                    <button
                      type="button"
                      className="rc-btn rc-btn-ghost rc-btn-sm"
                      onClick={() => onOpenUser?.(u)}
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                      onClick={() => onRequestDelete?.(u)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
