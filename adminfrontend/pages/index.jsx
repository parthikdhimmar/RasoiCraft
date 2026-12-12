import React, { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import { adminApi } from "../lib/api";
import AlertDialog from "../components/AlertDialog";
import CategoryModal from "../components/CategoryModal";
import DetailModal from "../components/DetailModal";
import NavIcon from "../components/NavIcon";
import DashboardView from "../components/sections/DashboardView";
import RecipesView from "../components/sections/RecipesView";
import UsersView from "../components/sections/UsersView";
import CategoriesView from "../components/sections/CategoriesView";
import EngagementView from "../components/sections/EngagementView";
import ContactView from "../components/sections/ContactView";
import MonetizationView from "../components/sections/MonetizationView";
import PayoutsView from "../components/sections/PayoutsView";
import ChefMembershipsView from "../components/sections/ChefMembershipsView";
import HealthyRequestsView from "../components/sections/HealthyRequestsView";

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "dashboard" },
  { key: "chef_memberships", label: "Membership Passes", icon: "chef_memberships", badgeKey: "activeMembershipsCount" },
  { key: "user_subscriptions", label: "Chef Subscribers", icon: "user_subscriptions", badgeKey: "subscribersCount" },
  { key: "monetization", label: "Revenue & Finance", icon: "monetization" },
  { key: "payouts", label: "Chef Withdrawals", icon: "payouts", badgeKey: "pendingWithdrawalsCount", badgeTone: "amber", highlightIfPositive: true },
  { key: "healthy_requests", label: "Healthy Requests", icon: "healthy", badgeKey: "healthyRequestsCount", badgeTone: "emerald", highlightIfPositive: true },
  { key: "recipes", label: "All Recipes", icon: "recipes", badgeKey: "recipesCount" },
  { key: "trending", label: "Trending", icon: "trending", badgeKey: "trendingCount" },
  { key: "healthy", label: "Healthy", icon: "healthy", badgeKey: "healthyCount" },
  { key: "categories", label: "Categories", icon: "categories", badgeKey: "categoriesCount" },
  { key: "users", label: "Users & Chefs", icon: "users", badgeKey: "usersCount" },
  { key: "views", label: "Recipe Views", icon: "views", badgeKey: "viewsCount" },
  { key: "favourites", label: "Favourites", icon: "favourites", badgeKey: "favouritesCount" },
  { key: "reviews", label: "Reviews", icon: "reviews", badgeKey: "reviewsCount" },
  { key: "contact", label: "Contact Inbox", icon: "contact", badgeKey: "contactCount", unreadKey: "unreadContactCount" },
];

