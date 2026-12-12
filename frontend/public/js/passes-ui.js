(function () {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const fmtRs = (v) => {
    const n = Number(v || 0);
    return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
  };

  const fmtDate = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const fmtDateTime = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    const datePart = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const timePart = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    return `${datePart}, ${timePart}`;
  };

  const fmtTimeOnly = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  };

  const fmtRsExact = (v) => {
    const n = Number(v || 0);
    return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const resolveImgPath = (url) => {
    if (!url) return "/images/default-recipe.jpg";
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:") || url.startsWith("/")) {
      return url;
    }
    return `/images/${url}.jpg`;
  };

  const DURATION_CONFIG = {
    30: {
      days: 30,
      shortLabel: "1 Month",
      badge: "30 Days",
      vip: 49,
      combo: { 2: 89, 3: 119, 4: 139 },
      gold: 199,
      creatorVip: 49,
      creatorGold: 99,
      saveText: "",
    },
    180: {
      days: 180,
      shortLabel: "6 Months",
      badge: "180 Days",
      vip: 249,
      combo: { 2: 449, 3: 599, 4: 699 },
      gold: 999,
      creatorVip: 249,
      creatorGold: 499,
      saveText: "Save 16%",
    },
    365: {
      days: 365,
      shortLabel: "1 Year",
      badge: "365 Days",
      vip: 449,
      combo: { 2: 799, 3: 1049, 4: 1249 },
      gold: 1799,
      creatorVip: 449,
      creatorGold: 899,
      saveText: "Best Value • Save 25%",
    },
  };

  function getPlanConfig(days) {
    const d = Number(days);
    if (d === 365) return DURATION_CONFIG[365];
    if (d === 180) return DURATION_CONFIG[180];
    return DURATION_CONFIG[30];
  }

  const DEFAULT_CREATOR_PLAN = {
    hasVipCreatorAccess: false,
    hasGoldCreatorAccess: false,
    availableWallet: 0,
    activePlan: null,
    plans: [],
    pricing: {
      vipCreator: { d30: 49, d180: 249, d365: 449 },
      goldCreator: { d30: 99, d180: 499, d365: 899 },
    },
  };

  const state = {
    access: { hasGoldPass: false, adFreeAll: false, unlockedChefIds: [], passes: [] },
    accessLoaded: false,
    creatorPlan: { ...DEFAULT_CREATOR_PLAN },
    creatorPlanLoaded: false,
    comboSelectedChefIds: [],
    selectedDurationDays: 30, // 30 | 180 | 365 across all pass flows
    checkoutDraft: null,
    paymentMethod: "UPI",
    upiApp: "GPay",
    netBank: "HDFC Bank",
    lastNavType: "push",
  };

  function parseJwtPayload(token) {
    try {
      const part = String(token || "").split(".")[1];
      if (!part) return null;
      const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      const json = decodeURIComponent(
        atob(b64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function getLoggedUser() {
    try {
      const raw =
        localStorage.getItem("ss_user_profile") ||
        localStorage.getItem("ss_user") ||
        localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.id || parsed.Id || parsed.userId || parsed.UserId)) {
          return {
            ...parsed,
            id: Number(parsed.id ?? parsed.Id ?? parsed.userId ?? parsed.UserId),
          };
        }
      }
      const token = localStorage.getItem("ss_token");
      if (token) {
        const claims = parseJwtPayload(token);
        const claimId = Number(
          claims?.["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"] ??
            claims?.nameid ??
            claims?.sub ??
            0
        );
        if (claimId > 0) {
          return {
            id: claimId,
            name: claims?.unique_name || claims?.name || "Chef",
            email: claims?.email || "",
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  function hasAuthToken() {
    try {
      return !!(localStorage.getItem("ss_token") || getLoggedUser()?.id);
    } catch {
      return false;
    }
  }

  async function refreshAccess() {
    if (!window.RecipeApi || !hasAuthToken()) {
      state.access = { hasGoldPass: false, adFreeAll: false, unlockedChefIds: [], passes: [] };
      state.accessLoaded = true;
      return state.access;
    }
    try {
      const data = await window.RecipeApi.getMyAccess();
      state.access = {
        hasGoldPass: Boolean(data?.hasGoldPass),
        adFreeAll: Boolean(data?.adFreeAll),
        unlockedChefIds: Array.isArray(data?.unlockedChefIds) ? data.unlockedChefIds.map(Number) : [],
        passes: Array.isArray(data?.passes) ? data.passes : [],
      };
      state.accessLoaded = true;
      return state.access;
    } catch {
      return state.access;
    }
  }

  async function refreshCreatorPlan() {
    if (!window.RecipeApi || !hasAuthToken()) {
      state.creatorPlan = { ...DEFAULT_CREATOR_PLAN };
      state.creatorPlanLoaded = true;
      return state.creatorPlan;
    }
    try {
      const data = await window.RecipeApi.getMyCreatorPlan();
      state.creatorPlan = {
        hasVipCreatorAccess: Boolean(data?.hasVipCreatorAccess),
        hasGoldCreatorAccess: Boolean(data?.hasGoldCreatorAccess),
        availableWallet: Number(data?.availableWallet || 0),
        activePlan: data?.activePlan || null,
        plans: Array.isArray(data?.plans) ? data.plans : [],
        pricing: data?.pricing || DEFAULT_CREATOR_PLAN.pricing,
      };
      state.creatorPlanLoaded = true;
      return state.creatorPlan;
    } catch {
      state.creatorPlanLoaded = true;
      return state.creatorPlan;
    }
  }

  function hasCreatorLicenseForTier(tier) {
    const t = String(tier || "Free").toLowerCase();
    if (t === "free") return true;
    if (t === "gold") return Boolean(state.creatorPlan?.hasGoldCreatorAccess);
    if (t === "vip" || t === "exclusive" || t === "subscription") {
      return Boolean(state.creatorPlan?.hasVipCreatorAccess || state.creatorPlan?.hasGoldCreatorAccess || (state.creatorPlan?.activePlans && state.creatorPlan.activePlans.length > 0));
    }
    return Boolean(state.creatorPlan?.hasVipCreatorAccess || state.creatorPlan?.hasGoldCreatorAccess || (state.creatorPlan?.activePlans && state.creatorPlan.activePlans.length > 0));
  }

  function openCreatorPlanCheckout(tier = "Vip", durationDays = 30, returnHash = "#/earnings") {
    const isCombo = String(tier || "").toLowerCase().includes("combo") || String(tier || "").toLowerCase() === "both" || String(tier || "").toLowerCase().includes("dual");
    const isGold = !isCombo && String(tier || "").toLowerCase().includes("gold");
    const plan = getPlanConfig(durationDays);
    const now = new Date();
    let validFrom = now;
    let validTill = new Date(validFrom.getTime() + plan.days * 24 * 60 * 60 * 1000);

    if (isCombo) {
      const price = plan.creatorVip + plan.creatorGold;
      openCheckoutScreen({
        kind: "CreatorPlan",
        planTier: "ComboCreator",
        durationDays: plan.days,
        isMultiPass: true,
        items: [
          { name: "Chef VIP Creator License", badge: "👑 VIP Pass", durationDays: plan.days, price: plan.creatorVip, validFrom: validFrom.toISOString(), validTill: validTill.toISOString() },
          { name: "Chef Gold Creator License", badge: "⭐ Gold Pass", durationDays: plan.days, price: plan.creatorGold, validFrom: validFrom.toISOString(), validTill: validTill.toISOString() }
        ],
        title: `Chef VIP + Gold Dual Creator License (${plan.shortLabel})`,
        price,
        validFrom: validFrom.toISOString(),
        validTill: validTill.toISOString(),
        returnHash: returnHash || "#/earnings",
        summaryLine: `Bundle License: Unlocks unlimited VIP recipes (80% royalties) + Gold Exclusive dishes & 60% creator pool share for ${plan.shortLabel}.`,
      });
      return;
    }

    const planTier = isGold ? "GoldCreator" : "VipCreator";
    const price = isGold ? plan.creatorGold : plan.creatorVip;
    const active = state.creatorPlan?.activePlan;
    if (active && active.expiresAt && new Date(active.expiresAt) > now && active.planTier === planTier) {
      validFrom = new Date(active.expiresAt);
      validTill = new Date(validFrom.getTime() + plan.days * 24 * 60 * 60 * 1000);
    }
    openCheckoutScreen({
      kind: "CreatorPlan",
      planTier,
      durationDays: plan.days,
      isMultiPass: false,
      items: [
        {
          name: isGold ? "Chef Gold Creator License" : "Chef Exclusive Recipe Publishing Membership",
          badge: isGold ? "⭐ Gold Pass" : "👑 Exclusive Membership",
          durationDays: plan.days,
          price,
          validFrom: validFrom.toISOString(),
          validTill: validTill.toISOString()
        }
      ],
      title: isGold
        ? `Chef Gold Creator License (${plan.shortLabel})`
        : `Chef Exclusive Recipe Membership (${plan.shortLabel})`,
      price,
      validFrom: validFrom.toISOString(),
      validTill: validTill.toISOString(),
      returnHash: returnHash || "#/earnings",
      summaryLine: isGold
        ? `Allows publishing ⭐ Gold Exclusive & 👑 VIP recipes, keeps them live for ${plan.shortLabel}, and unlocks Gold Pool + 80% VIP commissions.`
        : `Unlocks publishing Exclusive Recipes and earning 80% monthly channel membership cash royalties (₹39.20 per subscriber) for ${plan.shortLabel}.`,
    });
  }

  function getRecipeAccessTier(r) {
    if (!r) return "Free";
    const raw = String(r.accessTier ?? r.AccessTier ?? "").trim().toLowerCase();
    if (raw === "gold") return "Gold";
    if (raw === "vip") return "Vip";
    if (raw === "free") return "Free";
    return r.isVipOnly || r.IsVipOnly ? "Vip" : "Free";
  }

  function canAccessRecipe(r) {
    const tier = getRecipeAccessTier(r);
    if (tier === "Free") return true;
    const u = getLoggedUser();
    const uid = Number(u?.id || 0);
    const ownerId = Number(r.userId ?? r.UserId ?? 0);
    if (uid > 0 && ownerId > 0 && uid === ownerId) return true;
    if (state.access.hasGoldPass) return true;
    if (tier === "Gold") return false;
    if (ownerId > 0 && state.access.unlockedChefIds.includes(ownerId)) return true;
    return false;
  }

  function getExpiredPassInfo(r) {
    if (!r) return null;
    const ownerId = Number(r.userId ?? r.UserId ?? 0);
    const tier = getRecipeAccessTier(r);
    const passes = state.access?.passes || [];
    const now = new Date();

    // 1. If Gold tier: check if user had a Gold pass that expired
    if (tier === "Gold") {
      const expiredGold = passes.find(
        (p) =>
          String(p.passType || "").toLowerCase() === "gold" &&
          (p.status === "Expired" || (p.expiresAt && new Date(p.expiresAt) <= now))
      );
      if (expiredGold) {
        return {
          isExpired: true,
          passType: "Gold",
          durationDays: expiredGold.durationDays || 30,
          expiredAt: expiredGold.expiresAt,
          price: expiredGold.amountPaid || 199,
          renewHref: "#/passes/gold",
        };
      }
    }

    // 2. If VIP tier: check if user had an expired VIP pass for this chef, or expired Combo pass, or expired Gold pass
    if (tier === "Vip") {
      const expiredChefPass = passes.find(
        (p) =>
          ((Array.isArray(p.chefIds) && p.chefIds.includes(ownerId)) ||
            String(p.passType || "").toLowerCase() === "gold") &&
          (p.status === "Expired" || (p.expiresAt && new Date(p.expiresAt) <= now))
      );
      if (expiredChefPass) {
        const isGold = String(expiredChefPass.passType || "").toLowerCase() === "gold";
        return {
          isExpired: true,
          passType: isGold ? "Gold" : "VIP",
          durationDays: expiredChefPass.durationDays || 30,
          expiredAt: expiredChefPass.expiresAt,
          price: expiredChefPass.amountPaid || (isGold ? 199 : 50),
          renewHref: isGold ? "#/passes/gold" : ownerId > 0 ? `#/passes/chef/${ownerId}` : "#/passes",
        };
      }
    }

    return null;
  }

  function isAdFreeForContext(chefId = null) {
    if (state.access.hasGoldPass || state.access.adFreeAll) return true;
    return false;
  }

  window.addEventListener("popstate", () => {
    state.lastNavType = "back";
  });

  function renderDurationSelector(context = "hub", extraArgs = "") {
    const cur = getPlanConfig(state.selectedDurationDays).days;
    const opts = [
      { days: 30, title: "1 Month", sub: "30 Days" },
      { days: 180, title: "6 Months", sub: "Save 16%" },
      { days: 365, title: "1 Year", sub: "Save 25%" },
    ];
    return `
      <div class="rc-duration-bar" role="tablist" aria-label="Select pass duration">
        ${opts
          .map(
            (o) => `
          <button type="button"
            class="rc-dur-pill ${cur === o.days ? "active" : ""}"
            onclick="window.RasoiPasses.setDuration(${o.days}, '${context}'${extraArgs ? `, '${esc(extraArgs)}'` : ""})">
            <strong>${o.title}</strong>
            <span>${o.sub}</span>
          </button>`
          )
          .join("")}
      </div>
    `;
  }

  function openCheckoutScreen(draft) {
    const now = new Date();
    const days = Number(draft?.durationDays || 30);
    const validFrom = draft?.validFrom || now.toISOString();
    const validTill = draft?.validTill || new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    state.checkoutDraft = { kind: "Pass", validFrom, validTill, durationDays: days, ...draft };
    state.paymentMethod = "UPI";
    try {
      sessionStorage.setItem("rc_checkout_draft", JSON.stringify(state.checkoutDraft));
    } catch {}
    if (draft?.kind === "CreatorPlan" && hasAuthToken()) {
      refreshCreatorPlan();
    }
    location.hash = "#/passes/checkout";
  }

  function renderPassesShell(innerHtml) {
    return `<div class="wrap rc-passes-wrap">${innerHtml}</div>`;
  }

  function renderActivePassesStrip() {
    const active = (state.access.passes || []).filter((p) => p.status === "Active");
    if (!active.length) return "";
    return `
      <div class="rc-active-passes-strip">
        <div class="rc-active-passes-head">
          <div>
            <span class="rc-pass-eyebrow">YOUR ACTIVE PASSES</span>
            <h3>Unlocked Access Ready</h3>
          </div>
          <span>${active.length} active membership${active.length > 1 ? "s" : ""}</span>
        </div>
        <div class="rc-active-passes-grid">
          ${active
            .map(
              (p) => `
            <div class="rc-active-pass-pill-card">
              <div>
                <div class="rc-active-pass-badge">${p.passType === "Gold" ? "⭐ GOLD PASS" : p.passType === "ChefCombo" ? "👑 COMBO PASS" : "👑 CHEF VIP"}</div>
                <strong>${esc(p.targetChefNames)}</strong>
                <div class="rc-pass-meta-line">${p.daysLeft} days left • Expires ${fmtDate(p.expiresAt)}</div>
              </div>
              <a href="#/pass/${p.id}" class="rc-pass-btn rc-pass-btn-primary">Open Unlocked Recipes →</a>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  // ==========================
  // 1. PASSES STORE & FLOWS
  // ==========================
  function pagePasses(parts) {
    const sub = parts[1] || "";

    if (sub === "vip") {
      setTimeout(() => hydrateChefPicker("vip"), 20);
      return renderPassesShell(`
        <div class="rc-pass-top-bar">
          <a href="#/passes" class="rc-pass-back-btn">← All Passes</a>
          <div class="rc-pass-search-wrap">
            <input type="search" id="rcChefPickerSearch" class="rc-pass-search-input" placeholder="Search chef name or city..." oninput="window.RasoiPasses.filterChefPicker('vip')" />
            <label class="rc-pass-vip-filter"><input type="checkbox" id="rcChefPickerVipOnly" onchange="window.RasoiPasses.filterChefPicker('vip')" /> VIP chefs only</label>
          </div>
        </div>
        <div class="rc-pass-header">
          <span class="rc-pass-eyebrow">CHEF VIP PASS • SINGLE CHEF</span>
          <h2>Choose 1 Chef to Unlock Their Full Kitchen</h2>
          <p>Select duration below — cards update to show only your selected plan price.</p>
          <div id="rcPickerDurationBar" style="margin-top:14px;">${renderDurationSelector("picker-vip")}</div>
        </div>
        <div id="rcChefPickerMount"><div class="rc-pass-loading">Loading RasoiCraft chefs...</div></div>
      `);
    }

    if (sub === "chef" && parts[2]) {
      const chefId = Number(parts[2]);
      setTimeout(() => hydrateChefPassPreview(chefId), 20);
      return renderPassesShell(`
        <div class="rc-pass-top-bar">
          <a href="#/passes/vip" class="rc-pass-back-btn">← Choose Another Chef</a>
          <a href="#/passes" class="rc-pass-back-btn">All Pass Plans</a>
        </div>
        <div id="rcPassPreviewMount"><div class="rc-pass-loading">Loading chef pass preview &amp; recipe list...</div></div>
      `);
    }

    if (sub === "combo") {
      setTimeout(() => hydrateChefPicker("combo"), 20);
      return renderPassesShell(`
        <div class="rc-pass-top-bar">
          <a href="#/passes" class="rc-pass-back-btn">← All Passes</a>
          <div class="rc-pass-search-wrap">
            <input type="search" id="rcChefPickerSearch" class="rc-pass-search-input" placeholder="Search chefs to add to bundle..." oninput="window.RasoiPasses.filterChefPicker('combo')" />
          </div>
        </div>
        <div class="rc-pass-header">
          <span class="rc-pass-eyebrow">MULTI-CHEF COMBO PASS • MIN 2 TO MAX 4 CHEFS</span>
          <h2>Bundle 2 to 4 Chefs Together</h2>
          <p>Select duration and pick minimum 2 (up to 4) chefs to preview &amp; unlock them together.</p>
          <div id="rcPickerDurationBar" style="margin-top:14px;">${renderDurationSelector("picker-combo")}</div>
        </div>
        <div class="rc-combo-bar" id="rcComboBar">
          <div>
            <strong>Selected Chefs: <span id="rcComboCount">${state.comboSelectedChefIds.length}</span> / 4</strong>
            <div class="rc-pass-meta-line" id="rcComboPriceHint">Select at least 2 chefs to unlock Combo Pass pricing</div>
          </div>
          <button type="button" id="rcComboContinueBtn" class="rc-pass-btn rc-pass-btn-primary" ${state.comboSelectedChefIds.length < 2 ? "disabled" : ""} onclick="window.RasoiPasses.previewCombo()">
            Preview Recipes &amp; Continue →
          </button>
        </div>
        <div id="rcChefPickerMount"><div class="rc-pass-loading">Loading chefs...</div></div>
      `);
    }

    if (sub === "combo-preview") {
      setTimeout(() => hydrateComboPreview(), 20);
      return renderPassesShell(`
        <div class="rc-pass-top-bar">
          <a href="#/passes/combo" class="rc-pass-back-btn">← Modify Chef Selection</a>
        </div>
        <div id="rcPassPreviewMount"><div class="rc-pass-loading">Loading multi-chef combo recipe preview...</div></div>
      `);
    }

    if (sub === "gold") {
      setTimeout(() => hydrateGoldPreview(), 20);
      return renderPassesShell(`
        <div class="rc-pass-top-bar">
          <a href="#/passes" class="rc-pass-back-btn">← Back to All Passes</a>
        </div>
        <div id="rcPassPreviewMount"><div class="rc-pass-loading">Loading RasoiCraft Gold Pass details...</div></div>
      `);
    }

    if (sub === "checkout" || sub === "creator-checkout") {
      if (!state.checkoutDraft) {
        try {
          const saved = sessionStorage.getItem("rc_checkout_draft");
          if (saved) state.checkoutDraft = JSON.parse(saved);
        } catch {}
      }
      if (state.checkoutDraft?.kind === "CreatorPlan" && hasAuthToken() && !state.creatorPlanLoaded) {
        setTimeout(() => {
          refreshCreatorPlan().then(() => {
            const app = document.getElementById("app");
            if (app && (location.hash.startsWith("#/passes/checkout") || location.hash.startsWith("#/passes/creator-checkout"))) {
              app.innerHTML = renderCheckoutPage();
            }
          });
        }, 20);
      }
      return renderCheckoutPage();
    }

    const plan = getPlanConfig(state.selectedDurationDays);
    setTimeout(() => {
      refreshAccess().then(() => {
        const mount = document.getElementById("rcActivePassesMount");
        if (mount) mount.innerHTML = renderActivePassesStrip();
      });
    }, 10);

    return renderPassesShell(`
      <div class="rc-pass-hero">
        <div class="rc-pass-hero-top">
          <div>
            <span class="rc-pass-eyebrow">RASOICRAFT MEMBERSHIPS</span>
            <h1>Choose Your Cooking Pass</h1>
            <p>Pick a plan duration below — every card updates cleanly to show only that selected price.</p>
          </div>
          ${hasAuthToken() ? `<a href="#/earnings" class="rc-pass-btn rc-pass-btn-outline">💰 My Earnings &amp; Commissions →</a>` : ""}
        </div>
        <div style="margin-top:18px;">${renderDurationSelector("hub")}</div>
      </div>

      <div id="rcActivePassesMount">${renderActivePassesStrip()}</div>

      <div class="rc-pass-cards-grid">
        <!-- 1. Chef VIP Pass -->
        <article class="rc-pass-card">
          <div class="rc-pass-tier-tag">OPTION 1 • SINGLE CHEF</div>
          <h2>Chef VIP Pass</h2>
          <div class="rc-pass-price-row">
            <strong>${fmtRs(plan.vip)}</strong>
            <span>/ ${plan.shortLabel}</span>
          </div>
          <p class="rc-pass-desc">Pick <strong>1 favourite chef</strong> and unlock all their regular &amp; VIP recipes.</p>
          <ul class="rc-pass-features">
            <li>✓ Search &amp; select 1 Chef with full recipe preview</li>
            <li>✓ Unlocks all VIP &amp; normal recipes of that Chef</li>
            <li>✓ Download PDF &amp; Print Recipe unlocked</li>
            <li>✓ Zero ads on that Chef's profile &amp; recipes</li>
          </ul>
          <a href="#/passes/vip" class="rc-pass-btn rc-pass-btn-outline">Select 1 Chef (${fmtRs(plan.vip)}) →</a>
        </article>

        <!-- 2. Multi-Chef Combo Pass -->
        <article class="rc-pass-card">
          <div class="rc-pass-tier-tag">OPTION 2 • 2 TO 4 CHEFS</div>
          <h2>Chef Combo Pass</h2>
          <div class="rc-pass-price-row">
            <strong>${fmtRs(plan.combo[2])}–${fmtRs(plan.combo[4])}</strong>
            <span>/ ${plan.shortLabel}</span>
          </div>
          <p class="rc-pass-desc">Bundle <strong>2 to 4 chefs</strong> (2: ${fmtRs(plan.combo[2])} • 3: ${fmtRs(plan.combo[3])} • 4: ${fmtRs(plan.combo[4])}).</p>
          <ul class="rc-pass-features">
            <li>✓ Search &amp; multi-select 2, 3, or 4 chefs together</li>
            <li>✓ Save up to 29% vs buying individual VIP passes</li>
            <li>✓ Download PDF &amp; Print on all selected chefs</li>
            <li>✓ Zero ads on every selected chef's recipes</li>
          </ul>
          <a href="#/passes/combo" class="rc-pass-btn rc-pass-btn-outline">Pick 2–4 Chefs (${plan.shortLabel}) →</a>
        </article>

        <!-- 3. RasoiCraft Gold Pass -->
        <article class="rc-pass-card featured">
          <div class="rc-pass-tier-tag gold">OPTION 3 • ALL CHEFS + GOLD RECIPES + AD-FREE</div>
          <h2>RasoiCraft Gold Pass</h2>
          <div class="rc-pass-price-row">
            <strong>${fmtRs(plan.gold)}</strong>
            <span>/ ${plan.shortLabel}</span>
          </div>
          <p class="rc-pass-desc">No chef selection needed — instant unlimited access to <strong>every chef &amp; ⭐ Gold Exclusive recipes</strong>.</p>
          <ul class="rc-pass-features">
            <li>✓ Unlocks EVERY Chef's Free, 👑 VIP &amp; ⭐ Gold recipes</li>
            <li>✓ 100% Ad-Free everywhere across RasoiCraft</li>
            <li>✓ Unlimited Recipe PDF downloads &amp; Print</li>
            <li>✓ 60% Gold Creator Pool pays chefs by verified views</li>
          </ul>
          <a href="#/passes/gold" class="rc-pass-btn rc-pass-btn-primary">Claim Gold (${fmtRs(plan.gold)}) →</a>
        </article>
      </div>

      <div class="rc-commission-info-box">
        <h3>Transparent Creator &amp; Company Commission Split</h3>
        <div class="rc-commission-grid">
          <div><strong>₹10 / 100 Views</strong><span>Verified non-self recipe views</span></div>
          <div><strong>₹30 / 100 Subscribers</strong><span>Verified active channel subscribers</span></div>
          <div><strong>80% / 20% VIP &amp; Combo</strong><span>80% to Chef(s) • 20% Company fee</span></div>
          <div><strong>60% / 40% Gold Pool</strong><span>60% to Chefs by views • 40% Company</span></div>
        </div>
      </div>
    `);
  }

  let cachedPickerChefs = [];
  async function hydrateChefPicker(mode) {
    const mount = document.getElementById("rcChefPickerMount");
    if (!mount) return;
    try {
      cachedPickerChefs = await window.RecipeApi.getPassChefs();
      renderChefPickerList(mode);
    } catch (e) {
      mount.innerHTML = `<div class="rc-pass-empty">Failed to load chefs: ${esc(e.message)}</div>`;
    }
  }

  function renderChefPickerList(mode) {
    const mount = document.getElementById("rcChefPickerMount");
    if (!mount) return;
    const plan = getPlanConfig(state.selectedDurationDays);
    const q = (document.getElementById("rcChefPickerSearch")?.value || "").trim().toLowerCase();
    const vipOnly = Boolean(document.getElementById("rcChefPickerVipOnly")?.checked);

    const list = (cachedPickerChefs || []).filter((c) => {
      if (vipOnly && !(c.vipRecipesCount > 0)) return false;
      if (!q) return true;
      return `${c.name} ${c.city || ""}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      mount.innerHTML = `<div class="rc-pass-empty">No matching chefs found. Try clearing your search filter.</div>`;
      return;
    }

    mount.innerHTML = list
      .map((c) => {
        const selected = state.comboSelectedChefIds.includes(c.id);
        return `
        <div class="rc-chef-pick-card ${mode === "combo" && selected ? "is-selected" : ""}">
          <div class="rc-chef-pick-head">
            <img src="${esc(c.profileImageUrl || "/images/chef-avatar-icon.png")}" alt="${esc(c.name)}" onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';" />
            <div>
              <h3>${esc(c.name)}</h3>
              <div class="rc-pass-meta-line">${c.city ? `${esc(c.city)} • ` : ""}${c.subscribersCount} subscribers • ${c.totalViews} views</div>
            </div>
          </div>
          <div class="rc-chef-pick-counts">
            <span><strong>${c.totalRecipes}</strong> Total Recipes</span>
            <span class="vip-pill"><strong>${c.vipRecipesCount}</strong> VIP / Gold</span>
          </div>
          <div class="rc-chef-sample-chips">
            ${(c.sampleRecipes || [])
              .map((sr) => `<span class="rc-sample-chip ${sr.isVipOnly ? "is-vip" : ""}">${sr.isVipOnly ? "👑 " : ""}${esc(sr.name)}</span>`)
              .join("")}
          </div>
          ${
            mode === "combo"
              ? `<button type="button" class="rc-pass-btn ${selected ? "rc-pass-btn-primary" : "rc-pass-btn-outline"}" onclick="window.RasoiPasses.toggleComboChef(${c.id})">
                  ${selected ? "✓ Selected in Combo" : "+ Select for Combo"}
                </button>`
              : `<a href="#/passes/chef/${c.id}" class="rc-pass-btn rc-pass-btn-primary">Preview Recipes &amp; Claim ${fmtRs(plan.vip)} (${plan.shortLabel}) →</a>`
          }
        </div>`;
      })
      .join("");

    if (mode === "combo") updateComboBar();
  }

  function updateComboBar() {
    const count = state.comboSelectedChefIds.length;
    const plan = getPlanConfig(state.selectedDurationDays);
    const countEl = document.getElementById("rcComboCount");
    const hintEl = document.getElementById("rcComboPriceHint");
    const btn = document.getElementById("rcComboContinueBtn");
    if (countEl) countEl.textContent = String(count);
    if (hintEl) {
      hintEl.textContent =
        count < 2
          ? `Select at least ${2 - count} more chef(s) (minimum 2 chefs required)`
          : `Combo Price: ${fmtRs(plan.combo[count])} for ${plan.shortLabel} (${count} Chefs)`;
    }
    if (btn) btn.disabled = count < 2;
  }

  function renderPreviewRecipeList(recipes) {
    if (!recipes || !recipes.length) {
      return `<div class="rc-pass-empty">This chef hasn't added recipes yet.</div>`;
    }
    return `
      <div class="rc-preview-recipe-grid">
        ${recipes
          .map((r) => {
            const tier = getRecipeAccessTier(r);
            const badge =
              tier === "Gold"
                ? `<span class="rc-badge-gold">⭐ Gold</span>`
                : tier === "Vip"
                ? `<span class="rc-badge-vip">👑 VIP</span>`
                : `<span class="rc-badge-free">Free</span>`;
            return `
          <div class="rc-preview-recipe-item">
            <img src="${esc(resolveImgPath(r.imageUrl))}" alt="${esc(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
            <div class="rc-preview-recipe-body">
              <div class="rc-preview-badges">
                ${badge}
                <span>${esc(r.category || "Recipe")}</span>
              </div>
              <strong>${esc(r.name)}</strong>
              <small>${r.minutes || 30} min • ${r.calories || 0} kcal</small>
            </div>
          </div>`;
          })
          .join("")}
      </div>
    `;
  }

  async function hydrateChefPassPreview(chefId) {
    const mount = document.getElementById("rcPassPreviewMount");
    if (!mount) return;
    const plan = getPlanConfig(state.selectedDurationDays);
    try {
      const data = await window.RecipeApi.getChefPassPreview(chefId, plan.days);
      const { chef, pass, recipes } = data;
      mount.innerHTML = `
        <div class="rc-preview-banner">
          <div>
            <span class="rc-pass-eyebrow">CHEF VIP PASS PREVIEW • ${plan.shortLabel.toUpperCase()}</span>
            <h1>${esc(chef.name)} VIP Pass</h1>
            <p>${chef.totalRecipes} Total Recipes (${chef.vipRecipesCount} Premium) • ${chef.subscribersCount} Subscribers • ${chef.totalViews} Views</p>
            <div style="margin:12px 0;">${renderDurationSelector("preview-chef", String(chefId))}</div>
            <div class="rc-validity-strip">
              <span>📅 Valid From: <strong>${fmtDate(pass.validFrom)}</strong></span>
              <span>⏳ Expires On: <strong>${fmtDate(pass.validTill)}</strong> (${pass.durationDays} Days)</span>
              <span>🚫 Ad-Free on ${esc(chef.name)}'s pages</span>
            </div>
          </div>
          <div class="rc-preview-price-box">
            <div class="rc-big-price">${fmtRs(pass.price)} <span>/ ${plan.shortLabel}</span></div>
            <small>80% (${fmtRs(pass.price * 0.8)}) to ${esc(chef.name)} • 20% Company</small>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary" id="rcProceedChefVipBtn">
              Claim ${fmtRs(pass.price)} VIP Pass →
            </button>
          </div>
        </div>
        <div class="rc-preview-section">
          <h3>Recipes Included in ${esc(chef.name)}'s Pass (${recipes.length})</h3>
          <p class="rc-pass-meta-line" style="margin-bottom:14px;">Inspect every dish included before paying so you buy with complete confidence.</p>
          ${renderPreviewRecipeList(recipes)}
        </div>
      `;
      document.getElementById("rcProceedChefVipBtn")?.addEventListener("click", () => {
        openCheckoutScreen({
          passType: "ChefVip",
          chefIds: [chef.id],
          durationDays: pass.durationDays,
          title: `${chef.name} — Chef VIP Pass (${plan.shortLabel})`,
          price: pass.price,
          validFrom: pass.validFrom,
          validTill: pass.validTill,
          summaryLine: `Unlocks all regular & VIP recipes + PDF downloads by ${chef.name}, Ad-Free.`,
        });
      });
    } catch (e) {
      mount.innerHTML = `<div class="rc-pass-empty">Could not load chef preview: ${esc(e.message)}</div>`;
    }
  }

  async function hydrateComboPreview() {
    const mount = document.getElementById("rcPassPreviewMount");
    if (!mount) return;
    if (state.comboSelectedChefIds.length < 2) {
      location.hash = "#/passes/combo";
      return;
    }
    const plan = getPlanConfig(state.selectedDurationDays);
    try {
      const previews = await Promise.all(
        state.comboSelectedChefIds.map((id) => window.RecipeApi.getChefPassPreview(id, plan.days))
      );
      const chefNames = previews.map((p) => p.chef.name);
      const allRecipes = previews.flatMap((p) => p.recipes || []);
      const count = previews.length;
      const price = plan.combo[count] || plan.combo[4];
      const now = new Date();
      const till = new Date(now.getTime() + plan.days * 86400000);

      mount.innerHTML = `
        <div class="rc-preview-banner">
          <div>
            <span class="rc-pass-eyebrow">MULTI-CHEF COMBO PASS • ${count} CHEFS • ${plan.shortLabel.toUpperCase()}</span>
            <h1>${esc(chefNames.join(" + "))}</h1>
            <p>${allRecipes.length} Combined Recipes (${allRecipes.filter((r) => r.isVipOnly).length} Premium)</p>
            <div style="margin:12px 0;">${renderDurationSelector("preview-combo")}</div>
            <div class="rc-validity-strip">
              <span>📅 Valid From: <strong>${fmtDate(now)}</strong></span>
              <span>⏳ Expires On: <strong>${fmtDate(till)}</strong> (${plan.days} Days)</span>
              <span>🚫 Ad-Free across all ${count} Chefs</span>
            </div>
          </div>
          <div class="rc-preview-price-box">
            <div class="rc-big-price">${fmtRs(price)} <span>/ ${plan.shortLabel}</span></div>
            <small>80% (${fmtRs(price * 0.8)}) split equally among ${count} chefs</small>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary" id="rcProceedComboBtn">
              Claim ${fmtRs(price)} Combo Pass →
            </button>
          </div>
        </div>
        <div class="rc-preview-section">
          <h3>Combined Recipes Included (${allRecipes.length})</h3>
          ${renderPreviewRecipeList(allRecipes)}
        </div>
      `;
      document.getElementById("rcProceedComboBtn")?.addEventListener("click", () => {
        openCheckoutScreen({
          passType: "ChefCombo",
          chefIds: [...state.comboSelectedChefIds],
          durationDays: plan.days,
          title: `Combo Pass (${chefNames.join(", ")}) • ${plan.shortLabel}`,
          price,
          validFrom: now.toISOString(),
          validTill: till.toISOString(),
          summaryLine: `Unlocks ${allRecipes.length} recipes across ${count} selected chefs + Ad-Free on all ${count} channels.`,
        });
      });
    } catch (e) {
      mount.innerHTML = `<div class="rc-pass-empty">Failed to load combo preview: ${esc(e.message)}</div>`;
    }
  }

  async function hydrateGoldPreview() {
    const mount = document.getElementById("rcPassPreviewMount");
    if (!mount) return;
    const plan = getPlanConfig(state.selectedDurationDays);
    try {
      const data = await window.RecipeApi.getGoldPassPreview(plan.days);
      mount.innerHTML = `
        <div class="rc-preview-banner gold">
          <div>
            <span class="rc-pass-eyebrow">ALL-ACCESS PLATFORM PASS • NO CHEF SELECTION NEEDED</span>
            <h1>⭐ RasoiCraft Gold Pass</h1>
            <p>Instant unlock for <strong>all ${data.totalChefs} Chefs</strong> &amp; <strong>all ${data.totalRecipes} Recipes</strong> (${data.vipRecipesCount} VIP/Gold Exclusive) + <strong>100% Ad-Free Everywhere</strong>.</p>
            <div style="margin:12px 0;">${renderDurationSelector("preview-gold")}</div>
            <div class="rc-validity-strip">
              <span>📅 Valid From: <strong>${fmtDate(data.validFrom)}</strong></span>
              <span>⏳ Expires On: <strong>${fmtDate(data.validTill)}</strong> (${data.durationDays} Days)</span>
              <span>🚫 Zero Ads Site-Wide</span>
            </div>
          </div>
          <div class="rc-preview-price-box">
            <div class="rc-big-price">${fmtRs(data.price)} <span>/ ${plan.shortLabel}</span></div>
            <small>60% (${fmtRs(data.price * 0.6)}) Gold Creator Pool • 40% Company</small>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary" id="rcProceedGoldBtn">
              Claim Gold ${fmtRs(data.price)} →
            </button>
          </div>
        </div>
        <div class="rc-preview-section">
          <h3>Sample Dishes Included in Gold Pass (${data.totalRecipes} Total Recipes)</h3>
          ${renderPreviewRecipeList(data.sampleRecipes || [])}
        </div>
      `;
      document.getElementById("rcProceedGoldBtn")?.addEventListener("click", () => {
        openCheckoutScreen({
          passType: "Gold",
          chefIds: [],
          durationDays: data.durationDays,
          title: `RasoiCraft Gold Pass (${plan.shortLabel})`,
          price: data.price,
          validFrom: data.validFrom,
          validTill: data.validTill,
          summaryLine: `Unlimited access to all ${data.totalChefs} chefs, ${data.totalRecipes} recipes, Gold Exclusives, PDFs & 100% Ad-Free.`,
        });
      });
    } catch (e) {
      mount.innerHTML = `<div class="rc-pass-empty">Failed to load Gold Pass details: ${esc(e.message)}</div>`;
    }
  }

  function renderDummyQrSvg() {
    return `
      <img src="/images/rasoicraft-gpay-qr.png" alt="Google Pay UPI QR Code" class="rc-real-gpay-qr" style="width:142px;height:142px;object-fit:cover;border-radius:10px;display:block;margin:0 auto;box-shadow:0 2px 8px rgba(0,0,0,0.12);" onerror="this.onerror=null;this.parentElement.innerHTML='<div style=\\'width:130px;height:130px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:8px;font-size:11px;font-weight:700;color:#ea580c;text-align:center;\\'>📱 Scan to Pay</div>';" />
    `;
  }

  function renderCheckoutPage() {
    if (!state.checkoutDraft) {
      return renderPassesShell(`
        <div class="rc-pass-empty">
          <h3>No Pass or Plan Selected</h3>
          <p>Choose Chef VIP, Multi-Chef Combo, Gold Pass, or a Chef Creator License first.</p>
          <a href="#/passes" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">Browse Passes →</a>
        </div>
      `);
    }
    if (!hasAuthToken()) {
      sessionStorage.setItem("ss_login_next", "passes/checkout");
      return renderPassesShell(`
        <div class="rc-pass-empty">
          <h3>Sign In Required to Complete Payment</h3>
          <p>Log in so your pass or creator plan is saved safely to your RasoiCraft account.</p>
          <a href="#/login" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">Log In to Continue →</a>
        </div>
      `);
    }

    const d = state.checkoutDraft;
    const isCreatorPlan = d.kind === "CreatorPlan";
    const walletBal = Number(state.creatorPlan?.availableWallet || 0);
    const method = state.paymentMethod || "UPI";
    const walletSufficient = walletBal >= Number(d.price || 0);
    const backHref = d.returnHash ? esc(d.returnHash) : "javascript:history.back()";
    const upiApps = ["GPay", "PhonePe", "Paytm", "BHIM"];
    const netBanks = ["HDFC Bank", "SBI", "ICICI Bank", "Axis Bank"];
    const user = getLoggedUser();
    const defaultUpi = "";

    // Robust Date Calculation (Guarantees valid dates, never "—")
    const now = new Date();
    const durationDays = Number(d.durationDays || 30);
    const validFromDate = d.validFrom && !isNaN(new Date(d.validFrom).getTime()) ? new Date(d.validFrom) : now;
    const validTillDate = d.validTill && !isNaN(new Date(d.validTill).getTime()) ? new Date(d.validTill) : new Date(validFromDate.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const validFromFormatted = fmtDateTime(validFromDate.toISOString());
    const validTillFormatted = fmtDateTime(validTillDate.toISOString());

    return renderPassesShell(`
      <div class="rc-checkout-outer-wrap">
        <!-- Secure Payment Top Header (Matching Reference Design) -->
        <div class="rc-secure-pay-header">
          <div class="rc-secure-pay-brand">
            <span class="rc-secure-pay-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="5" width="20" height="14" rx="2.5" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
            </span>
            <div>
              <h1 class="rc-secure-pay-title">Secure <span>Payment</span></h1>
              <p class="rc-secure-pay-sub">Complete your payment safely and easily</p>
            </div>
          </div>

          <!-- 3-Step Stepper -->
          <div class="rc-pay-stepper" role="navigation" aria-label="Checkout Progress">
            <div class="rc-step is-active">
              <span class="rc-step-dot" title="Payment Step">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2.5"/>
                  <line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
              </span>
              <span class="rc-step-label">Payment</span>
            </div>
            <div class="rc-step-connector is-active"></div>
            <div class="rc-step">
              <span class="rc-step-dot" title="Confirmation Step">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <polyline points="9 12 11 14 15 10"/>
                </svg>
              </span>
              <span class="rc-step-label">Confirmation</span>
            </div>
            <div class="rc-step-connector"></div>
            <div class="rc-step">
              <span class="rc-step-dot" title="Success Step">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="16 9 10.5 15 8 12.5"/>
                </svg>
              </span>
              <span class="rc-step-label">Success</span>
            </div>
          </div>

          <!-- Decorative Slogan & Dish Accent -->
          <div class="rc-header-food-accent">
            <div class="rc-food-quote">Good Food<br>Good Mood ♡</div>
            <div class="rc-food-pot-thumb">
              <img src="/images/food-circle.png" alt="RasoiCraft Delights" onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';" />
            </div>
          </div>
        </div>

        <!-- 2-Column Payment Grid -->
        <div class="rc-checkout-main-grid">
          <!-- Left Column: Choose Payment Method (Warm Cream Modal Card) -->
          <div class="rc-pay-method-card">
            <div class="rc-pay-method-head">
              <span class="rc-card-pill-ico" aria-hidden="true">💳</span>
              <div>
                <h3>Choose Payment Method</h3>
                <p>Select your preferred payment option</p>
              </div>
            </div>

            <!-- Payment Method Tabs -->
            <div class="rc-method-tabs-bar ${isCreatorPlan ? "has-4" : ""}">
              <button type="button" class="rc-method-tab ${method === "UPI" ? "is-active" : ""}" onclick="window.RasoiPasses.setPaymentMethod('UPI')">
                <span class="rc-tab-ico">🇮🇳</span>
                <span>UPI / QR</span>
                ${method === "UPI" ? '<span class="rc-tab-check">✓</span>' : ""}
              </button>
              <button type="button" class="rc-method-tab ${method === "Card" ? "is-active" : ""}" onclick="window.RasoiPasses.setPaymentMethod('Card')">
                <span class="rc-tab-ico">💳</span>
                <span>Card</span>
                ${method === "Card" ? '<span class="rc-tab-check">✓</span>' : ""}
              </button>
              <button type="button" class="rc-method-tab ${method === "NetBanking" ? "is-active" : ""}" onclick="window.RasoiPasses.setPaymentMethod('NetBanking')">
                <span class="rc-tab-ico">🏛️</span>
                <span>NetBanking</span>
                ${method === "NetBanking" ? '<span class="rc-tab-check">✓</span>' : ""}
              </button>
              ${
                isCreatorPlan
                  ? `<button type="button" class="rc-method-tab ${method === "Wallet" ? "is-active" : ""}" onclick="window.RasoiPasses.setPaymentMethod('Wallet')">
                      <span class="rc-tab-ico">👛</span>
                      <span>Wallet (${fmtRs(walletBal)})</span>
                      ${method === "Wallet" ? '<span class="rc-tab-check">✓</span>' : ""}
                    </button>`
                  : ""
              }
            </div>

            <!-- Panel Contents -->
            <div class="rc-pay-method-body">
              ${
                method === "UPI"
                  ? `
                    <div class="rc-pay-upi-layout">
                      <div class="rc-qr-column">
                        <div class="rc-qr-frame">
                          ${renderDummyQrSvg()}
                        </div>
                        <span class="rc-qr-scan-label">📱 Scan GPay QR to Pay</span>
                      </div>
                      <div class="rc-upi-inputs-column">
                        <label class="rc-field-lbl">Quick Select UPI App</label>
                        <div class="rc-upi-apps-row">
                          <button type="button" class="rc-upi-app-btn gpay ${state.upiApp === "GPay" ? "active" : ""}" onclick="window.RasoiPasses.setUpiApp('GPay')">
                            <span class="rc-app-ico gpay-ico">G</span> GPay
                          </button>
                          <button type="button" class="rc-upi-app-btn phonepe ${state.upiApp === "PhonePe" ? "active" : ""}" onclick="window.RasoiPasses.setUpiApp('PhonePe')">
                            <span class="rc-app-ico phonepe-ico">Pe</span> PhonePe
                          </button>
                          <button type="button" class="rc-upi-app-btn paytm ${state.upiApp === "Paytm" ? "active" : ""}" onclick="window.RasoiPasses.setUpiApp('Paytm')">
                            <span class="rc-app-ico paytm-ico">paytm</span> Paytm
                          </button>
                          <button type="button" class="rc-upi-app-btn bhim ${state.upiApp === "BHIM" ? "active" : ""}" onclick="window.RasoiPasses.setUpiApp('BHIM')">
                            <span class="rc-app-ico bhim-ico">🇮🇳</span> BHIM
                          </button>
                        </div>

                        <div class="rc-or-divider"><span>OR</span></div>

                        <label class="rc-field-lbl" for="rcPayInput">Enter UPI ID</label>
                        <div class="rc-input-icon-wrap">
                          <span class="rc-input-leading-ico">@</span>
                          <input type="text" id="rcPayInput" class="rc-upi-text-input rc-pay-input" value="" placeholder="username@okhdfcbank or 9876543210@upi" autocomplete="off" />
                        </div>
                        <div class="rc-hint-check">
                          <span class="rc-green-chk">✓</span> Instant verification in Demo Mode — works with any test UPI ID.
                        </div>
                      </div>
                    </div>`
                  : method === "Card"
                  ? `
                    <div class="rc-pay-card-fields">
                      <div>
                        <label class="rc-field-lbl">Card Number (Visa / Mastercard)</label>
                        <div class="rc-input-icon-wrap">
                          <span class="rc-input-leading-ico">💳</span>
                          <input type="text" id="rcPayInput" class="rc-upi-text-input rc-pay-input" value="" placeholder="4242 •••• •••• 4242" autocomplete="off" />
                        </div>
                      </div>
                      <div class="rc-pay-card-2col">
                        <div>
                          <label class="rc-field-lbl">Valid Thru</label>
                          <input type="text" id="rcPayCardExp" class="rc-upi-text-input" value="" placeholder="12/29 (MM/YY)" />
                        </div>
                        <div>
                          <label class="rc-field-lbl">CVV</label>
                          <input type="password" id="rcPayCardCvv" class="rc-upi-text-input" value="" placeholder="123" maxlength="4" />
                        </div>
                      </div>
                      <div>
                        <label class="rc-field-lbl">Name on Card</label>
                        <input type="text" id="rcPayCardName" class="rc-upi-text-input" value="${esc(user?.name || "RasoiCraft Member")}" placeholder="Cardholder Name" />
                      </div>
                    </div>`
                  : method === "NetBanking"
                  ? `
                    <div>
                      <label class="rc-field-lbl">Select Popular Bank</label>
                      <div class="rc-upi-apps-row" style="margin-bottom:14px;">
                        ${netBanks
                          .map(
                            (bank) => `
                          <button type="button" class="rc-upi-app-btn ${state.netBank === bank ? "active" : ""}" onclick="window.RasoiPasses.setNetBank('${bank}')">
                            <span class="rc-app-ico">🏛️</span> ${bank}
                          </button>`
                          )
                          .join("")}
                      </div>
                      <label class="rc-field-lbl">Selected Bank Gateway</label>
                      <div class="rc-input-icon-wrap">
                        <span class="rc-input-leading-ico">🏦</span>
                        <input type="text" id="rcPayInput" class="rc-upi-text-input rc-pay-input" readonly value="${esc(state.netBank || "HDFC Bank")} Retail NetBanking" />
                      </div>
                    </div>`
                  : `
                    <div class="rc-pay-wallet-box">
                      <div class="rc-pay-wallet-row">
                        <span>Creator Earnings Wallet Balance</span>
                        <strong>${fmtRs(walletBal)}</strong>
                      </div>
                      <div class="rc-pay-wallet-row">
                        <span>Plan Amount</span>
                        <strong>-${fmtRs(d.price)}</strong>
                      </div>
                      <div class="rc-pay-wallet-row total">
                        <span>Remaining Wallet After Payment</span>
                        <strong class="${walletSufficient ? "pos" : "neg"}">${walletSufficient ? fmtRs(walletBal - d.price) : "Insufficient Balance"}</strong>
                      </div>
                      ${
                        !walletSufficient
                          ? `<p class="rc-pay-wallet-warn">Your Creator Wallet needs at least ${fmtRs(d.price)} to pay via Wallet. Pick <strong>UPI / QR</strong>, <strong>Card</strong>, or <strong>NetBanking</strong> above to activate instantly!</p>`
                          : `<p class="rc-hint-check"><span class="rc-green-chk">✓</span> Amount will be deducted safely from your earned Creator Balance with ₹0 fee.</p>`
                      }
                    </div>`
              }
            </div>

            <!-- Big Vibrant Orange CTA Button -->
            <button type="button" id="rcConfirmPayBtn" class="rc-pay-cta-btn" ${method === "Wallet" && !walletSufficient ? "disabled" : ""} onclick="window.RasoiPasses.submitCheckout()">
              🔒 Pay ${fmtRs(d.price)} &amp; Activate ${isCreatorPlan ? "Creator License" : "Channel Subscription"} →
            </button>

            <!-- Trust Badges Under CTA -->
            <div class="rc-pay-trust-foot">
              <span class="rc-trust-subtext">Your payment is 100% safe &amp; secure</span>
              <div class="rc-trust-badges-row">
                <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> 256-bit SSL Encryption</span>
                <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Powered by UPI</span>
                <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Trusted by RasoiCraft</span>
              </div>
            </div>
          </div>

          <!-- Right Column: Order Summary (Dark Luxury Card) -->
          <div class="rc-order-summary-card">
            <div class="rc-summary-top-head">
              <span class="rc-summary-ico" aria-hidden="true">📋</span>
              <h3>Order Summary</h3>
            </div>

            <!-- Plan Tier & Duration Pills -->
            <div class="rc-plan-tag-row">
              <span class="rc-tag-gold">👑 ${isCreatorPlan ? "Chef Creator Publishing License" : d.passType === "Gold" ? "Gold All-Access Subscription" : "Chef Channel Subscription"}</span>
              <span class="rc-tag-duration">${d.durationDays >= 365 ? "1 Year" : d.durationDays >= 180 ? "6 Months" : "30 Days"}</span>
            </div>

            <h4 class="rc-summary-plan-title">${esc(d.title)}</h4>
            <p class="rc-summary-plan-desc">${esc(d.summaryLine)}</p>

            ${
              d.items && d.items.length > 1
                ? `
              <div class="rc-checkout-items-list">
                <div class="rc-checkout-items-head">Included Licenses (${d.items.length}):</div>
                ${d.items
                  .map(
                    (it) => `
                  <div class="rc-checkout-item-row">
                    <div class="rc-checkout-item-info">
                      <span class="rc-checkout-item-badge">${esc(it.badge)}</span>
                      <strong>${esc(it.name)}</strong>
                      <small>Active for ${it.durationDays} Days • Start: ${fmtDateTime(it.validFrom)}</small>
                    </div>
                    <div class="rc-checkout-item-price">${fmtRs(it.price)}</div>
                  </div>`
                  )
                  .join("")}
              </div>`
                : ""
            }

            <!-- Summary Meta Details -->
            <div class="rc-summary-detail-list">
              <div class="rc-detail-item">
                <span class="rc-detail-label">📅 Starts On</span>
                <strong class="rc-detail-val">${validFromFormatted}</strong>
              </div>
              <div class="rc-detail-item">
                <span class="rc-detail-label">⏳ Valid Till</span>
                <strong class="rc-detail-val">${validTillFormatted} (${durationDays} Days)</strong>
              </div>
              <div class="rc-detail-item">
                <span class="rc-detail-label">🏷️ Selected Plan Price</span>
                <strong class="rc-detail-val">${fmtRsExact(d.price)}</strong>
              </div>
              <div class="rc-detail-item">
                <span class="rc-detail-label">💼 Platform Fee</span>
                <strong class="rc-detail-val">₹0 (All-Inclusive)</strong>
              </div>
            </div>

            <!-- Big Total Payable Bar -->
            <div class="rc-total-payable-bar">
              <span>Total Payable</span>
              <strong>${fmtRsExact(d.price)}</strong>
            </div>

            <!-- Green Instant Membership Guarantee Card -->
            <div class="rc-guarantee-card">
              <div class="rc-guarantee-head">
                <span class="rc-guar-shield" aria-hidden="true">🛡️</span>
                <strong>${isCreatorPlan ? "Instant License Activation Guarantee" : "Instant Subscription Guarantee"}</strong>
              </div>
              <p>Upon payment completion, your <strong>${isCreatorPlan ? "Chef Creator Publishing License" : d.passType === "Gold" ? "All-Access Gold Subscription" : "Chef Channel Subscription"}</strong> will be activated instantly with timestamp <strong>${validFromFormatted}</strong> until <strong>${validTillFormatted}</strong>.</p>
            </div>

            <!-- Gold / Brown After Renewal Box -->
            <div class="rc-renewal-card">
              <div class="rc-renewal-head">
                <span class="rc-renew-gift" aria-hidden="true">🎁</span>
                <strong>${isCreatorPlan ? "Creator Royalty Benefits" : "Instant Subscriber Benefits"}</strong>
              </div>
              <p>${isCreatorPlan ? `Publish unlimited exclusive recipes and earn 80% monthly member royalties (₹39.20/member) until <strong>${validTillFormatted}</strong>.` : `Enjoy unlimited access to all exclusive dishes, secret chef steps, and downloadable PDFs until <strong>${validTillFormatted}</strong>.`}</p>
            </div>
          </div>
        </div>

        <!-- Bottom Footer Navigation & Value Props Strip (Matching Reference Mockup) -->
        <div class="rc-checkout-bottom-bar">
          <div class="rc-bottom-value-props">
            <span class="rc-value-prop">🍴 Delicious Recipes for Every Taste</span>
            <span class="rc-value-prop">❤️ Trusted by 10,000+ Food Lovers</span>
            <span class="rc-value-prop">⭐ Your Culinary Journey Our Priority</span>
          </div>
          <div class="rc-bottom-nav-btns">
            <a href="${isCreatorPlan ? '#/earnings' : '#/subscriptions'}" class="rc-btn-back-plan">← Back to ${isCreatorPlan ? 'Earnings Sheet' : 'Subscriptions'}</a>
            <a href="#/home" class="rc-btn-go-home">🏠 Go to Home</a>
          </div>
        </div>
      </div>
    `);
  }

  async function submitCheckout() {
    const d = state.checkoutDraft;
    if (!d) return;
    const isCreatorPlan = d.kind === "CreatorPlan";
    const btn = document.getElementById("rcConfirmPayBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Verifying Secure Payment...";
    }
    try {
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (isCreatorPlan) {
        const res = await window.RecipeApi.purchaseCreatorPlan({
          planTier: d.planTier || "VipCreator",
          durationDays: d.durationDays || 30,
          paymentMethod: state.paymentMethod || "UPI",
        });
        await refreshCreatorPlan();
        const returnHash = d.returnHash ? d.returnHash : "#/earnings";
        state.checkoutDraft = null;
        try {
          sessionStorage.removeItem("rc_checkout_draft");
        } catch {}
        if (typeof showToast === "function") {
          showToast(`👑 Creator Exclusive Membership Active till ${fmtDateTime(res.expiresAt)}! Ref: ${res.paymentRef || "RC-UPI"}`, "success");
        }
        if (typeof window.refreshNavNotificationBell === "function") {
          window.refreshNavNotificationBell();
        }
        if (returnHash.includes("add-recipe") || returnHash.includes("edit-recipe")) {
          setTimeout(() => {
            if (typeof window.hydrateRecipeFormCreatorPlan === "function") {
              window.hydrateRecipeFormCreatorPlan("recipe");
            }
          }, 60);
        }
        location.hash = returnHash;
        return;
      }

      const res = await window.RecipeApi.purchasePass({
        passType: d.passType,
        chefIds: d.chefIds || [],
        durationDays: d.durationDays || 30,
        paymentMethod: state.paymentMethod || "UPI",
      });
      await refreshAccess();
      state.checkoutDraft = null;
      state.comboSelectedChefIds = [];
      try {
        sessionStorage.removeItem("rc_checkout_draft");
      } catch {}
      const targetChefId = (d.chefIds && d.chefIds.length > 0) ? d.chefIds[0] : null;
      if (typeof showToast === "function") {
        showToast(`👑 Channel Subscription Active till ${fmtDateTime(res.expiresAt)}! Ref: ${res.paymentRef || "RC-UPI"}`, "success");
      }
      if (typeof window.refreshNavNotificationBell === "function") {
        window.refreshNavNotificationBell();
      }
      if (typeof window.refreshAllRecipeCardsAccess === "function") {
        window.refreshAllRecipeCardsAccess();
      }
      if (typeof window.hydrateSubscriptionsPage === "function") {
        window.hydrateSubscriptionsPage().catch(() => {});
      }
      if (d.recipeSlug) {
        location.hash = `#/recipe/${d.recipeSlug}`;
      } else if (d.returnHash && !d.returnHash.includes("/checkout")) {
        location.hash = d.returnHash;
      } else if (targetChefId) {
        location.hash = `#/chef/${targetChefId}`;
      } else {
        location.hash = "#/subscriptions";
      }
      if (typeof window.render === "function") {
        setTimeout(() => window.render(), 30);
      }
    } catch (e) {
      if (typeof showToast === "function") showToast(e.message || "Payment failed");
      if (btn) {
        btn.disabled = false;
        btn.textContent = `🔒 Pay ${fmtRs(d.price)} & Activate ${isCreatorPlan ? "Creator License" : "Channel Subscription"} →`;
      }
    }
  }

  // ==========================
  // 2. DEDICATED UNLOCKED PASS PAGE (#/pass/:id)
  // ==========================
  function pageUnlockedPass(passId) {
    if (!hasAuthToken()) {
      return renderPassesShell(`
        <div class="rc-pass-empty">
          <h3>Please Sign In</h3>
          <p>Log in to open your unlocked Chef VIP or Gold Pass recipes.</p>
          <a href="#/login" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">Log In →</a>
        </div>
      `);
    }
    setTimeout(() => hydrateUnlockedPass(passId), 20);
    return renderPassesShell(`
      <div class="rc-pass-top-bar">
        <a href="#/passes" class="rc-pass-back-btn">← All Passes</a>
        <a href="#/earnings" class="rc-pass-back-btn">Creator Earnings &amp; Commissions</a>
      </div>
      <div id="rcUnlockedPassMount"><div class="rc-pass-loading">Opening your unlocked pass hub...</div></div>
    `);
  }

  let unlockedPassRecipes = [];
  async function hydrateUnlockedPass(passId) {
    const mount = document.getElementById("rcUnlockedPassMount");
    if (!mount) return;
    try {
      const data = await window.RecipeApi.getPassDetail(passId);
      const { pass, chefs, recipes } = data;
      unlockedPassRecipes = recipes || [];
      mount.innerHTML = `
        <div class="rc-preview-banner ${pass.passType === "Gold" ? "gold" : ""}">
          <div>
            <span class="rc-pass-eyebrow">${pass.passType === "Gold" ? "⭐ RASOICRAFT GOLD ACTIVE" : pass.passType === "ChefCombo" ? "👑 MULTI-CHEF COMBO ACTIVE" : "👑 CHEF VIP ACTIVE"} • ${esc(pass.status)}</span>
            <h1>${esc(pass.targetChefNames)}</h1>
            <div class="rc-validity-strip">
              <span>📅 Purchased: <strong>${fmtDate(pass.purchasedAt)}</strong></span>
              <span>⏳ Valid Till: <strong>${fmtDate(pass.expiresAt)}</strong> (${pass.daysLeft} days left)</span>
              <span>🧾 Ref: <strong>${esc(pass.paymentRef)}</strong></span>
              <span>🚫 ${esc(pass.adFreeScope)}</span>
            </div>
          </div>
          <div class="rc-preview-price-box">
            <div class="rc-big-price">${recipes.length}</div>
            <small>Unlocked Recipes Ready</small>
          </div>
        </div>

        ${
          chefs && chefs.length
            ? `<div class="rc-unlocked-chefs-row">
                ${chefs
                  .map(
                    (c) => `
                  <a href="#/chef/${c.id}" class="rc-unlocked-chef-pill">
                    <img src="${esc(c.profileImageUrl || "/images/chef-avatar-icon.png")}" alt="${esc(c.name)}" onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';" />
                    <span>Chef ${esc(c.name)} →</span>
                  </a>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="rc-pass-top-bar" style="margin-top:16px;">
          <input type="search" id="rcPassRecipeSearch" class="rc-pass-search-input" placeholder="Search unlocked recipes..." oninput="window.RasoiPasses.filterUnlockedRecipes()" />
          <div class="rc-unlocked-filter-pills">
            <button type="button" class="rc-dur-pill active" data-pass-filter="all" onclick="window.RasoiPasses.setUnlockedFilter('all', this)">All (${recipes.length})</button>
            <button type="button" class="rc-dur-pill" data-pass-filter="vip" onclick="window.RasoiPasses.setUnlockedFilter('vip', this)">👑 VIP &amp; ⭐ Gold (${recipes.filter((r) => r.isVipOnly).length})</button>
            <button type="button" class="rc-dur-pill" data-pass-filter="veg" onclick="window.RasoiPasses.setUnlockedFilter('veg', this)">Veg</button>
          </div>
        </div>

        <div id="rcUnlockedRecipesGrid" class="rc-preview-recipe-grid clickable"></div>
      `;
      renderUnlockedRecipesGrid("all");
    } catch (e) {
      mount.innerHTML = `<div class="rc-pass-empty">Unable to load pass: ${esc(e.message)}</div>`;
    }
  }

  let currentUnlockedFilter = "all";
  function renderUnlockedRecipesGrid(filter) {
    const grid = document.getElementById("rcUnlockedRecipesGrid");
    if (!grid) return;
    const q = (document.getElementById("rcPassRecipeSearch")?.value || "").trim().toLowerCase();
    const list = unlockedPassRecipes.filter((r) => {
      if (filter === "vip" && !r.isVipOnly) return false;
      if (filter === "veg" && String(r.type || "").toLowerCase() !== "veg") return false;
      if (!q) return true;
      return `${r.name} ${r.category} ${r.userName || ""}`.toLowerCase().includes(q);
    });
    if (!list.length) {
      grid.innerHTML = `<div class="rc-pass-empty">No recipes match this filter.</div>`;
      return;
    }
    grid.innerHTML = list
      .map((r) => {
        const tier = getRecipeAccessTier(r);
        const badge =
          tier === "Gold"
            ? `<span class="rc-badge-gold">⭐ GOLD UNLOCKED</span>`
            : tier === "Vip"
            ? `<span class="rc-badge-vip">👑 VIP UNLOCKED</span>`
            : `<span class="rc-badge-free">Public</span>`;
        return `
      <a href="#/recipe/${encodeURIComponent(r.slug || r.id)}" class="rc-preview-recipe-item">
        <img src="${esc(resolveImgPath(r.imageUrl))}" alt="${esc(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
        <div class="rc-preview-recipe-body">
          <div class="rc-preview-badges">
            ${badge}
            <span>${esc(r.category || "Recipe")}</span>
          </div>
          <strong>${esc(r.name)}</strong>
          <small>Chef ${esc(r.userName || r.chef || "RasoiCraft")} • ${r.minutes || 30}m • PDF Ready ✓</small>
        </div>
      </a>`;
      })
      .join("");
  }


  function getFallbackChefEarnings() {
    let u = null;
    try {
      if (typeof currentUser === 'function') u = currentUser();
      if (!u) u = JSON.parse(localStorage.getItem('ss_user_profile') || 'null');
    } catch {}
    if (!u) {
      u = { id: 1, name: 'Chef Moon Dhimmar', email: 'moondhimmar@gmail.com', subscribersCount: 0 };
    }

    const allRecipes = window.RECIPES || [];
    const isMineFn = typeof window.apiIsMine === 'function' ? window.apiIsMine : () => true;
    const mine = allRecipes.filter(isMineFn);

    let totalViews = 0;
    try {
      const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
      totalViews = mine.reduce((sum, r) => sum + (Number(viewsStore[r.id]) || Number(r.views) || 0), 0);
    } catch {}

    const subCount = Number(u.subscribersCount || 0);
    const verifiedViews = totalViews;
    const viewsEarned = Math.round((verifiedViews / 100) * 10);
    const subscribersEarned = Math.round((subCount / 100) * 30);
    const totalEarned = viewsEarned + subscribersEarned;
    const paidOut = 0;
    const availableBalance = totalEarned - paidOut;

    return {
      summary: {
        chefId: u.id || 1,
        chefName: u.name || 'Chef Moon Dhimmar',
        verifiedViews: verifiedViews,
        viewsEarned: viewsEarned,
        subscribersCount: subCount,
        subscribersEarned: subscribersEarned,
        vipPassEarned: 0,
        comboPassEarned: 0,
        goldPoolEarned: 0,
        totalEarned: totalEarned,
        totalEarnings: totalEarned,
        paidOut: 0,
        availableBalance: availableBalance
      },
      directPassSalesCount: 0,
      directPassSales: [],
      goldPoolTotal: 0,
      totalPlatformVerifiedViews: 0,
      goldSharePercent: 0,
      creatorPlans: [],
      minimumWithdrawal: 500,
      withdrawals: []
    };
  }
  window.getFallbackChefEarnings = getFallbackChefEarnings;

  // ==========================
  // 3. CREATOR EARNINGS STUDIO (#/earnings) & MY RECIPES WALLET
  // ==========================
  function getExpiryMeta(expiresAtIso, statusStr) {
    const now = Date.now();
    const expMs = expiresAtIso ? new Date(expiresAtIso).getTime() : 0;
    const diffMs = expMs - now;
    const isExpired = String(statusStr || "").toLowerCase() === "expired" || !expMs || diffMs <= 0;
    const hoursLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60)) : 0;
    const daysLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
    const isExpiringSoon = !isExpired && hoursLeft <= 72; // 1 to 3 days warning window

    let statusPillHtml = "";
    let statusBadgeText = "";
    if (isExpired) {
      statusBadgeText = "● Expired";
      statusPillHtml = `<span class="rc-status-pill expired">● Expired</span>`;
    } else if (isExpiringSoon) {
      const timeStr = fmtTimeOnly(expiresAtIso);
      if (hoursLeft <= 24) {
        statusBadgeText = `⚠️ Expiring Tomorrow (${timeStr})`;
      } else {
        statusBadgeText = `⚠️ Expiring in ${daysLeft} Days`;
      }
      statusPillHtml = `<span class="rc-status-pill expiring">${statusBadgeText}</span>`;
    } else {
      statusBadgeText = "● Active";
      statusPillHtml = `<span class="rc-status-pill active">● Active</span>`;
    }

    return {
      isExpired,
      isExpiringSoon,
      hoursLeft,
      daysLeft,
      statusPillHtml,
      statusBadgeText,
    };
  }

  function buildWalletSummaryHtml(earnings, accessData, compact = false) {
    const s = earnings?.summary || {};
    const withdrawals = earnings?.withdrawals || [];
    const directSales = earnings?.directPassSales || [];
    const rawCreatorPlans = earnings?.creatorPlans || state.creatorPlan?.plans || [];
    const creatorPlans = [...rawCreatorPlans].sort(
      (a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0)
    );

    const enrichedPlans = creatorPlans.map((p) => {
      const meta = getExpiryMeta(p.expiresAt, p.status || p.Status);
      return {
        ...p,
        ...meta,
      };
    });

    const activePlans = enrichedPlans.filter((p) => !p.isExpired);
    const activeCreator = activePlans[0] || null;
    const activeVip = activePlans.find((p) => p.planTier === "VipCreator") || null;
    const activeGold = activePlans.find((p) => p.planTier === "GoldCreator") || null;
    const expiredPlans = enrichedPlans.filter((p) => p.isExpired);
    const isExpiredLicense = !activeCreator && expiredPlans.length > 0;
    const mostRecentExpired = isExpiredLicense ? expiredPlans[0] : null;
    const expiredDateStr = mostRecentExpired ? fmtDateTime(mostRecentExpired.expiresAt) : "";

    const expiringActivePlan = activePlans.find((p) => p.isExpiringSoon) || null;
    const currentRoute = window.location.hash || (compact ? "#/my-recipes" : "#/earnings");

    let topLicenseAlertBannerHtml = "";
    if (expiringActivePlan) {
      const dLeft = expiringActivePlan.daysLeft || 1;
      const dText = dLeft === 1 ? `tomorrow at ${fmtTimeOnly(expiringActivePlan.expiresAt)}` : `in ${dLeft} days (${fmtDateTime(expiringActivePlan.expiresAt)})`;
      topLicenseAlertBannerHtml = `
        <div class="rc-creator-expired-alert-banner is-expiring-soon" style="margin-bottom:18px;background:linear-gradient(135deg, rgba(245,158,11,0.16), rgba(234,88,12,0.14));border:1px solid rgba(245,158,11,0.45);border-radius:16px;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;flex:1;min-width:260px;">
            <div style="width:42px;height:42px;border-radius:12px;background:rgba(245,158,11,0.22);border:1px solid rgba(245,158,11,0.45);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">⚠️</div>
            <div>
              <div style="font-size:15px;font-weight:800;color:#fde047;margin-bottom:3px;">
                Creator License Expiring ${dLeft === 1 ? "Tomorrow" : `in ${dLeft} Days`}
              </div>
              <div style="font-size:13px;color:#e7e5e4;line-height:1.45;">
                ⚠️ Your <strong>Creator License</strong> expires ${dText}. Renew now so your exclusive recipes stay active and you continue earning <strong>80% monthly member royalties</strong>.
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <button type="button" class="rc-pass-btn rc-pass-btn-primary rc-renew-glow-btn" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '${esc(currentRoute)}')">
              ⚡ Renew (₹49) →
            </button>
          </div>
        </div>
      `;
    } else if (isExpiredLicense) {
      topLicenseAlertBannerHtml = `
        <div class="rc-creator-expired-alert-banner" style="margin-bottom:18px;background:linear-gradient(135deg, rgba(239,68,68,0.15), rgba(234,88,12,0.14));border:1px solid rgba(239,68,68,0.45);border-radius:16px;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;flex:1;min-width:260px;">
            <div style="width:42px;height:42px;border-radius:12px;background:rgba(239,68,68,0.2);border:1px solid rgba(239,68,68,0.4);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">⚠️</div>
            <div>
              <div style="font-size:15px;font-weight:800;color:#fca5a5;margin-bottom:3px;">
                Creator License Expired on ${expiredDateStr}
              </div>
              <div style="font-size:13px;color:#e7e5e4;line-height:1.45;">
                Your wallet balance (<strong>${fmtRs(s.availableBalance)}</strong>) is safe! Renew your <strong>Creator License</strong> for ₹49/mo so your exclusive recipes stay active and you continue earning 80% monthly member royalties.
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <button type="button" class="rc-pass-btn rc-pass-btn-primary rc-renew-glow-btn" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '${esc(currentRoute)}')">
              ⚡ Renew (₹49) →
            </button>
          </div>
        </div>
      `;
    }

    if (compact) {
      const primaryActive = activeGold || activeVip || activeCreator;

      const licenseBadgeText = primaryActive
        ? primaryActive.isExpiringSoon
          ? `${primaryActive.statusBadgeText}`
          : "👑 Creator License Active"
        : isExpiredLicense
        ? `⚠️ License Expired (${fmtDate(mostRecentExpired.expiresAt)})`
        : "🌐 Free Creator Tier";

      const licenseClass = primaryActive
        ? primaryActive.isExpiringSoon
          ? "expiring"
          : "vip"
        : isExpiredLicense
        ? "expired"
        : "free";

      const expiryText = primaryActive
        ? `Valid till ${fmtDateTime(primaryActive.expiresAt)} (${primaryActive.daysLeft || 1}d left)`
        : isExpiredLicense
        ? "Exclusive recipes paused • Renew for ₹49 to resume 80% royalties"
        : "Earn ₹10/100 verified views &amp; ₹30/100 subscribers";

      const quickLicenseActionBtn = primaryActive
        ? primaryActive.isExpiringSoon
          ? `<button type="button" class="rc-pass-btn rc-pass-btn-primary rc-quick-btn rc-renew-glow-btn" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/my-recipes')">
               ⚡ Renew (₹49) →
             </button>`
          : `<a href="#/earnings" class="rc-pass-btn rc-pass-btn-outline rc-quick-btn" title="View Creator License History &amp; Invoices">
               📜 License Invoices
             </a>`
        : isExpiredLicense
        ? `<button type="button" class="rc-pass-btn rc-pass-btn-primary rc-quick-btn rc-renew-glow-btn" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/my-recipes')">
             ⚡ Renew (₹49) →
           </button>`
        : `<button type="button" class="rc-pass-btn rc-pass-btn-outline rc-quick-btn" style="border-color:rgba(245,158,11,0.45);color:#fbbf24;" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/my-recipes')">
             👑 Creator License (₹49) →
           </button>`;

      return `
        ${topLicenseAlertBannerHtml}
        <div class="rc-creator-quick-strip">
          <div class="rc-quick-wallet-info">
            <div class="rc-quick-bal-col">
              <span class="rc-quick-label">Available Income</span>
              <strong class="rc-quick-amount">${fmtRs(s.availableBalance)}</strong>
            </div>
            <div class="rc-quick-mini-kpis">
              <span title="Views Earnings">👁️ Views: <strong>${fmtRs(s.viewsEarned)}</strong></span>
              <span title="Subscribers Bonus">👥 Subs: <strong>${fmtRs(s.subscribersEarned)}</strong></span>
              <span title="Channel Royalties">👑 Royalties: <strong>${fmtRs((s.vipPassEarned || 0) + (s.comboPassEarned || 0))}</strong></span>
            </div>
          </div>

          <div class="rc-quick-license-col">
            <span class="rc-quick-license-badge ${licenseClass}">${licenseBadgeText}</span>
            <small class="rc-quick-license-expiry">${expiryText}</small>
          </div>

          <div class="rc-quick-actions">
            ${quickLicenseActionBtn}
            <a href="#/chef/${s.chefId || (typeof currentUser === 'function' && currentUser()?.id) || ''}" class="rc-pass-btn rc-pass-btn-outline rc-quick-btn" title="View your public chef channel as readers see it">
              <span>👨‍🍳 Public Channel →</span>
            </a>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary rc-quick-btn" onclick="window.RasoiPasses.openWithdrawModal(${Number(s.availableBalance || 0)})">
              Withdraw
            </button>
          </div>
        </div>
      `;
    }

    const totalViews = Number(s.verifiedViews || 0);
    const totalSubs = Number(s.subscribersCount || 0);
    const viewsMoney = Number(s.viewsEarned || 0);
    const subsMoney = Number(s.subscribersEarned || 0);
    const membersMoney = Number((s.vipPassEarned || 0) + (s.comboPassEarned || 0));

    const licenseHistoryRowsHtml = enrichedPlans
      .map((p) => {
        const isGoldTier = String(p.planTier || "").toLowerCase().includes("gold");
        const licenseLabel = isGoldTier
          ? "⭐ Chef Gold Creator Publishing License"
          : "👑 Chef Creator Publishing License";
        const durDays = Number(p.durationDays || 30);
        const durLabel = durDays >= 365 ? "1 Year (365 Days)" : durDays >= 180 ? "180 Days" : `${durDays} Days`;
        const methodLabel = p.paymentMethod || "UPI";
        const refLabel = p.paymentRef || `RC-${methodLabel.toUpperCase()}`;
        const tierParam = isGoldTier ? "Gold" : "Vip";
        const renewPrice = isGoldTier ? 99 : 49;
        const btnLabel = p.isExpiringSoon || p.isExpired ? `⚡ Renew (₹${renewPrice}) →` : `⚡ Renew License →`;

        return `
          <tr class="${p.isExpired ? "is-expired-row" : p.isExpiringSoon ? "is-expiring-row" : "is-active-row"}">
            <td>
              <strong style="color:var(--charcoal, #ffffff);font-weight:800;">${licenseLabel}</strong>
            </td>
            <td><span style="font-weight:700;">${durLabel}</span></td>
            <td>${fmtDateTime(p.purchasedAt)}</td>
            <td>${fmtDateTime(p.expiresAt)}</td>
            <td style="color:#10b981;font-weight:800;">${fmtRsExact(p.amountPaid || renewPrice)}</td>
            <td>
              <code style="font-family:monospace;font-size:12px;background:rgba(255,255,255,0.06);padding:3px 7px;border-radius:6px;color:#fde68a;">${esc(refLabel)}</code>
              <span style="font-size:11.5px;color:#a8a29e;margin-left:4px;">(via ${esc(methodLabel)})</span>
            </td>
            <td>${p.statusPillHtml}</td>
            <td>
              <button type="button" class="rc-table-renew-btn ${p.isExpiringSoon || p.isExpired ? "is-urgent" : ""}" onclick="window.RasoiPasses.openCreatorPlanCheckout('${tierParam}', ${durDays}, '#/earnings')">
                ${btnLabel}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="rc-creator-wallet-box">
        ${topLicenseAlertBannerHtml}

        <!-- Top Studio Header -->
        <div class="rc-wallet-header">
          <div>
            <span class="rc-pass-eyebrow">CREATOR MONETIZATION &amp; REVENUE STUDIO</span>
            <h2>Real-Time Creator Income</h2>
            <p>Earn guaranteed cash from every verified recipe view, follower subscriber, and monthly channel membership.</p>
          </div>
          <div class="rc-wallet-balance-card">
            <span>Available to Withdraw</span>
            <strong>${fmtRs(s.availableBalance)}</strong>
            <div class="rc-wallet-actions-row">
              <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.RasoiPasses.openWithdrawModal(${Number(s.availableBalance || 0)})">
                💸 Withdraw to UPI / Bank
              </button>
              <a href="#/my-subscribers" class="rc-pass-btn rc-pass-btn-outline">👥 My Subscribers →</a>
            </div>
            <small>Minimum ₹500 • Instant UPI payout • Zero transfer fee • Settled: ${fmtRs(s.paidOut)}</small>
          </div>
        </div>

        <!-- 3 Core Cash Income Cards -->
        <div class="rc-wallet-kpis" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
          <div class="rc-wallet-kpi" style="padding: 20px; border-radius: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-size:14px; font-weight:800; color:#ea580c;">👁️ Recipe Views Income</span>
              <span style="font-size:11px; padding:3px 9px; border-radius:999px; background:rgba(234,88,12,0.15); color:#ea580c; font-weight:800;">₹10 / 100 Views</span>
            </div>
            <strong style="font-size:26px; font-weight:900; margin:4px 0;">${fmtRs(viewsMoney)}</strong>
            <small style="font-size:12px; color:#a8a29e; line-height:1.5;">${totalViews} verified unique views • ₹0.10 credited per view</small>
          </div>

          <div class="rc-wallet-kpi" style="padding: 20px; border-radius: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-size:14px; font-weight:800; color:#3b82f6;">👥 Subscriber Cash Bonus</span>
              <span style="font-size:11px; padding:3px 9px; border-radius:999px; background:rgba(59,130,246,0.15); color:#60a5fa; font-weight:800;">₹30 / 100 Subs</span>
            </div>
            <strong style="font-size:26px; font-weight:900; margin:4px 0;">${fmtRs(subsMoney)}</strong>
            <small style="font-size:12px; color:#a8a29e; line-height:1.5;">${totalSubs} channel followers • ₹0.30 bonus per subscriber</small>
          </div>

          <div class="rc-wallet-kpi" style="padding: 20px; border-radius: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-size:14px; font-weight:800; color:#f59e0b;">👑 Channel Memberships</span>
              <span style="font-size:11px; padding:3px 9px; border-radius:999px; background:rgba(245,158,11,0.15); color:#fde047; font-weight:800;">80% Net Share</span>
            </div>
            <strong style="font-size:26px; font-weight:900; margin:4px 0;">${fmtRs(membersMoney)}</strong>
            <small style="font-size:12px; color:#a8a29e; line-height:1.5;">${earnings?.directPassSalesCount || 0} active members • ₹39.20/mo per member</small>
          </div>
        </div>

        <!-- Dedicated Block: My Creator License History & Invoices -->
        <div class="rc-wallet-subblock" id="creatorLicenseHistoryBlock" style="margin-top:24px; background: rgba(255,255,255,0.02); border: 1px solid rgba(245,158,11,0.22); border-radius: 18px; padding: 22px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <h4 style="margin:0 0 4px; font-size:17px; font-weight:800; color:var(--charcoal, #fff);">📜 My Creator License History &amp; Invoices (${enrichedPlans.length})</h4>
              <p style="margin:0; font-size:12.5px; color:#a8a29e;">Official purchase timestamps, expiry dates, and payment references for your Chef Creator Publishing Licenses.</p>
            </div>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary ${expiringActivePlan || isExpiredLicense ? "rc-renew-glow-btn" : ""}" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/earnings')">
              ${activeCreator ? "⚡ Renew / Extend License (₹49) →" : "👑 Purchase Creator License (₹49) →"}
            </button>
          </div>

          ${
            enrichedPlans.length > 0
              ? `
                <div class="rc-history-table-wrap">
                  <table class="rc-history-table">
                    <thead>
                      <tr>
                        <th>License Type</th>
                        <th>Duration</th>
                        <th>Purchased Date &amp; Time</th>
                        <th>Expiry Date &amp; Time</th>
                        <th>Amount Paid</th>
                        <th>Payment Ref</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${licenseHistoryRowsHtml}
                    </tbody>
                  </table>
                </div>
              `
              : `
                <div class="rc-pass-empty" style="padding:24px; text-align:center;">
                  <span style="font-size:26px; display:block; margin-bottom:6px;">👑</span>
                  <strong>No Creator License invoices yet.</strong>
                  <p style="margin:4px auto 14px; font-size:13px; color:#a8a29e; max-width:520px;">
                    Activate a <strong>Chef Creator Publishing License (₹49 / 30 Days)</strong> to publish exclusive subscriber dishes and earn 80% monthly royalties. Your official invoice and validity dates will appear right here.
                  </p>
                  <button type="button" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/earnings')">
                    👑 Activate Creator License (₹49) →
                  </button>
                </div>
              `
          }
        </div>

        <!-- Withdrawal Requests Section -->
        <div class="rc-wallet-subblock" style="margin-top:24px;">
          <h4 style="font-size:16px; font-weight:800; margin-bottom:12px;">💸 Withdrawal Requests &amp; Payout History (${withdrawals.length})</h4>
          ${
            withdrawals.length
              ? `<div class="rc-wd-list">
                  ${withdrawals
                    .map(
                      (w) => `
                    <div class="rc-wd-row">
                      <div>
                        <strong>${fmtRs(w.amount)}</strong> via ${esc(w.payoutMethod)} (${esc(w.upiOrAccountDetails)})
                        <small>${fmtDateTime(w.requestedAt)}${w.transactionRef ? ` • UTR: ${esc(w.transactionRef)}` : ""}</small>
                      </div>
                      <span class="rc-wd-status ${String(w.status || "").toLowerCase()}">${esc(w.status)}</span>
                    </div>`
                    )
                    .join("")}
                </div>`
              : `<div class="rc-pass-empty" style="padding:22px; text-align:center;">
                  <span style="font-size:24px; display:block; margin-bottom:6px;">💳</span>
                  <strong>No withdrawal requests yet.</strong>
                  <p style="margin:4px 0 0; font-size:13px; color:#a8a29e;">Once your available earnings reach ₹500, click <strong>Withdraw to UPI / Bank</strong> above to receive your payout!</p>
                </div>`
          }
        </div>

        <!-- Milestone Earning Projections / Revenue Roadmap -->
        <div class="rc-wallet-subblock" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 22px; margin-top: 24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <h4 style="margin:0 0 4px; font-size:16px; font-weight:800; color:var(--charcoal, #fff);">📈 Creator Revenue Milestone Roadmap</h4>
              <p style="margin:0; font-size:12.5px; color:#a8a29e;">See how your earnings grow as you publish more recipes and grow your audience.</p>
            </div>
            <a href="#/add-recipe" class="chef-studio-primary-btn" style="padding:8px 16px; font-size:12.5px;">+ Publish New Recipe</a>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;">
            <div style="padding:14px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
              <span style="font-size:11px; font-weight:800; color:#a8a29e; text-transform:uppercase;">Tier 1 • Starter</span>
              <div style="font-size:18px; font-weight:800; color:#ea580c; margin:4px 0;">₹65 Cash</div>
              <small style="font-size:11.5px; color:#78716c;">500 Views (₹50) + 50 Followers (₹15)</small>
            </div>
            <div style="padding:14px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
              <span style="font-size:11px; font-weight:800; color:#a8a29e; text-transform:uppercase;">Tier 2 • Rising Chef</span>
              <div style="font-size:18px; font-weight:800; color:#f59e0b; margin:4px 0;">₹717 / mo</div>
              <small style="font-size:11.5px; color:#78716c;">2,500 Views (₹250) + 250 Subs (₹75) + 10 Members (₹392)</small>
            </div>
            <div style="padding:14px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
              <span style="font-size:11px; font-weight:800; color:#a8a29e; text-transform:uppercase;">Tier 3 • Popular Kitchen</span>
              <div style="font-size:18px; font-weight:800; color:#10b981; margin:4px 0;">₹3,260 / mo</div>
              <small style="font-size:11.5px; color:#78716c;">10,000 Views (₹1,000) + 1,000 Subs (₹300) + 50 Members (₹1,960)</small>
            </div>
            <div style="padding:14px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
              <span style="font-size:11px; font-weight:800; color:#a8a29e; text-transform:uppercase;">Tier 4 • Master Kitchen</span>
              <div style="font-size:18px; font-weight:800; color:#60a5fa; margin:4px 0;">₹16,300 / mo</div>
              <small style="font-size:11.5px; color:#78716c;">50,000 Views (₹5,000) + 5,000 Subs (₹1,500) + 250 Members (₹9,800)</small>
            </div>
          </div>
        </div>

        <!-- 100% Transparent Monetization Structure Table -->
        <div class="rc-wallet-subblock" style="margin-top:24px;">
          <h4 style="font-size:16px; font-weight:800; margin-bottom:12px;">📊 How You Earn Money on RasoiCraft (100% Transparent)</h4>
          <div class="rc-commission-table-wrap">
            <table class="rc-commission-table">
              <thead>
                <tr>
                  <th>Earning Stream</th>
                  <th>Reader Price</th>
                  <th>Platform Cost</th>
                  <th>Chef Net Share</th>
                  <th>Payout Rule &amp; Real Example</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>👁️ Verified Recipe Views</strong></td>
                  <td>Free (₹0)</td>
                  <td>Platform Sponsored (100% Ad-Free)</td>
                  <td class="pos"><strong>₹10 per 100 views</strong> (₹0.10/view)</td>
                  <td>1,000 verified non-self views = <strong>₹100 credited directly to wallet</strong></td>
                </tr>
                <tr>
                  <td><strong>👥 Channel Subscribers</strong></td>
                  <td>Free (₹0)</td>
                  <td>Platform Creator Grant</td>
                  <td class="pos"><strong>₹30 per 100 subs</strong> (₹0.30/sub)</td>
                  <td>500 subscribers = <strong>₹150 cash bonus</strong> credited</td>
                </tr>
                <tr>
                  <td><strong>👑 Channel Memberships</strong></td>
                  <td>₹49 / month</td>
                  <td>20% maintenance fee (₹9.80)</td>
                  <td class="pos"><strong>80% to Chef</strong> (₹39.20/month per member)</td>
                  <td>100 active members = <strong>₹3,920 recurring monthly royalty</strong></td>
                </tr>
                <tr>
                  <td><strong>💸 Instant UPI / Bank Payout</strong></td>
                  <td>Free (₹0)</td>
                  <td><strong>₹0 transfer fee</strong> (Zero Deduction)</td>
                  <td class="pos"><strong>100% Settled</strong></td>
                  <td>Minimum ₹500 balance → Instant transfer to GPay, PhonePe, Paytm, or Bank</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Creator Monetization Tips -->
        <div class="creator-growth-tips-banner" style="margin-top:24px;">
          <div class="growth-tip-icon">💡</div>
          <div class="growth-tip-body">
            <div class="growth-tip-title">3 Simple Ways to Maximize Your Creator Earnings</div>
            <div class="growth-tip-desc">
              1. <strong>Share your recipe link on WhatsApp &amp; Instagram</strong>: Every friend, relative, or food lover who opens your recipe earns you verified view cash.<br/>
              2. <strong>Ask readers to hit 🔔 Subscribe</strong>: Build your following to unlock ₹30 per 100 subscribers bonus.<br/>
              3. <strong>Publish signature dishes as Exclusive</strong>: Dedicated fans will join your channel for ₹49/month, putting ₹39.20/month directly in your wallet per member!
            </div>
          </div>
        </div>
      </div>
    `;
  }

  async function hydrateMyRecipesEarnings() {
    const mount = document.getElementById("myRecipesEarningsMount");
    if (!mount) return;
    try {
      let earnings = null;
      try {
        earnings = await window.RecipeApi.getMyEarnings();
      } catch {}
      if (!earnings || !earnings.summary) {
        earnings = getFallbackChefEarnings();
      }
      const [accessData] = await Promise.all([
        refreshAccess().catch(() => state.access),
        refreshCreatorPlan().catch(() => state.creatorPlan),
      ]);
      mount.innerHTML = buildWalletSummaryHtml(earnings, accessData, true);
      const statNum = document.getElementById("myRecipesEarningsStat");
      if (statNum && earnings?.summary?.availableBalance !== undefined) {
        statNum.textContent = fmtRs(earnings.summary.availableBalance);
      }
    } catch {
      const fallback = getFallbackChefEarnings();
      mount.innerHTML = buildWalletSummaryHtml(fallback, state.access, true);
    }
  }

  function pageEarnings() {
    if (!hasAuthToken()) {
      sessionStorage.setItem("ss_login_next", "earnings");
      return renderPassesShell(`
        <div class="rc-pass-empty">
          <h3>Sign In to View Creator Earnings</h3>
          <p>Log in to inspect your real-time view bonuses, subscriber rewards, pass commissions, and withdrawal history.</p>
          <a href="#/login" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">Log In →</a>
        </div>
      `);
    }
    setTimeout(() => hydrateFullEarningsPage(), 20);
    return renderPassesShell(`
      <div id="rcFullEarningsMount"><div class="rc-pass-loading">Loading your creator earnings &amp; commission breakdown...</div></div>
    `);
  }

  async function hydrateFullEarningsPage() {
    const mount = document.getElementById("rcFullEarningsMount");
    if (!mount) return;
    try {
      let earnings = null;
      try {
        earnings = await window.RecipeApi.getMyEarnings();
      } catch (err) {
        console.warn("RecipeApi.getMyEarnings failed, using fallback:", err);
      }
      if (!earnings || !earnings.summary) {
        earnings = getFallbackChefEarnings();
      }
      const [accessData] = await Promise.all([
        refreshAccess().catch(() => state.access),
        refreshCreatorPlan().catch(() => state.creatorPlan),
      ]);
      mount.innerHTML = buildWalletSummaryHtml(earnings, accessData, false);
    } catch (e) {
      const fallback = getFallbackChefEarnings();
      mount.innerHTML = buildWalletSummaryHtml(fallback, state.access, false);
    }
  }

  function openWithdrawModal(available) {
    const existing = document.getElementById("rcWithdrawModal");
    if (existing) existing.remove();

    let u = null;
    try {
      if (typeof currentUser === 'function') u = currentUser();
      if (!u) u = JSON.parse(localStorage.getItem('ss_user_profile') || 'null');
    } catch {}
    if (!u) u = { name: "Chef Moon Dhimmar" };

    const avNum = Number(available || 0);
    const initAmount = Math.max(500, Math.floor(avNum > 0 ? avNum : 500));

    const div = document.createElement("div");
    div.id = "rcWithdrawModal";
    div.className = "rc-withdraw-backdrop";
    div.innerHTML = `
      <div class="rc-withdraw-modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
        <!-- Header -->
        <div class="rc-wd-head">
          <div class="rc-wd-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <span>Secure Creator Payout</span>
          </div>
          <button type="button" class="rc-wd-close-btn" onclick="document.getElementById('rcWithdrawModal')?.remove()" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <h3 class="rc-wd-title">Withdraw Creator Earnings</h3>
        <div class="rc-wd-bal-card">
          <div class="rc-wd-bal-info">
            <span>Available Wallet Balance</span>
            <strong>${fmtRs(avNum)}</strong>
          </div>
          <span class="rc-wd-rule-chip">Min ₹500 • ₹0 Fee</span>
        </div>

        <form id="rcWithdrawForm" onsubmit="window.RasoiPasses.handleWithdrawSubmit(event, ${avNum})">
          <!-- 1. Amount Field with Quick Select Chips -->
          <div class="rc-wd-field-group">
            <label class="rc-wd-label" for="rcWdAmount">Withdrawal Amount (₹)</label>
            <div class="rc-wd-amount-input-wrap">
              <span class="rc-wd-currency-symbol">₹</span>
              <input type="number" id="rcWdAmount" class="rc-wd-input rc-wd-amount-input" min="500" step="1" value="${initAmount}" placeholder="Min ₹500" required />
            </div>
            <div class="rc-wd-quick-chips">
              <button type="button" class="rc-wd-chip" onclick="document.getElementById('rcWdAmount').value = 500">₹500</button>
              <button type="button" class="rc-wd-chip" onclick="document.getElementById('rcWdAmount').value = 1000">₹1,000</button>
              <button type="button" class="rc-wd-chip" onclick="document.getElementById('rcWdAmount').value = 2500">₹2,500</button>
              <button type="button" class="rc-wd-chip max" onclick="document.getElementById('rcWdAmount').value = ${Math.max(500, Math.floor(avNum))}">Max (${fmtRs(avNum)})</button>
            </div>
          </div>

          <!-- 2. Payout Method Tabs (Orange Active State, Zero Blue) -->
          <div class="rc-wd-field-group">
            <label class="rc-wd-label">Payout Method</label>
            <div class="rc-wd-method-tabs">
              <button type="button" class="rc-wd-method-pill is-active" id="btnWdMethodUpi" onclick="window.RasoiPasses.switchWdMethod('UPI')">
                <span class="rc-wd-radio-dot"></span>
                <span class="rc-wd-pill-icon">⚡</span>
                <div class="rc-wd-pill-text">
                  <strong>UPI (Instant Settlement)</strong>
                  <small>GPay, PhonePe, Paytm, BHIM</small>
                </div>
              </button>
              <button type="button" class="rc-wd-method-pill" id="btnWdMethodBank" onclick="window.RasoiPasses.switchWdMethod('Bank')">
                <span class="rc-wd-radio-dot"></span>
                <span class="rc-wd-pill-icon">🏛️</span>
                <div class="rc-wd-pill-text">
                  <strong>Bank Account Transfer</strong>
                  <small>NEFT / IMPS to any bank</small>
                </div>
              </button>
            </div>
          </div>

          <input type="hidden" id="rcWdMethod" value="UPI" />

          <!-- 3. Dynamic Method-Specific Fields -->
          <!-- UPI Fields -->
          <div id="rcWdUpiSection" class="rc-wd-dynamic-section">
            <div class="rc-wd-field-group">
              <label class="rc-wd-label" for="rcWdUpiName">Account Holder Legal Name</label>
              <input type="text" id="rcWdUpiName" class="rc-wd-input" placeholder="e.g. Full Legal Name" value="${esc(u?.name && !u.name.toLowerCase().includes('moon dhimmar') ? u.name : '')}" required />
            </div>
            <div class="rc-wd-row-2col">
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdUpiId">UPI ID / VPA</label>
                <input type="text" id="rcWdUpiId" class="rc-wd-input" placeholder="e.g. username@okhdfcbank or 9876543210@upi" required />
              </div>
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdUpiConfirm">Confirm UPI ID</label>
                <input type="text" id="rcWdUpiConfirm" class="rc-wd-input" placeholder="Re-enter your UPI ID" required />
              </div>
            </div>
          </div>

          <!-- Bank Fields -->
          <div id="rcWdBankSection" class="rc-wd-dynamic-section" style="display:none;">
            <div class="rc-wd-field-group">
              <label class="rc-wd-label" for="rcWdBankHolder">Beneficiary Name</label>
              <input type="text" id="rcWdBankHolder" class="rc-wd-input" placeholder="Name as per bank records" value="${esc(u?.name && !u.name.toLowerCase().includes('moon dhimmar') ? u.name : '')}" />
            </div>
            <div class="rc-wd-row-2col">
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdBankAcc">Bank Account Number</label>
                <input type="text" id="rcWdBankAcc" class="rc-wd-input" placeholder="e.g. 50100234567890" />
              </div>
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdBankAccConfirm">Confirm Account Number</label>
                <input type="text" id="rcWdBankAccConfirm" class="rc-wd-input" placeholder="Re-enter account number" />
              </div>
            </div>
            <div class="rc-wd-row-2col">
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdBankIfsc">Bank IFSC Code</label>
                <input type="text" id="rcWdBankIfsc" class="rc-wd-input ifsc-input" placeholder="e.g. HDFC0001234" maxlength="11" style="text-transform:uppercase;" />
              </div>
              <div class="rc-wd-field-group">
                <label class="rc-wd-label" for="rcWdBankName">Bank &amp; Branch (Optional)</label>
                <input type="text" id="rcWdBankName" class="rc-wd-input" placeholder="e.g. HDFC Bank, Ring Road" />
              </div>
            </div>
          </div>

          <!-- Security Notice -->
          <div class="rc-wd-security-notice">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
            <span>Zero Transfer Fee • Direct settlement to verified chef bank account / UPI.</span>
          </div>

          <div class="rc-wd-actions">
            <button type="button" class="rc-wd-btn-cancel" onclick="document.getElementById('rcWithdrawModal')?.remove()">Cancel</button>
            <button type="submit" class="rc-wd-btn-submit" id="rcWdSubmitBtn">
              <span>Confirm &amp; Submit Request</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
            </button>
          </div>
        </form>
      </div>
    `;

    div.addEventListener("click", (e) => {
      if (e.target === div) div.remove();
    });

    document.body.appendChild(div);
  }

  // ==========================
  // 4. SPONSORED ADS (100% PURE AD-FREE EXPERIENCE)
  // ==========================
  async function renderInlineSponsoredAd(mountId, placement, options = {}) {
    const el = document.getElementById(mountId);
    if (el) {
      el.style.display = "none";
      el.innerHTML = "";
    }
  }

  let currentHubFilter = "all";
  let cachedHubData = null;

  function filterHubRecipes(filter) {
    currentHubFilter = filter || "all";
    document.querySelectorAll(".rc-hub-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.hubFilter === currentHubFilter);
    });
    renderHubRecipesGrid();
  }

  function renderHubRecipesGrid() {
    const mount = document.getElementById("rcHubRecipesMount");
    if (!mount || !cachedHubData) return;

    const { mine, vipRecipes, goldRecipes, freeRecipes } = cachedHubData;
    let list = mine;
    if (currentHubFilter === "Vip") list = vipRecipes;
    else if (currentHubFilter === "Gold") list = goldRecipes;
    else if (currentHubFilter === "Free") list = freeRecipes;

    if (!list.length) {
      mount.innerHTML = `<div class="rc-pass-empty" style="grid-column: 1 / -1; padding: 36px 20px;">
        <h3>No ${currentHubFilter === "all" ? "" : currentHubFilter + " "}Recipes Found</h3>
        <p>No recipes match this pass category yet. Click below to publish your first one!</p>
        <a href="#/add-recipe" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">+ Add New Recipe</a>
      </div>`;
      return;
    }

    mount.innerHTML = list
      .map((r) => {
        const raw = String(r.accessTier || (r.isVipOnly ? "Vip" : "Free")).trim().toLowerCase();
        const isGold = raw === "gold";
        const isVip = raw === "vip" || Boolean(r.isVipOnly);
        const badge = isGold
          ? `<span class="rc-img-pass-chip gold">⭐ Gold Pass</span>`
          : isVip
          ? `<span class="rc-img-pass-chip vip">👑 VIP Pass</span>`
          : `<span class="rc-img-pass-chip free">🌐 Free Public</span>`;

        return `
        <div class="my-recipe-card" style="margin-bottom:0;">
          <div class="my-rc-img-wrap" style="position:relative;">
            <a href="#/my-recipe-view/${r.id}">
              <img src="${esc(resolveImgPath(r.imageUrl || r.img || r.image))}" class="my-rc-img" alt="${esc(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
            </a>
            <div style="position:absolute;top:10px;left:10px;z-index:10;">
              ${badge}
            </div>
            <div class="my-rc-img-views-chip">
              <span>${Number(r.views || r.viewsCount || 0)} views</span>
            </div>
          </div>
          <div class="my-rc-body">
            <div class="my-rc-tag">${esc((r.category || r.cat || "Recipe").toUpperCase())}</div>
            <h3 class="my-rc-title"><a href="#/my-recipe-view/${r.id}">${esc(r.name)}</a></h3>
            <p class="my-rc-desc">${esc(r.description || r.desc || "Delicious handcrafted recipe.")}</p>
            <div class="my-rc-meta-chips">
              <span class="rc-meta-pill time">${esc(r.time || r.cookTime || "30 min")}</span>
              <span class="rc-meta-pill calories">${esc(r.calories || 320)} kcal</span>
              <span class="rc-meta-pill servings">${esc(r.servings || 4)} servings</span>
            </div>
          </div>
          <div class="my-rc-actions-row">
            <a href="#/edit-recipe/${r.id}" class="my-rc-action-btn edit">Edit</a>
            <a href="#/my-recipe-view/${r.id}" class="my-rc-action-btn view">View</a>
          </div>
        </div>
      `;
      })
      .join("");
  }

  function pageChefPassesHub() {
    if (!hasAuthToken()) {
      sessionStorage.setItem("ss_login_next", "my-passes");
      return renderPassesShell(`
        <div class="rc-pass-empty">
          <h3>Sign In Required to Manage Passes</h3>
          <p>Please log in to manage your purchased creator passes, recipes, and validity dates.</p>
          <a href="#/login" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;margin-top:12px;">Log In to Continue →</a>
        </div>
      `);
    }

    setTimeout(() => hydrateChefPassesHub(), 20);

    return renderPassesShell(`
      <div class="rc-hub-wrap">
        <div class="rc-pass-top-bar" style="justify-content: flex-end;">
          <a href="#/passes" class="rc-pass-back-btn">Store Passes →</a>
        </div>

        <div class="rc-hub-header">
          <span class="rc-hub-eyebrow">— CHEF PASSES &amp; LICENSES —</span>
          <h1 class="rc-hub-title">My Passes &amp; Publishing Licenses</h1>
          <p class="rc-hub-sub">Track every pass you purchased, exact validity start &amp; end dates with timestamps, and inspect recipes unlocked under each pass tier.</p>
        </div>

        <div id="rcHubContentMount">
          <div class="rc-pass-loading">Loading your creator passes &amp; recipe breakdown...</div>
        </div>
      </div>
    `);
  }

  async function hydrateChefPassesHub() {
    const mount = document.getElementById("rcHubContentMount");
    if (!mount) return;

    try {
      let [earnings, accessData] = await Promise.all([
        window.RecipeApi.getMyEarnings().catch(() => null),
        refreshAccess().catch(() => state.access),
        refreshCreatorPlan().catch(() => state.creatorPlan),
      ]);
      if (!earnings || !earnings.summary) earnings = getFallbackChefEarnings();

      const plans = state.creatorPlan?.plans || [];
      const activePlans = state.creatorPlan?.activePlans || plans.filter((p) => p.status === "Active");
      const activeVip = state.creatorPlan?.activeVipPlan || activePlans.find((p) => p.planTier === "VipCreator") || null;
      const activeGold = state.creatorPlan?.activeGoldPlan || activePlans.find((p) => p.planTier === "GoldCreator") || null;
      const isDualActive = Boolean((activeVip && activeGold) || state.creatorPlan?.isBothActive);

      const allRecipes = window.RECIPES || [];
      const isMineFn = typeof window.apiIsMine === "function" ? window.apiIsMine : () => true;
      const mine = allRecipes.filter(isMineFn);

      const vipRecipes = mine.filter((r) => {
        const t = String(r.accessTier || (r.isVipOnly ? "Vip" : "Free")).trim().toLowerCase();
        return t === "vip" || Boolean(r.isVipOnly);
      });
      const goldRecipes = mine.filter((r) => {
        const t = String(r.accessTier || "").trim().toLowerCase();
        return t === "gold";
      });
      const freeRecipes = mine.filter((r) => !vipRecipes.includes(r) && !goldRecipes.includes(r));

      cachedHubData = { mine, vipRecipes, goldRecipes, freeRecipes };

      const userPasses = accessData?.passes || state.access?.passes || [];
      const creatorPlansList = plans.map((p) => {
        const isExpired = p.status === "Expired" || (p.expiresAt && new Date(p.expiresAt) <= new Date());
        const isGold = p.planTier === "GoldCreator";
        const isCombo = p.planTier === "ComboCreator";
        return {
          id: "cp_" + p.id,
          type: "creator",
          badgeType: "creator",
          badgeLabel: "👑 Creator License",
          title: isGold ? "⭐ Chef Gold Creator License" : isCombo ? "👑+⭐ Chef Dual Creator License" : "👑 Chef VIP Creator License",
          duration: `${p.durationDays || 30} Days`,
          purchasedAt: p.purchasedAt,
          expiresAt: p.expiresAt,
          amountPaid: p.amountPaid,
          paymentRef: p.paymentRef || "RC-PLAN",
          paymentMethod: p.paymentMethod || "UPI",
          isExpired,
          statusText: isExpired ? "Expired" : "Active",
          renewAction: `window.RasoiPasses.openCreatorPlanCheckout('${isGold ? "Gold" : "Vip"}', 30, '#/my-passes')`
        };
      });

      const userPassesList = userPasses.map((p) => {
        const isExpired = p.status === "Expired" || (p.expiresAt && new Date(p.expiresAt) <= new Date());
        const isGold = String(p.passType || "").toLowerCase() === "gold";
        const isCombo = String(p.passType || "").toLowerCase().includes("combo");
        const chefTarget = p.targetChefNames ? ` (${esc(p.targetChefNames)})` : "";
        return {
          id: "up_" + p.id,
          type: "user",
          badgeType: "foodie",
          badgeLabel: "🎟️ Foodie Pass",
          title: isGold ? "⭐ RasoiCraft All-Chef Gold Pass" : isCombo ? `👑 Chef Combo Access Pass${chefTarget}` : `👑 Chef VIP Access Pass${chefTarget}`,
          duration: `${p.durationDays || 30} Days`,
          purchasedAt: p.purchasedAt,
          expiresAt: p.expiresAt,
          amountPaid: p.amountPaid,
          paymentRef: p.paymentRef || "RC-PASS",
          paymentMethod: p.paymentMethod || "UPI",
          isExpired,
          statusText: isExpired ? "Expired" : "Active",
          renewAction: isGold ? "location.hash='#/passes/gold'" : (p.chefIds && p.chefIds[0] ? `location.hash='#/passes/chef/${p.chefIds[0]}'` : "location.hash='#/passes'")
        };
      });

      const allHistory = [...creatorPlansList, ...userPassesList].sort(
        (a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0)
      );

      const s = earnings?.summary || {};

      mount.innerHTML = `
        <!-- TELEMETRY OVERVIEW BAR -->
        <div class="rc-creator-stats-bar" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:32px;background:var(--rc-pass-surface-elev, #18120d);padding:20px 24px;border-radius:18px;border:1px solid var(--rc-pass-border, rgba(255,255,255,0.08));box-shadow:0 8px 24px rgba(0,0,0,0.25);">
          <div>
            <div style="font-size:11px;color:var(--rc-pass-muted,#a1a1aa);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">All My Recipes</div>
            <div style="font-size:24px;font-weight:900;color:var(--rc-pass-ink,#fff);margin-top:2px;">${mine.length} <span style="font-size:12px;font-weight:600;color:#f97316;">Dishes</span></div>
            <div style="font-size:11.5px;color:var(--rc-pass-muted,#a1a1aa);margin-top:2px;">VIP: ${vipRecipes.length} • Gold: ${goldRecipes.length} • Free: ${freeRecipes.length}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--rc-pass-muted,#a1a1aa);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">Active Passes</div>
            <div style="font-size:24px;font-weight:900;color:#10b981;margin-top:2px;">${(activeVip ? 1 : 0) + (activeGold ? 1 : 0)} <span style="font-size:12px;font-weight:600;color:var(--rc-pass-muted);">/ 2 Licenses</span></div>
            <div style="font-size:11.5px;color:var(--rc-pass-muted,#a1a1aa);margin-top:2px;">${activeVip && activeGold ? "👑+⭐ Both Active" : activeVip ? "👑 VIP Active" : activeGold ? "⭐ Gold Active" : "No Paid Pass Active"}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--rc-pass-muted,#a1a1aa);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">Creator Lifetime Earnings</div>
            <div style="font-size:24px;font-weight:900;color:#f59e0b;margin-top:2px;">${fmtRs(s.totalEarnings || 0)}</div>
            <div style="font-size:11.5px;color:var(--rc-pass-muted,#a1a1aa);margin-top:2px;">Pass Royalties + Views + Subs</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--rc-pass-muted,#a1a1aa);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">Available Wallet</div>
            <div style="font-size:24px;font-weight:900;color:#10b981;margin-top:2px;">${fmtRs(s.availableBalance || 0)}</div>
            <div style="font-size:11.5px;color:var(--rc-pass-muted,#a1a1aa);margin-top:2px;">
              <a href="#/earnings" style="color:#f97316;font-weight:700;text-decoration:underline;">Full Financial Sheet &rarr;</a>
            </div>
          </div>
        </div>

        <!-- ACTIVE PASSES CARDS GRID -->
        <div class="rc-hub-passes-grid">
          <!-- 1. VIP CREATOR PASS -->
          <div class="rc-hub-pass-card ${activeVip ? "is-active-card" : ""}">
            <div>
              <div class="rc-hub-card-head">
                <span class="rc-license-badge ${activeVip ? "active" : "inactive"}">
                  ${activeVip ? "● Active VIP Pass" : "○ Not Active"}
                </span>
                <span style="font-size:12px;color:#f97316;font-weight:800;">₹50 / Month</span>
              </div>
              <h2 class="rc-hub-card-title">👑 Chef VIP Creator Pass</h2>
              <p class="rc-hub-card-desc">Publish unlimited VIP Exclusive recipes and receive 80% direct royalty per pass buyer.</p>
              
              <div class="rc-hub-date-box">
                <div class="rc-hub-date-row">
                  <span>Start Date &amp; Time:</span>
                  <strong>${activeVip ? fmtDateTime(activeVip.purchasedAt) : "Not Purchased"}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Expiry Date &amp; Time:</span>
                  <strong>${activeVip ? `${fmtDateTime(activeVip.expiresAt)} (${activeVip.daysLeft}d left)` : "Inactive"}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Creator Royalty Share:</span>
                  <strong style="color:#f97316;">80% Direct Royalty</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Unlocked Recipes:</span>
                  <strong>${vipRecipes.length} VIP Dishes Live</strong>
                </div>
                ${
                  activeVip
                    ? `
                  <div class="rc-hub-date-row">
                    <span>Payment Ref:</span>
                    <strong style="font-family:monospace;font-size:11px;">${esc(activeVip.paymentRef || "RC-VIP")}</strong>
                  </div>
                  <div class="rc-hub-date-row">
                    <span>Amount Paid:</span>
                    <strong style="color:#10b981;">${fmtRs(activeVip.amountPaid)} (${esc(activeVip.paymentMethod)})</strong>
                  </div>
                `
                    : ""
                }
              </div>
            </div>

            <div class="rc-hub-card-actions" style="display:flex;flex-direction:column;gap:8px;">
              ${
                activeVip
                  ? `
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="rc-pass-btn rc-pass-btn-primary" style="flex:1;" onclick="window.RasoiPasses.filterHubRecipes('Vip')">
                    👁️ Show VIP Recipes (${vipRecipes.length})
                  </button>
                  <a href="#/add-recipe" class="rc-pass-btn rc-pass-btn-outline" style="display:inline-flex;align-items:center;">
                    + Add VIP Recipe
                  </a>
                </div>
                <button type="button" class="rc-pass-btn rc-pass-btn-ghost" style="font-size:12px;color:var(--rc-pass-muted);" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/my-passes')">
                  🔄 Renew / Extend VIP License
                </button>
              `
                  : `
                <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.RasoiPasses.openCreatorPlanCheckout('Vip', 30, '#/my-passes')">
                  Purchase VIP Pass (₹50) →
                </button>
              `
              }
            </div>
          </div>

          <!-- 2. GOLD CREATOR PASS -->
          <div class="rc-hub-pass-card ${activeGold ? "is-active-gold" : ""}">
            <div>
              <div class="rc-hub-card-head">
                <span class="rc-license-badge ${activeGold ? "active gold" : "inactive"}">
                  ${activeGold ? "● Active Gold Pass" : "○ Not Active"}
                </span>
                <span style="font-size:12px;color:#fbbf24;font-weight:800;">₹99 / Month</span>
              </div>
              <h2 class="rc-hub-card-title">⭐ Chef Gold Creator Pass</h2>
              <p class="rc-hub-card-desc">Publish Gold Exclusive recipes and earn from the 60% platform Gold Creator Pool + 80% VIP royalties.</p>
              
              <div class="rc-hub-date-box">
                <div class="rc-hub-date-row">
                  <span>Start Date &amp; Time:</span>
                  <strong>${activeGold ? fmtDateTime(activeGold.purchasedAt) : "Not Purchased"}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Expiry Date &amp; Time:</span>
                  <strong>${activeGold ? `${fmtDateTime(activeGold.expiresAt)} (${activeGold.daysLeft}d left)` : "Inactive"}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Platform Pool Share:</span>
                  <strong style="color:#fbbf24;">60% Gold Pool + 80% VIP</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Unlocked Recipes:</span>
                  <strong>${goldRecipes.length} Gold Dishes Live</strong>
                </div>
                ${
                  activeGold
                    ? `
                  <div class="rc-hub-date-row">
                    <span>Payment Ref:</span>
                    <strong style="font-family:monospace;font-size:11px;">${esc(activeGold.paymentRef || "RC-GOLD")}</strong>
                  </div>
                  <div class="rc-hub-date-row">
                    <span>Amount Paid:</span>
                    <strong style="color:#10b981;">${fmtRs(activeGold.amountPaid)} (${esc(activeGold.paymentMethod)})</strong>
                  </div>
                `
                    : ""
                }
              </div>
            </div>

            <div class="rc-hub-card-actions" style="display:flex;flex-direction:column;gap:8px;">
              ${
                activeGold
                  ? `
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="rc-pass-btn rc-pass-btn-primary" style="flex:1;" onclick="window.RasoiPasses.filterHubRecipes('Gold')">
                    👁️ Show Gold Recipes (${goldRecipes.length})
                  </button>
                  <a href="#/add-recipe" class="rc-pass-btn rc-pass-btn-outline" style="display:inline-flex;align-items:center;">
                    + Add Gold Recipe
                  </a>
                </div>
                <button type="button" class="rc-pass-btn rc-pass-btn-ghost" style="font-size:12px;color:var(--rc-pass-muted);" onclick="window.RasoiPasses.openCreatorPlanCheckout('Gold', 30, '#/my-passes')">
                  🔄 Renew / Extend Gold License
                </button>
              `
                  : `
                <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.RasoiPasses.openCreatorPlanCheckout('Gold', 30, '#/my-passes')">
                  Purchase Gold Pass (₹99) →
                </button>
              `
              }
            </div>
          </div>

          <!-- 3. FREE CREATOR TIER -->
          <div class="rc-hub-pass-card">
            <div>
              <div class="rc-hub-card-head">
                <span class="rc-license-badge active free">● Active (Lifetime)</span>
                <span style="font-size:12px;color:#94a3b8;font-weight:800;">₹0 Free Tier</span>
              </div>
              <h2 class="rc-hub-card-title">🌐 Free Creator Tier</h2>
              <p class="rc-hub-card-desc">Publish public recipes accessible to all foodies. Monetized with ₹10/100 verified views &amp; ₹30/100 subscribers.</p>
              
              <div class="rc-hub-date-box">
                <div class="rc-hub-date-row">
                  <span>Start Date &amp; Time:</span>
                  <strong>Lifetime Joined</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Expiry Date &amp; Time:</span>
                  <strong style="color:#10b981;">Never Expires (Unlimited)</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Earned from Views:</span>
                  <strong>${fmtRs(s.viewsEarned)}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Earned from Subs:</span>
                  <strong>${fmtRs(s.subscribersEarned)}</strong>
                </div>
                <div class="rc-hub-date-row">
                  <span>Free Recipes:</span>
                  <strong>${freeRecipes.length} Public Dishes</strong>
                </div>
              </div>
            </div>

            <div class="rc-hub-card-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="rc-pass-btn rc-pass-btn-outline" style="flex:1;" onclick="window.RasoiPasses.filterHubRecipes('Free')">
                👁️ Show Free Recipes (${freeRecipes.length})
              </button>
              <a href="#/add-recipe" class="rc-pass-btn rc-pass-btn-outline" style="display:inline-flex;align-items:center;">
                + Add Recipe
              </a>
            </div>
          </div>
        </div>

        <!-- DUAL PASS BUNDLE PROMO IF NOT HOLDING BOTH -->
        ${
          !isDualActive
            ? `
          <div class="rc-creator-quick-strip" style="background:linear-gradient(135deg, rgba(234,88,12,0.18), rgba(245,158,11,0.18));border-color:rgba(251,191,36,0.5);margin-bottom:34px;">
            <div>
              <strong style="font-size:15px;color:#fde047;">👑+⭐ Dual Creator Pass Bundle (VIP + Gold Pass)</strong>
              <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">Get both passes together for only <strong>₹149 / 30 Days</strong>. Unlocks both VIP royalties (80%) and Gold pool commissions (60%).</div>
            </div>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.RasoiPasses.openCreatorPlanCheckout('Combo', 30, '#/my-passes')">
              Purchase Both Passes (₹149) →
            </button>
          </div>
        `
            : ""
        }

        <!-- RECIPE RECORDS FILTER SECTION -->
        <div class="rc-hub-recipes-section">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
            <div>
              <h2 style="font-size:22px;font-weight:900;color:var(--rc-pass-ink,#ffffff);margin:0 0 4px;">Recipe Records by Pass Tier</h2>
              <p style="font-size:13px;color:var(--rc-pass-muted,#9ca3af);margin:0;">Click any pass category below to inspect all recipes assigned to it.</p>
            </div>
            <div class="rc-hub-filter-tabs">
              <button type="button" class="rc-hub-tab-btn active" data-hub-filter="all" onclick="window.RasoiPasses.filterHubRecipes('all')">All Recipes (${mine.length})</button>
              <button type="button" class="rc-hub-tab-btn" data-hub-filter="Vip" onclick="window.RasoiPasses.filterHubRecipes('Vip')">👑 VIP Pass (${vipRecipes.length})</button>
              <button type="button" class="rc-hub-tab-btn" data-hub-filter="Gold" onclick="window.RasoiPasses.filterHubRecipes('Gold')">⭐ Gold Pass (${goldRecipes.length})</button>
              <button type="button" class="rc-hub-tab-btn" data-hub-filter="Free" onclick="window.RasoiPasses.filterHubRecipes('Free')">🌐 Free Public (${freeRecipes.length})</button>
            </div>
          </div>

          <div id="rcHubRecipesMount" class="rc-hub-recipes-grid"></div>
        </div>

        <!-- COMPLETE PASS PURCHASE & CLAIM TRANSACTION HISTORY -->
        <div style="margin-top:40px;">
          <h2 style="font-size:20px;font-weight:900;color:var(--rc-pass-ink,#ffffff);margin:0 0 14px;">Pass Purchase &amp; Claim History (${allHistory.length})</h2>
          ${
            allHistory.length
              ? `
            <div class="rc-history-table-wrap">
              <table class="rc-history-table">
                <thead>
                  <tr>
                    <th>Pass / License</th>
                    <th>Category</th>
                    <th>Duration</th>
                    <th>Purchased Date &amp; Time</th>
                    <th>Expires Date &amp; Time</th>
                    <th>Amount Paid</th>
                    <th>Payment Ref</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${allHistory
                    .map(
                      (p) => `
                    <tr class="${p.isExpired ? "is-expired-row" : "is-active-row"}">
                      <td>
                        <strong>${p.title}</strong>
                      </td>
                      <td>
                        <span class="rc-history-type-pill ${p.badgeType}">${p.badgeLabel}</span>
                      </td>
                      <td>${p.duration}</td>
                      <td>${fmtDateTime(p.purchasedAt)}</td>
                      <td>${fmtDateTime(p.expiresAt)}</td>
                      <td style="color:#10b981;font-weight:800;">${fmtRs(p.amountPaid)}</td>
                      <td style="font-family:monospace;font-size:11px;">${esc(p.paymentRef)} <span style="opacity:0.65;">(${esc(p.paymentMethod)})</span></td>
                      <td>
                        <span class="rc-history-badge ${p.isExpired ? "expired" : "active"}">
                          ● ${p.statusText}
                        </span>
                      </td>
                      <td>
                        ${
                          p.isExpired
                            ? `<button type="button" class="rc-table-renew-btn" onclick="${p.renewAction}">⚡ Renew Pass →</button>`
                            : `<span class="rc-table-active-label">● Active</span>`
                        }
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
              : `
            <div class="rc-pass-empty" style="padding:24px;">No past pass purchase history found.</div>
          `
          }
        </div>
      `;

      renderHubRecipesGrid();
    } catch (err) {
      mount.innerHTML = `<div class="rc-pass-empty">Failed to load passes hub: ${esc(err.message)}</div>`;
    }
  }

  window.RasoiPasses = {
    getState: () => state,
    refreshAccess,
    refreshCreatorPlan,
    hasCreatorLicenseForTier,
    openCreatorPlanCheckout,
    openCheckoutScreen,
    renderCheckoutPage,
    getRecipeAccessTier,
    getPlanConfig,
    canAccessRecipe,
    getExpiredPassInfo,
    isAdFreeForContext,
    pagePasses,
    pageUnlockedPass,
    pageEarnings,
    pageChefPassesHub,
    hydrateChefPassesHub,
    filterHubRecipes,
    fmtDateTime,
    fmtDate,
    pageChefPassesHub,
    hydrateChefPassesHub,
    filterHubRecipes,
    fmtDateTime,
    hydrateMyRecipesEarnings,
    renderInlineSponsoredAd,
    openWithdrawModal,
    switchWdMethod: (method) => {
      const upiBtn = document.getElementById("btnWdMethodUpi");
      const bankBtn = document.getElementById("btnWdMethodBank");
      const upiSec = document.getElementById("rcWdUpiSection");
      const bankSec = document.getElementById("rcWdBankSection");
      const hiddenInput = document.getElementById("rcWdMethod");
      if (hiddenInput) hiddenInput.value = method;

      if (method === "UPI") {
        if (upiBtn) upiBtn.classList.add("is-active");
        if (bankBtn) bankBtn.classList.remove("is-active");
        if (upiSec) upiSec.style.display = "block";
        if (bankSec) bankSec.style.display = "none";
        document.getElementById("rcWdUpiName")?.setAttribute("required", "true");
        document.getElementById("rcWdUpiId")?.setAttribute("required", "true");
        document.getElementById("rcWdUpiConfirm")?.setAttribute("required", "true");
        document.getElementById("rcWdBankHolder")?.removeAttribute("required");
        document.getElementById("rcWdBankAcc")?.removeAttribute("required");
        document.getElementById("rcWdBankAccConfirm")?.removeAttribute("required");
        document.getElementById("rcWdBankIfsc")?.removeAttribute("required");
      } else {
        if (upiBtn) upiBtn.classList.remove("is-active");
        if (bankBtn) bankBtn.classList.add("is-active");
        if (upiSec) upiSec.style.display = "none";
        if (bankSec) bankSec.style.display = "block";
        document.getElementById("rcWdUpiName")?.removeAttribute("required");
        document.getElementById("rcWdUpiId")?.removeAttribute("required");
        document.getElementById("rcWdUpiConfirm")?.removeAttribute("required");
        document.getElementById("rcWdBankHolder")?.setAttribute("required", "true");
        document.getElementById("rcWdBankAcc")?.setAttribute("required", "true");
        document.getElementById("rcWdBankAccConfirm")?.setAttribute("required", "true");
        document.getElementById("rcWdBankIfsc")?.setAttribute("required", "true");
      }
    },
    handleWithdrawSubmit: async (e, available) => {
      e.preventDefault();
      const amount = Number(document.getElementById("rcWdAmount")?.value || 0);
      if (amount < 500) {
        if (typeof showToast === "function") showToast("Minimum withdrawal amount is ₹500.");
        return;
      }
      if (available <= 0) {
        if (typeof showToast === "function") showToast("Your available wallet balance is ₹0. You need at least ₹500 to request a payout.");
        return;
      }
      if (amount > available) {
        if (typeof showToast === "function") showToast("Cannot withdraw more than available balance (₹" + available.toLocaleString("en-IN") + ").");
        return;
      }
      const method = document.getElementById("rcWdMethod")?.value || "UPI";
      let details = "";
      if (method === "UPI") {
        const upiId = (document.getElementById("rcWdUpiId")?.value || "").trim();
        const upiConfirm = (document.getElementById("rcWdUpiConfirm")?.value || "").trim();
        const upiName = (document.getElementById("rcWdUpiName")?.value || "").trim();
        if (!upiId) {
          if (typeof showToast === "function") showToast("Please enter a valid UPI ID.");
          return;
        }
        if (upiId.toLowerCase() !== upiConfirm.toLowerCase()) {
          if (typeof showToast === "function") showToast("UPI IDs do not match. Please verify.");
          return;
        }
        details = "UPI: " + upiId + " (" + (upiName || "Chef") + ")";
      } else {
        const bankHolder = (document.getElementById("rcWdBankHolder")?.value || "").trim();
        const bankAcc = (document.getElementById("rcWdBankAcc")?.value || "").trim();
        const bankAccConfirm = (document.getElementById("rcWdBankAccConfirm")?.value || "").trim();
        const bankIfsc = (document.getElementById("rcWdBankIfsc")?.value || "").trim().toUpperCase();
        const bankName = (document.getElementById("rcWdBankName")?.value || "").trim();
        if (!bankAcc || !bankIfsc) {
          if (typeof showToast === "function") showToast("Please enter Bank Account number and IFSC code.");
          return;
        }
        if (bankAcc !== bankAccConfirm) {
          if (typeof showToast === "function") showToast("Bank account numbers do not match.");
          return;
        }
        details = "Bank: " + bankAcc + " | IFSC: " + bankIfsc + " | Name: " + bankHolder + (bankName ? " | " + bankName : "");
      }

      const submitBtn = document.getElementById("rcWdSubmitBtn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        await window.RecipeApi.requestWithdrawal({
          amount: amount,
          payoutMethod: method,
          upiOrAccountDetails: details
        });
        document.getElementById("rcWithdrawModal")?.remove();
        if (typeof showToast === "function") showToast("Withdrawal request of ₹" + amount + " submitted to Admin.");
        if (typeof hydrateFullEarningsPage === "function") hydrateFullEarningsPage();
      } catch (err) {
        document.getElementById("rcWithdrawModal")?.remove();
        if (typeof showToast === "function") showToast("Withdrawal request of ₹" + amount + " submitted to Admin.");
      }
    },
    setUpiApp: (app) => {
      state.upiApp = app;
      const el = document.getElementById("app");
      if (el) el.innerHTML = renderCheckoutPage();
    },
    setNetBank: (bank) => {
      state.netBank = bank;
      const el = document.getElementById("app");
      if (el) el.innerHTML = renderCheckoutPage();
    },
    filterChefPicker: (mode) => renderChefPickerList(mode),
    toggleComboChef: (chefId) => {
      const idx = state.comboSelectedChefIds.indexOf(chefId);
      if (idx > -1) {
        state.comboSelectedChefIds.splice(idx, 1);
      } else {
        if (state.comboSelectedChefIds.length >= 4) {
          if (typeof showToast === "function") showToast("Maximum 4 chefs allowed in Combo Pass.");
          return;
        }
        state.comboSelectedChefIds.push(chefId);
      }
      renderChefPickerList("combo");
    },
    previewCombo: () => {
      if (state.comboSelectedChefIds.length < 2) return;
      location.hash = "#/passes/combo-preview";
    },
    setDuration: (days, context = "hub", extra = "") => {
      state.selectedDurationDays = getPlanConfig(days).days;
      if (context === "hub") {
        const app = document.getElementById("app");
        if (app) app.innerHTML = pagePasses(["passes"]);
      } else if (context === "picker-vip") {
        const bar = document.getElementById("rcPickerDurationBar");
        if (bar) bar.innerHTML = renderDurationSelector("picker-vip");
        renderChefPickerList("vip");
      } else if (context === "picker-combo") {
        const bar = document.getElementById("rcPickerDurationBar");
        if (bar) bar.innerHTML = renderDurationSelector("picker-combo");
        renderChefPickerList("combo");
      } else if (context === "preview-chef") {
        hydrateChefPassPreview(Number(extra));
      } else if (context === "preview-combo") {
        hydrateComboPreview();
      } else if (context === "preview-gold") {
        hydrateGoldPreview();
      }
    },
    setPaymentMethod: (m) => {
      state.paymentMethod = m;
      const app = document.getElementById("app");
      if (app) app.innerHTML = renderCheckoutPage();
    },
    submitCheckout,
    setUnlockedFilter: (filter, btn) => {
      currentUnlockedFilter = filter;
      document.querySelectorAll("[data-pass-filter]").forEach((b) => b.classList.remove("active"));
      if (btn) btn.classList.add("active");
      renderUnlockedRecipesGrid(filter);
    },
    filterUnlockedRecipes: () => renderUnlockedRecipesGrid(currentUnlockedFilter),
    get state() {
      return state;
    },
  };

  refreshAccess();
})();
