import { useMemo, useState } from "react";
import { resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";

export default function CategoriesView({
  categories = [],
  recipes = [],
  onOpenCategory,
  onAdd,
  onEdit,
  onRequestDelete,
}) {
  const [query, setQuery] = useState("");
  const [dietFilter, setDietFilter] = useState("all"); // "all" | "veg" | "nonveg"

  // Map category name (case-insensitive) -> matching recipes list
  const recipesByCategory = useMemo(() => {
    const map = new Map();
    for (const r of recipes || []) {
      const key = String(r.category || "").trim().toLowerCase();
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    return map;
  }, [recipes]);

  const vegCount = useMemo(() => categories.filter((c) => Boolean(c.veg)).length, [categories]);
  const nonVegCount = categories.length - vegCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      if (dietFilter === "veg" && !c.veg) return false;
      if (dietFilter === "nonveg" && c.veg) return false;
      if (!q) return true;
      return (
        String(c.id || "").toLowerCase().includes(q) ||
        String(c.name || "").toLowerCase().includes(q) ||
        String(c.desc || "").toLowerCase().includes(q)
      );
    });
  }, [categories, dietFilter, query]);

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Category Records ({filtered.length})</h2>
          <p className="rc-section-sub">
            Click any category card to see all recipes inside it. Filter by Vegetarian or Non-Vegetarian cuisines.
          </p>
        </div>

        <div className="rc-toolbar-right">
          <div className="rc-pills" role="group" aria-label="Dietary filter">
            <button
              type="button"
              className={`rc-pill ${dietFilter === "all" ? "active" : ""}`}
              onClick={() => setDietFilter("all")}
            >
              All ({categories.length})
            </button>
            <button
              type="button"
              className={`rc-pill ${dietFilter === "veg" ? "active veg" : ""}`}
              onClick={() => setDietFilter("veg")}
            >
              Veg ({vegCount})
            </button>
            <button
              type="button"
              className={`rc-pill ${dietFilter === "nonveg" ? "active nonveg" : ""}`}
              onClick={() => setDietFilter("nonveg")}
            >
              Non-Veg ({nonVegCount})
            </button>
          </div>

          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search id or category name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button type="button" className="rc-btn rc-btn-primary" onClick={onAdd}>
            <NavIcon name="plus" size={14} />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rc-card rc-empty">No category records match the selected filter.</div>
      ) : (
        <div className="rc-cat-grid">
          {filtered.map((c) => {
            const catRecipes = recipesByCategory.get(String(c.name || "").trim().toLowerCase()) || [];
            const recipeCount = catRecipes.length;
            return (
              <article
                key={c.id || c.name}
                className="rc-record-card rc-cat-card rc-clickable-card"
                onClick={() => onOpenCategory?.(c, catRecipes)}
              >
                <div className="rc-cat-img-wrap">
                  {c.img ? (
                    <img src={resolveImg(c.img)} alt={c.name} className="rc-cat-img" />
                  ) : (
                    <div className="rc-cat-placeholder">
                      <NavIcon name="categories" size={30} />
                    </div>
                  )}
                  <span className={`rc-cat-float-badge ${c.veg ? "veg" : "nonveg"}`}>
                    {c.veg ? "Veg" : "Non-Veg"}
                  </span>
                </div>

                <div className="rc-cat-body">
                  <div className="rc-id-strip">
                    <span className="rc-id-pill">id: {c.id}</span>
                    <span className={`rc-badge ${recipeCount > 0 ? "accent" : "neutral"}`}>
                      {recipeCount} {recipeCount === 1 ? "Recipe" : "Recipes"}
                    </span>
                  </div>
                  <h3 className="rc-record-title">{c.name}</h3>
                  <p className="rc-cat-desc">{c.desc || `Cuisine group "${c.name}"`}</p>
                </div>

                <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => onOpenCategory?.(c, catRecipes)}
                  >
                    Recipes ({recipeCount})
                  </button>
                  <div className="rc-btn-row">
                    <button
                      type="button"
                      className="rc-btn rc-btn-ghost rc-btn-sm"
                      onClick={() => onEdit(c)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                      onClick={() => onRequestDelete(c)}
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