export default function AdminStudioPage() {
  const [section, setSection] = useState("dashboard");
  const [theme, setTheme] = useState("dark");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [stats, setStats] = useState(null);
  const [recipes, setRecipes] = useState([]);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [subscribersData, setSubscribersData] = useState(null);
  const [viewsData, setViewsData] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [monetizationData, setMonetizationData] = useState(null);
  const [adsList, setAdsList] = useState([]);

  const [detail, setDetail] = useState(null);
  const [categoryModal, setCategoryModal] = useState({ open: false, category: null });
  const [alertState, setAlertState] = useState({
    open: false,
    title: "",
    message: "",
    itemName: "",
    confirmLabel: "Delete",
    loading: false,
    onConfirm: null,
  });

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const savedTheme = typeof window !== "undefined" ? localStorage.getItem("rc_admin_theme") : null;
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
      if (document.body) {
        document.body.setAttribute("data-theme", theme);
      }
      if (theme === "light") {
        document.documentElement.classList.add("light-theme");
        document.documentElement.classList.remove("dark-theme");
        if (document.body) {
          document.body.classList.add("light-theme");
          document.body.classList.remove("dark-theme");
        }
      } else {
        document.documentElement.classList.add("dark-theme");
        document.documentElement.classList.remove("light-theme");
        if (document.body) {
          document.body.classList.add("dark-theme");
          document.body.classList.remove("light-theme");
        }
      }
      localStorage.setItem("rc_admin_theme", theme);
    }
  }, [theme]);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [
        statsRes,
        recipesRes,
        usersRes,
        categoriesRes,
        favouritesRes,
        reviewsRes,
        subscribersRes,
        viewsRes,
        contactsRes,
        monetizationRes,
        adsRes,
      ] = await Promise.all([
        adminApi.getStats(),
        adminApi.getRecipes(),
        adminApi.getUsers(),
        adminApi.getCategories(),
        adminApi.getFavourites(),
        adminApi.getReviews(),
        adminApi.getSubscribers(),
        adminApi.getViews(),
        adminApi.getContacts(),
        adminApi.getMonetization().catch(() => null),
        adminApi.getAds().catch(() => []),
      ]);

      setStats({
        ...(statsRes || {}),
        activePassesCount: monetizationRes?.companySummary?.activePassesCount ?? (statsRes?.activeUserPassesCount ?? 0),
        activeChefCreatorPlansCount: monetizationRes?.companySummary?.activeChefCreatorPlansCount ?? (statsRes?.activeChefCreatorPlansCount ?? 0),
        activeUserPassesCount: monetizationRes?.companySummary?.activeUserPassesCount ?? (statsRes?.activeUserPassesCount ?? 0),
        pendingWithdrawalsCount: (Array.isArray(monetizationRes?.payoutRequests)
          ? monetizationRes.payoutRequests.filter(p => p.status === 'Pending').length
          : (monetizationRes?.companySummary?.pendingWithdrawalsCount ?? (statsRes?.pendingWithdrawalsCount ?? 0))),
        publishedAdsCount: monetizationRes?.companySummary?.publishedAdsCount ?? (statsRes?.publishedAdsCount ?? 0),
      });
      setRecipes(Array.isArray(recipesRes) ? recipesRes : []);
      setUsers(Array.isArray(usersRes) ? usersRes : []);
      setCategories(Array.isArray(categoriesRes) ? categoriesRes : []);
      setFavourites(Array.isArray(favouritesRes) ? favouritesRes : []);
      setReviews(Array.isArray(reviewsRes) ? reviewsRes : []);
      setSubscribersData(subscribersRes || { totalSubscriptions: 0, channels: [], subscriptions: [] });
      setViewsData(viewsRes || { totalViews: 0, uniqueRecipesViewed: 0, byRecipe: [], recentLogs: [] });
      setContacts(Array.isArray(contactsRes) ? contactsRes : []);
      setMonetizationData(monetizationRes || null);
      setAdsList(Array.isArray(adsRes) ? adsRes : []);
    } catch (err) {
      setError(err.message || "Failed to connect to RecipeAPI on http://localhost:5001.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const navigateTo = (key) => {
    setSection(key);
    setSidebarOpen(false);
  };

  const handleOpenRecipe = async (recipe) => {
    setDetail({ kind: "recipe", data: recipe });
    try {
      const full = await adminApi.getRecipeById(recipe.id);
      setDetail({ kind: "recipe", data: full });
    } catch {
      // keep initial row snapshot
    }
  };

  const handleOpenRecipeById = async (recipeId) => {
    if (!recipeId) return;
    const local = recipes.find((r) => r.id === recipeId);
    if (local) setDetail({ kind: "recipe", data: local });
    try {
      const full = await adminApi.getRecipeById(recipeId);
      setDetail({ kind: "recipe", data: full });
    } catch (err) {
      showToast(err.message || "Unable to load recipe details.", "error");
    }
  };

  const handleOpenCategory = (cat, catRecipes) => {
    const matched =
      Array.isArray(catRecipes)
        ? catRecipes
        : recipes.filter(
            (r) => String(r.category || "").trim().toLowerCase() === String(cat?.name || "").trim().toLowerCase()
          );
    setDetail({ kind: "category", data: { category: cat, recipes: matched } });
  };

  const handleOpenUser = async (userOrId) => {
    const id = typeof userOrId === "object" ? userOrId?.id : userOrId;
    if (!id) return;
    if (typeof userOrId === "object") {
      setDetail({ kind: "user", data: userOrId });
    }
    try {
      const full = await adminApi.getUserDetail(id);
      setDetail({ kind: "user", data: full });
    } catch (err) {
      showToast(err.message || "Unable to load user details.", "error");
    }
  };

  const handleOpenUserById = (userId) => handleOpenUser(userId);

  const handleOpenContact = async (msg) => {
    setDetail({ kind: "contact", data: msg });
    if (!msg.isRead) {
      try {
        await adminApi.setContactRead(msg.id, true);
        setContacts((prev) => prev.map((c) => (c.id === msg.id ? { ...c, isRead: true } : c)));
        setDetail((prev) =>
          prev?.kind === "contact" && prev.data?.id === msg.id
            ? { kind: "contact", data: { ...prev.data, isRead: true } }
            : prev
        );
        const updatedStats = await adminApi.getStats().catch(() => null);
        if (updatedStats) setStats(updatedStats);
      } catch {
        // non-blocking
      }
    }
  };

  const handleOpenReview = (rev) => {
    setDetail({ kind: "review", data: rev });
  };

  const handleToggleRecipeFlag = async (recipe, flagName) => {
    if (flagName === "accessTier") {
      const cur = String(recipe.accessTier || (recipe.isVipOnly ? "Vip" : "Free")).toLowerCase();
      const nextTier = cur === "free" ? "Vip" : cur === "vip" ? "Gold" : "Free";
      const nextVip = nextTier !== "Free";
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipe.id ? { ...r, accessTier: nextTier, isVipOnly: nextVip } : r))
      );
      try {
        const updated = await adminApi.updateRecipeFlags(recipe.id, { accessTier: nextTier, isVipOnly: nextVip });
        setRecipes((prev) =>
          prev.map((r) =>
            r.id === recipe.id
              ? { ...r, accessTier: updated.accessTier || nextTier, isVipOnly: Boolean(updated.isVipOnly) }
              : r
          )
        );
        showToast(`#${recipe.id} ${recipe.name}: Access set to ${nextTier.toUpperCase()}`);
      } catch (err) {
        setRecipes((prev) =>
          prev.map((r) =>
            r.id === recipe.id ? { ...r, accessTier: recipe.accessTier, isVipOnly: recipe.isVipOnly } : r
          )
        );
        showToast(err.message || "Failed to update recipe access tier.", "error");
      }
      return;
    }

    const nextVal = !Boolean(recipe[flagName]);
    const payload =
      flagName === "isTrending"
        ? { isTrending: nextVal }
        : flagName === "isVipOnly"
        ? { isVipOnly: nextVal }
        : { isHealthy: nextVal };

    setRecipes((prev) => prev.map((r) => (r.id === recipe.id ? { ...r, [flagName]: nextVal } : r)));
    if (detail?.kind === "recipe" && detail.data?.id === recipe.id) {
      setDetail((prev) => ({
        ...prev,
        data: { ...prev.data, [flagName]: nextVal },
      }));
    }

    try {
      const updated = await adminApi.updateRecipeFlags(recipe.id, payload);
      setRecipes((prev) =>
        prev.map((r) =>
          r.id === recipe.id
            ? { ...r, isTrending: updated.isTrending, isHealthy: updated.isHealthy, isVipOnly: updated.isVipOnly }
            : r
        )
      );
      const freshStats = await adminApi.getStats().catch(() => null);
      if (freshStats) setStats((prev) => ({ ...(prev || {}), ...freshStats }));

      const label = flagName === "isTrending" ? "Trending" : flagName === "isVipOnly" ? "VIP Exclusive" : "Healthy";
      showToast(`#${recipe.id} ${recipe.name}: ${label} ${nextVal ? "enabled" : "disabled"}`);
    } catch (err) {
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipe.id ? { ...r, [flagName]: !nextVal } : r))
      );
      showToast(err.message || "Failed to update recipe flag.", "error");
    }
  };

  const handleHealthyDecision = async (recipeId, decision, note = "") => {
    try {
      const res = await adminApi.updateHealthyDecision(recipeId, { decision, note });
      setRecipes((prev) =>
        prev.map((r) =>
          r.id === recipeId
            ? {
                ...r,
                isHealthy: res.isHealthy,
                healthyStatus: res.healthyStatus,
                healthyReviewNote: res.healthyReviewNote,
                healthyReviewedAt: res.healthyReviewedAt,
              }
            : r
        )
      );
      const freshStats = await adminApi.getStats().catch(() => null);
      if (freshStats) setStats((prev) => ({ ...(prev || {}), ...freshStats }));
      showToast(
        decision === "Approved"
          ? `Recipe #${recipeId} approved as Certified Healthy!`
          : `Recipe #${recipeId} healthy certification rejected.`
      );
    } catch (err) {
      showToast(err.message || "Failed to update healthy decision.", "error");
    }
  };

  const handleToggleContactRead = async (msg) => {
    const nextRead = !msg.isRead;
    try {
      await adminApi.setContactRead(msg.id, nextRead);
      setContacts((prev) => prev.map((c) => (c.id === msg.id ? { ...c, isRead: nextRead } : c)));
      const freshStats = await adminApi.getStats().catch(() => null);
      if (freshStats) setStats(freshStats);
      showToast(`Message #${msg.id} marked as ${nextRead ? "Read" : "Unread"}`);
    } catch (err) {
      showToast(err.message || "Failed to update message status.", "error");
    }
  };

  const handleSaveCategory = async (formData, slugToEdit) => {
    if (slugToEdit) {
      await adminApi.updateCategory(slugToEdit, formData);
      showToast("Category updated successfully.");
    } else {
      await adminApi.createCategory(formData);
      showToast("Category created successfully.");
    }
    await loadAll(true);
  };

  const openDeleteConfirm = ({ title, message, itemName, confirmLabel = "Delete", action }) => {
    setAlertState({
      open: true,
      title,
      message,
      itemName,
      confirmLabel,
      loading: false,
      onConfirm: async () => {
        setAlertState((prev) => ({ ...prev, loading: true }));
        try {
          await action();
          setAlertState((prev) => ({ ...prev, open: false, loading: false }));
          await loadAll(true);
        } catch (err) {
          setAlertState((prev) => ({ ...prev, loading: false }));
          showToast(err.message || "Delete failed.", "error");
        }
      },
    });
  };

  const requestDeleteRecipe = (recipe) =>
    openDeleteConfirm({
      title: "Delete Recipe?",
      message: "This will permanently delete the recipe along with its ingredients, steps, reviews, favourites, and view logs.",
      itemName: `#${recipe.id} • ${recipe.name} (${recipe.slug})`,
      action: async () => {
        await adminApi.deleteRecipe(recipe.id);
        if (detail?.kind === "recipe" && detail.data?.id === recipe.id) setDetail(null);
        showToast(`Deleted recipe "${recipe.name}".`);
      },
    });

  const requestDeleteUser = (user) =>
    openDeleteConfirm({
      title: "Delete User Account?",
      message: "This will permanently delete the user, their channel subscriptions, favourites, and unassign their recipes.",
      itemName: `#${user.id} • ${user.name} (${user.email})`,
      action: async () => {
        await adminApi.deleteUser(user.id);
        if (detail?.kind === "user" && (detail.data?.id === user.id || detail.data?.user?.id === user.id)) {
          setDetail(null);
        }
        showToast(`Deleted user "${user.name}".`);
      },
    });

  const requestDeleteCategory = (cat) =>
    openDeleteConfirm({
      title: "Delete Category?",
      message: "This will remove the category record from the database.",
      itemName: `#${cat.id} • ${cat.name}`,
      action: async () => {
        await adminApi.deleteCategory(cat.id);
        showToast(`Deleted category "${cat.name}".`);
      },
    });

  const requestDeleteFavourite = (fav) =>
    openDeleteConfirm({
      title: "Remove Favourite?",
      message: "This removes the recipe from this user's saved favourites.",
      itemName: `Fav #${fav.id}: ${fav.userName} → ${fav.recipeName}`,
      action: async () => {
        await adminApi.deleteFavourite(fav.userId, fav.recipeId);
        showToast("Removed favourite record.");
      },
    });

  const requestDeleteReview = (rev) =>
    openDeleteConfirm({
      title: "Delete Review?",
      message: "This permanently removes the user rating and comment from the recipe.",
      itemName: `Review #${rev.id}: ${rev.userName} on ${rev.recipeName}`,
      action: async () => {
        await adminApi.deleteReview(rev.id);
        if (detail?.kind === "review" && detail.data?.id === rev.id) setDetail(null);
        showToast("Review deleted.");
      },
    });

  const requestDeleteSubscription = (sub) =>
    openDeleteConfirm({
      title: "Remove Channel Subscription?",
      message: "This unsubscribes the follower from the chef's channel and updates the database count.",
      itemName: `Sub #${sub.id}: ${sub.subscriberName} → ${sub.chefName}`,
      confirmLabel: "Remove Subscription",
      action: async () => {
        await adminApi.deleteSubscription(sub.id);
        showToast("Subscription removed.");
      },
    });

  const requestDeleteViewLog = (log) =>
    openDeleteConfirm({
      title: "Delete View Log?",
      message: "Removes this individual view tracking log entry and recalculates the recipe view count.",
      itemName: `Log #${log.id} (${log.recipeName})`,
      action: async () => {
        await adminApi.deleteViewLog(log.id);
        showToast("View log deleted.");
      },
    });

  const requestResetRecipeViews = (item) =>
    openDeleteConfirm({
      title: "Reset Recipe Views?",
      message: "This clears all view logs for this recipe and resets its view counter to 0.",
      itemName: `#${item.recipeId} ${item.recipeName} (${item.viewsCount} views)`,
      confirmLabel: "Reset to 0",
      action: async () => {
        await adminApi.resetRecipeViews(item.recipeId);
        showToast(`Reset views for "${item.recipeName}".`);
      },
    });

  const requestDeleteContact = (msg) =>
    openDeleteConfirm({
      title: "Delete Contact Message?",
      message: "This permanently removes this contact inquiry from the inbox.",
      itemName: `#${msg.id} • ${msg.name} — ${msg.subject}`,
      action: async () => {
        await adminApi.deleteContact(msg.id);
        if (detail?.kind === "contact" && detail.data?.id === msg.id) setDetail(null);
        showToast("Contact message deleted.");
      },
    });

  const handleProcessPayout = async (id, body) => {
    try {
      await adminApi.processPayout(id, body);
      showToast(`Payout #${id} marked as ${body.status}.`);
      await loadAll(true);
    } catch (err) {
      showToast(err.message || "Failed to update payout status.", "error");
    }
  };

  const handleCreateAd = async (formData) => {
    try {
      await adminApi.createAd(formData);
      showToast("Sponsored ad published successfully.");
      await loadAll(true);
    } catch (err) {
      showToast(err.message || "Failed to create sponsored ad.", "error");
      throw err;
    }
  };

  const handleToggleAdPublish = async (ad) => {
    try {
      await adminApi.updateAd(ad.id, { isPublished: !ad.isPublished });
      showToast(`Ad "${ad.title}" ${!ad.isPublished ? "published" : "paused"}.`);
      await loadAll(true);
    } catch (err) {
      showToast(err.message || "Failed to update ad status.", "error");
    }
  };

  const handleDeleteAd = (ad) =>
    openDeleteConfirm({
      title: "Delete Sponsored Ad?",
      message: "This removes the sponsored banner from public pages and deletes its ad record.",
      itemName: `#${ad.id} ${ad.title}`,
      action: async () => {
        await adminApi.deleteAd(ad.id);
        showToast("Sponsored ad deleted.");
      },
    });

  const activeNav = NAV_ITEMS.find((n) => n.key === section) || NAV_ITEMS[0];

  return (
    <>
      <Head>
        <title>RasoiCraft Admin Studio</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="rc-app">
        {sidebarOpen ? <div className="rc-mobile-backdrop" onClick={() => setSidebarOpen(false)} /> : null}

        <aside className={`rc-sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="rc-brand">
            <div className="rc-brand-logo-wrap">
              <img src={theme === "dark" ? "/logo-dark.png" : "/rasoicraft-login-logo.png"} alt="RasoiCraft Logo" className="rc-brand-logo-img" />
            </div>
            <div className="rc-brand-text">
              <div className="rc-brand-title">
                <span>Rasoi</span>
                <em>Craft</em>
              </div>
              <div className="rc-brand-sub">Admin Control Studio</div>
            </div>
          </div>

          <nav className="rc-nav">
            {NAV_ITEMS.map((item) => {
              const count = item.key === "chef_memberships"
                ? (stats?.activeMembershipsCount ?? ((stats?.activeChefCreatorPlansCount || 0) + (stats?.activeUserPassesCount || 0)))
                : (item.badgeKey && stats ? stats[item.badgeKey] : null);
              const unread = item.unreadKey && stats ? stats[item.unreadKey] : 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`rc-nav-item ${section === item.key ? "active" : ""}`}
                  onClick={() => navigateTo(item.key)}
                >
                  <span className="rc-nav-ico">
                    <NavIcon name={item.icon} size={19} />
                  </span>
                  <span className="rc-nav-label">{item.label}</span>
                  {unread > 0 ? <span className="rc-nav-unread-dot" title={`${unread} unread`} /> : null}
                  {typeof count === "number" ? (
                    <span
                      className={`rc-nav-badge ${unread > 0 ? "has-unread" : ""} ${
                        item.badgeTone ? `tone-${item.badgeTone}` : ""
                      } ${item.highlightIfPositive && count > 0 ? "highlight-pulse" : ""} ${
                        count > 0 ? "has-items" : "is-zero"
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="rc-sidebar-footer">
            <a
              href="http://localhost:3000"
              target="_blank"
              rel="noreferrer"
              className="rc-btn rc-btn-ghost rc-btn-full"
            >
              <NavIcon name="external" size={15} />
              <span>Open Public Site (:3000)</span>
            </a>
          </div>
        </aside>

        <div className="rc-main">
          <header className="rc-topbar">
            <div className="rc-topbar-left">
              <button
                type="button"
                className="rc-menu-btn"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Toggle menu"
              >
                ☰
              </button>
              <div className="rc-topbar-brand-mini">
                <img src={theme === "dark" ? "/logo-dark.png" : "/rasoicraft-login-logo.png"} alt="RasoiCraft" />
              </div>
              <div>
                <h1 className="rc-page-title">
                  <NavIcon name={activeNav.icon} size={20} className="rc-title-ico" />
                  <span>{activeNav.label}</span>
                </h1>
                <p className="rc-page-sub">
                  Connected to RecipeAPI (:5001) • Live SQL Server Admin
                </p>
              </div>
            </div>

            <div className="rc-topbar-right">
              <button
                type="button"
                className="rc-btn rc-btn-ghost"
                onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                title="Switch theme"
              >
                <NavIcon name={theme === "dark" ? "sun" : "moon"} size={15} />
                <span>{theme === "dark" ? "Light Theme" : "Dark Theme"}</span>
              </button>
              <button
                type="button"
                className="rc-btn rc-btn-primary"
                onClick={() => loadAll(false)}
                disabled={loading}
              >
                <NavIcon name="refresh" size={15} />
                <span>{loading ? "Syncing..." : "Refresh Data"}</span>
              </button>
            </div>
          </header>

          <main className="rc-content">
            {error ? (
              <div className="rc-error-banner">
                <div>
                  <strong>API Connection Error:</strong> {error}
                </div>
                <button type="button" className="rc-btn rc-btn-sm rc-btn-ghost" onClick={() => loadAll(false)}>
                  Retry
                </button>
              </div>
            ) : null}

            {loading && !stats ? (
              <div className="rc-loading-box">
                <div className="rc-spinner" />
                <p>Loading RasoiCraft Admin Studio...</p>
              </div>
            ) : (
              <>
                {section === "dashboard" ? (
                  <DashboardView
                    stats={stats}
                    monetizationData={monetizationData}
                    subscribersData={subscribersData}
                    adsList={adsList}
                    onNavigate={navigateTo}
                    onOpenRecipeById={handleOpenRecipeById}
                    onOpenUserById={handleOpenUserById}
                    onOpenContact={handleOpenContact}
                  />
                ) : null}

                {section === "chef_memberships" || section === "chef_passes" || section === "user_passes" ? (
                  <ChefMembershipsView
                    memberships={monetizationData?.passes || []}
                    creatorPlans={monetizationData?.creatorPlans || []}
                    onOpenUserById={handleOpenUserById}
                  />
                ) : null}

                {section === "user_subscriptions" ? (
                  <EngagementView
                    mode="subscribers"
                    subscribersData={subscribersData}
                    onOpenUserById={handleOpenUserById}
                    onRequestDeleteSubscription={requestDeleteSubscription}
                  />
                ) : null}

                {section === "recipes" ? (
                  <RecipesView
                    mode="recipes"
                    recipes={recipes}
                    categories={categories}
                    onOpenRecipe={handleOpenRecipe}
                    onToggleFlag={handleToggleRecipeFlag}
                    onRequestDelete={requestDeleteRecipe}
                  />
                ) : null}

                {section === "trending" ? (
                  <RecipesView
                    mode="trending"
                    recipes={recipes}
                    categories={categories}
                    onOpenRecipe={handleOpenRecipe}
                    onToggleFlag={handleToggleRecipeFlag}
                    onRequestDelete={requestDeleteRecipe}
                  />
                ) : null}

                {section === "healthy_requests" ? (
                  <HealthyRequestsView
                    recipes={recipes}
                    onOpenRecipe={handleOpenRecipe}
                    onDecision={handleHealthyDecision}
                  />
                ) : null}

                {section === "healthy" ? (
                  <RecipesView
                    mode="healthy"
                    recipes={recipes}
                    categories={categories}
                    onOpenRecipe={handleOpenRecipe}
                    onToggleFlag={handleToggleRecipeFlag}
                    onRequestDelete={requestDeleteRecipe}
                  />
                ) : null}

                {section === "categories" ? (
                  <CategoriesView
                    categories={categories}
                    recipes={recipes}
                    onOpenCategory={handleOpenCategory}
                    onAdd={() => setCategoryModal({ open: true, category: null })}
                    onEdit={(cat) => setCategoryModal({ open: true, category: cat })}
                    onRequestDelete={requestDeleteCategory}
                  />
                ) : null}

                {section === "users" ? (
                  <UsersView
                    users={users}
                    onOpenUser={handleOpenUser}
                    onRequestDelete={requestDeleteUser}
                  />
                ) : null}

                {section === "subscribers" ? (
                  <EngagementView
                    mode="subscribers"
                    subscribersData={subscribersData}
                    onOpenUserById={handleOpenUserById}
                    onRequestDeleteSubscription={requestDeleteSubscription}
                  />
                ) : null}

                {section === "views" ? (
                  <EngagementView
                    mode="views"
                    viewsData={viewsData}
                    onOpenRecipeById={handleOpenRecipeById}
                    onOpenUserById={handleOpenUserById}
                    onRequestDeleteViewLog={requestDeleteViewLog}
                    onRequestResetRecipeViews={requestResetRecipeViews}
                  />
                ) : null}

                {section === "favourites" ? (
                  <EngagementView
                    mode="favourites"
                    favourites={favourites}
                    onOpenRecipeById={handleOpenRecipeById}
                    onOpenUserById={handleOpenUserById}
                    onRequestDeleteFavourite={requestDeleteFavourite}
                  />
                ) : null}

                {section === "reviews" ? (
                  <EngagementView
                    mode="reviews"
                    reviews={reviews}
                    onOpenRecipeById={handleOpenRecipeById}
                    onOpenUserById={handleOpenUserById}
                    onOpenReview={handleOpenReview}
                    onRequestDeleteReview={requestDeleteReview}
                  />
                ) : null}

                {section === "contact" ? (
                  <ContactView
                    contacts={contacts}
                    onOpenContact={handleOpenContact}
                    onToggleRead={handleToggleContactRead}
                    onRequestDelete={requestDeleteContact}
                  />
                ) : null}

                {section === "monetization" ? (
                  <MonetizationView
                    monetizationData={monetizationData}
                    onOpenUserById={handleOpenUserById}
                  />
                ) : null}

                {section === "payouts" ? (
                  <PayoutsView
                    payouts={monetizationData?.payoutRequests || []}
                    onProcessPayout={handleProcessPayout}
                    onOpenUserById={handleOpenUserById}
                  />
                ) : null}
              </>
            )}
          </main>
        </div>

        <DetailModal
          detail={detail}
          onClose={() => setDetail(null)}
          onToggleRecipeFlag={handleToggleRecipeFlag}
          onOpenRecipeById={handleOpenRecipeById}
          onOpenUserById={handleOpenUserById}
          onEditCategory={(cat) => setCategoryModal({ open: true, category: cat })}
        />

        <CategoryModal
          open={categoryModal.open}
          category={categoryModal.category}
          onClose={() => setCategoryModal({ open: false, category: null })}
          onSave={handleSaveCategory}
        />

        <AlertDialog
          open={alertState.open}
          title={alertState.title}
          message={alertState.message}
          itemName={alertState.itemName}
          confirmLabel={alertState.confirmLabel}
          loading={alertState.loading}
          onCancel={() => !alertState.loading && setAlertState((prev) => ({ ...prev, open: false }))}
          onConfirm={alertState.onConfirm}
        />

        {toast ? (
          <div className={`rc-toast ${toast.type}`} key={toast.id}>
            <span>{toast.type === "error" ? "!" : "✓"}</span>
            <span>{toast.message}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}
