
const API_BASE_URL = "/api";

(function initTopProgressBar() {
  if (typeof window === "undefined") return;
  window.__rcApiPending = 0;
  let barEl = null;
  let timer = null;
  let progress = 0;

  function ensureBar() {
    if (barEl && document.body.contains(barEl)) return barEl;
    if (!document.body) return null;
    barEl = document.createElement("div");
    barEl.id = "rcTopProgressBar";
    barEl.style.cssText = [
      "position:fixed",
      "top:0",
      "left:0",
      "height:3px",
      "width:0%",
      "background:linear-gradient(90deg,#ff6b1a,#ff9a3c,#ff6b1a)",
      "box-shadow:0 0 8px rgba(255,107,26,0.65)",
      "z-index:999999",
      "pointer-events:none",
      "opacity:0",
      "transition:width 0.25s ease,opacity 0.25s ease"
    ].join(";");
    document.body.appendChild(barEl);
    return barEl;
  }

  window.__rcProgressStart = function () {
    if (window.__rcInitialLoadDone || sessionStorage.getItem("rc_initial_loaded") === "1") return;
    window.__rcApiPending = (window.__rcApiPending || 0) + 1;
    const bar = ensureBar();
    if (!bar) return;
    if (window.__rcApiPending === 1) {
      progress = 12;
      bar.style.opacity = "1";
      bar.style.width = progress + "%";
      clearInterval(timer);
      timer = setInterval(() => {
        if (progress < 88) {
          progress += Math.max(0.5, (90 - progress) * 0.06);
          bar.style.width = progress.toFixed(1) + "%";
        }
      }, 250);
    }
  };

  window.__rcProgressDone = function () {
    if (window.__rcInitialLoadDone || sessionStorage.getItem("rc_initial_loaded") === "1") return;
    window.__rcApiPending = Math.max(0, (window.__rcApiPending || 1) - 1);
    if (window.__rcApiPending > 0) return;
    window.__rcInitialLoadDone = true;
    sessionStorage.setItem("rc_initial_loaded", "1");
    clearInterval(timer);
    const bar = ensureBar();
    if (!bar) return;
    bar.style.width = "100%";
    setTimeout(() => {
      if (bar) {
        bar.style.opacity = "0";
        setTimeout(() => {
          if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
          barEl = null;
        }, 260);
      }
    }, 180);
  };
})();

