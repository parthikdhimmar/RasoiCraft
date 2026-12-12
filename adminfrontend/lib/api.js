const API_BASE = "/api";

async function request(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (!res.ok) {
    let errText = `API error (${res.status})`;
    try {
      const data = await res.json();
      errText = data?.message || data?.title || errText;
    } catch {
      try {
        const text = await res.text();
        if (text) errText = text;
      } catch {}
    }
    throw new Error(errText);
  }

  if (res.status === 204) return null;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}

export function resolveImg(url, fallback = "") {
  if (!url) return fallback;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  const clean = url.startsWith("/") ? url : `/${url}`;
  if (clean.startsWith("/images/")) {
    return `http://localhost:3003${clean}`;
  }
  return clean;
}

export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export const adminApi = {
  getStats: () => request("/Admin/stats"),
  getRecipes: () => request("/Admin/recipes"),
  getRecipeById: (id) => request(`/Recipes/${encodeURIComponent(id)}`),
  updateRecipeFlags: (id, flags) =>
    request(`/Admin/recipes/${id}/flags`, {
      method: "PATCH",
      body: JSON.stringify(flags)
    }),
  updateHealthyDecision: (id, body) =>
    request(`/Admin/recipes/${id}/healthy-decision`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  deleteRecipe: (id) => request(`/Admin/recipes/${id}`, { method: "DELETE" }),

  getUsers: () => request("/Admin/users"),
  getUserDetail: (id) => request(`/Admin/users/${id}`),
  deleteUser: (id) => request(`/Admin/users/${id}`, { method: "DELETE" }),

  getCategories: () => request("/Categories"),
  createCategory: (formData) => request("/Categories/upload", { method: "POST", body: formData }),
  updateCategory: (slug, formData) =>
    request(`/Categories/${encodeURIComponent(slug)}/upload`, { method: "PUT", body: formData }),
  deleteCategory: (slug) => request(`/Categories/${encodeURIComponent(slug)}`, { method: "DELETE" }),

  getFavourites: () => request("/Admin/favourites"),
  deleteFavourite: (userId, recipeId) =>
    request(`/Favourites/user/${userId}/recipe/${recipeId}`, { method: "DELETE" }),

  getReviews: () => request("/Admin/reviews"),
  deleteReview: (id) => request(`/Reviews/${id}`, { method: "DELETE" }),

  getSubscribers: () => request("/Admin/subscribers"),
  deleteSubscription: (id) => request(`/Admin/subscribers/${id}`, { method: "DELETE" }),

  getViews: () => request("/Admin/views"),
  deleteViewLog: (id) => request(`/Admin/views/${id}`, { method: "DELETE" }),
  resetRecipeViews: (recipeId) => request(`/Admin/views/recipe/${recipeId}`, { method: "DELETE" }),

  getContacts: () => request("/Contact"),
  setContactRead: (id, isRead) =>
    request(`/Contact/${id}/read`, {
      method: "PATCH",
      body: JSON.stringify({ isRead })
    }),
  deleteContact: (id) => request(`/Contact/${id}`, { method: "DELETE" }),

  getMonetization: () => request("/Admin/monetization"),
  getChefMemberships: () => request("/Admin/chef-memberships"),
  getUserSubscriptions: () => request("/Admin/subscribers"),
  getChefPasses: () => request("/Admin/chef-passes"),
  getUserPasses: () => request("/Admin/user-passes"),
  processPayout: (id, body) =>
    request(`/Admin/payouts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),

  getAds: () => request("/Admin/ads"),
  createAd: (formData) => request("/Admin/ads", { method: "POST", body: formData }),
  updateAd: (id, body) =>
    request(`/Admin/ads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  deleteAd: (id) => request(`/Admin/ads/${id}`, { method: "DELETE" })
};

export function formatRupee(val) {
  const num = Number(val || 0);
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}
