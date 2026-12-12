import { useMemo, useState } from "react";
import { resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";
import SelectDropdown from "../SelectDropdown";

export default function RecipesView({
  recipes,
  mode = "recipes",
  categories = [],
  onOpenRecipe,
  onToggleFlag,
  onRequestDelete,
}) {
  const [query, setQuery] = useState("");
  const [vegFilter, setVegFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [curatedTab, setCuratedTab] = useState(mode === "healthy" ? "healthy" : "trending");

  const activeMode =
    mode === "trending"
      ? "trending"
      : mode === "healthy"
      ? "healthy"
      : mode === "featured"
      ? curatedTab
      : "all";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (recipes || []).filter((r) => {
      if (activeMode === "trending" && !r.isTrending) return false;
      if (activeMode === "healthy" && !r.isHealthy) return false;
      if (vegFilter === "veg" && String(r.type).toLowerCase() !== "veg") return false;
      if (vegFilter === "nonveg" && String(r.type).toLowerCase() === "veg") return false;
      if (catFilter !== "all" && String(r.category || "").toLowerCase() !== catFilter.toLowerCase()) return false;
      if (q) {
        const hay = `${r.id} ${r.slug || ""} ${r.name} ${r.category} ${r.section || ""} ${r.userName || ""} ${r.chef || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "views") {
      return [...list].sort((a, b) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0));
    }
    if (sortBy === "favs") {
      return [...list].sort((a, b) => (b.favouritesCount ?? 0) - (a.favouritesCount ?? 0));
    }
    if (sortBy === "id-asc") {
      return [...list].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    }
    return [...list].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  }, [recipes, activeMode, vegFilter, catFilter, sortBy, query]);

  const categoryOptions = useMemo(
    () => [
      { value: "all", label: "All Categories" },
      ...categories.map((c) => ({ value: c.name, label: c.name })),
    ],
    [categories]
  );

  const sortOptions = [
    { value: "newest", label: "Newest First" },
    { value: "views", label: "Most Viewed" },
    { value: "favs", label: "Most Favourited" },
    { value: "id-asc", label: "Oldest (ID ↑)" },
  ];

  const titleText =
    activeMode === "trending"
      ? "Trending Recipes (Home Carousel)"
      : activeMode === "healthy"
      ? "Healthy Recipes (Home & Healthy Page)"
      : "All Recipe Records";

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">
            {titleText} ({filtered.length})
          </h2>
          <p className="rc-section-sub">
            Switch Trending or Healthy status to update public layouts immediately. Click any card to inspect full details.
          </p>
        </div>

        <div className="rc-toolbar-right">
          {mode === "featured" ? (
            <div className="rc-pills">
              <button
                type="button"
                className={`rc-pill ${curatedTab === "trending" ? "active" : ""}`}
                onClick={() => setCuratedTab("trending")}
              >
                Trending ({(recipes || []).filter((r) => r.isTrending).length})
              </button>
              <button
                type="button"
                className={`rc-pill ${curatedTab === "healthy" ? "active" : ""}`}
                onClick={() => setCuratedTab("healthy")}
              >
                Healthy ({(recipes || []).filter((r) => r.isHealthy).length})
              </button>
            </div>
          ) : null}

          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search id, slug, recipe, chef..."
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
              All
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

          <SelectDropdown
            value={catFilter}
            options={categoryOptions}
            onChange={setCatFilter}
            minWidth={210}
          />

          <SelectDropdown
            value={sortBy}
            options={sortOptions}
            onChange={setSortBy}
            minWidth={175}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rc-card rc-empty">No recipe records match the selected filters.</div>
      ) : (
        <div className="rc-record-grid">
          {filtered.map((r) => {
            const isVeg = String(r.type).toLowerCase() === "veg";
            return (
              <article
                key={r.id}
                className="rc-record-card rc-clickable-card"
                onClick={() => onOpenRecipe(r)}
              >
                <div className="rc-record-media-row">
                  <div className="rc-record-thumb-box">
                    {r.imageUrl ? (
                      <img src={resolveImg(r.imageUrl)} alt={r.name} className="rc-record-thumb" />
                    ) : (
                      <div className="rc-record-thumb-fallback">
                        <NavIcon name="recipes" size={26} />
                      </div>
                    )}
                  </div>
                  <div className="rc-record-main">
                    <div className="rc-id-strip">
                      <span className="rc-id-pill">id: {r.id}</span>
                      <span className={`rc-badge ${isVeg ? "veg" : "nonveg"}`}>
                        {isVeg ? "Veg" : "Non-Veg"}
                      </span>
                    </div>
                    <h3 className="rc-record-title">{r.name}</h3>
                    <div className="rc-slug-line">slug: {r.slug || "—"}</div>
                  </div>
                </div>

                <div className="rc-card-metrics">
                  <div className="rc-metric-cell">
                    <span>Category</span>
                    <strong>{r.category || "—"}</strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Chef / Owner</span>
                    <strong>
                      {r.userId ? `#${r.userId} ` : ""}
                      {r.userName || r.chef || "RasoiCraft"}
                    </strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Cook / Cal</span>
                    <strong>
                      {r.minutes ?? 0} min • {r.calories ?? 0} kcal
                    </strong>
                  </div>
                  <div className="rc-metric-cell">
                    <span>Engagement</span>
                    <strong>
                      {r.viewsCount ?? 0} views • {r.favouritesCount ?? 0} favs
                    </strong>
                  </div>
                </div>

                <div className="rc-flag-strip" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`rc-toggle-pill ${r.isTrending ? "on trending" : ""}`}
                    onClick={() => onToggleFlag(r, "isTrending")}
                  >
                    <NavIcon name="trending" size={14} />
                    <span>Trending: {r.isTrending ? "ON" : "OFF"}</span>
                  </button>
                  <button
                    type="button"
                    className={`rc-toggle-pill ${r.isHealthy ? "on healthy" : ""}`}
                    onClick={() => onToggleFlag(r, "isHealthy")}
                  >
                    <NavIcon name="healthy" size={14} />
                    <span>Healthy: {r.isHealthy ? "ON" : "OFF"}</span>
                  </button>
                  <button
                    type="button"
                    className={`rc-toggle-pill ${r.isVipOnly ? "on vip" : ""}`}
                    onClick={() => onToggleFlag(r, "accessTier")}
                  >
                    <NavIcon name="monetization" size={14} />
                    <span>
                      {String(r.accessTier || "").toLowerCase() === "gold"
                        ? "Access: GOLD"
                        : r.isVipOnly
                        ? "Access: VIP"
                        : "Access: FREE"}
                    </span>
                  </button>
                </div>

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenRecipe(r)}
                  >
                    View Full Record
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                    onClick={() => onRequestDelete(r)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
