import { useEffect, useState } from "react";
import { formatDate, formatDateTime, resolveImg } from "../lib/api";

export default function DetailModal({
  detail,
  onClose,
  onToggleRecipeFlag,
  onOpenRecipeById,
  onOpenUserById,
  onEditCategory,
}) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [detail]);

  if (!detail) return null;

  const renderRecipeDetail = (r) => {
    const gallery = Array.from(
      new Set([r.imageUrl, ...(Array.isArray(r.gallery) ? r.gallery : [])].filter(Boolean))
    );
    const activeSrc = gallery[activeImageIdx] || gallery[0] || "";

    return (
      <>
        <div className="rc-modal-head">
          <div>
            <div className="rc-id-strip">
              <span className="rc-id-pill">id: {r.id}</span>
              <span className="rc-slug-pill">slug: {r.slug}</span>
            </div>
            <h3>{r.name}</h3>
          </div>
          <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="rc-modal-body">
          {gallery.length > 0 ? (
            <div className="rc-detail-image-showcase">
              <div className="rc-detail-hero-frame">
                <img src={resolveImg(activeSrc)} alt={r.name} className="rc-detail-hero-photo" />
              </div>
              {gallery.length > 1 ? (
                <div className="rc-detail-thumbs">
                  {gallery.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`rc-detail-thumb-btn ${idx === activeImageIdx ? "active" : ""}`}
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`View image ${idx + 1}`}
                    >
                      <img src={resolveImg(src)} alt={`${r.name} ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="rc-flag-panel">
            <label className={`rc-switch-card ${r.isTrending ? "active-trending" : ""}`}>
              <input
                type="checkbox"
                checked={Boolean(r.isTrending)}
                onChange={() => onToggleRecipeFlag(r, "isTrending")}
              />
              <div>
                <strong>Trending Home Carousel</strong>
                <span>{r.isTrending ? "Active on Homepage" : "Hidden from Trending"}</span>
              </div>
            </label>
            <label className={`rc-switch-card ${r.isHealthy ? "active-healthy" : ""}`}>
              <input
                type="checkbox"
                checked={Boolean(r.isHealthy)}
                onChange={() => onToggleRecipeFlag(r, "isHealthy")}
              />
              <div>
                <strong>Healthy Showcase Layout</strong>
                <span>{r.isHealthy ? "Featured in Healthy" : "Standard Listing"}</span>
              </div>
            </label>
          </div>

          <div className="rc-detail-grid">
            <div className="rc-stat-box"><span>Recipe ID</span><strong>#{r.id}</strong></div>
            <div className="rc-stat-box"><span>Slug</span><strong>{r.slug}</strong></div>
            <div className="rc-stat-box"><span>Category</span><strong>{r.category}</strong></div>
            <div className="rc-stat-box"><span>Section</span><strong>{r.section || "—"}</strong></div>
            <div className="rc-stat-box"><span>Food Type</span><strong>{String(r.type).toLowerCase() === "veg" ? "Veg" : "Non-Veg"}</strong></div>
            <div className="rc-stat-box"><span>Difficulty</span><strong>{r.difficulty || "Easy"}</strong></div>
            <div className="rc-stat-box"><span>Cook / Prep</span><strong>{r.minutes || 0}m / {r.prepMinutes || 0}m</strong></div>
            <div className="rc-stat-box"><span>Calories / Servings</span><strong>{r.calories || 0} kcal • {r.servings || 1} srv</strong></div>
            <div className="rc-stat-box"><span>Views / Favs</span><strong>{r.viewsCount ?? 0} views • {r.favouritesCount ?? 0} favs</strong></div>
            <div className="rc-stat-box">
              <span>Chef / Owner</span>
              <strong>
                {r.userId ? (
                  <button type="button" className="rc-inline-link" onClick={() => onOpenUserById(r.userId)}>
                    #{r.userId} {r.userName || r.chef || "Chef"} →
                  </button>
                ) : (
                  r.userName || r.chef || "System Chef"
                )}
              </strong>
            </div>
            <div className="rc-stat-box"><span>Created</span><strong>{formatDateTime(r.createdAt)}</strong></div>
          </div>

          {Array.isArray(r.badges) && r.badges.length > 0 ? (
            <div className="rc-detail-block">
              <h4>Badges</h4>
              <div className="rc-chip-row">
                {r.badges.map((b, idx) => (
                  <span key={idx} className="rc-mini-chip">{b}</span>
                ))}
              </div>
            </div>
          ) : null}

          {Array.isArray(r.ingredients) && r.ingredients.length > 0 ? (
            <div className="rc-detail-block">
              <h4>Ingredients ({r.ingredients.length})</h4>
              <ul className="rc-kv-list">
                {r.ingredients.map((ing, idx) => (
                  <li key={idx}>
                    <span>{ing.name}</span>
                    <strong>{ing.qty}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {Array.isArray(r.instructions) && r.instructions.length > 0 ? (
            <div className="rc-detail-block">
              <h4>Preparation Steps ({r.instructions.length})</h4>
              <ol className="rc-detail-list">
                {r.instructions.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          ) : null}

          {r.tips ? (
            <div className="rc-detail-block">
              <h4>Chef Tips</h4>
              <p className="rc-note-box">{r.tips}</p>
            </div>
          ) : null}
        </div>
      </>
    );
  };

  const renderCategoryDetail = (payload) => {
    const cat = payload.category || payload;
    const catRecipes = payload.recipes || [];

    return (
      <>
        <div className="rc-modal-head">
          <div>
            <div className="rc-id-strip">
              <span className="rc-id-pill">id: {cat.id}</span>
              <span className={`rc-badge ${cat.veg ? "veg" : "nonveg"}`}>
                {cat.veg ? "Veg" : "Non-Veg"}
              </span>
              <span className="rc-slug-pill">
                {catRecipes.length} {catRecipes.length === 1 ? "Recipe" : "Recipes"}
              </span>
            </div>
            <h3>{cat.name}</h3>
          </div>
          <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="rc-modal-body">
          {cat.img ? (
            <div className="rc-detail-image-showcase">
              <div className="rc-detail-hero-frame">
                <img src={resolveImg(cat.img)} alt={cat.name} className="rc-detail-hero-photo" />
              </div>
            </div>
          ) : null}

          <div className="rc-detail-grid">
            <div className="rc-stat-box"><span>Category ID</span><strong>#{cat.id}</strong></div>
            <div className="rc-stat-box"><span>Name</span><strong>{cat.name}</strong></div>
            <div className="rc-stat-box"><span>Dietary Type</span><strong>{cat.veg ? "Vegetarian" : "Non-Vegetarian"}</strong></div>
            <div className="rc-stat-box"><span>Total Recipes</span><strong>{catRecipes.length}</strong></div>
          </div>

          {cat.desc ? (
            <div className="rc-detail-block">
              <h4>Description</h4>
              <p className="rc-note-box">{cat.desc}</p>
            </div>
          ) : null}

          <div className="rc-detail-block">
            <div className="rc-block-head-row">
              <h4>Recipes in {cat.name} ({catRecipes.length})</h4>
              {onEditCategory ? (
                <button
                  type="button"
                  className="rc-btn rc-btn-ghost rc-btn-sm"
                  onClick={() => {
                    onClose();
                    onEditCategory(cat);
                  }}
                >
                  Edit Category
                </button>
              ) : null}
            </div>

            {catRecipes.length > 0 ? (
              <div className="rc-mini-grid">
                {catRecipes.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="rc-mini-item"
                    onClick={() => onOpenRecipeById(r.id)}
                  >
                    {r.imageUrl ? (
                      <img src={resolveImg(r.imageUrl)} alt={r.name} className="rc-thumb-md" />
                    ) : (
                      <span className="rc-thumb-fallback-md">Dish</span>
                    )}
                    <div className="rc-mini-grow">
                      <div className="rc-id-strip">
                        <span className="rc-id-pill">id: {r.id}</span>
                        <span className="rc-slug-pill">{r.slug}</span>
                      </div>
                      <div className="rc-mini-title">{r.name}</div>
                      <div className="rc-mini-sub">
                        {r.userName || r.chef || "Chef"} • {r.minutes ?? 0} min • {r.calories ?? 0} kcal
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rc-note-box">No recipes have been added to this category yet.</div>
            )}
          </div>
        </div>
      </>
    );
  };

  const renderUserDetail = (payload) => {
    const u = payload.user || payload;
    const recipes = payload.recipes || [];
    const favourites = payload.favourites || [];
    const followers = payload.followers || [];
    const reviews = payload.reviews || [];

    return (
      <>
        <div className="rc-modal-head">
          <div className="rc-user-head-row">
            {u.profileImageUrl ? (
              <img src={resolveImg(u.profileImageUrl)} alt={u.name} className="rc-avatar-lg" />
            ) : (
              <div className="rc-avatar-lg rc-avatar-fallback">{(u.name || "U").slice(0, 2).toUpperCase()}</div>
            )}
            <div>
              <div className="rc-id-strip">
                <span className="rc-id-pill">user id: {u.id}</span>
                {u.city ? <span className="rc-slug-pill">{u.city}</span> : null}
              </div>
              <h3>{u.name}</h3>
              <p className="rc-muted">{u.email}</p>
            </div>
          </div>
          <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="rc-modal-body">
          <div className="rc-detail-grid">
            <div className="rc-stat-box"><span>User ID</span><strong>#{u.id}</strong></div>
            <div className="rc-stat-box"><span>Phone</span><strong>{u.phone || "—"}</strong></div>
            <div className="rc-stat-box"><span>City</span><strong>{u.city || "—"}</strong></div>
            <div className="rc-stat-box"><span>Dietary</span><strong>{u.dietaryPreference || "No Preference"}</strong></div>
            <div className="rc-stat-box"><span>Recipes</span><strong>{u.recipesCount ?? recipes.length}</strong></div>
            <div className="rc-stat-box"><span>Subscribers</span><strong>{u.subscribersCount ?? followers.length}</strong></div>
            <div className="rc-stat-box"><span>Total Views</span><strong>{u.viewsCount ?? 0}</strong></div>
            <div className="rc-stat-box"><span>Joined</span><strong>{formatDate(u.createdAt)}</strong></div>
          </div>

          <div className="rc-detail-block">
            <h4>Created Recipes ({recipes.length})</h4>
            {recipes.length ? (
              <div className="rc-mini-grid">
                {recipes.map((r) => (
                  <button key={r.id} type="button" className="rc-mini-item" onClick={() => onOpenRecipeById(r.id)}>
                    <img src={resolveImg(r.imageUrl)} alt={r.name} className="rc-thumb-md" />
                    <div className="rc-mini-grow">
                      <div className="rc-id-strip">
                        <span className="rc-id-pill">id: {r.id}</span>
                        <span className="rc-slug-pill">{r.slug}</span>
                      </div>
                      <div className="rc-mini-title">{r.name}</div>
                      <div className="rc-mini-sub">
                        {r.category} • {r.isTrending ? "Trending" : r.isHealthy ? "Healthy" : "Standard"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="rc-muted">No recipes added yet.</p>
            )}
          </div>

          <div className="rc-detail-block">
            <h4>Subscribers ({followers.length})</h4>
            {followers.length ? (
              <div className="rc-chip-row">
                {followers.map((f) => (
                  <button key={f.subscriptionId || f.id} type="button" className="rc-mini-chip rc-chip-btn" onClick={() => onOpenUserById(f.id)}>
                    #{f.id} {f.name} ({formatDate(f.subscribedAt)})
                  </button>
                ))}
              </div>
            ) : (
              <p className="rc-muted">No subscribers yet.</p>
            )}
          </div>

          <div className="rc-detail-block">
            <h4>Favourited Recipes ({favourites.length})</h4>
            {favourites.length ? (
              <div className="rc-chip-row">
                {favourites.map((f) => (
                  <button key={f.id} type="button" className="rc-mini-chip rc-chip-btn" onClick={() => onOpenRecipeById(f.id)}>
                    #{f.id} {f.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="rc-muted">No favourite recipes.</p>
            )}
          </div>

          <div className="rc-detail-block">
            <h4>Reviews Written ({reviews.length})</h4>
            {reviews.length ? (
              <ul className="rc-kv-list">
                {reviews.map((rv) => (
                  <li key={rv.id}>
                    <span>#{rv.id} • {rv.rating}/5 — {rv.comment}</span>
                    <strong>{formatDate(rv.createdAt)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rc-muted">No reviews written.</p>
            )}
          </div>
        </div>
      </>
    );
  };

  const renderReviewDetail = (rv) => (
    <>
      <div className="rc-modal-head">
        <div>
          <span className="rc-id-pill">review id: {rv.id}</span>
          <h3>{rv.rating} / 5 Community Review</h3>
        </div>
        <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="rc-modal-body">
        {rv.recipeImageUrl ? (
          <div className="rc-detail-image-showcase">
            <div className="rc-detail-hero-frame">
              <img src={resolveImg(rv.recipeImageUrl)} alt={rv.recipeName} className="rc-detail-hero-photo" />
            </div>
          </div>
        ) : null}

        <div className="rc-detail-grid">
          <div className="rc-stat-box">
            <span>Reviewer (ID #{rv.userId})</span>
            <strong>
              {rv.userId ? (
                <button type="button" className="rc-inline-link" onClick={() => onOpenUserById(rv.userId)}>
                  {rv.userName} ({rv.userEmail || "Profile"}) →
                </button>
              ) : (
                rv.userName
              )}
            </strong>
          </div>
          <div className="rc-stat-box">
            <span>Recipe (ID #{rv.recipeId})</span>
            <strong>
              <button type="button" className="rc-inline-link" onClick={() => onOpenRecipeById(rv.recipeId)}>
                {rv.recipeName} ({rv.recipeSlug}) →
              </button>
            </strong>
          </div>
          <div className="rc-stat-box"><span>Submitted</span><strong>{formatDateTime(rv.createdAt)}</strong></div>
        </div>
        <div className="rc-detail-block">
          <h4>Comment</h4>
          <p className="rc-note-box">{rv.comment || "No comment text provided."}</p>
        </div>
      </div>
    </>
  );

  const renderContactDetail = (c) => (
    <>
      <div className="rc-modal-head">
        <div>
          <span className="rc-id-pill">contact id: {c.id}</span>
          <h3>{c.subject || "No Subject"}</h3>
        </div>
        <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="rc-modal-body">
        <div className="rc-detail-grid">
          <div className="rc-stat-box"><span>Message ID</span><strong>#{c.id}</strong></div>
          <div className="rc-stat-box"><span>From</span><strong>{c.name}</strong></div>
          <div className="rc-stat-box"><span>Email</span><strong>{c.email}</strong></div>
          <div className="rc-stat-box"><span>Status</span><strong>{c.isRead ? "Read" : "Unread"}</strong></div>
          <div className="rc-stat-box"><span>Received</span><strong>{formatDateTime(c.createdAt)}</strong></div>
        </div>
        <div className="rc-detail-block">
          <h4>Full Message</h4>
          <p className="rc-note-box">{c.message}</p>
        </div>
      </div>
    </>
  );

  return (
    <div className="rc-modal-backdrop" onClick={onClose}>
      <div className="rc-modal" onClick={(e) => e.stopPropagation()}>
        {detail.kind === "recipe" ? renderRecipeDetail(detail.data) : null}
        {detail.kind === "category" ? renderCategoryDetail(detail.data) : null}
        {detail.kind === "user" ? renderUserDetail(detail.data) : null}
        {detail.kind === "review" ? renderReviewDetail(detail.data) : null}
        {detail.kind === "contact" ? renderContactDetail(detail.data) : null}
      </div>
    </div>
  );
}
