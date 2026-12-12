import React, { useMemo, useState } from "react";
import { resolveImg, formatDateTime, formatDate } from "../../lib/api";
import NavIcon from "../NavIcon";
import SelectDropdown from "../SelectDropdown";

export default function EngagementView({
  mode = "favourites",
  favourites = [],
  reviews = [],
  subscribersData = null,
  viewsData = null,
  onOpenRecipeById,
  onOpenUserById,
  onOpenReview,
  onRequestDeleteFavourite,
  onRequestDeleteReview,
  onRequestDeleteSubscription,
  onRequestDeleteViewLog,
  onRequestResetRecipeViews,
}) {
  const [search, setSearch] = useState("");
  const [selectedFavUserId, setSelectedFavUserId] = useState("all");
  const [selectedRevUserId, setSelectedRevUserId] = useState("all");
  const [selectedRevRating, setSelectedRevRating] = useState("all");

  // Subscribers Mode filters
  const [subViewMode, setSubViewMode] = useState("records"); // 'records' | 'channels'
  const [selectedSubChefId, setSelectedSubChefId] = useState("all");
  const [selectedSubscriberId, setSelectedSubscriberId] = useState("all");

  const [viewsTab, setViewsTab] = useState("byRecipe");

  const q = search.trim().toLowerCase();

  /* ==========================================================================
     1. FAVOURITES DATA & AGGREGATES
     ========================================================================== */
  const favUsers = useMemo(() => {
    const map = new Map();
    (favourites || []).forEach((f) => {
      const uid = f.userId ?? "unknown";
      if (!map.has(uid)) {
        map.set(uid, {
          userId: f.userId,
          userName: f.userName || `User #${f.userId}`,
          userEmail: f.userEmail || "",
          userProfileImageUrl: f.userProfileImageUrl || "",
          count: 0,
        });
      }
      map.get(uid).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [favourites]);

  const activeFavUser = useMemo(() => {
    if (selectedFavUserId === "all") return null;
    return favUsers.find((u) => String(u.userId) === String(selectedFavUserId)) || null;
  }, [favUsers, selectedFavUserId]);

  const filteredFavourites = useMemo(() => {
    let list = favourites || [];
    if (selectedFavUserId !== "all") {
      list = list.filter((f) => String(f.userId) === String(selectedFavUserId));
    }
    if (!q) return list;
    return list.filter((f) =>
      `${f.id} ${f.userId} ${f.recipeId} ${f.recipeSlug || ""} ${f.userName || ""} ${f.userEmail || ""} ${f.recipeName || ""} ${f.recipeCategory || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [favourites, selectedFavUserId, q]);

  /* ==========================================================================
     2. REVIEWS DATA & AGGREGATES
     ========================================================================== */
  const reviewUsers = useMemo(() => {
    const map = new Map();
    (reviews || []).forEach((r) => {
      const uid = r.userId ?? "unknown";
      if (!map.has(uid)) {
        map.set(uid, {
          userId: r.userId,
          userName: r.userName || `User #${r.userId}`,
          userEmail: r.userEmail || "",
          count: 0,
        });
      }
      map.get(uid).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [reviews]);

  const activeRevUser = useMemo(() => {
    if (selectedRevUserId === "all") return null;
    return reviewUsers.find((u) => String(u.userId) === String(selectedRevUserId)) || null;
  }, [reviewUsers, selectedRevUserId]);

  const filteredReviews = useMemo(() => {
    let list = reviews || [];
    if (selectedRevUserId !== "all") {
      list = list.filter((r) => String(r.userId) === String(selectedRevUserId));
    }
    if (selectedRevRating !== "all") {
      const targetRating = Number(selectedRevRating);
      list = list.filter((r) => Math.round(Number(r.rating || 0)) === targetRating);
    }
    if (!q) return list;
    return list.filter((r) =>
      `${r.id} ${r.userId} ${r.recipeId} ${r.recipeSlug || ""} ${r.userName || ""} ${r.userEmail || ""} ${r.recipeName || ""} ${r.comment || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [reviews, selectedRevUserId, selectedRevRating, q]);

  /* ==========================================================================
     3. SUBSCRIBERS DATA & AGGREGATES
     ========================================================================== */
  const channels = subscribersData?.channels || [];
  const subscriptions = subscribersData?.subscriptions || [];

  // Top followed chef
  const topChef = useMemo(() => {
    if (channels.length === 0) return null;
    return [...channels].sort((a, b) => (b.subscriberCount || 0) - (a.subscriberCount || 0))[0];
  }, [channels]);

  // Unique list of followers
  const subscriberUsersList = useMemo(() => {
    const map = new Map();
    subscriptions.forEach((s) => {
      if (!map.has(s.subscriberUserId)) {
        map.set(s.subscriberUserId, {
          id: s.subscriberUserId,
          name: s.subscriberName || `User #${s.subscriberUserId}`,
          email: s.subscriberEmail || "",
        });
      }
    });
    return Array.from(map.values());
  }, [subscriptions]);

  const filteredSubscriptions = useMemo(() => {
    let list = subscriptions;
    if (selectedSubChefId !== "all") {
      list = list.filter((s) => String(s.chefUserId) === String(selectedSubChefId));
    }
    if (selectedSubscriberId !== "all") {
      list = list.filter((s) => String(s.subscriberUserId) === String(selectedSubscriberId));
    }
    if (!q) return list;
    return list.filter((s) =>
      `${s.id} ${s.subscriberUserId} ${s.chefUserId} ${s.subscriberName || ""} ${s.subscriberEmail || ""} ${s.chefName || ""} ${s.chefEmail || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [subscriptions, selectedSubChefId, selectedSubscriberId, q]);

  const filteredChannels = useMemo(() => {
    if (!q) return channels;
    return channels.filter((c) =>
      `${c.id} ${c.name || ""} ${c.email || ""} ${c.city || ""}`.toLowerCase().includes(q)
    );
  }, [channels, q]);

  /* ==========================================================================
     4. VIEWS DATA & AGGREGATES
     ========================================================================== */
  const byRecipe = viewsData?.byRecipe || [];
  const recentLogs = viewsData?.recentLogs || [];

  const filteredViewsByRecipe = useMemo(() => {
    if (!q) return byRecipe;
    return byRecipe.filter((v) =>
      `${v.recipeId} ${v.recipeSlug || ""} ${v.recipeName || ""} ${v.chefName || ""} ${v.recipeCategory || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [byRecipe, q]);

  const filteredViewLogs = useMemo(() => {
    if (!q) return recentLogs;
    return recentLogs.filter((l) =>
      `${l.id} ${l.recipeId} ${l.recipeSlug || ""} ${l.viewerUserId || ""} ${l.recipeName || ""} ${l.viewerName || ""} ${l.viewerEmail || ""} ${l.viewerKey || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [recentLogs, q]);

  const renderStars = (rating) => {
    const num = Math.max(0, Math.min(5, Number(rating) || 0));
    return (
      <span className="rc-stars" title={`${num} / 5`}>
        {"★".repeat(num)}
        <span className="rc-stars-empty">{"★".repeat(5 - num)}</span>
      </span>
    );
  };

  /* ==========================================================================
     RENDER MODE: FAVOURITES
     ========================================================================== */
  if (mode === "favourites") {
    return (
      <section className="rc-section">
        <div className="rc-toolbar">
          <div className="rc-toolbar-left">
            <h2 className="rc-section-title">
              {selectedFavUserId === "all"
                ? `Favourite Records (${filteredFavourites.length})`
                : `Favourites by ${activeFavUser?.userName || `User #${selectedFavUserId}`} (${filteredFavourites.length})`}
            </h2>
            <p className="rc-section-sub">
              {selectedFavUserId === "all"
                ? `Showing favourite records across ${favUsers.length} user${favUsers.length === 1 ? "" : "s"}. Filter by user or search below.`
                : `Showing only recipes favourited by ${activeFavUser?.userName} (${activeFavUser?.userEmail || `User #${selectedFavUserId}`}).`}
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
                placeholder="Search fav id, user, recipe slug..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Responsive User Filter Bar (Handles 10+ Users Without Line Wrap Clutter) */}
        <div
          className="rc-panel"
          style={{
            padding: "12px 16px",
            marginBottom: 20,
            background: "var(--bg-elev-1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              overflowX: "auto",
              whiteSpace: "nowrap",
              scrollbarWidth: "thin",
              paddingBottom: 2,
              flex: 1,
              minWidth: 280,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                marginRight: 4,
                flexShrink: 0,
              }}
            >
              Filter by User:
            </span>

            <button
              type="button"
              className={`rc-btn rc-btn-sm ${selectedFavUserId === "all" ? "rc-btn-primary" : "rc-btn-ghost"}`}
              onClick={() => setSelectedFavUserId("all")}
              style={{ flexShrink: 0 }}
            >
              All Users ({favourites.length})
            </button>

            {favUsers.slice(0, 8).map((u) => (
              <button
                key={u.userId}
                type="button"
                className={`rc-btn rc-btn-sm ${selectedFavUserId === String(u.userId) ? "rc-btn-primary" : "rc-btn-ghost"}`}
                onClick={() => setSelectedFavUserId(String(u.userId))}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}
                title={`Show only ${u.userName}'s ${u.count} favourites`}
              >
                <span>👤 {u.userName}</span>
                <span
                  className="rc-badge"
                  style={{
                    padding: "1px 6px",
                    fontSize: 10,
                    fontWeight: 800,
                    background: selectedFavUserId === String(u.userId) ? "rgba(255,255,255,0.25)" : "var(--accent-soft)",
                    color: selectedFavUserId === String(u.userId) ? "#ffffff" : "var(--accent)",
                  }}
                >
                  {u.count}
                </span>
              </button>
            ))}
          </div>

          {/* Jump to Any User Dropdown (for 8+ or 10+ users) */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {favUsers.length > 5 && (
              <SelectDropdown
                value={selectedFavUserId}
                onChange={setSelectedFavUserId}
                minWidth={195}
                options={[
                  { value: "all", label: `Jump to user (${favUsers.length})...` },
                  ...favUsers.map((u) => ({
                    value: String(u.userId),
                    label: `${u.userName} (${u.count} favourites)`,
                  })),
                ]}
              />
            )}

            {selectedFavUserId !== "all" && (
              <button
                type="button"
                className="rc-btn rc-btn-ghost rc-btn-sm"
                onClick={() => setSelectedFavUserId("all")}
                style={{ color: "var(--accent)", fontWeight: 700 }}
              >
                ✕ Clear
              </button>
            )}
          </div>
        </div>

        {filteredFavourites.length === 0 ? (
          <div className="rc-card rc-empty">
            {selectedFavUserId !== "all"
              ? `No favourite records found for ${activeFavUser?.userName || `User #${selectedFavUserId}`}.`
              : "No favourite records match your search filter."}
          </div>
        ) : (
          <div className="rc-record-grid">
            {filteredFavourites.map((fav) => (
              <article key={fav.id || `${fav.userId}-${fav.recipeId}`} className="rc-record-card">
                <div className="rc-record-top">
                  <span className="rc-id-pill">fav id: {fav.id}</span>
                  <span className={`rc-badge ${fav.recipeType === "veg" ? "veg" : "nonveg"}`}>
                    {fav.recipeType === "veg" ? "Veg" : "Non-Veg"}
                  </span>
                </div>

                <button
                  type="button"
                  className="rc-mini-item"
                  onClick={() => onOpenRecipeById?.(fav.recipeId)}
                >
                  {fav.recipeImageUrl ? (
                    <img src={resolveImg(fav.recipeImageUrl)} alt={fav.recipeName} className="rc-thumb-md" />
                  ) : (
                    <span className="rc-thumb-fallback-md">
                      <NavIcon name="recipes" size={18} />
                    </span>
                  )}
                  <div className="rc-mini-grow">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">recipe id: {fav.recipeId}</span>
                      {fav.recipeSlug ? <span className="rc-slug-pill">{fav.recipeSlug}</span> : null}
                    </div>
                    <div className="rc-mini-title">{fav.recipeName || `Recipe #${fav.recipeId}`}</div>
                    <div className="rc-mini-sub">{fav.recipeCategory || "Category"}</div>
                  </div>
                </button>

                <button
                  type="button"
                  className="rc-mini-item"
                  onClick={() => onOpenUserById?.(fav.userId)}
                >
                  <div className="rc-avatar-fallback rc-thumb-md" style={{ borderRadius: "50%", fontWeight: 900 }}>
                    {(fav.userName || "U").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="rc-mini-grow">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">user id: {fav.userId}</span>
                      <span className="rc-slug-pill">Favorited By</span>
                    </div>
                    <div className="rc-mini-title">{fav.userName || `User #${fav.userId}`}</div>
                    <div className="rc-mini-sub">{fav.userEmail}</div>
                  </div>
                </button>

                <div className="rc-record-foot">
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenRecipeById?.(fav.recipeId)}
                  >
                    Open Recipe
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                    onClick={() => onRequestDeleteFavourite?.(fav)}
                  >
                    Delete Favourite
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* ==========================================================================
     RENDER MODE: REVIEWS
     ========================================================================== */
  if (mode === "reviews") {
    return (
      <section className="rc-section">
        <div className="rc-toolbar">
          <div className="rc-toolbar-left">
            <h2 className="rc-section-title">
              {selectedRevUserId === "all"
                ? `Review Records (${filteredReviews.length})`
                : `Reviews by ${activeRevUser?.userName || `User #${selectedRevUserId}`} (${filteredReviews.length})`}
            </h2>
            <p className="rc-section-sub">
              Inspect user feedback, star ratings, recipe impressions, and author comments.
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
                placeholder="Search review id, recipe slug, comment..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Responsive Review Filter Toolbar (User Filter + Star Rating Filter) */}
        <div
          className="rc-panel"
          style={{
            padding: "14px 18px",
            marginBottom: 20,
            background: "var(--bg-elev-1)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {/* Row 1: Filter by Reviewer */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                overflowX: "auto",
                whiteSpace: "nowrap",
                scrollbarWidth: "thin",
                paddingBottom: 2,
                flex: 1,
                minWidth: 260,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  marginRight: 4,
                  flexShrink: 0,
                }}
              >
                Reviewer:
              </span>

              <button
                type="button"
                className={`rc-btn rc-btn-sm ${selectedRevUserId === "all" ? "rc-btn-primary" : "rc-btn-ghost"}`}
                onClick={() => setSelectedRevUserId("all")}
                style={{ flexShrink: 0 }}
              >
                All Reviewers ({reviews.length})
              </button>

              {reviewUsers.slice(0, 8).map((u) => (
                <button
                  key={u.userId}
                  type="button"
                  className={`rc-btn rc-btn-sm ${selectedRevUserId === String(u.userId) ? "rc-btn-primary" : "rc-btn-ghost"}`}
                  onClick={() => setSelectedRevUserId(String(u.userId))}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}
                  title={`Show only ${u.userName}'s ${u.count} reviews`}
                >
                  <span>👤 {u.userName}</span>
                  <span
                    className="rc-badge"
                    style={{
                      padding: "1px 6px",
                      fontSize: 10,
                      fontWeight: 800,
                      background: selectedRevUserId === String(u.userId) ? "rgba(255,255,255,0.25)" : "var(--accent-soft)",
                      color: selectedRevUserId === String(u.userId) ? "#ffffff" : "var(--accent)",
                    }}
                  >
                    {u.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Jump to Any User Dropdown (for 8+ or 10+ users) */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              {reviewUsers.length > 5 && (
                <SelectDropdown
                  value={selectedRevUserId}
                  onChange={setSelectedRevUserId}
                  minWidth={195}
                  options={[
                    { value: "all", label: `Jump to reviewer (${reviewUsers.length})...` },
                    ...reviewUsers.map((u) => ({
                      value: String(u.userId),
                      label: `${u.userName} (${u.count} reviews)`,
                    })),
                  ]}
                />
              )}

              {selectedRevUserId !== "all" && (
                <button
                  type="button"
                  className="rc-btn rc-btn-ghost rc-btn-sm"
                  onClick={() => setSelectedRevUserId("all")}
                  style={{ color: "var(--accent)", fontWeight: 700 }}
                >
                  ✕ Clear User
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Filter by Star Rating */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-muted)", marginRight: 4 }}>
              Star Rating:
            </span>
            {[
              { id: "all", label: "All Ratings" },
              { id: "5", label: "★★★★★ 5 Stars" },
              { id: "4", label: "★★★★☆ 4 Stars" },
              { id: "3", label: "★★★☆☆ 3 Stars" },
              { id: "2", label: "★★☆☆☆ 2 Stars" },
              { id: "1", label: "★☆☆☆☆ 1 Star" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`rc-btn rc-btn-sm ${selectedRevRating === st.id ? "rc-btn-primary" : "rc-btn-ghost"}`}
                onClick={() => setSelectedRevRating(st.id)}
                style={{ fontSize: 11.5 }}
              >
                {st.label}
              </button>
            ))}

            {selectedRevRating !== "all" && (
              <button
                type="button"
                className="rc-btn rc-btn-ghost rc-btn-sm"
                onClick={() => setSelectedRevRating("all")}
                style={{ color: "var(--accent)", fontWeight: 700 }}
              >
                ✕ Clear Rating
              </button>
            )}
          </div>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="rc-card rc-empty">No review records match your filter.</div>
        ) : (
          <div className="rc-record-grid">
            {filteredReviews.map((rev) => (
              <article
                key={rev.id}
                className="rc-record-card rc-clickable-card"
                onClick={() => onOpenReview?.(rev)}
              >
                <div className="rc-record-top">
                  <div className="rc-id-strip">
                    <span className="rc-id-pill">review id: {rev.id}</span>
                    {rev.userId ? <span className="rc-slug-pill">user id: {rev.userId}</span> : null}
                  </div>
                  {renderStars(rev.rating)}
                </div>

                <div
                  className="rc-mini-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenRecipeById?.(rev.recipeId);
                  }}
                >
                  {rev.recipeImageUrl ? (
                    <img src={resolveImg(rev.recipeImageUrl)} alt={rev.recipeName} className="rc-thumb-md" />
                  ) : (
                    <span className="rc-thumb-fallback-md">
                      <NavIcon name="recipes" size={18} />
                    </span>
                  )}
                  <div className="rc-mini-grow">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">recipe id: {rev.recipeId}</span>
                      {rev.recipeSlug ? <span className="rc-slug-pill">{rev.recipeSlug}</span> : null}
                    </div>
                    <div className="rc-mini-title">{rev.recipeName || `Recipe #${rev.recipeId}`}</div>
                  </div>
                </div>

                <div className="rc-quote-box">
                  &ldquo;{rev.comment || "No comment text provided."}&rdquo;
                </div>

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="rc-inline-link"
                    onClick={() => rev.userId && onOpenUserById?.(rev.userId)}
                  >
                    By {rev.userName || "Chef"} • {formatDateTime(rev.createdAt)}
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                    onClick={() => onRequestDeleteReview?.(rev)}
                  >
                    Delete Review
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* ==========================================================================
     RENDER MODE: USER SUBSCRIPTIONS (PROFESSIONAL REGISTRY)
     ========================================================================== */
  if (mode === "subscribers") {
    return (
      <section className="rc-section">
        {/* Main Toolbar */}
        <div className="rc-toolbar">
          <div className="rc-toolbar-left">
            <h2 className="rc-section-title">
              Chef Subscribers &amp; Follower Records ({filteredSubscriptions.length})
            </h2>
            <p className="rc-section-sub">
              Live SQL registry of community food lovers subscribing to chef channels. Track subscribers, channel follows, and unsubscribe permissions.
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
                placeholder="Search subscriber, chef, or id..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* KPI Analytics Row */}
        <div className="rc-kpi-grid" style={{ marginBottom: 20 }}>
          <div className="rc-kpi-card tone-blue">
            <span>Active Subscriptions</span>
            <strong>{subscriptions.length}</strong>
            <small>Total active follower connections</small>
          </div>
          <div className="rc-kpi-card tone-emerald">
            <span>Subscribed Chefs</span>
            <strong>{channels.filter((c) => (c.subscriberCount || 0) > 0).length}</strong>
            <small>Creators with active audience</small>
          </div>
          <div className="rc-kpi-card tone-orange">
            <span>Unique Followers</span>
            <strong>{subscriberUsersList.length}</strong>
            <small>Users following at least 1 chef</small>
          </div>
          <div className="rc-kpi-card tone-amber">
            <span>Top Creator</span>
            <strong>{topChef ? `Chef ${topChef.name}` : "None"}</strong>
            <small>{topChef?.subscriberCount ?? 0} direct subscribers</small>
          </div>
        </div>

        {/* View Toggle & Filter Toolbar */}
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
          {/* Left: View Mode Pills + Chef Filter */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div className="rc-pills">
              <button
                type="button"
                className={`rc-pill ${subViewMode === "records" ? "active" : ""}`}
                onClick={() => setSubViewMode("records")}
              >
                📋 Subscription Records ({subscriptions.length})
              </button>
              <button
                type="button"
                className={`rc-pill ${subViewMode === "channels" ? "active" : ""}`}
                onClick={() => setSubViewMode("channels")}
              >
                👨‍🍳 Channel Breakdown ({channels.length})
              </button>
            </div>

            {subViewMode === "records" && channels.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>Chef:</span>
                <SelectDropdown
                  value={selectedSubChefId}
                  onChange={setSelectedSubChefId}
                  minWidth={175}
                  options={[
                    { value: "all", label: "All Chef Channels" },
                    ...channels.map((ch) => ({
                      value: String(ch.id),
                      label: `Chef ${ch.name} (${ch.subscriberCount} subs)`,
                    })),
                  ]}
                />
              </div>
            )}

            {subViewMode === "records" && subscriberUsersList.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>Subscriber:</span>
                <SelectDropdown
                  value={selectedSubscriberId}
                  onChange={setSelectedSubscriberId}
                  minWidth={165}
                  options={[
                    { value: "all", label: "All Subscribers" },
                    ...subscriberUsersList.map((u) => ({
                      value: String(u.id),
                      label: u.name,
                    })),
                  ]}
                />
              </div>
            )}
          </div>

          {/* Right: Clear Filters Button */}
          {(selectedSubChefId !== "all" || selectedSubscriberId !== "all" || q) && (
            <button
              type="button"
              className="rc-btn rc-btn-ghost rc-btn-sm"
              onClick={() => {
                setSelectedSubChefId("all");
                setSelectedSubscriberId("all");
                setSearch("");
              }}
              style={{ color: "var(--accent)", fontWeight: 700 }}
            >
              ✕ Reset Filters
            </button>
          )}
        </div>

        {/* Main Content Area */}
        {subViewMode === "records" ? (
          filteredSubscriptions.length === 0 ? (
            <div className="rc-card rc-empty" style={{ padding: 40, textAlign: "center" }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🔔</div>
              <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800 }}>No Subscription Records Found</h3>
              <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13 }}>
                {selectedSubChefId !== "all" || selectedSubscriberId !== "all" || q
                  ? "No subscriptions match the selected chef or subscriber filters."
                  : "When users click Subscribe on any chef profile on the website, their live subscription records will appear here."}
              </p>
            </div>
          ) : (
            <div className="rc-record-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))" }}>
              {filteredSubscriptions.map((sub) => (
                <article
                  key={sub.id}
                  className="rc-record-card"
                  style={{
                    padding: 18,
                    borderRadius: 16,
                    border: "1.5px solid var(--border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  {/* Card Header Strip */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderBottom: "1px solid var(--border)",
                      paddingBottom: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className="rc-id-pill" style={{ fontWeight: 800 }}>sub #{sub.id}</span>
                      <span
                        className="rc-badge"
                        style={{
                          background: "rgba(16, 185, 129, 0.15)",
                          color: "#10b981",
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: "2px 8px",
                          borderRadius: 6,
                        }}
                      >
                        ✓ Active Subscription
                      </span>
                    </div>
                    <span className="rc-muted" style={{ fontSize: 11.5 }}>
                      {formatDateTime(sub.createdAt)}
                    </span>
                  </div>

                  {/* Flow Connection Row (Subscriber -> Chef) */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto 1fr",
                      alignItems: "center",
                      gap: 12,
                      background: "var(--bg-elev-2, var(--bg-elev))",
                      padding: "14px 12px",
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                    }}
                  >
                    {/* Subscriber (Left) */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                      <span style={{ fontSize: 10, textTransform: "uppercase", fontWeight: 800, color: "var(--text-muted)" }}>
                        Subscriber
                      </span>
                      <button
                        type="button"
                        className="rc-inline-link"
                        onClick={() => onOpenUserById?.(sub.subscriberUserId)}
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          textAlign: "left",
                          color: "var(--text)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={`Inspect User #${sub.subscriberUserId}`}
                      >
                        👤 {sub.subscriberName || `User #${sub.subscriberUserId}`}
                      </button>
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={sub.subscriberEmail}
                      >
                        {sub.subscriberEmail || `ID #${sub.subscriberUserId}`}
                      </span>
                    </div>

                    {/* Arrow / Connection Indicator (Center) */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                        padding: "0 4px",
                      }}
                    >
                      <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", color: "#ea580c" }}>
                        follows
                      </span>
                      <span style={{ fontSize: 16, color: "#ea580c" }}>➔</span>
                    </div>

                    {/* Chef Channel (Right) */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, textAlign: "right" }}>
                      <span style={{ fontSize: 10, textTransform: "uppercase", fontWeight: 800, color: "#ea580c" }}>
                        Chef Channel
                      </span>
                      <button
                        type="button"
                        className="rc-inline-link"
                        onClick={() => onOpenUserById?.(sub.chefUserId)}
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          textAlign: "right",
                          color: "var(--text)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={`Inspect Chef #${sub.chefUserId}`}
                      >
                        👨‍🍳 Chef {sub.chefName || `#${sub.chefUserId}`}
                      </button>
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={sub.chefEmail}
                      >
                        {sub.chefEmail || `Channel #${sub.chefUserId}`}
                      </span>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      paddingTop: 4,
                    }}
                  >
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="rc-btn rc-btn-ghost rc-btn-sm"
                        onClick={() => onOpenUserById?.(sub.subscriberUserId)}
                        title="View follower user details"
                      >
                        View User
                      </button>
                      <button
                        type="button"
                        className="rc-btn rc-btn-ghost rc-btn-sm"
                        onClick={() => onOpenUserById?.(sub.chefUserId)}
                        title="View chef channel profile"
                      >
                        View Chef
                      </button>
                    </div>

                    <button
                      type="button"
                      className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                      onClick={() => onRequestDeleteSubscription?.(sub)}
                      title="Unsubscribe user or delete record"
                    >
                      ✕ Unsubscribe
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredChannels.length === 0 ? (
          <div className="rc-card rc-empty">No chef channel records found.</div>
        ) : (
          <div className="rc-record-grid">
            {filteredChannels.map((ch) => (
              <article
                key={ch.id}
                className="rc-record-card rc-clickable-card"
                onClick={() => onOpenUserById?.(ch.id)}
              >
                <div className="rc-record-media-row">
                  {ch.profileImageUrl ? (
                    <img src={resolveImg(ch.profileImageUrl)} alt={ch.name} className="rc-avatar-lg" />
                  ) : (
                    <div
                      className="rc-avatar-lg rc-avatar-fallback"
                      style={{ background: "linear-gradient(135deg, #f97316 0%, #ea580c 100%)", color: "#fff" }}
                    >
                      {(ch.name || "C").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="rc-record-main">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">chef id: {ch.id}</span>
                      {ch.city ? <span className="rc-slug-pill">{ch.city}</span> : null}
                    </div>
                    <h3 className="rc-record-title">Chef {ch.name}</h3>
                    <div className="rc-record-sub">{ch.email}</div>
                  </div>
                </div>

                <div className="rc-card-metrics">
                  <div className="rc-metric-cell">
                    <span>Subscribers</span>
                    <strong style={{ color: "#ea580c" }}>{ch.subscriberCount}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Recipes</span>
                    <strong>{ch.recipesCount}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Total Views</span>
                    <strong>{ch.totalViews}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Followers</span>
                    <strong>{(ch.followers || []).length}</strong>
                  </div>
                </div>

                {(ch.followers || []).length > 0 ? (
                  <div className="rc-chip-row" style={{ marginTop: 8 }}>
                    {ch.followers.slice(0, 5).map((fl) => (
                      <span key={fl.subscriptionId || fl.id} className="rc-mini-chip">
                        👤 {fl.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="rc-muted" style={{ fontSize: 12, marginTop: 4 }}>
                    No followers subscribed yet.
                  </div>
                )}

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => {
                      setSelectedSubChefId(String(ch.id));
                      setSubViewMode("records");
                    }}
                  >
                    View Subscribers ({ch.subscriberCount}) →
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenUserById?.(ch.id)}
                  >
                    Channel Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* ==========================================================================
     RENDER MODE: RECIPE VIEWS
     ========================================================================== */
  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">
            Recipe Views Analytics ({viewsData?.totalViews ?? 0} views • {viewsData?.uniqueRecipesViewed ?? 0} recipes)
          </h2>
          <p className="rc-section-sub">
            Inspect unique recipe view cards and recent viewer logs. Reset recipe view counts or delete log entries.
          </p>
        </div>
        <div className="rc-toolbar-right">
          <div className="rc-pills">
            <button
              type="button"
              className={`rc-pill ${viewsTab === "byRecipe" ? "active" : ""}`}
              onClick={() => setViewsTab("byRecipe")}
            >
              By Recipe ({byRecipe.length})
            </button>
            <button
              type="button"
              className={`rc-pill ${viewsTab === "logs" ? "active" : ""}`}
              onClick={() => setViewsTab("logs")}
            >
              View Logs ({recentLogs.length})
            </button>
          </div>
          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search recipe id, slug, viewer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {viewsTab === "byRecipe" ? (
        filteredViewsByRecipe.length === 0 ? (
          <div className="rc-card rc-empty">No recipe view analytics found yet.</div>
        ) : (
          <div className="rc-record-grid">
            {filteredViewsByRecipe.map((item) => (
              <article
                key={item.recipeId}
                className="rc-record-card rc-clickable-card"
                onClick={() => onOpenRecipeById?.(item.recipeId)}
              >
                <div className="rc-record-media-row">
                  <div className="rc-record-thumb-box">
                    {item.recipeImageUrl ? (
                      <img src={resolveImg(item.recipeImageUrl)} alt={item.recipeName} className="rc-record-thumb" />
                    ) : (
                      <div className="rc-record-thumb-fallback">
                        <NavIcon name="views" size={24} />
                      </div>
                    )}
                  </div>
                  <div className="rc-record-main">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">id: {item.recipeId}</span>
                      <span className="rc-badge accent">{item.viewsCount} views</span>
                    </div>
                    <h3 className="rc-record-title">{item.recipeName}</h3>
                    <div className="rc-slug-line">slug: {item.recipeSlug || "—"}</div>
                  </div>
                </div>

                <div className="rc-card-metrics">
                  <div className="rc-metric-cell">
                    <span>Chef</span>
                    <strong>{item.chefName || "RasoiCraft"}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Category</span>
                    <strong>{item.recipeCategory || "—"}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Last Viewed</span>
                    <strong>{formatDateTime(item.lastViewedAt)}</strong>
                  </div>
                </div>

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenRecipeById?.(item.recipeId)}
                  >
                    Open Recipe
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                    onClick={() => onRequestResetRecipeViews?.(item)}
                  >
                    Reset Views
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : filteredViewLogs.length === 0 ? (
        <div className="rc-card rc-empty">No recent view logs found.</div>
      ) : (
        <div className="rc-record-grid">
          {filteredViewLogs.map((log) => (
            <article key={log.id} className="rc-record-card">
              <div className="rc-record-top">
                <span className="rc-id-pill">log id: {log.id}</span>
                <span className="rc-muted">{formatDateTime(log.viewedAt)}</span>
              </div>

              <button
                type="button"
                className="rc-mini-item"
                onClick={() => onOpenRecipeById?.(log.recipeId)}
              >
                {log.recipeImageUrl ? (
                  <img src={resolveImg(log.recipeImageUrl)} alt={log.recipeName} className="rc-thumb-md" />
                ) : (
                  <span className="rc-thumb-fallback-md">
                    <NavIcon name="recipes" size={18} />
                  </span>
                )}
                <div className="rc-mini-grow">
                  <div className="rc-id-strip">
                    <span className="rc-id-pill">recipe id: {log.recipeId}</span>
                    {log.recipeSlug ? <span className="rc-slug-pill">{log.recipeSlug}</span> : null}
                  </div>
                  <div className="rc-mini-title">{log.recipeName || `Recipe #${log.recipeId}`}</div>
                </div>
              </button>

              <div className="rc-card-metrics">
                <div className="rc-metric-cell">
                  <span>Viewer</span>
                  <strong>
                    {log.viewerUserId ? (
                      <button
                        type="button"
                        className="rc-inline-link"
                        onClick={() => onOpenUserById?.(log.viewerUserId)}
                      >
                        #{log.viewerUserId} {log.viewerName || "User"}
                      </button>
                    ) : (
                      "Guest Visitor"
                    )}
                  </strong>
                </div>
                <div className="rc-metric-cell">
                  <span>Viewer Key</span>
                  <strong>{log.viewerKey}</strong>
                </div>
              </div>

              <div className="rc-record-foot">
                <span className="rc-muted">{log.viewerEmail || "Anonymous session"}</span>
                <button
                  type="button"
                  className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                  onClick={() => onRequestDeleteViewLog?.(log)}
                >
                  Delete Log
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