window.RecipeApi = {
  // ==========================================
  // COMMON API REQUEST
  // ==========================================

  async request(path, options = {}) {
    if (typeof window !== "undefined" && window.__rcProgressStart) window.__rcProgressStart();
    try {
    const token = localStorage.getItem("ss_token");
    const uid = this.getCurrentUserId();

    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (uid) {
      headers["X-User-Id"] = String(uid);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `API error: ${response.status}`);
    }

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    }

    return await response.json();
    } finally {
      if (typeof window !== "undefined" && window.__rcProgressDone) window.__rcProgressDone();
    }
  },

  // ==========================================
  // FORM DATA / IMAGE UPLOAD
  // ==========================================

  async requestForm(path, formData, method = "POST") {
    const token = localStorage.getItem("ss_token");
    const uid = this.getCurrentUserId();

    const headers = {};

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (uid) {
      headers["X-User-Id"] = String(uid);
    }

    // Do not manually set Content-Type for FormData.
    // The browser must add the multipart boundary.
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: formData
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `API error: ${response.status}`);
    }

    if (response.status === 204) {
      return null;
    }

    return await response.json();
  },

  // ==========================================
  // CURRENT USER ID
  // ==========================================

  getCurrentUserId() {
    try {
      const user = JSON.parse(
        localStorage.getItem("ss_user_profile") || "{}"
      );

      const id = Number(
        user.id ?? user.Id ?? user.userId ?? user.UserId
      );

      return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  },

  // ==========================================
  // RECIPES
  // ==========================================

  getRecipes() {
    return this.request("/Recipes");
  },

  getRecipe(idOrSlug) {
    return this.request(
      `/Recipes/${encodeURIComponent(idOrSlug)}`
    );
  },

  addRecipe(data) {
    return this.request("/Recipes", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  createRecipe(data) {
    return this.addRecipe(data);
  },

  uploadRecipe(formData, idOrSlug = null) {
    const path = idOrSlug
      ? `/Recipes/${encodeURIComponent(idOrSlug)}/upload`
      : "/Recipes/upload";

    return this.requestForm(
      path,
      formData,
      idOrSlug ? "PUT" : "POST"
    );
  },

  updateRecipe(idOrSlug, data) {
    return this.request(
      `/Recipes/${encodeURIComponent(idOrSlug)}`,
      {
        method: "PUT",
        body: JSON.stringify(data)
      }
    );
  },

  deleteRecipe(idOrSlug) {
    return this.request(
      `/Recipes/${encodeURIComponent(idOrSlug)}`,
      { method: "DELETE" }
    );
  },

  // ==========================================
  // CATEGORIES
  // ==========================================

  getCategories() {
    return this.request("/Categories");
  },

  getVegCategories() {
    return this.request("/VegCategories");
  },

  getNonVegCategories() {
    return this.request("/NonVegCategories");
  },

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  signup(data) {
    return this.request("/Auth/signup", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  login(data) {
    return this.request("/Auth/login", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  // ==========================================
  // REVIEWS
  // ==========================================

  getReviews(recipeSlug) {
    return this.request(
      `/Reviews/recipe-slug/${encodeURIComponent(recipeSlug)}`
    );
  },

  getAllReviews() {
    return this.request("/Reviews");
  },

  addReview(data) {
    return this.request("/Reviews", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  updateReview(id, data) {
    return this.request(`/Reviews/${id}`, {
      method: "PUT",
      body: JSON.stringify(data)
    });
  },

  deleteReview(id) {
    return this.request(
      `/Reviews/${id}`,
      { method: "DELETE" }
    );
  },

  // ==========================================
  // FAVOURITES
  // Matches RecipeAPI/Controllers/FavouritesController.cs
  // ==========================================

  // Get favourites belonging to one user.
  getFavorites(userId = this.getCurrentUserId()) {
    const id = Number(userId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Please log in with a valid user ID.");
    }

    return this.request(`/Favourites/user/${id}`);
  },

  // British-spelling compatibility.
  getFavourites(userId = this.getCurrentUserId()) {
    return this.getFavorites(userId);
  },

  // Add a favourite. Pass { userId, recipeId }.
  // A numeric recipe ID alone uses the saved current-user ID.
  addFavorite(dataOrRecipeId, explicitUserId = null) {
    let userId;
    let recipeId;

    if (
      dataOrRecipeId &&
      typeof dataOrRecipeId === "object"
    ) {
      userId = Number(
        dataOrRecipeId.userId ?? dataOrRecipeId.UserId
      );

      recipeId = Number(
        dataOrRecipeId.recipeId ?? dataOrRecipeId.RecipeId
      );
    } else {
      userId = Number(
        explicitUserId ?? this.getCurrentUserId()
      );

      recipeId = Number(dataOrRecipeId);
    }

    if (
      !Number.isInteger(userId) || userId <= 0 ||
      !Number.isInteger(recipeId) || recipeId <= 0
    ) {
      throw new Error(
        "A valid user ID and recipe ID are required."
      );
    }

    return this.request("/Favourites", {
      method: "POST",
      body: JSON.stringify({
        userId,
        recipeId
      })
    });
  },

  // British-spelling compatibility.
  addFavourite(dataOrRecipeId, explicitUserId = null) {
    return this.addFavorite(
      dataOrRecipeId,
      explicitUserId
    );
  },

  // Remove a user's favourite recipe.
  removeFavorite(userId, recipeId) {
    const uid = Number(userId);
    const rid = Number(recipeId);

    if (
      !Number.isInteger(uid) || uid <= 0 ||
      !Number.isInteger(rid) || rid <= 0
    ) {
      throw new Error(
        "A valid user ID and recipe ID are required."
      );
    }

    return this.request(
      `/Favourites/user/${uid}/recipe/${rid}`,
      { method: "DELETE" }
    );
  },

  // British-spelling compatibility.
  removeFavourite(userId, recipeId) {
    return this.removeFavorite(userId, recipeId);
  },

  // Optional: for administrative/testing use only.
  // Returns all favourites, not just the current user's.
  getAllFavourites() {
    return this.request("/Favourites");
  },

  // ==========================================
  // USER PROFILE & ACCOUNT
  // ==========================================

  getProfile(userId = null) {
    const uid = userId || this.getCurrentUserId();
    if (uid) {
      return this.request(`/Users/${uid}`);
    }
    return this.request("/Users/profile");
  },

  updateProfile(data, userId = null) {
    const uid = userId || this.getCurrentUserId();
    if (uid) {
      return this.request(`/Users/${uid}`, {
        method: "PUT",
        body: JSON.stringify(data)
      });
    }
    return this.request("/Users/profile", {
      method: "PUT",
      body: JSON.stringify(data)
    });
  },

  uploadAvatar(file, userId = null) {
    const formData = new FormData();
    formData.append("file", file);
    const uid = userId || this.getCurrentUserId();
    const endpoint = uid ? `/Users/${uid}/photo` : "/Users/profile/photo";
    return this.requestForm(endpoint, formData, "POST");
  },

  recordRecipeView(recipeIdOrSlug) {
    try {
      if (!recipeIdOrSlug) return Promise.resolve(null);
      let sessionKey = localStorage.getItem("ss_viewer_key");
      if (!sessionKey) {
        sessionKey = "v_" + Math.random().toString(36).substring(2, 12) + "_" + Date.now().toString(36);
        localStorage.setItem("ss_viewer_key", sessionKey);
      }
      const uid = this.getCurrentUserId();
      return this.request(`/Recipes/${encodeURIComponent(recipeIdOrSlug)}/view`, {
        method: "POST",
        body: JSON.stringify({
          viewerUserId: uid,
          viewerSessionKey: sessionKey
        })
      }).catch(() => null);
    } catch {
      return Promise.resolve(null);
    }
  },

  getRecipeLikes(recipeIdOrSlug) {
    if (!recipeIdOrSlug) return Promise.resolve(null);
    return this.request(`/Recipes/${encodeURIComponent(recipeIdOrSlug)}/likes`, {
      method: "GET"
    }).catch(() => null);
  },

  toggleRecipeLike(recipeIdOrSlug) {
    if (!recipeIdOrSlug) return Promise.reject(new Error("Missing recipe ID"));
    const uid = this.getCurrentUserId();
    return this.request(`/Recipes/${encodeURIComponent(recipeIdOrSlug)}/like`, {
      method: "POST",
      body: JSON.stringify({ userId: uid })
    });
  },

  getChefChannel(chefId) {
    if (!chefId) return Promise.resolve(null);
    return this.request(`/Chefs/${encodeURIComponent(chefId)}`, {
      method: "GET"
    });
  },

  subscribeChef(chefId) {
    if (!chefId) return Promise.reject(new Error("Missing chef ID"));
    return this.request(`/Chefs/${encodeURIComponent(chefId)}/subscribe`, {
      method: "POST"
    });
  },

  unsubscribeChef(chefId) {
    if (!chefId) return Promise.reject(new Error("Missing chef ID"));
    return this.request(`/Chefs/${encodeURIComponent(chefId)}/subscribe`, {
      method: "DELETE"
    });
  },

  getToken() {
    try {
      return localStorage.getItem("ss_token");
    } catch {
      return null;
    }
  },

  getSubscriptions() {
    if (!this.getToken() && !this.getCurrentUserId()) {
      return Promise.resolve({ chefs: [], recipes: [] });
    }
    return this.request("/Chefs/subscriptions", {
      method: "GET"
    }).catch(() => ({ chefs: [], recipes: [] }));
  },

  getMySubscribers() {
    if (!this.getToken() && !this.getCurrentUserId()) {
      return Promise.resolve({ subscribersCount: 0, paidMembersCount: 0, freeSubscribersCount: 0, subscribers: [] });
    }
    return this.request("/Chefs/my-subscribers", { method: "GET" })
      .catch(() => this.request("/Subscriptions/my-subscribers", { method: "GET" }))
      .catch(() => ({ subscribersCount: 0, paidMembersCount: 0, freeSubscribersCount: 0, subscribers: [] }));
  },

  subscriptionCheckout(payload) {
    return this.request("/Subscriptions/checkout", {
      method: "POST",
      body: JSON.stringify(payload)
    }).catch(() => {
      // Fallback to purchasePass or purchaseCreatorPlan if older endpoint
      if (payload.SubscriptionType === "CreatorPlan") {
        return this.purchaseCreatorPlan({
          planTier: payload.PlanTier || "VipCreator",
          durationDays: payload.DurationDays || 30,
          paymentMethod: payload.PaymentMethod || "UPI"
        });
      }
      return this.purchasePass({
        passType: payload.SubscriptionType === "Gold" ? "Gold" : "ChefVip",
        chefIds: payload.ChefId ? [payload.ChefId] : (payload.ChefIds || []),
        durationDays: payload.DurationDays || 30,
        paymentMethod: payload.PaymentMethod || "UPI"
      });
    });
  },

  // ==========================================
  // PASSES, EARNINGS & SPONSORED ADS
  // ==========================================

  getPassPlans() {
    return this.request("/Passes/plans", { method: "GET" });
  },

  getPassChefs(q = "", vipOnly = false) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (vipOnly) params.set("vipOnly", "true");
    return this.request(`/Passes/chefs?${params.toString()}`, { method: "GET" });
  },

  getChefPassPreview(chefId, durationDays = 30) {
    return this.request(`/Passes/chef/${encodeURIComponent(chefId)}/preview?durationDays=${encodeURIComponent(durationDays)}`, { method: "GET" });
  },

  getGoldPassPreview(durationDays = 30) {
    return this.request(`/Passes/gold-preview?durationDays=${encodeURIComponent(durationDays)}`, { method: "GET" });
  },

  getMyAccess() {
    if (!this.getToken() && !this.getCurrentUserId()) {
      return Promise.resolve({ hasGoldPass: false, adFreeAll: false, unlockedChefIds: [], passes: [] });
    }
    return this.request("/Passes/history", { method: "GET" })
      .catch(() => this.request("/Passes/my-access", { method: "GET" }))
      .catch(() => ({ hasGoldPass: false, adFreeAll: false, unlockedChefIds: [], passes: [] }));
  },

  getSubscriptionHistory() {
    return this.getMyAccess();
  },

  getPassDetail(passId) {
    return this.request(`/Passes/access/${encodeURIComponent(passId)}`, { method: "GET" });
  },

  purchasePass(payload) {
    return this.request("/Passes/purchase", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  getMyCreatorPlan() {
    return this.request("/Passes/creator-plan", { method: "GET" })
      .catch(() => this.request("/Passes/my-creator-plan", { method: "GET" }));
  },

  getCreatorPlan() {
    return this.getMyCreatorPlan();
  },

  getChefPassStats() {
    return this.request("/Passes/chef-pass-stats", { method: "GET" });
  },

  purchaseCreatorPlan(payload) {
    return this.request("/Passes/creator-plan/purchase", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  getMyEarnings() {
    return this.request("/Passes/my-earnings", { method: "GET" }).catch(err => {
      if (typeof window !== "undefined" && typeof window.getFallbackChefEarnings === "function") {
        return window.getFallbackChefEarnings();
      }
      throw err;
    });
  },

  requestWithdrawal(payload) {
    return this.request("/Passes/withdraw", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  getActiveAds(placement = "") {
    const qs = placement ? `?placement=${encodeURIComponent(placement)}` : "";
    return this.request(`/Ads/active${qs}`, { method: "GET" }).catch(() => []);
  },

  recordAdImpression(adId) {
    if (!adId) return Promise.resolve(null);
    return this.request(`/Ads/${encodeURIComponent(adId)}/impression`, { method: "POST" }).catch(() => null);
  },

  recordAdClick(adId) {
    if (!adId) return Promise.resolve(null);
    return this.request(`/Ads/${encodeURIComponent(adId)}/click`, { method: "POST" }).catch(() => null);
  },

  // ==========================================
  // CHEF MEMBERSHIP & NOTIFICATIONS
  // ==========================================

  joinChefMembership(chefId) {
    if (!chefId) return Promise.reject(new Error("Missing chef ID"));
    return this.request(`/Chefs/${encodeURIComponent(chefId)}/join-membership`, {
      method: "POST"
    });
  },

  getNotifications() {
    return this.request("/Notifications", { method: "GET" }).catch(() => ({
      unreadCount: 0,
      notifications: []
    }));
  },

  markNotificationRead(id) {
    if (!id) return Promise.resolve(null);
    return this.request(`/Notifications/${encodeURIComponent(id)}/read`, {
      method: "POST"
    }).catch(() => null);
  },

  markAllNotificationsRead() {
    return this.request("/Notifications/read-all", {
      method: "POST"
    }).catch(() => null);
  },

  deleteNotification(id) {
    if (!id) return Promise.resolve(null);
    return this.request(`/Notifications/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }).catch(() => null);
  },

  clearAllNotifications() {
    return this.request("/Notifications/clear-all", {
      method: "DELETE"
    }).catch(() => null);
  },

  // ==========================================
  // CHEF STATUS / 24-HOUR STORY API
  // ==========================================

  getChefStatusFeed() {
    return this.request("/status/feed", { method: "GET" }).catch(() => []);
  },

  getMyChefStatuses() {
    return this.request("/status/my", { method: "GET" }).catch(() => ({ isChef: false, statuses: [] }));
  },

  getStatusViewers(statusId) {
    return this.request(`/status/${encodeURIComponent(statusId)}/viewers`, { method: "GET" }).catch(() => ({ viewers: [] }));
  },

  markStatusViewed(statusId) {
    return this.request(`/status/${encodeURIComponent(statusId)}/view`, { method: "POST" }).catch(() => null);
  },

  deleteChefStatus(statusId) {
    return this.request(`/status/${encodeURIComponent(statusId)}`, { method: "DELETE" });
  },

  postChefStatus(formData) {
    const token = localStorage.getItem("ss_token");
    const uid = this.getCurrentUserId();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (uid) headers["X-User-Id"] = String(uid);

    return fetch(`/api/status`, {
      method: "POST",
      headers,
      body: formData
    }).then(async res => {
      if (!res.ok) {
        let errData;
        try { errData = await res.json(); } catch {}
        throw new Error(errData?.message || "Failed to publish status");
      }
      return res.json();
    });
  },

  // ==========================================
  // WHATSAPP-STYLE CHAT API
  // ==========================================

  getChatConversations() {
    return this.request("/chat/conversations", { method: "GET" }).catch(() => []);
  },

  getChatContacts(query) {
    const q = query ? `?q=${encodeURIComponent(query)}` : "";
    return this.request(`/chat/contacts${q}`, { method: "GET" }).catch(() => []);
  },

  startChat(targetUserId) {
    return this.request("/chat/start", {
      method: "POST",
      body: JSON.stringify({ targetUserId })
    });
  },

  getChatConversation(conversationId) {
    return this.request(`/chat/conversations/${encodeURIComponent(conversationId)}`, {
      method: "GET"
    }).catch(() => null);
  },

  getChatMessages(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/messages`, {
      method: "GET"
    }).catch(() => []);
  },

  sendChatMessage(conversationId, formDataOrBody) {
    if (typeof FormData !== "undefined" && formDataOrBody instanceof FormData) {
      const token = localStorage.getItem("ss_token");
      const uid = this.getCurrentUserId();
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (uid) headers["X-User-Id"] = String(uid);

      return fetch(`/api/chat/${encodeURIComponent(conversationId)}/messages`, {
        method: "POST",
        headers,
        body: formDataOrBody
      }).then(async res => {
        if (!res.ok) {
          let errData;
          try { errData = await res.json(); } catch {}
          throw new Error(errData?.message || "Failed to send message");
        }
        return res.json();
      });
    }

    return this.request(`/chat/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify(formDataOrBody)
    });
  },

  toggleChatPin(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/pin`, {
      method: "PUT"
    });
  },

  toggleChatMute(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/mute`, {
      method: "PUT"
    });
  },

  clearChatMessages(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/clear`, {
      method: "POST"
    });
  },

  deleteChatConversation(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}`, {
      method: "DELETE"
    });
  },

  acceptChatRequest(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/accept`, {
      method: "POST"
    });
  },

  declineChatRequest(conversationId) {
    return this.request(`/chat/${encodeURIComponent(conversationId)}/decline`, {
      method: "POST"
    });
  },

  blockChatUser(userId, reason) {
    const qs = reason ? `?reason=${encodeURIComponent(reason)}` : "";
    return this.request(`/chat/block/${encodeURIComponent(userId)}${qs}`, {
      method: "POST"
    });
  },

  unblockChatUser(userId) {
    return this.request(`/chat/unblock/${encodeURIComponent(userId)}`, {
      method: "POST"
    });
  },

  getChatBlockedList() {
    return this.request("/chat/blocked-list", { method: "GET" }).catch(() => []);
  },

  getChatBlockStatus(userId) {
    return this.request(`/chat/block-status/${encodeURIComponent(userId)}`, {
      method: "GET"
    }).catch(() => ({ isBlockedByMe: false, hasBlockedMe: false }));
  },

  chatHeartbeat() {
    return this.request("/chat/heartbeat", { method: "POST" }).catch(() => ({
      unreadCount: 0,
      isOnline: false
    }));
  },

  getChatUnreadCount() {
    return this.request("/chat/unread-count", { method: "GET" }).catch(() => ({
      unreadCount: 0
    }));
  }
};
