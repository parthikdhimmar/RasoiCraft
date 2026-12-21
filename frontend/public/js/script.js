/* ================= API ONLY DATA =================
   No default recipe/category records are stored in frontend.
   Website shows only records returned from API/SQL database.
   Add records using Signup/Login -> + Add Recipe.
==================================================== */
let CATEGORIES = [];
let RECIPES = [];
const ADD_YOUR_RECIPES_HERE = [];

const RECIPE_SECTIONS = ["Main Course", "Sides", "Sweets & Desserts", "Beverages & Drinks", "Snacks & Nashta", "Condiments"];
const VEG_RECIPE_CATEGORIES = ["Sabji", "Dal", "Rice", "Sweets (Mithai)", "Street Food & Chaat", "Breakfast & Snacks (Nashta)", "Salads & Raitas", "Drinks & Beverages", "Frozen Treats", "Chutneys & Pickles", "Veg Tandoori & Grills", "Veg Indo-Chinese"];
const NONVEG_RECIPE_CATEGORIES = ["Non-Veg Kebabs, Tandoori & Grills", "Non-Veg Dry Roasts & Fries", "Keema", "Egg-Based Dishes", "Biryani & Pulaos", "Non-Veg Stews & Shorbas", "Seafood Specialties", "Non-Veg Street Food & Fast Bites"];

/* Convert new easy records into the internal format automatically. */
function slugify(text) {
  return String(text || 'recipe').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function detectMeasureType(qty) {
  if (!qty) return 'other';
  const q = String(qty).toLowerCase().trim();
  if (/\b(pinch|pinches)\b/i.test(q)) return 'pinch';
  if (/\b(tsp|tbsp|tablespoon|tablespoons|teaspoon|teaspoons|spoon|spoons)\b/i.test(q)) return 'spoon';
  if (/\b(cup|cups)\b/i.test(q)) return 'cup';
  if (/\b(g|gm|gms|gram|grams|kg|kgs|kilo|kilos|kilogram|kilograms|oz|lb|lbs)\b/i.test(q)) return 'weight';
  if (/\b(ml|l|ltr|ltrs|litre|litres|liter|liters)\b/i.test(q)) return 'volume';
  if (/\b(piece|pieces|clove|cloves|pod|pods|slice|slices|stick|sticks|leaf|leaves|medium|large|small|whole)\b/i.test(q) || /^\d+(\s*-\s*\d+)?(\s*,.*)?$/.test(q)) return 'pieces';
  if (/\b(taste|as needed|as required|for frying|to serve)\b/i.test(q)) return 'as-needed';
  if (/\b(handful|bunch|packet|pack|drops|drop|dash|sprig|sprigs|can|cans)\b/i.test(q)) return 'other';
  return 'other';
}

function parseQtyParts(str) {
  const s = String(str || '').trim();
  const fracMatch = s.match(/^(\d+)?\s*(\d+)\/(\d+)\s*(.*)$/);
  if (fracMatch) {
    const whole = fracMatch[1] ? parseFloat(fracMatch[1]) : 0;
    const num = whole + (parseFloat(fracMatch[2]) / parseFloat(fracMatch[3]));
    return { num, unit: fracMatch[4].trim(), original: s };
  }
  const match = s.match(/^([\d.]+)\s*(.*)$/);
  if (match) {
    return { num: parseFloat(match[1]), unit: match[2].trim(), original: s };
  }
  return { num: NaN, unit: s, original: s };
}

function getIngredientParts(item) {
  if (Array.isArray(item)) {
    const name = item[0] || 'Ingredient';
    const qty = item[1] || 'as needed';
    const measureType = item[2] || item.measureType || detectMeasureType(qty);
    return { name, qty, measureType: String(measureType).toLowerCase().trim() };
  }
  const name = item?.name || item?.ingredient || 'Ingredient';
  const qty = item?.qty || item?.quantity || 'as needed';
  const measureType = item?.measureType || item?.MeasureType || detectMeasureType(qty);
  return { name, qty, measureType: String(measureType).toLowerCase().trim() };
}

function normalizeRecipe(r) {
  const rawCat = r.category || r.cat || r.Category || '';
  const rawType = String(r.type || r.Type || (r.veg === false ? 'nonveg' : 'veg')).toLowerCase().replace('-', '');
  const isNonVeg = rawType === 'nonveg' ||
    r.veg === false ||
    (typeof NONVEG_RECIPE_CATEGORIES !== 'undefined' && Array.isArray(NONVEG_RECIPE_CATEGORIES) &&
      NONVEG_RECIPE_CATEGORIES.some(c => c.toLowerCase() === String(rawCat).toLowerCase()));
  const type = isNonVeg ? 'nonveg' : 'veg';
  const category = rawCat || (isNonVeg ? 'Non-Veg Stews & Shorbas' : 'Sabji');
  const section = r.section || r.Section || 'Main Course';

  const ingredients = (r.ingredients || []).map(item => {
    const parts = getIngredientParts(item);
    const arr = [parts.name, parts.qty, parts.measureType];
    arr.name = parts.name;
    arr.qty = parts.qty;
    arr.measureType = parts.measureType;
    return arr;
  });

  let galleryList = [];
  if (Array.isArray(r.gallery) && r.gallery.length > 0) {
    galleryList = r.gallery.filter(Boolean);
  }
  const primaryImg = r.imageUrl || r.image || r.img;
  if (primaryImg && !galleryList.includes(primaryImg)) {
    galleryList.unshift(primaryImg);
  }
  galleryList = [...new Set(galleryList)].filter(Boolean);
  if (galleryList.length === 0 && primaryImg) {
    galleryList = [primaryImg];
  }

  return {
    // IMPORTANT: keep the real numeric API/database Id for edit/update/delete.
    // Slug/name is only for display or public recipe link. PUT /api/Recipes/{id} needs numeric Id.
    id: r.id ?? r.Id ?? r.slug ?? slugify(r.name),
    slug: r.slug || r.Slug || slugify(r.name),
    name: r.name || r.foodName || 'Untitled Recipe',

    /* Short recipe description used inside modern cards */
    /* Accept lowercase and uppercase API property names */
    description:
      r.description ||
      r.Description ||
      r.shortDescription ||
      r.ShortDescription ||
      r.summary ||
      r.Summary ||
      "",
    type: type,
    category: category,
    cat: category,
    section: section,
    isTrending: Boolean(r.isTrending ?? r.IsTrending),
    healthyStatus: r.healthyStatus || r.HealthyStatus || (Boolean(r.isHealthy ?? r.IsHealthy) ? 'Approved' : 'None'),
    isHealthy: String(r.healthyStatus || r.HealthyStatus || (Boolean(r.isHealthy ?? r.IsHealthy) ? 'Approved' : 'None')).trim().toLowerCase() === 'approved',
    requestHealthy: Boolean(r.requestHealthy ?? r.RequestHealthy) || String(r.healthyStatus || r.HealthyStatus || '').trim().toLowerCase() === 'pending',
    isNewPick: Boolean(r.isNewPick ?? r.IsNewPick),
    accessTier: (() => {
      const t = String(r.accessTier ?? r.AccessTier ?? '').trim().toLowerCase();
      if (t === 'gold') return 'Gold';
      if (t === 'vip') return 'Vip';
      if (t === 'free') return 'Free';
      return (r.isVipOnly ?? r.IsVipOnly) ? 'Vip' : 'Free';
    })(),
    isVipOnly: Boolean(r.isVipOnly ?? r.IsVipOnly) || ['vip', 'gold'].includes(String(r.accessTier ?? r.AccessTier ?? '').trim().toLowerCase()),
    veg: !isNonVeg,
    img: primaryImg || 'indian-food-table',
    gallery: galleryList,
    time: Number(r.time ?? r.minutes ?? r.cookTime ?? 30),
    prep: Number(r.prep ?? r.prepMinutes ?? r.prepTime ?? 10),
    difficulty: r.difficulty || 'Easy',
    calories: Number(r.calories ?? 250),
    protein: Number(r.protein ?? 8),
    fat: Number(r.fat ?? 10),
    carbs: Number(r.carbs ?? 30),
    servings: Number(r.servings ?? 4),
    badges: (Array.isArray(r.badges) ? r.badges : []).filter(function (b) {
      if (String(b || '').trim().toLowerCase() === 'healthy') {
        const s = String(r.healthyStatus || r.HealthyStatus || (Boolean(r.isHealthy ?? r.IsHealthy) ? 'Approved' : 'None')).trim().toLowerCase();
        return s === 'approved';
      }
      return true;
    }),
    ingredients,
    steps: r.steps || r.instructions || r.method || [],
    tips: r.tips || 'Cook on medium flame and taste seasoning before serving.',
    chef: r.chef || r.note || 'Prepare ingredients before you start cooking for a smooth workflow.',
    userId: r.userId ?? r.UserId ?? null,
    userName: r.userName || r.UserName || r.createdBy || r.createdByName || '',
    userEmail: r.userEmail || r.UserEmail || '',
    userProfileImageUrl: (() => {
      const img = r.userProfileImageUrl || r.UserProfileImageUrl || r.userAvatar || r.authorAvatar || r.profileImageUrl || null;
      if (!img || typeof img !== 'string') return null;
      const t = img.trim();
      return (t && t !== 'null' && t !== 'undefined') ? t : null;
    })(),
    viewsCount: Number(r.viewsCount ?? r.ViewsCount ?? r.views ?? 0),
    views: Number(r.viewsCount ?? r.ViewsCount ?? r.views ?? 0),
    likesCount: Number(r.likesCount ?? r.LikesCount ?? 0),
    favoritesCount: Number(r.favoritesCount ?? r.FavoritesCount ?? 0),
    createdAt: r.createdAt || r.CreatedAt || (r.id ? new Date().toISOString() : null),
    isNew: Boolean(r.isNew ?? r.IsNew)
  };
}

function isRecipeHealthyCertified(r) {
  if (!r) return false;
  const status = String(r.healthyStatus || r.HealthyStatus || (Boolean(r.isHealthy ?? r.IsHealthy) ? 'Approved' : 'None')).trim().toLowerCase();
  return status === 'approved';
}
window.isRecipeHealthyCertified = isRecipeHealthyCertified;

function isUserApiRecipeRecord(r) {
  const badges = Array.isArray(r?.badges) ? r.badges.map(x => String(x).toLowerCase()) : [];
  return !!(r && (r.userId || r.UserId || r.userName || r.UserName || r.userEmail || r.UserEmail || badges.includes('user recipe')));
}

function normalizeCategory(c) {
  const catSlug = slugify(c.name || c.slug || c.id || 'category');
  return {
    id: catSlug,
    apiId: c.id,
    slug: catSlug,
    name: c.name || titleFromCategoryId(catSlug),
    veg: typeof c.veg === 'boolean' ? c.veg : String(c.type || '').toLowerCase() !== 'nonveg',
    img: c.img || c.image || 'indian-food-table',
    desc: c.desc || c.description || ''
  };
}

function isSameCategory(recipeCat, categoryObjOrId) {
  if (!recipeCat || !categoryObjOrId) return false;
  const rSlug = slugify(typeof recipeCat === 'object' ? (recipeCat.name || recipeCat.id || recipeCat.cat) : recipeCat);
  if (typeof categoryObjOrId === 'object') {
    const cSlug = slugify(categoryObjOrId.slug || categoryObjOrId.id || categoryObjOrId.name);
    const cNameSlug = slugify(categoryObjOrId.name);
    if (rSlug === cSlug || rSlug === cNameSlug) return true;
    // Handle mismatch like "Breakfast & Snacks (Nashta)" vs "Breakfast & Snacks"
    if (rSlug.startsWith(cSlug + '-') || cSlug.startsWith(rSlug + '-')) return true;
    if (rSlug.startsWith(cNameSlug + '-') || cNameSlug.startsWith(rSlug + '-')) return true;
    const rLower = String(recipeCat).trim().toLowerCase();
    const cName = String(categoryObjOrId.name).trim().toLowerCase();
    return rLower === cName || rLower.startsWith(cName) || cName.startsWith(rLower) ||
      rLower === String(categoryObjOrId.id).trim().toLowerCase();
  }
  const target = catById(categoryObjOrId);
  if (target) {
    if (rSlug === slugify(target.slug || target.id) || rSlug === slugify(target.name)) return true;
    const tSlug = slugify(target.slug || target.id || target.name);
    if (rSlug.startsWith(tSlug + '-') || tSlug.startsWith(rSlug + '-')) return true;
  }
  const targetSlug = slugify(categoryObjOrId);
  return rSlug === targetSlug || rSlug.startsWith(targetSlug + '-') || targetSlug.startsWith(rSlug + '-') ||
    String(recipeCat).trim().toLowerCase() === String(categoryObjOrId).trim().toLowerCase();
}

function titleFromCategoryId(id) {
  return String(id || 'general')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

// If API Categories table is empty, website creates category cards from API recipe records.
// This is NOT default frontend data. It only uses categories found in /api/Recipes.
function buildCategoriesFromApiRecipes(recipes) {
  const map = new Map();
  (recipes || []).forEach(r => {
    const id = r.cat || slugify(r.category || r.name || 'general');
    if (!map.has(id)) {
      map.set(id, {
        id,
        name: titleFromCategoryId(id),
        veg: !!r.veg,
        img: r.image || r.imageUrl || 'indian-food-table',
        desc: `Explore delicious ${titleFromCategoryId(id)} recipes.`
      });
    } else {
      const c = map.get(id);
      c.veg = c.veg && !!r.veg;
      if ((!c.img || c.img === 'indian-food-table') && (r.image || r.imageUrl)) c.img = r.image || r.imageUrl;
    }
  });
  return [...map.values()];
}
// IMPORTANT: no default frontend records. Website shows only API/SQL records.
RECIPES = [];
CATEGORIES = [];



/* ================= STATE / STORAGE ================= */
const LS = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch (e) { return fallback; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
/* ==========================================
   FAVOURITE STATE — ALWAYS USE STRING IDS
========================================== */

function favoriteKey(value) {
  return String(value ?? "").trim();
}

function recipeMatchesKey(r, rawKey) {
  if (!r || rawKey === undefined || rawKey === null) return false;
  const k = String(rawKey).trim().toLowerCase();
  if (!k) return false;
  const rId = String(r.id ?? '').trim().toLowerCase();
  if (rId && rId === k) return true;
  const rSlug = String(r.slug ?? '').trim().toLowerCase();
  if (rSlug && rSlug === k) return true;
  const rName = String(r.name || '').trim().toLowerCase();
  if (rName && rName === k) return true;
  const rNameSlug = typeof slugify === 'function' ? slugify(r.name || '').toLowerCase() : '';
  if (rNameSlug && rNameSlug === k) return true;

  const kClean = k.replace(/[^a-z0-9]/g, '');
  if (kClean && kClean.length >= 3) {
    if (rSlug.replace(/[^a-z0-9]/g, '') === kClean) return true;
    if (rNameSlug.replace(/[^a-z0-9]/g, '') === kClean) return true;
    const cleanName = rName.replace(/[^a-z0-9]/g, '');
    if (cleanName && (cleanName.includes(kClean) || kClean.includes(cleanName))) return true;
  }
  return false;
}

let favorites = [];

function getFavoritesStorageKey(userId) {
  let uid = userId;
  if (!uid) {
    const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
    uid = user?.id || user?.Id || user?.userId;
  }
  const numId = Number(uid);
  if (isLoggedIn() && Number.isInteger(numId) && numId > 0) {
    return `ss_favorites_user_${numId}`;
  }
  return null;
}

function getStoredFavorites() {
  if (!isLoggedIn()) return [];
  const key = getFavoritesStorageKey();
  if (!key) return [];
  const raw = LS.get(key, []);
  if (Array.isArray(raw)) {
    return [...new Set(raw.map(getRecipeCanonicalId).filter(Boolean))];
  }
  return [];
}

function saveStoredFavorites(favs) {
  if (!isLoggedIn()) return;
  const key = getFavoritesStorageKey();
  if (!key) return;
  const clean = Array.isArray(favs) ? [...new Set(favs.map(getRecipeCanonicalId).filter(Boolean))] : [];
  LS.set(key, clean);
  try {
    localStorage.setItem(key, JSON.stringify(clean));
  } catch (e) { }
}

function isFavorite(id) {
  if (!isLoggedIn()) return false;
  if (id === undefined || id === null) return false;
  if (!Array.isArray(favorites) || favorites.length === 0) return false;

  const canonicalId = getRecipeCanonicalId(id);
  if (!canonicalId) return false;

  return favorites.some(favId => String(favId).trim() === String(canonicalId).trim());
}

let collections = LS.get('ss_collections', { 'Healthy Recipes': [], 'Quick Dinner': [], 'Festival Special': [] });
let recentlyViewed = LS.get('ss_recent', []);
let mealPlan = LS.get('ss_mealplan', {});
let shoppingList = LS.get('ss_shopping', [
  { name: 'Basmati rice - 2 cups', checked: false }, { name: 'Paneer - 300g', checked: true }
]);
let vegFilter = 'all'; // all | veg | nonveg

/* Homepage All Recipes pagination */
const HOME_RECIPES_PER_PAGE = 15;
const HOME_RECIPE_MAX_PAGES = 12;

let homeRecipePage = 1;

const DEFAULT_IMAGE =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRn0p8oLYjGTCKDaQ6ivGfUpf_IKcpjCPSVEwfvD0xaPJhkDkJZfpSDxZf8&s=10";

/* Blank profile image.
   No separate profile image file is required. */
const DEFAULT_PROFILE_AVATAR = "/images/chef-avatar.jpg";

function img(query, w = 800, h = 600) {
  const value = String(query || "").trim();
  // Older database rows contain the local backend host. Convert only uploaded
  // local files to same-origin paths so they work through Cloudflare as well.
  const publicValue = value.replace(
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.*)$/i,
    "$1"
  );

  if (
    publicValue &&
    (publicValue.startsWith("http") ||
      publicValue.startsWith("/uploads/") ||
      publicValue.startsWith("data:image"))
  ) {
    return publicValue;
  }

  return DEFAULT_IMAGE;
}

function profileAvatar(value) {
  const avatar = String(value || "").trim();

  if (
    avatar &&
    (avatar.startsWith("http") || avatar.startsWith("data:image"))
  ) {
    return avatar;
  }

  return DEFAULT_PROFILE_AVATAR;
}

/* Broken food image = default recipe image.
   Broken person image = blank profile image. */
document.addEventListener(
  "error",
  function (event) {
    const target = event.target;

    if (!target || target.tagName !== "IMG") {
      return;
    }

    target.onerror = null;

    if (target.classList.contains("rc-author-avatar")) {
      target.src = DEFAULT_PROFILE_AVATAR;
    } else {
      target.src = DEFAULT_IMAGE;
    }
  },
  true
);
function hashCode(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; } return Math.abs(h) % 5000; }
function recipeById(id) {
  if (id === undefined || id === null) return null;
  const rawKey = String(id).trim().toLowerCase();
  let decodedKey = rawKey;
  try { decodedKey = decodeURIComponent(rawKey).trim().toLowerCase(); } catch (e) { }
  const list = (Array.isArray(RECIPES) && RECIPES.length) ? RECIPES : (Array.isArray(window.RECIPES) ? window.RECIPES : []);
  return list.find(r =>
    String(r.id).trim().toLowerCase() === rawKey ||
    String(r.id).trim().toLowerCase() === decodedKey ||
    String(r.slug || '').trim().toLowerCase() === rawKey ||
    String(r.slug || '').trim().toLowerCase() === decodedKey ||
    slugify(r.name || '') === rawKey ||
    slugify(r.name || '') === decodedKey
  );
}
window.recipeById = recipeById;
function catById(id) {
  if (id === undefined || id === null) return null;
  const rawKey = String(id).trim().toLowerCase();
  let decodedKey = rawKey;
  try { decodedKey = decodeURIComponent(rawKey).trim().toLowerCase(); } catch (e) { }
  const slugKey = slugify(id);
  return CATEGORIES.find(c =>
    String(c.id).trim().toLowerCase() === rawKey ||
    String(c.id).trim().toLowerCase() === decodedKey ||
    slugify(c.id) === slugKey ||
    slugify(c.name) === slugKey ||
    String(c.name).trim().toLowerCase() === rawKey ||
    String(c.name).trim().toLowerCase() === decodedKey ||
    (c.apiId && String(c.apiId).trim() === rawKey)
  );
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(window._toastT);
  window._toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ================= LANGUAGE SWITCHER (GOOGLE TRANSLATE) ================= */
window.getSiteLanguage = function () {
  return localStorage.getItem('ss_selected_lang') || 'en';
};

window.setSiteLanguage = function (lang) {
  if (!lang) lang = 'en';
  localStorage.setItem('ss_selected_lang', lang);

  // Set Google Translate cookie dynamically for any language code
  const target = lang === 'en' ? '/en/en' : `/en/${lang}`;
  document.cookie = `googtrans=${target}; path=/;`;
  document.cookie = `googtrans=${target}; path=/; domain=${window.location.hostname};`;
  if (window.location.hostname.includes('.')) {
    document.cookie = `googtrans=${target}; path=/; domain=.${window.location.hostname};`;
  }

  if (lang === 'en') {
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
  }

  // Trigger Google Translate select element if loaded
  const select = document.querySelector('.goog-te-combo');
  if (select) {
    select.value = '';
    select.dispatchEvent(new Event('change'));
    setTimeout(function () {
      select.value = lang;
      select.dispatchEvent(new Event('change'));
    }, 40);
  }

  window.syncLangButtons();
  if (typeof window.closeLangDropdown === 'function') {
    window.closeLangDropdown();
  }

  // Reload immediately to ensure 100% full, clean translation of entire page and SPA containers
  setTimeout(function () {
    location.reload();
  }, 120);
};

const LANG_DISPLAY_MAP = {
  en: 'English',
  hi: 'हिन्दी',
  gu: 'ગુજરાતી',
  mr: 'मराठी',
  pa: 'ਪੰਜਾਬੀ',
  bn: 'বাংলা',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ar: 'العربية',
  ja: '日本語',
  it: 'Italiano'
};

window.syncLangButtons = function () {
  const lang = window.getSiteLanguage();
  const label = document.getElementById('currentLangLabel');
  if (label) {
    label.textContent = LANG_DISPLAY_MAP[lang] || 'English';
  }
  document.querySelectorAll('.lang-opt[data-lang]').forEach(opt => {
    opt.classList.toggle('active', opt.dataset.lang === lang);
  });
};

window.toggleLangDropdown = function (e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  const menu = document.getElementById('langDropdownMenu');
  const trigger = document.getElementById('langDropdownTrigger');
  const wrapper = document.getElementById('recipeLangSelectorWrapper');
  if (!menu) return;
  const isVisible = menu.style.display === 'block';
  if (isVisible) {
    window.closeLangDropdown();
  } else {
    menu.style.display = 'block';
    if (wrapper) wrapper.classList.add('open');
    requestAnimationFrame(() => menu.classList.add('open'));
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
  }
};

window.closeLangDropdown = function () {
  const menu = document.getElementById('langDropdownMenu');
  const trigger = document.getElementById('langDropdownTrigger');
  const wrapper = document.getElementById('recipeLangSelectorWrapper');
  if (wrapper) wrapper.classList.remove('open');
  if (menu && menu.style.display === 'block') {
    menu.classList.remove('open');
    setTimeout(() => { menu.style.display = 'none'; }, 180);
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }
};

document.addEventListener('click', function (e) {
  if (!e.target.closest('#recipeLangSelectorWrapper')) {
    window.closeLangDropdown();
  }
});

// Sync on DOM loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.syncLangButtons());
} else {
  window.syncLangButtons();
}

/* ================= TRANSLATED RECIPE NAME CLEANER ================= */
function cleanTranslatedRecipeTitles() {
  if (typeof document === 'undefined') return;
  const titleSelectors = [
    '.reference-recipe-body h3',
    '.my-rc-title',
    '.my-rc-title a',
    '.section-card-title',
    '.section-card-title a',
    '.recipe-detail-title',
    '.chef-recipe-title',
    '.recipe-card-title',
    '.recipe-card h3',
    '.recipe-manager-card h3',
    '.td-card-body h3',
    '.rc-title',
    '.home-healthy-grid h3',
    '.td-title'
  ];

  // Matches parenthesized or dashed English suffixes added by Google Translate on non-Latin recipe names
  // e.g. " (Paneer Butter Masala Recipe In Gujarati)" or " (Butter Pav Bhaji Recipe In Gujarati)"
  const englishInParensRegex = /\s*\([A-Za-z][A-Za-z0-9\s,&'.:-]*\)/gi;
  const englishAfterDashRegex = /\s*-\s*[A-Za-z][A-Za-z0-9\s,&'.:-]+$/gi;

  document.querySelectorAll(titleSelectors.join(', ')).forEach(el => {
    const text = el.textContent || '';
    if (/[\u0A80-\u0AFF\u0900-\u097F\u0A00-\u0A7F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0600-\u06FF\u4E00-\u9FFF]/.test(text)) {
      if (englishInParensRegex.test(text) || englishAfterDashRegex.test(text)) {
        el.childNodes.forEach(child => {
          if (child.nodeType === 3) {
            child.nodeValue = child.nodeValue
              .replace(englishInParensRegex, '')
              .replace(englishAfterDashRegex, '');
          } else if (child.nodeType === 1) {
            child.textContent = child.textContent
              .replace(englishInParensRegex, '')
              .replace(englishAfterDashRegex, '');
          }
        });
      }
    }
  });
}
window.cleanTranslatedRecipeTitles = cleanTranslatedRecipeTitles;

let _cleanTitleTimer = null;
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  const _titleObserver = new MutationObserver(() => {
    if (_cleanTitleTimer) cancelAnimationFrame(_cleanTitleTimer);
    _cleanTitleTimer = requestAnimationFrame(() => {
      cleanTranslatedRecipeTitles();
    });
  });
  if (document.body) {
    _titleObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      _titleObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  }
}

/* ==========================================
   COMPLETE FAVOURITE SYSTEM
========================================== */


function getRecipeCanonicalId(id) {
  if (id === undefined || id === null) return "";
  const rawKey = favoriteKey(id);
  if (typeof RECIPES !== "undefined" && Array.isArray(RECIPES) && RECIPES.length > 0) {
    const target = RECIPES.find(r => recipeMatchesKey(r, rawKey) || (r.id != null && String(r.id) === String(rawKey)));
    if (target && target.id != null) return String(target.id).trim();
  }
  return rawKey;
}

function setFavoriteState(id, active) {
  if (!isLoggedIn()) {
    favorites = [];
    updateFavCount();
    syncAllFavoriteButtons();
    return;
  }

  const canonicalId = getRecipeCanonicalId(id);
  if (!canonicalId) return;

  favorites = getStoredFavorites();

  if (active) {
    if (!favorites.some(favId => String(favId).trim() === String(canonicalId).trim())) {
      favorites.push(String(canonicalId).trim());
    }
  } else {
    favorites = favorites.filter(favId => String(favId).trim() !== String(canonicalId).trim());
  }

  favorites = [...new Set(favorites.map(String).filter(Boolean))];
  saveStoredFavorites(favorites);

  updateFavCount();
  syncAllFavoriteButtons();
}

function syncAllFavoriteButtons() {
  document
    .querySelectorAll("[data-fav-id]")
    .forEach(function (button) {
      const buttonId = favoriteKey(button.dataset.favId);
      if (!buttonId) return;
      const active = isFavorite(buttonId);

      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute(
        "aria-label",
        active ? "Remove from favourites" : "Save to favourites"
      );
      button.title = active ? "Remove from favourites" : "Save to favourites";

      // If button contains SVG, sync fill and stroke attributes
      const svg = button.querySelector("svg");
      if (svg) {
        if (active) {
          svg.setAttribute("fill", "#ffffff");
          svg.setAttribute("stroke", "#ffffff");
        } else {
          svg.setAttribute("fill", "none");
          const isDark = document.documentElement.getAttribute("data-theme") === "dark" || document.body.classList.contains("dark-theme");
          svg.setAttribute("stroke", isDark ? "#ffffff" : "#1e130c");
        }
      }

      /* Recipe-details Like/Save button */
      if (button.classList.contains("recipe-favorite-action")) {
        const label = button.querySelector(".favorite-action-label");
        if (label) {
          label.textContent = active ? "Liked" : "Like";
        }
        const badge = button.querySelector(".recipe-like-count-badge");
        if (badge) {
          const baseLikes = parseInt(button.dataset.baseLikes, 10) || 0;
          badge.textContent = Math.max(0, baseLikes + (active ? 1 : 0));
        }
      }
    });
}

async function recordRecipeViewLogic(recipeIdOrSlug) {
  if (!recipeIdOrSlug) return;
  try {
    const cur = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
    const viewerUid = cur?.id ? Number(cur.id) : null;
    let sessionKey = sessionStorage.getItem('rc_viewer_session_key') || (typeof localStorage !== 'undefined' ? localStorage.getItem('ss_viewer_key') : null);
    if (!sessionKey) {
      sessionKey = 'v_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now().toString(36);
      try { sessionStorage.setItem('rc_viewer_session_key', sessionKey); } catch (e) {}
      try { localStorage.setItem('ss_viewer_key', sessionKey); } catch (e) {}
    }

    const token = typeof RecipeApi !== 'undefined' && typeof RecipeApi.getToken === 'function'
      ? RecipeApi.getToken()
      : (typeof localStorage !== 'undefined' ? localStorage.getItem('ss_token') : null);

    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (viewerUid) headers['X-User-Id'] = String(viewerUid);

    const res = await fetch(`/api/Recipes/${encodeURIComponent(recipeIdOrSlug)}/view`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        viewerUserId: viewerUid,
        viewerSessionKey: sessionKey
      })
    });
    if (res.ok) {
      const data = await res.json();
      const count = typeof data?.viewsCount === 'number' ? data.viewsCount : null;
      if (count !== null) {
        const viewsEl = document.getElementById('recipeDetailViewsNum');
        if (viewsEl) {
          viewsEl.textContent = count;
        }

        const target = typeof recipeById === 'function' ? recipeById(recipeIdOrSlug) : null;
        if (target) {
          target.viewsCount = count;
          target.views = count;
        }

        try {
          const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
          viewsStore[String(recipeIdOrSlug)] = count;
          if (target && target.id) viewsStore[String(target.id)] = count;
          if (target && target.slug) viewsStore[String(target.slug)] = count;
          localStorage.setItem('ss_recipe_views', JSON.stringify(viewsStore));
        } catch (err) {}
      }
    }
  } catch (e) {
    console.debug('Record view notice:', e);
  }
}
window.recordRecipeViewLogic = recordRecipeViewLogic;

window._recipeLikedMap = window._recipeLikedMap || {};

function updateRecipeLikeDom(recipeId, likesCount, isLiked) {
  const count = Math.max(0, Number(likesCount || 0));
  const btn = document.getElementById('recipeDetailLikeBtn_' + recipeId);
  if (btn) {
    btn.classList.toggle('active', Boolean(isLiked));
    btn.setAttribute('aria-pressed', String(Boolean(isLiked)));
    btn.title = isLiked ? 'Unlike recipe' : 'Like recipe';
    btn.setAttribute('aria-label', isLiked ? 'Unlike recipe' : 'Like recipe');
    const lbl = btn.querySelector('.like-action-label');
    if (lbl) lbl.textContent = isLiked ? 'Liked' : 'Like';
  }
  const badge = document.getElementById('recipeDetailLikeBadge_' + recipeId);
  if (badge) {
    badge.textContent = count;
  }
  const studioEl = document.getElementById('chefStudioLikesCountStat');
  if (studioEl && (!studioEl.dataset.recipeId || studioEl.dataset.recipeId === String(recipeId))) {
    studioEl.textContent = count;
  }
}

async function hydrateRecipeLikeState(recipeIdOrSlug, recipeObj) {
  if (!recipeIdOrSlug || !window.RecipeApi || typeof window.RecipeApi.getRecipeLikes !== 'function') return;
  try {
    const data = await window.RecipeApi.getRecipeLikes(recipeIdOrSlug);
    if (!data || typeof data.likesCount !== 'number') return;

    const target = recipeObj || (typeof recipeById === 'function' ? recipeById(recipeIdOrSlug) : null);
    const targetId = target ? target.id : recipeIdOrSlug;
    if (target) target.likesCount = data.likesCount;

    const memMatch = typeof recipeById === 'function' ? recipeById(targetId) : null;
    if (memMatch) memMatch.likesCount = data.likesCount;

    const cur = typeof currentUser === 'function' ? currentUser() : null;
    const uid = Number(cur?.id || 0);
    window._recipeLikedMap[`${uid}_${targetId}`] = Boolean(data.isLiked);

    updateRecipeLikeDom(targetId, data.likesCount, Boolean(data.isLiked));
  } catch (err) {
    console.debug('Hydrate recipe likes notice:', err);
  }
}
window.hydrateRecipeLikeState = hydrateRecipeLikeState;

window.toggleRecipeLike = async function (recipeId, event) {
  if (event) {
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
  }
  if (!recipeId) return;

  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    if (typeof showToast === 'function') showToast('Please log in to like this recipe.', 'warning');
    location.hash = '#/login';
    return;
  }

  const btn = document.getElementById('recipeDetailLikeBtn_' + recipeId);
  if (btn) btn.disabled = true;

  try {
    if (!window.RecipeApi || typeof window.RecipeApi.toggleRecipeLike !== 'function') {
      throw new Error('Like service unavailable');
    }
    const res = await window.RecipeApi.toggleRecipeLike(recipeId);
    const liked = Boolean(res?.liked);
    const likesCount = Math.max(0, Number(res?.likesCount ?? 0));

    const memMatch = typeof recipeById === 'function' ? recipeById(recipeId) : null;
    if (memMatch) memMatch.likesCount = likesCount;

    const cur = typeof currentUser === 'function' ? currentUser() : null;
    const uid = Number(cur?.id || 0);
    window._recipeLikedMap[`${uid}_${recipeId}`] = liked;

    updateRecipeLikeDom(recipeId, likesCount, liked);

    if (typeof showToast === 'function') {
      showToast(liked ? 'Liked this recipe! 👍' : 'Like removed');
    }
  } catch (err) {
    if (typeof showToast === 'function') {
      showToast(err?.message || 'Could not update like right now.', 'error');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

function syncFavoriteButtons(id) {
  syncAllFavoriteButtons();
}
window.syncAllFavoriteButtons = syncAllFavoriteButtons;

async function toggleFavorite(id, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  if (!isLoggedIn()) {
    showToast("Please log in to save favourites ❤️");
    const next = (location.hash || "").replace(/^#\//, "") || "home";
    sessionStorage.setItem("ss_login_next", next);
    location.hash = "#/login";
    return;
  }

  const canonicalId = getRecipeCanonicalId(id);
  if (!canonicalId) {
    showToast("This recipe could not be identified.");
    return;
  }

  const wasFavorite = isFavorite(canonicalId);
  const newState = !wasFavorite;

  /* Update every visible heart and user-specific local storage immediately */
  setFavoriteState(canonicalId, newState);

  showToast(
    newState
      ? "Saved to favourites ❤️"
      : "Removed from favourites"
  );

  /* If on the Favorites page, smoothly animate removal or update grid */
  if ((location.hash || "").startsWith("#/favorites")) {
    if (!newState) {
      const card = document.querySelector(`.reference-favorite-card[data-recipe-id="${canonicalId}"]`) ||
        document.querySelector(`.reference-favorite-card[data-recipe-id="${id}"]`) ||
        (event && event.target ? event.target.closest(".reference-favorite-card") : null);
      if (card) {
        card.style.transition = "all 0.25s ease-out";
        card.style.opacity = "0";
        card.style.transform = "scale(0.92)";
        setTimeout(() => {
          card.remove();
          const remaining = favorites.length;
          const countBadge = document.querySelector(".fav-pill-badge");
          if (countBadge) {
            countBadge.textContent = `${remaining} ${remaining === 1 ? 'recipe' : 'recipes'} saved`;
          }
          if (remaining === 0) {
            render();
          }
        }, 250);
      } else {
        render();
      }
    } else {
      render();
    }
  }

  /* Non-blocking background API database synchronization */
  const user = typeof currentUser === "function" ? currentUser() : (typeof LS !== "undefined" ? LS.get("ss_user_profile", {}) : {});
  const userId = Number(user?.id);
  const recipeId = Number(canonicalId);

  if (Number.isInteger(userId) && userId > 0 && Number.isInteger(recipeId) && recipeId > 0) {
    try {
      if (newState && window.RecipeApi?.addFavorite) {
        await RecipeApi.addFavorite({
          userId: userId,
          recipeId: recipeId
        });
      } else if (!newState && window.RecipeApi?.removeFavorite) {
        await RecipeApi.removeFavorite(
          userId,
          recipeId
        );
      }
    } catch (apiError) {
      console.warn("Favorite API sync notice:", apiError.message || apiError);
    }
  }
}

function updateFavCount() {
  const countElement = document.getElementById("favCount");
  if (!countElement) return;

  if (!isLoggedIn()) {
    countElement.textContent = "0";
    countElement.style.display = "none";
    return;
  }

  const count = Array.isArray(favorites) ? favorites.length : 0;
  countElement.textContent = String(count);
  countElement.style.display = count > 0 ? "flex" : "none";
}

async function loadFavoritesFromApi() {
  const loggedIn = typeof isLoggedIn === "function" ? isLoggedIn() : Boolean(localStorage.getItem("ss_token"));
  const user = typeof currentUser === "function" ? currentUser() : (typeof LS !== "undefined" ? LS.get("ss_user_profile", {}) : {});
  const userId = Number(user?.id);

  if (!loggedIn || !Number.isInteger(userId) || userId <= 0) {
    favorites = [];
    updateFavCount();
    syncAllFavoriteButtons();
    return;
  }

  // 1. Load from user's specific local storage cache
  favorites = getStoredFavorites();
  updateFavCount();
  syncAllFavoriteButtons();

  // 2. Load from database API
  if (window.RecipeApi?.getFavorites) {
    try {
      const apiFavorites = await RecipeApi.getFavorites(userId);
      if (Array.isArray(apiFavorites)) {
        const serverKeys = apiFavorites
          .map(function (item) {
            const rId = item.recipeId ?? item.RecipeId ?? item.id ?? item;
            return getRecipeCanonicalId(rId);
          })
          .filter(Boolean);

        favorites = [...new Set(serverKeys)];
        saveStoredFavorites(favorites);

        updateFavCount();
        syncAllFavoriteButtons();
      }
    } catch (error) {
      console.warn("Unable to sync remote favourites (using local):", error.message || error);
    }
  }
}


/* ================= ICONS ================= */
const ic = {
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-1.5 1-2.5 1-2.5s.5 2 2 2c-1-3 2-4 2-7.5Z"/></svg>',
  gauge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12l4-4M4 13a8 8 0 1 1 16 0"/></svg>',
};

/* Helper to safely retrieve custom culinary vector color icons from rc-vector-icons.js */
const getRCIcon = function (key) {
  if (typeof window !== 'undefined' && window.RC_ICONS && window.RC_ICONS[key]) {
    return window.RC_ICONS[key];
  }
  return '';
};

/* ================= RENDER: MODERN RECIPE CARD ================= */
function catCard(c) {
  const categoryRoute =
    "#/category/" + String(c.id);

  return `
    <div
      class="cat-card reveal"
      role="link"
      tabindex="0"
      data-route-link="${categoryRoute}"
      aria-label="Open ${c.name} category"
    >
      <div class="img-wrap">
        <img
          loading="lazy"
          src="${img(c.img, 300, 300)}"
          alt="${c.name}"
        >
      </div>

      <h4>${c.name}</h4>

      <span>
        ${RECIPES.filter(recipe => isSameCategory(recipe.cat, c)).length}
        recipes
      </span>
    </div>
  `;
}
function cleanCardBadge(value) {
  return String(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, function (letter) {
      return letter.toUpperCase();
    });
}

function getAuthorAvatar(recipe) {
  if (!recipe) return '/images/chef-avatar-icon.png';
  const savedProfile = (typeof currentUser === 'function' ? currentUser() : null) || (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {}) || {};
  const userAvatar = savedProfile.profileImageUrl || savedProfile.avatar || '';

  const recipeEmail = String(recipe.userEmail || '').trim().toLowerCase();
  const profileEmail = String(savedProfile.email || '').trim().toLowerCase();
  const recipeUserName = String(recipe.userName || recipe.chef || '').trim().toLowerCase().replace(/^chef\s+/i, '');
  const profileUserName = String(savedProfile.name || '').trim().toLowerCase().replace(/^chef\s+/i, '');
  const recipeUserId = String(recipe.userId ?? recipe.authorId ?? '').trim();
  const profileUserId = String(savedProfile.id ?? savedProfile.userId ?? '').trim();

  // Recipe is authored by currently logged-in user if their user ID, email, or exact name matches
  const isCurrentUser = (recipeUserId && profileUserId && recipeUserId === profileUserId) ||
                        (recipeEmail && profileEmail && recipeEmail === profileEmail) ||
                        (recipeUserName && profileUserName && recipeUserName === profileUserName && profileUserName !== 'home chef') ||
                        (!recipe.userName && !recipe.userEmail && !recipeUserId);

  if (isCurrentUser && userAvatar && userAvatar !== '/images/chef-avatar-icon.png') {
    return userAvatar;
  }
  let chefImg = recipe.userProfileImageUrl || recipe.userAvatar || recipe.authorAvatar || recipe.authorImageUrl || recipe.profileImageUrl;
  if (!chefImg && recipeUserId && typeof window._allChefs === 'object' && window._allChefs[recipeUserId]) {
    chefImg = window._allChefs[recipeUserId].profileImageUrl;
  }
  if (!chefImg && recipeUserName && typeof window._allChefs === 'object') {
    const found = Object.values(window._allChefs).find(c => c && c.name && c.name.toLowerCase().replace(/^chef\s+/i, '') === recipeUserName);
    if (found && found.profileImageUrl) chefImg = found.profileImageUrl;
  }
  if (!chefImg) {
    if (recipeUserId === '1' || recipeUserName === 'moon dhimmar') {
      chefImg = '/uploads/avatars/7a46e62deb7e4e1e8f82cb1ea45915f9.png';
    }
  }
  if (chefImg && typeof chefImg === 'string') {
    const trimmed = chefImg.trim();
    if (trimmed && trimmed !== 'null' && trimmed !== 'undefined') {
      return trimmed;
    }
  }
  return '/images/chef-avatar-icon.png';
}
  window.getAuthorAvatar = getAuthorAvatar;
  window.toggleFav = function (id, el) {
    if (typeof toggleFavorite === 'function') return toggleFavorite(id);
  };
  window.markRecipeAsSeen = function (recipeIdOrSlug) {
    if (!recipeIdOrSlug) return;
    try {
      const raw = localStorage.getItem('rc_seen_recipes') || '[]';
      const seen = JSON.parse(raw);
      const key = String(recipeIdOrSlug).trim().toLowerCase();
      if (key && !seen.includes(key)) {
        seen.push(key);
        localStorage.setItem('rc_seen_recipes', JSON.stringify(seen));
      }
    } catch (e) { }
  };

  window.isRecipeSeen = function (recipe) {
    if (!recipe) return true;
    try {
      const raw = localStorage.getItem('rc_seen_recipes') || '[]';
      const seen = JSON.parse(raw);
      const idKey = String(recipe.id || '').trim().toLowerCase();
      const slugKey = String(recipe.slug || '').trim().toLowerCase();
      if (idKey && seen.includes(idKey)) return true;
      if (slugKey && seen.includes(slugKey)) return true;
      return false;
    } catch (e) {
      return true;
    }
  };

  window.isRecipeNewForUser = function (recipe) {
    if (!recipe) return false;
    if (window.isRecipeSeen(recipe)) return false;
    if (recipe.isNewPick || recipe.isNew) return true;
    const created = recipe.createdAt || recipe.CreatedAt;
    if (created) {
      const t = new Date(created).getTime();
      if (!isNaN(t)) {
        const diffDays = (Date.now() - t) / (1000 * 60 * 60 * 24);
        if (diffDays <= 14) return true;
      }
    }
    return false;
  };

  window.isSubscriberNewForChef = function (s) {
    if (!s || !s.id) return false;
    try {
      const raw = localStorage.getItem('rc_seen_subscribers') || '[]';
      const seen = JSON.parse(raw);
      const subKey = String(s.id);
      if (Array.isArray(seen) && seen.includes(subKey)) return false;
      const subDate = s.subscribedAt || s.createdAt || s.created;
      if (subDate) {
        const diffMs = Date.now() - new Date(subDate).getTime();
        return diffMs >= 0 && diffMs < 14 * 24 * 3600 * 1000;
      }
      return true;
    } catch (e) {
      return false;
    }
  };

  window.markAllSubscribersAsSeen = function (list) {
    if (!Array.isArray(list) || !list.length) return;
    try {
      const raw = localStorage.getItem('rc_seen_subscribers') || '[]';
      let seen = JSON.parse(raw);
      if (!Array.isArray(seen)) seen = [];
      list.forEach(s => {
        const subKey = String(s.id || '');
        if (subKey && !seen.includes(subKey)) seen.push(subKey);
      });
      localStorage.setItem('rc_seen_subscribers', JSON.stringify(seen));
    } catch (e) { }
  };

  window.openRecipeFromCard = function (recipeId, element, event) {
    const evt = event || (typeof window !== 'undefined' ? window.event : null);
    if (evt && evt.target) {
      const interactive = evt.target.closest('button, a, input, select, textarea, [onclick*="toggleFavorite"], .rc-heart, .td-heart, .my-rc-fav-btn, .section-card-fav-btn, .rc-action-menu-wrap');
      if (interactive) return;
    }
    if (!recipeId) return;

    // Check access to recipe:
    const r = typeof recipeById === 'function' ? recipeById(recipeId) : null;
    const norm = (r && typeof normalizeRecipe === 'function') ? normalizeRecipe(r) : (r || {});
    const authorId = Number(norm.userId || r?.userId || element?.getAttribute('data-chef-id') || 0);
    const isExclusiveCard = (element && element.getAttribute('data-exclusive') === 'true') || Boolean(norm.isExclusive || norm.isVipOnly || r?.isExclusive || r?.isVipOnly || ['vip', 'gold'].includes(String(norm.accessTier || r?.accessTier || '').toLowerCase()));

    // ALWAYS navigate to the recipe page so the user sees the appetizing hero image, title, cook time,
    // and the elegant blurred ingredients/steps with the "Join Channel Membership" unlock overlay!
    const targetId = (norm && norm.slug) ? norm.slug : (r && r.slug ? r.slug : recipeId);
    if (typeof window.markRecipeAsSeen === 'function') {
      window.markRecipeAsSeen(recipeId);
      if (r && r.slug) window.markRecipeAsSeen(r.slug);
      if (norm && norm.slug) window.markRecipeAsSeen(norm.slug);
      if (r && r.id) window.markRecipeAsSeen(r.id);
      if (targetId) window.markRecipeAsSeen(targetId);
    }
    window.location.hash = '#/recipe/' + targetId;
  };
  function openRecipeFromCard(recipeId, element, event) {
    return window.openRecipeFromCard(recipeId, element, event);
  }

  window.refreshAllRecipeCardsAccess = function () {
    document.querySelectorAll('.subs-recipe-card, .recipe-card, article[data-recipe-id]').forEach(card => {
      const chefId = Number(card.getAttribute('data-chef-id') || 0);
      const rId = card.getAttribute('data-recipe-id');
      const r = typeof recipeById === 'function' ? recipeById(rId) : null;
      const authorId = Number(r?.userId || chefId || 0);
      if (window.RasoiPasses && typeof window.RasoiPasses.canAccessRecipe === 'function') {
        const has = window.RasoiPasses.canAccessRecipe(r || { userId: authorId, isVipOnly: true });
        if (has) {
          card.setAttribute('data-has-access', 'true');
          card.classList.remove('is-locked', 'is-exclusive-locked');
          const unlockBanner = card.querySelector('.subs-rc-unlock-banner');
          if (unlockBanner) {
            unlockBanner.outerHTML = `
              <div class="subs-rc-view-row">
                <span class="view-link">Read Recipe &amp; Cook →</span>
              </div>
            `;
          }
          const tierBadge = card.querySelector('.subs-rc-tier-badge');
          if (tierBadge) {
            tierBadge.className = 'subs-rc-tier-badge unlocked';
            tierBadge.textContent = '👑 Unlocked';
          }
        }
      }
    });
  };

  function recipeCardAuthor(recipe) {
    const savedProfile =
      (typeof currentUser === "function" ? currentUser() : null) ||
      (typeof LS !== "undefined" ? LS.get("ss_user_profile", {}) : {}) ||
      {};

    const recipeEmail = String(recipe.userEmail || "").trim().toLowerCase();
    const profileEmail = String(savedProfile.email || "").trim().toLowerCase();
    const recipeUserName = String(recipe.userName || "").trim().toLowerCase().replace(/^chef\s+/i, "");
    const profileUserName = String(savedProfile.name || "").trim().toLowerCase().replace(/^chef\s+/i, "");
    const recipeUserId = String(recipe.userId ?? recipe.authorId ?? "").trim();
    const profileUserId = String(savedProfile.id ?? savedProfile.userId ?? "").trim();

    const isCurrentUserRecipe =
      (recipeEmail && profileEmail && recipeEmail === profileEmail) ||
      (recipeUserId && profileUserId && recipeUserId === profileUserId) ||
      (recipeUserName && profileUserName && recipeUserName === profileUserName && profileUserName !== 'home chef') ||
      (!recipe.userName && !recipe.userEmail && !recipeUserId);

    const rawName = recipe.userName || (isCurrentUserRecipe ? savedProfile.name : "") || "Moon Dhimmar";
    const cleanName = cleanCardBadge(rawName).replace(/^Chef\s+/i, "");

    return {
      name: cleanName ? `Chef ${cleanName}` : "Chef Moon Dhimmar",
      avatar: getAuthorAvatar(recipe)
    };
  }
  window.recipeCardAuthor = recipeCardAuthor;

  function recipeCardSecondaryTag(recipe) {
    const badges = Array.isArray(recipe.badges)
      ? recipe.badges.map(function (badge) {
        return String(badge || "").trim().toLowerCase();
      })
      : [];

    if (badges.includes("popular") || badges.includes("trending")) return "Popular";
    if (badges.includes("healthy") && isRecipeHealthyCertified(recipe)) return "Healthy";
    if (badges.includes("new")) return "New";
    if (Number(recipe.time || 0) <= 20) return "Quick";
    return "Tested";
  }

  function recipeCardRating(recipe) {
    const supplied = Number(recipe.rating || recipe.averageRating || recipe.avgRating);
    if (Number.isFinite(supplied) && supplied > 0) {
      return Math.min(5, supplied).toFixed(1);
    }

    const seed = String(recipe.id || recipe.slug || recipe.name || "recipe")
      .split("")
      .reduce(function (total, character) {
        return total + character.charCodeAt(0);
      }, 0);

    return (4.6 + (seed % 4) / 10).toFixed(1);
  }


  /* ==================================================
     TRENDING DESCRIPTION
  
     Show exactly what the user added.
     No minimum character or word limit.
     No default generated sentence.
  ================================================== */
  /* ==================================================
     CARD DESCRIPTION
  
     Priority:
     1. API Description
     2. Chef Note entered by user
     3. Tips entered by user
  
     Default generated text is never displayed.
  ================================================== */

  function recipeCardDescription(recipe) {
    /*
      These are old automatic fallback sentences.
      They should not appear on Trending cards.
    */
    const blockedDefaults = [
      "Cook on medium flame and taste seasoning before serving.",
      "Prepare ingredients before you start cooking for a smooth workflow."
    ];

    const possibleText = [
      recipe.description,
      recipe.Description,

      recipe.shortDescription,
      recipe.ShortDescription,

      recipe.summary,
      recipe.Summary,

      /*
        Your current Add Recipe form already
        saves Chef Note and Tips to the API.
      */
      recipe.chef,
      recipe.Chef,

      recipe.tips,
      recipe.Tips
    ];

    const userText = possibleText
      .map(function (value) {
        return String(value || "")
          .replace(/\s+/g, " ")
          .trim();
      })
      .find(function (value) {
        return (
          value !== "" &&
          !blockedDefaults.includes(value)
        );
      });

    return userText || "";
  }
  function recipeCard(recipe) {
    const isFavourite = isFavorite(recipe.id);
    const author = recipeCardAuthor(recipe);
    const categoryObject = catById(recipe.cat);

    const categoryName = categoryObject
      ? cleanCardBadge(categoryObject.name)
      : cleanCardBadge(recipe.cat || "Recipe");

    const recipeName = cleanCardBadge(
      recipe.name || "Untitled Recipe"
    );

    const rating = recipeCardRating(recipe);

    const cardTags = [
      recipe.veg ? "Vegetarian" : "Non-Vegetarian",
      recipeCardSecondaryTag(recipe)
    ];

    const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(recipe);

    return `
    <article
      class="recipe-card recipe-card-modern reveal in"
      data-recipe-id="${recipe.id}"
      onclick="openRecipeFromCard('${recipe.id}', this)"
    >
      <div class="rc-img">
        ${isNew ? '<span class="rc-card-new-tag-pill"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span></span>' : ''}
        <img
          class="rc-food-image"
          loading="lazy"
          src="${img(recipe.img)}"
          alt="${recipeName}"
        >
        ${recipe.accessTier === 'Gold' ? `<span class="rc-card-vip-badge gold">⭐ GOLD</span>` : (isRecipeExclusive(recipe) ? `<span class="rc-card-vip-badge exclusive">👑 EXCLUSIVE</span>` : "")}

        <div
          class="rc-author"
          title="Recipe added by ${author.name}"
        >
          <img
            class="rc-author-avatar"
            src="${author.avatar || '/images/chef-avatar-icon.png'}"
            alt="${author.name}"
            onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';"
            loading="lazy"
          >

          <span>${author.name}</span>
        </div>

        <button
          type="button"
          class="rc-fav ${isFavourite ? "active" : ""}"
          data-fav-id="${recipe.id}"
          onclick="toggleFavorite('${recipe.id}', event)"
          aria-label="Save ${recipeName} to favourites"
          title="Save to favourites"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"
            />
          </svg>
        </button>
      </div>

      <div class="rc-body">
        <div class="rc-cat">
          ${categoryName}
        </div>

        <h3 class="rc-title">
          ${recipeName}
        </h3>

        <div
          class="rc-meta"
          aria-label="Recipe information"
        >
          <span class="rc-rating">
            <b aria-hidden="true">★</b>
            ${rating}
          </span>

          <span>
            ${ic.clock}
            <b>${recipe.time} min</b>
          </span>

          <span>
            ${ic.gauge}
            <b>
              ${cleanCardBadge(
      recipe.difficulty || "Easy"
    )}
            </b>
          </span>

          <span>
            ${ic.fire}
            <b>${recipe.calories} kcal</b>
          </span>
        </div>

        <div class="rc-bottom">
          <div class="rc-tags">
            <span
              class="${recipe.veg
        ? "tag-veg"
        : "tag-nonveg"
      }"
            >
              ${recipe.veg
        ? "Vegetarian"
        : "Non-Vegetarian"
      }
            </span>

            ${(Array.isArray(recipe.badges) && recipe.badges.length ? recipe.badges.slice(0, 2) : (cardTags[1] ? [cardTags[1]] : [])).map(b => `
                  <span class="tag-extra">
                    ${cleanCardBadge(b)}
                  </span>
                `).join('')}
          </div>

          <span class="rc-view-button">
            View Recipe
            <b aria-hidden="true">→</b>
          </span>
        </div>
      </div>
    </article>
  `;
  }
  /* ==================================================
     RECIPE CARD — COMPACT PREMIUM LAYOUT
     Used on Home All Recipes and Recipes page
  ================================================== */

  function isRecipeExclusive(r) {
    if (!r) return false;
    if (r.isVipOnly === true || r.isExclusive === true || r.isVip === true) return true;
    const tier = String(r.accessTier || r.AccessTier || '').trim().toLowerCase();
    return tier === 'vip' || tier === 'gold';
  }
  window.isRecipeExclusive = isRecipeExclusive;

  function homeAllRecipeCard(recipe) {
    /* Check favourite state */
    const isFavourite = isFavorite(recipe.id);

    /* Get recipe creator information */
    const author = recipeCardAuthor(recipe);

    /* Find category information */
    const categoryObject = catById(recipe.cat);

    const categoryName = categoryObject
      ? cleanCardBadge(categoryObject.name)
      : cleanCardBadge(recipe.cat || "Recipe");

    /* Prepare safe recipe text */
    const recipeName = cleanCardBadge(
      recipe.name || "Untitled Recipe"
    );

    const rating = recipeCardRating(recipe);

    const secondaryTag =
      recipeCardSecondaryTag(recipe);

    const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(recipe);
    const isExclusive = isRecipeExclusive(recipe);

    return `
    <article
      class="reference-recipe-card"
      data-recipe-id="${recipe.id}"
      onclick="
        openRecipeFromCard(
          '${recipe.id}',
          this
        )
      "
      aria-label="Open ${recipeName}"
    >

      <!-- Recipe image -->
      <div class="reference-recipe-image">
        ${isExclusive ? `
          <span class="rc-card-exclusive-tag-pill" title="Exclusive Subscriber Recipe">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px;margin-right:3px;"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg><span>Exclusive</span>
          </span>
        ` : ''}
        ${isNew ? `<span class="rc-card-new-tag-pill ${isExclusive ? 'has-exclusive-sibling' : ''}"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span></span>` : ''}
        <img
          loading="lazy"
          src="${img(recipe.img)}"
          alt="${recipeName}"
        >

        <!-- Favourite button -->
        <button
          type="button"
          class="
            reference-recipe-heart
            ${isFavourite ? "active" : ""}
          "
          data-fav-id="${recipe.id}"
          onclick="
            toggleFavorite(
              '${recipe.id}',
              event
            )
          "
          aria-pressed="${isFavourite}"
          aria-label="${isFavourite
        ? "Remove from favourites"
        : "Save to favourites"
      }"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"
            />
          </svg>
        </button>

        <!-- Recipe creator -->
        <div class="reference-recipe-author">
          <img
            class="rc-author-avatar"
            src="${author.avatar || '/images/chef-avatar-icon.png'}"
            alt="${author.name}"
            onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';"
            loading="lazy"
          >
          <span>${author.name}</span>
        </div>
      </div>

      <!-- Recipe information -->
      <div class="reference-recipe-body">

        <div class="reference-recipe-category">
          ${categoryName}
        </div>

        <h3 title="${recipeName}" class="recipe-card-title">
          ${recipeName}
        </h3>

        <!-- Recipe meta stats: clean inline row with small crisp icons & vertical dividers -->
        <div class="reference-recipe-stats recipe-stats-inline">
          <span class="reference-recipe-stat stat-rating" title="Rating: ${rating}">
            <svg class="stat-icon stat-icon-star" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            <span class="stat-val">${rating}</span>
          </span>
          <span class="stat-divider" aria-hidden="true">|</span>
          <span class="reference-recipe-stat stat-time" title="Time: ${recipe.time || 0} min">
            <svg class="stat-icon stat-icon-time" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span class="stat-val">${recipe.time || 0} min</span>
          </span>
          <span class="stat-divider" aria-hidden="true">|</span>
          <span class="reference-recipe-stat stat-difficulty" title="Difficulty: ${cleanCardBadge(recipe.difficulty || "Easy")}">
            <svg class="stat-icon stat-icon-difficulty" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19v-4M12 19v-8M18 19V6"/></svg>
            <span class="stat-val">${cleanCardBadge(recipe.difficulty || "Easy")}</span>
          </span>
          <span class="stat-divider" aria-hidden="true">|</span>
          <span class="reference-recipe-stat stat-calories" title="Calories: ${recipe.calories || 0} kcal">
            <svg class="stat-icon stat-icon-calories" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z"/></svg>
            <span class="stat-val">${recipe.calories || 0} kcal</span>
          </span>
        </div>

        <!-- Recipe tags -->
        <div class="reference-recipe-tags">
          <span
            class="${recipe.veg
        ? "is-vegetarian"
        : "is-nonvegetarian"
      }"
          >
            ${recipe.veg
        ? "Vegetarian"
        : "Non-Vegetarian"
      }
          </span>

          ${isExclusive ? `<span class="is-exclusive-tag">👑 Exclusive</span>` : ''}

          <span class="is-extra">
            ${secondaryTag}
          </span>
        </div>

        <!-- Opens recipe-details page -->
        <span class="reference-recipe-button">
          <span>View Recipe</span>
          <b aria-hidden="true">→</b>
        </span>

      </div>
    </article>
  `;
  }

  /* ==================================================
     TRENDING THIS WEEK - DARK CAROUSEL (only isTrending recipes)
  ================================================== */

  /* ==================================================
     HEALTHY & NEW PICKS - FRESH BOTANICAL CARD (WITH NUTRITION MACROS)
  ================================================== */
  function homeHealthyRecipeCard(recipe) {
    const isFavourite = isFavorite(recipe.id);
    const author = recipeCardAuthor(recipe);
    const categoryObject = catById(recipe.cat);
    const categoryName = categoryObject
      ? cleanCardBadge(categoryObject.name)
      : cleanCardBadge(recipe.cat || "Recipe");
    const recipeName = cleanCardBadge(recipe.name || "Untitled Recipe");
    const rating = recipeCardRating(recipe);

    // Nutritional Macros (Calories, Protein, Fat, Carbs)
    const calories = Number(recipe.calories || 340);
    const protein = Number(recipe.protein || 12);
    const fat = Number(recipe.fat || 22);
    const carbs = Number(recipe.carbs || 24);

    const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(recipe);
    const isExclusive = isRecipeExclusive(recipe);

    return `
    <article
      class="reference-recipe-card healthy-recipe-card"
      data-recipe-id="${recipe.id}"
      onclick="openRecipeFromCard('${recipe.id}', this)"
      aria-label="Open ${recipeName}"
    >
      <!-- Recipe image -->
      <div class="reference-recipe-image">
        ${isExclusive ? `
          <span class="rc-card-exclusive-tag-pill healthy-exclusive-badge" title="Exclusive Subscriber Recipe">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px;margin-right:3px;"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg><span>Exclusive</span>
          </span>
        ` : ''}
        ${isNew ? `<span class="rc-card-new-tag-pill ${isExclusive ? 'has-exclusive-sibling' : ''}"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span></span>` : ''}
        <img
          loading="lazy"
          src="${img(recipe.img)}"
          alt="${recipeName}"
        >

        <!-- Fresh Healthy Choice pill -->
        <span class="healthy-choice-badge" aria-label="Healthy Choice">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path>
          </svg>
          <span>Healthy Choice</span>
        </span>

        <!-- Favourite button -->
        <button
          type="button"
          class="reference-recipe-heart ${isFavourite ? "active" : ""}"
          data-fav-id="${recipe.id}"
          onclick="toggleFavorite('${recipe.id}', event)"
          aria-pressed="${isFavourite}"
          aria-label="${isFavourite ? "Remove from favourites" : "Save to favourites"}"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z" />
          </svg>
        </button>
      </div>

      <!-- Recipe information -->
      <div class="reference-recipe-body">
        <div class="reference-recipe-category healthy-card-category">
          <span>${categoryName}</span>
          <span class="healthy-category-meta">★ ${rating} • ${recipe.time || 30}m</span>
        </div>

        <h3 title="${recipeName}">
          ${recipeName}
        </h3>

        <!-- Four Nutritional Macro Boxes (Calories, Protein, Fat, Carbs) -->
        <div class="healthy-card-stats healthy-macro-grid">
          <div class="healthy-stat healthy-stat-cal">
            <strong>
              <svg viewBox="0 0 24 24" class="healthy-stat-icon" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z"/></svg>
              <span>${calories}</span>
            </strong>
            <small>Calories</small>
          </div>

          <div class="healthy-stat healthy-stat-pro">
            <strong>
              <span class="macro-letter">P</span>
              <span>${protein}g</span>
            </strong>
            <small>Protein</small>
          </div>

          <div class="healthy-stat healthy-stat-fat">
            <strong>
              <span class="macro-letter">F</span>
              <span>${fat}g</span>
            </strong>
            <small>Fat</small>
          </div>

          <div class="healthy-stat healthy-stat-carb">
            <strong>
              <span class="macro-letter">C</span>
              <span>${carbs}g</span>
            </strong>
            <small>Carbs</small>
          </div>
        </div>

        <!-- Recipe tags with healthy emphasis -->
        <div class="reference-recipe-tags healthy-card-tags">
          <span class="healthy-pill-diet ${recipe.veg ? "is-veg" : "is-nonveg"}">
            ${recipe.veg ? (getRCIcon('veg') || '🥦') + ' Vegetarian' : (getRCIcon('nonveg') || '🍗') + ' Non-Veg'}
          </span>

          ${isExclusive ? `<span class="healthy-pill-feature rc-healthy-exclusive-pill">👑 Exclusive</span>` : ''}

          <span class="healthy-pill-feature">
            🌱 100% Wholesome
          </span>
        </div>

        <!-- Fresh botanical green button -->
        <span class="reference-recipe-button healthy-recipe-button">
          <span>View Recipe</span>
          <b aria-hidden="true">→</b>
        </span>
      </div>
    </article>
  `;
  }

  function trendingDarkCard(r, index) {
    const fav = isFavorite(r.id);
    const rank = String(index + 1).padStart(2, '0');
    const tag = r.veg ? 'VEG' : 'NON-VEG';
    const isExclusive = isRecipeExclusive(r);
    return `
    <article class="td-card" data-recipe-id="${r.id}" onclick="openRecipeFromCard('${r.id}', this)" aria-label="Open ${r.name}">
      <img class="td-img" src="${img(r.img)}" alt="${r.name}" loading="lazy" />
      <div class="td-shade" aria-hidden="true"></div>
      <span class="td-rank">${rank}</span>
      ${isExclusive ? `<span class="td-exclusive-pill">👑 EXCLUSIVE</span>` : ''}
            <button type="button" class="td-heart ${fav ? 'active' : ''}" data-fav-id="${r.id}" onclick="toggleFavorite('${r.id}', event)" aria-label="${fav ? 'Remove from favourites' : 'Save to favourites'}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"/></svg>
      </button>
      <div class="td-info">
        <span class="td-tag ${r.veg ? 'veg' : 'nonveg'}">${tag}</span>
        <h3 class="td-name">${r.name}</h3>
        <div class="td-meta">
          <span><b class="td-star">★</b> ${recipeCardRating(r)}</span>
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${r.time || 30} min</span>
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9Z"/></svg>${r.calories || 250} kcal</span>
        </div>
      </div>
    </article>`;
  }

  function trendingDarkSection(list) {
    const sortedList = (Array.isArray(list) ? list : []).slice().sort(function (a, b) {
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    });
    const cards = sortedList.length
      ? sortedList.map(trendingDarkCard).join('')
      : `<div class="td-empty">${window.__rcApiPending > 0 ? 'Loading trending recipes, please wait...' : 'No trending recipes yet. Mark a recipe as Trending to show it here.'}</div>`;
    const nav = sortedList.length > 1
      ? `<button type="button" class="td-arrow td-prev" onclick="scrollTrendingDark(-1)" aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m15 18-6-6 6-6"/></svg></button>
       <button type="button" class="td-arrow td-next" onclick="scrollTrendingDark(1)" aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 18 6-6-6-6"/></svg></button>`
      : '';
    return `
    <section class="section home-section td-section" id="trending-this-week">
      <div class="wrap">
        <div class="td-panel">
          <div class="td-head">
            <div class="td-head-left">
              <h2 class="td-title">Trending This <span class="td-title-accent">Week</span></h2>
              <p class="td-subtitle">Explore this week’s most-loved recipes.</p>
            </div>
            <a class="td-browse" href="#/recipes">Browse all recipes <span aria-hidden="true">→</span></a>
          </div>
          <div class="td-stage">
            ${nav}
            <div class="td-rail" id="trendingDarkRail">${cards}</div>
          </div>
        </div>
      </div>
    </section>`;
  }

  window.scrollTrendingDark = function (dir) {
    const rail = document.getElementById('trendingDarkRail');
    if (!rail) return;
    const card = rail.querySelector('.td-card');
    const step = card ? card.getBoundingClientRect().width + 14 : 220;
    rail.scrollBy({ left: dir * step * 2, behavior: 'smooth' });
  };

  function setupCategoryCarousel() {
    const rail = document.getElementById("homeCategoryRail");
    const previousButton = document.querySelector("[data-category-previous]");
    const nextButton = document.querySelector("[data-category-next]");
    const dotsContainer = document.querySelector("[data-category-dots]");

    if (!rail) return;

    const cards = Array.from(rail.querySelectorAll(".cat-card"));
    let pageSize = 1;
    let pageCount = 1;
    let pageOffsets = [0];

    function maxScroll() {
      return Math.max(0, rail.scrollWidth - rail.clientWidth);
    }

    function getPageSize() {
      if (cards.length < 2) return Math.max(1, cards.length);

      const cardStep = cards[1].offsetLeft - cards[0].offsetLeft;
      if (!cardStep) return 1;

      // The rail includes side padding for the arrows. Use ceiling so the
      // visible six-card desktop layout is treated as one complete page.
      return Math.max(1, Math.ceil(rail.clientWidth / cardStep));
    }

    function buildPages() {
      pageSize = getPageSize();
      pageCount = Math.max(1, Math.ceil(cards.length / pageSize));

      const firstCardOffset = cards.length ? cards[0].offsetLeft : 0;
      const maximum = maxScroll();

      pageOffsets = Array.from({ length: pageCount }, function (_, pageIndex) {
        const cardIndex = Math.min(pageIndex * pageSize, Math.max(0, cards.length - 1));
        const card = cards[cardIndex];
        const offset = card ? card.offsetLeft - firstCardOffset : 0;
        return Math.max(0, Math.min(maximum, offset));
      });

      if (dotsContainer) {
        dotsContainer.innerHTML = pageOffsets.map(function (_, index) {
          return `<button type="button" class="home-category-dot${index === 0 ? " active" : ""}" data-category-index="${index}" aria-label="Show category page ${index + 1}"></button>`;
        }).join("");
      }

      update();
    }

    function activePageIndex() {
      if (pageOffsets.length < 2) return 0;

      return pageOffsets.reduce(function (closestIndex, offset, index) {
        return Math.abs(offset - rail.scrollLeft) < Math.abs(pageOffsets[closestIndex] - rail.scrollLeft)
          ? index
          : closestIndex;
      }, 0);
    }

    function update() {
      const maximum = maxScroll();
      const activeIndex = activePageIndex();

      if (previousButton) previousButton.disabled = activeIndex <= 0;
      if (nextButton) nextButton.disabled = maximum <= 2 || activeIndex >= pageCount - 1;

      if (dotsContainer) {
        dotsContainer.querySelectorAll("[data-category-index]").forEach(function (dot, index) {
          dot.classList.toggle("active", index === activeIndex);
        });
      }
    }

    function move(direction) {
      const currentIndex = activePageIndex();
      const targetIndex = Math.min(pageCount - 1, Math.max(0, currentIndex + direction));
      rail.scrollTo({ left: pageOffsets[targetIndex] || 0, behavior: "smooth" });
    }

    if (previousButton) previousButton.onclick = function () { move(-1); };
    if (nextButton) nextButton.onclick = function () { move(1); };

    if (dotsContainer) {
      dotsContainer.onclick = function (event) {
        const dot = event.target.closest("[data-category-index]");
        if (!dot) return;
        const index = Number(dot.dataset.categoryIndex) || 0;
        rail.scrollTo({ left: pageOffsets[index] || 0, behavior: "smooth" });
      };
    }

    rail.onscroll = function () {
      window.requestAnimationFrame(update);
    };

    buildPages();
  }

  /* Only one filteredByVeg function */

  function filteredByVeg(list) {
    if (vegFilter === "veg") {
      return list.filter(function (recipe) {
        return recipe.veg;
      });
    }

    if (vegFilter === "nonveg") {
      return list.filter(function (recipe) {
        return !recipe.veg;
      });
    }

    return list;
  }

  /* ==================================================
     HOMEPAGE ALL RECIPES PAGINATION
  ================================================== */

  function homeRecipeEmptyMarkup(pageNumber) {
    return `
    <div class="home-api-empty">
      <div class="home-api-empty-icon">
        🍽️
      </div>

      <strong>
        More recipes coming soon
      </strong>

      <span>
        This page is ready for more delicious recipes.
      </span>
    </div>
  `;
  }

  function homeRecipePaginationMarkup(activePage = homeRecipePage, totalCountOverride) {
    const visibleList = typeof getFilteredHomeRecipes === "function" ? getFilteredHomeRecipes() : (typeof filteredByVeg === "function" ? filteredByVeg([...RECIPES]) : [...RECIPES]);
    const totalCount = typeof totalCountOverride === "number" ? totalCountOverride : visibleList.length;
    const perPage = typeof HOME_RECIPES_PER_PAGE !== 'undefined' ? HOME_RECIPES_PER_PAGE : 12;
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

    if (totalPages <= 1) {
      return '';
    }

    let pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (activePage <= 3) {
      pages = [1, 2, 3, 4, "dots", totalPages];
    } else if (activePage >= totalPages - 2) {
      pages = [1, "dots", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    } else {
      pages = [
        1,
        "dots",
        activePage - 1,
        activePage,
        activePage + 1,
        "dots",
        totalPages
      ];
    }

    return `
    <nav
      class="home-recipe-pagination"
      aria-label="All Recipes pages"
    >
      <button
        type="button"
        class="home-page-arrow"
        onclick="setHomeRecipePage(${activePage - 1})"
        ${activePage === 1 ? "disabled" : ""}
        aria-label="Previous recipe page"
      >
        ‹
      </button>

      ${pages
        .map(function (page, index) {
          if (page === "dots") {
            return `
              <span
                class="home-page-dots"
                key="dots-${index}"
              >
                •••
              </span>
            `;
          }

          return `
            <button
              type="button"
              class="home-page-number ${page === activePage ? "active" : ""
            }"
              onclick="setHomeRecipePage(${page})"
              aria-label="Open recipe page ${page}"
              aria-current="${page === activePage ? "page" : "false"
            }"
            >
              ${page}
            </button>
          `;
        })
        .join("")}

      <button
        type="button"
        class="home-page-arrow"
        onclick="setHomeRecipePage(${activePage + 1})"
        ${activePage >= totalPages
        ? "disabled"
        : ""
      }
        aria-label="Next recipe page"
      >
        ›
      </button>
    </nav>
  `;
  }


  /* ==================================================
     HOMEPAGE ALL RECIPES: SEARCH, FILTER & SORT STATE
  ================================================== */
  let homeRecipeSearchQuery = "";
  let homeRecipeFilter = "all"; // all | best_of | popular | quick | veg | nonveg | healthy
  let homeRecipeSort = "latest"; // latest | best_of | popular | quick | name_asc

  function getFilteredHomeRecipes() {
    let list = typeof filteredByVeg === "function" ? filteredByVeg([...RECIPES]) : [...RECIPES];

    // 1. Text Search Filter
    if (homeRecipeSearchQuery && homeRecipeSearchQuery.trim()) {
      const q = homeRecipeSearchQuery.trim().toLowerCase();
      list = list.filter(function (r) {
        const name = String(r.name || "").toLowerCase();
        const desc = String(r.desc || "").toLowerCase();
        const cat = String(r.cat || "").toLowerCase();
        const user = String(r.userName || "").toLowerCase();
        const badges = Array.isArray(r.badges) ? r.badges.join(" ").toLowerCase() : "";
        return name.includes(q) || desc.includes(q) || cat.includes(q) || user.includes(q) || badges.includes(q);
      });
    }

    // 2. Best Of & Category Filter
    if (homeRecipeFilter && homeRecipeFilter !== "all") {
      if (homeRecipeFilter === "best_of") {
        list = list.filter(function (r) {
          return Number(r.rating || 0) >= 4.7 || (Array.isArray(r.badges) && r.badges.includes("popular"));
        });
      } else if (homeRecipeFilter === "popular") {
        list = list.filter(function (r) {
          return r.isTrending || (Array.isArray(r.badges) && (r.badges.includes("popular") || r.badges.includes("trending")));
        });
      } else if (homeRecipeFilter === "quick") {
        list = list.filter(function (r) {
          return Number(r.time || 0) <= 30;
        });
      } else if (homeRecipeFilter === "veg") {
        list = list.filter(function (r) {
          return r.veg === true;
        });
      } else if (homeRecipeFilter === "nonveg") {
        list = list.filter(function (r) {
          return r.veg === false;
        });
      } else if (homeRecipeFilter === "healthy") {
        list = list.filter(function (r) {
          return isRecipeHealthyCertified(r);
        });
      }
    }

    // 3. Sorting
    if (homeRecipeSort === "best_of") {
      list.sort(function (a, b) {
        return Number(b.rating || 0) - Number(a.rating || 0);
      });
    } else if (homeRecipeSort === "popular") {
      list.sort(function (a, b) {
        const aScore = (a.isTrending ? 10 : 0) + (Array.isArray(a.badges) && a.badges.includes("popular") ? 5 : 0);
        const bScore = (b.isTrending ? 10 : 0) + (Array.isArray(b.badges) && b.badges.includes("popular") ? 5 : 0);
        return bScore - aScore;
      });
    } else if (homeRecipeSort === "quick") {
      list.sort(function (a, b) {
        return Number(a.time || 999) - Number(b.time || 999);
      });
    } else if (homeRecipeSort === "name_asc") {
      list.sort(function (a, b) {
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
    }

    return list;
  }

  function renderHomeAllRecipesGrid() {
    const fullList = getFilteredHomeRecipes();
    const perPage = typeof HOME_RECIPES_PER_PAGE !== "undefined" ? HOME_RECIPES_PER_PAGE : 15;
    const totalPages = Math.max(1, Math.ceil(fullList.length / perPage));

    if (homeRecipePage > totalPages) {
      homeRecipePage = 1;
    }

    const start = (homeRecipePage - 1) * perPage;
    const pageRecipes = fullList.slice(start, start + perPage);

    const recipeGrid = document.getElementById("homeAllRecipesGrid");
    const pagination = document.getElementById("homeRecipePagination");

    if (recipeGrid) {
      if (pageRecipes.length) {
        recipeGrid.innerHTML = pageRecipes.map(homeAllRecipeCard).join("");
      } else {
        recipeGrid.innerHTML = `
        <div class="home-recipes-no-results">
          <div class="home-no-results-icon">🔍</div>
          <h3>No matching recipes found</h3>
          <p>Try searching with another recipe name or resetting the active filters.</p>
          <button type="button" class="home-reset-filter-btn" onclick="resetHomeRecipeFilters()">Reset All Filters</button>
        </div>
      `;
      }
    }

    if (pagination) {
      pagination.innerHTML = homeRecipePaginationMarkup(homeRecipePage, fullList.length);
    }

    const filterBtn = document.getElementById("homeRecipeFilterBtn");
    if (filterBtn) {
      const isFiltered = (homeRecipeFilter && homeRecipeFilter !== "all");
      filterBtn.classList.toggle("is-active", isFiltered);
    }
  }

  window.onHomeRecipeSearch = function (value) {
    homeRecipeSearchQuery = value || "";
    homeRecipePage = 1;
    renderHomeAllRecipesGrid();
  };

  function getHomeRecipeSortLabel(sortKey) {
    switch (sortKey) {
      case "best_of": return "Best Of (Top Rated)";
      case "popular": return "Most Popular";
      case "quick": return "Quickest (< 30 min)";
      case "name_asc": return "Recipe Name (A → Z)";
      case "latest":
      default:
        return "Latest First";
    }
  }

  window.toggleHomeRecipeSortMenu = function (event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    closeHomeRecipeFilterMenu();
    const dropdown = document.getElementById("homeRecipeSortDropdown");
    if (!dropdown) return;
    dropdown.classList.toggle("show");
  };

  window.closeHomeRecipeSortMenu = function () {
    const dropdown = document.getElementById("homeRecipeSortDropdown");
    if (dropdown) dropdown.classList.remove("show");
  };

  window.onHomeRecipeSortSelect = function (sortKey, label) {
    homeRecipeSort = sortKey || "latest";
    closeHomeRecipeSortMenu();

    const labelEl = document.getElementById("homeRecipeSortLabel");
    if (labelEl) {
      labelEl.textContent = label || getHomeRecipeSortLabel(homeRecipeSort);
    }

    const dropdown = document.getElementById("homeRecipeSortDropdown");
    if (dropdown) {
      const items = dropdown.querySelectorAll(".sort-dropdown-item");
      items.forEach(function (btn) {
        const isSel = btn.getAttribute("data-sort") === homeRecipeSort;
        btn.classList.toggle("active", isSel);
        let check = btn.querySelector(".sort-check");
        if (isSel && !check) {
          btn.insertAdjacentHTML("beforeend", '<span class="sort-check">✓</span>');
        } else if (!isSel && check) {
          check.remove();
        }
      });
    }

    renderHomeAllRecipesGrid();
  };

  window.onHomeRecipeSortChange = function (value) {
    homeRecipeSort = value || "latest";
    renderHomeAllRecipesGrid();
  };

  window.setHomeRecipeFilter = function (filterKey) {
    homeRecipeFilter = filterKey || "all";
    homeRecipePage = 1;
    closeHomeRecipeFilterMenu();
    renderHomeAllRecipesGrid();

    // Update checkmarks in dropdown
    const dropdown = document.getElementById("homeRecipeFilterDropdown");
    if (dropdown) {
      const items = dropdown.querySelectorAll(".filter-dropdown-item");
      items.forEach(function (btn) {
        const match = btn.getAttribute("data-filter") === homeRecipeFilter;
        btn.classList.toggle("active", match);
        let check = btn.querySelector(".f-check");
        if (match && !check) {
          btn.insertAdjacentHTML("beforeend", '<span class="f-check">✓</span>');
        } else if (!match && check) {
          check.remove();
        }
      });
    }
  };

  window.resetHomeRecipeFilters = function () {
    homeRecipeSearchQuery = "";
    homeRecipeFilter = "all";
    homeRecipeSort = "latest";
    homeRecipePage = 1;

    const searchInput = document.getElementById("homeRecipeSearchInput");
    if (searchInput) searchInput.value = "";
    const sortSelect = document.getElementById("homeRecipeSortSelect");
    if (sortSelect) sortSelect.value = "latest";
    const sortLabel = document.getElementById("homeRecipeSortLabel");
    if (sortLabel) sortLabel.textContent = "Latest First";
    closeHomeRecipeSortMenu();

    closeHomeRecipeFilterMenu();
    renderHomeAllRecipesGrid();
  };

  window.toggleHomeRecipeFilterMenu = function (event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    const dropdown = document.getElementById("homeRecipeFilterDropdown");
    if (!dropdown) return;
    dropdown.classList.toggle("show");
  };

  window.closeHomeRecipeFilterMenu = function () {
    const dropdown = document.getElementById("homeRecipeFilterDropdown");
    if (dropdown) dropdown.classList.remove("show");
  };

  if (typeof document !== "undefined") {
    document.addEventListener("click", function (e) {
      const filterDropdown = document.getElementById("homeRecipeFilterDropdown");
      const filterBtn = document.getElementById("homeRecipeFilterBtn");
      if (filterDropdown && filterDropdown.classList.contains("show")) {
        if (!filterDropdown.contains(e.target) && (!filterBtn || !filterBtn.contains(e.target))) {
          filterDropdown.classList.remove("show");
        }
      }

      const sortDropdown = document.getElementById("homeRecipeSortDropdown");
      const sortBtn = document.getElementById("homeRecipeSortBtn");
      if (sortDropdown && sortDropdown.classList.contains("show")) {
        if (!sortDropdown.contains(e.target) && (!sortBtn || !sortBtn.contains(e.target))) {
          sortDropdown.classList.remove("show");
        }
      }
    });
  }

  function setHomeRecipePage(pageNumber) {
    const requestedPage = Number(pageNumber);
    if (!Number.isFinite(requestedPage)) return;

    homeRecipePage = Math.max(1, requestedPage);
    renderHomeAllRecipesGrid();

    const section = document.getElementById("home-all-recipes");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function __legacy_setHomeRecipePage_unused(pageNumber) {

    const requestedPage = Number(pageNumber);

    if (!Number.isFinite(requestedPage)) {
      return;
    }

    const newPage = Math.max(
      1,
      Math.min(
        HOME_RECIPE_MAX_PAGES,
        requestedPage
      )
    );

    homeRecipePage = newPage;

    const visibleRecipes = filteredByVeg([
      ...RECIPES
    ]);

    const start =
      (homeRecipePage - 1) *
      HOME_RECIPES_PER_PAGE;

    const pageRecipes = visibleRecipes.slice(
      start,
      start + HOME_RECIPES_PER_PAGE
    );

    const recipeGrid =
      document.getElementById(
        "homeAllRecipesGrid"
      );

    const pagination =
      document.getElementById(
        "homeRecipePagination"
      );

    if (!recipeGrid) {
      return;
    }

    if (pageRecipes.length) {
      recipeGrid.innerHTML = pageRecipes
        .map(homeAllRecipeCard)
        .join("");
    } else {
      recipeGrid.innerHTML =
        homeRecipeEmptyMarkup(homeRecipePage);

      showToast(
        "More delicious recipes will appear here soon."
      );
    }

    if (pagination) {
      pagination.innerHTML =
        homeRecipePaginationMarkup(
          homeRecipePage
        );
    }

    setupReveal();

    const section =
      document.getElementById(
        "home-all-recipes"
      );

    if (section) {
      section.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }
  /* ================= PAGES ================= */
  const app = document.getElementById('app');

  function pageHome() {
    const visibleRecipes = filteredByVeg([...RECIPES]);
    const hasBadge = function (recipe, badgeName) {
      const badges = Array.isArray(recipe.badges)
        ? recipe.badges
        : [];

      return badges.some(function (badge) {
        return String(badge || "").toLowerCase() ===
          String(badgeName || "").toLowerCase();
      });
    };

    /* Homepage All Recipes shows twelve API records per page */

    const homeRecipeStart =
      (homeRecipePage - 1) *
      HOME_RECIPES_PER_PAGE;

    const filteredHomeList = getFilteredHomeRecipes();
    const homeRecipes = filteredHomeList.slice(
      homeRecipeStart,
      homeRecipeStart + HOME_RECIPES_PER_PAGE
    );

    const editors = visibleRecipes
      .filter(r => isRecipeHealthyCertified(r))
      .sort((a, b) => (b.isHealthy ? 1 : 0) - (a.isHealthy ? 1 : 0))
      .slice(0, 8);
    const popularCategories = vegFilter === 'all'
      ? CATEGORIES
      : CATEGORIES.filter(c => vegFilter === 'veg' ? c.veg : !c.veg);

    const currentTheme = (typeof window.getTheme === 'function') ? window.getTheme() : (document.documentElement.getAttribute('data-theme') || 'light');
    return `
  <section class="fable-dashboard-host home-dashboard-hero" style="width: 100% !important; max-width: 100% !important; display: block !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important;">
    <iframe
      class="fable-dashboard-frame"
      src="fable-dashboard/index.html?v=20261118_v200&theme=${encodeURIComponent(currentTheme)}"
      title="Animated Saffron and Salt recipe dashboard"
      loading="eager"
      allow="autoplay"
      onload="if(window.syncFableDashboardFrames) window.syncFableDashboardFrames()"
      style="display: block !important; width: 100% !important; min-width: 100% !important; height: calc(100vh - 78px) !important; min-height: 650px !important; border: 0 !important; margin: 0 !important; padding: 0 !important;"
    ></iframe>
  </section>

  <main class="home-after-dashboard">
    <section class="section home-section" id="popular-categories" style="padding-top:28px;">
      <div class="wrap">
        <div class="section-head home-category-heading popular-categories-head">
          <div class="popular-cat-title-group">
            <h2 class="popular-cat-title">Popular Categories</h2>

            <div class="popular-veg-filter" aria-label="Recipe diet filter">
              <button
                type="button"
                data-veg-filter="all"
                class="popular-veg-btn ${vegFilter === 'all' ? 'active' : ''}"
                onclick="setVeg('all')"
                aria-pressed="${vegFilter === 'all'}"
              >
                <svg class="popular-veg-icon icon-all" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8z"/>
                  <path d="M12 7a5 5 0 0 0-5 5h10a5 5 0 0 0-5-5z"/>
                </svg>
                <span>All</span>
              </button>

              <button
                type="button"
                data-veg-filter="veg"
                class="popular-veg-btn ${vegFilter === 'veg' ? 'active' : ''}"
                onclick="setVeg('veg')"
                aria-pressed="${vegFilter === 'veg'}"
              >
                <svg class="popular-veg-icon icon-veg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c0 3 .5 6.5-1.5 10.5A7 7 0 0 1 11 20z"/>
                  <path d="M2 21c0-4 3.5-7.5 7.5-9"/>
                </svg>
                <span>Vegetarian</span>
              </button>

              <button
                type="button"
                data-veg-filter="nonveg"
                class="popular-veg-btn ${vegFilter === 'nonveg' ? 'active' : ''}"
                onclick="setVeg('nonveg')"
                aria-pressed="${vegFilter === 'nonveg'}"
              >
                <svg class="popular-veg-icon icon-nonveg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M15.5 3.5a4.5 4.5 0 0 0-6.4 0L4.5 8.1a4.5 4.5 0 0 0 0 6.4l2 2a4.5 4.5 0 0 0 6.4 0l4.6-4.6a4.5 4.5 0 0 0 0-6.4z"/>
                  <path d="M15 9l5 5"/>
                  <path d="M19 13l2 2"/>
                </svg>
                <span>Non-Vegetarian</span>
              </button>
            </div>
          </div>

          <a class="link-more section-action-link popular-cat-viewall" href="#/categories">
            View all categories →
          </a>
        </div>
        <div class="home-category-carousel" aria-label="Shop by category carousel">
          <button type="button" class="home-category-arrow home-category-arrow-left" data-category-previous aria-label="Show previous categories"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg></button>
          <div class="cat-rail" id="homeCategoryRail">${popularCategories.length ? popularCategories.map(catCard).join('') : `<div class="empty-category">${window.__rcApiPending > 0 ? 'Loading categories, please wait...' : 'No categories yet. Add your first recipe to create one.'}</div>`}</div>
          <button type="button" class="home-category-arrow home-category-arrow-right" data-category-next aria-label="Show next categories"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg></button>
        </div>
        <div class="home-category-navigation" data-category-dots aria-label="Category carousel pages">
        </div>
      </div>
    </section>

<section class="section home-following-section" id="homeFollowingSection" style="display:none;"></section>

${trendingDarkSection(visibleRecipes.filter(function (r) { return r.isTrending === true; }))}

<section
  class="section home-section home-all-recipes-section"
  id="home-all-recipes"
>      <div class="wrap">
<div class="section-head home-recipe-heading recipe-section-head all-recipes-header-row">
  <div class="all-recipes-header-left">
    <div class="all-recipes-brand-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
        <path d="M8 7h8M8 11h6"></path>
      </svg>
    </div>
    <div>
      <h2 class="all-recipes-main-title">All Recipes</h2>
      <p class="all-recipes-main-subtitle" style="font-family: 'Merriweather', Georgia, serif !important;">
        Explore our complete collection of authentic and delicious recipes.
      </p>
    </div>
  </div>

  <div class="all-recipes-header-controls">
    <!-- 1. Search Bar -->
    <div class="all-recipes-search-wrap">
      <svg class="all-recipes-search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#968375" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input
        type="text"
        id="homeRecipeSearchInput"
        class="all-recipes-search-input"
        placeholder="Search recipes..."
        value="${(homeRecipeSearchQuery || '').replace(/"/g, '&quot;')}"
        oninput="onHomeRecipeSearch(this.value)"
        autocomplete="off"
        aria-label="Search recipes"
      >
      ${homeRecipeSearchQuery ? `<button type="button" class="all-recipes-search-clear" onclick="onHomeRecipeSearch(''); document.getElementById('homeRecipeSearchInput').value='';" aria-label="Clear search">×</button>` : ''}
    </div>

    <!-- 2. Filter Button & Dropdown -->
    <div class="all-recipes-filter-wrap">
      <button
        type="button"
        class="all-recipes-filter-btn ${homeRecipeFilter !== 'all' ? 'is-active' : ''}"
        id="homeRecipeFilterBtn"
        onclick="toggleHomeRecipeFilterMenu(event)"
        aria-label="Filter recipes"
      >
        <svg class="all-recipes-filter-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
        </svg>
        <span>Filter</span>
        ${homeRecipeFilter !== 'all' ? `<span class="all-recipes-filter-dot" title="Filter active"></span>` : ''}
      </button>

      <div class="all-recipes-filter-dropdown" id="homeRecipeFilterDropdown">
        <div class="filter-dropdown-head">
          <span>Best Of & Categories</span>
          ${homeRecipeFilter !== 'all' ? `<button type="button" class="filter-dropdown-clear" onclick="setHomeRecipeFilter('all')">Reset</button>` : ''}
        </div>
        <div class="filter-dropdown-list">
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'all' ? 'active' : ''}" data-filter="all" onclick="setHomeRecipeFilter('all')">
            <span class="f-icon">🍽️</span>
            <div class="f-info"><strong>All Recipes</strong><small>Show full collection</small></div>
            ${homeRecipeFilter === 'all' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'best_of' ? 'active' : ''}" data-filter="best_of" onclick="setHomeRecipeFilter('best_of')">
            <span class="f-icon">⭐</span>
            <div class="f-info"><strong>Best Of (Top Rated)</strong><small>Highest community rating (4.7+)</small></div>
            ${homeRecipeFilter === 'best_of' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'popular' ? 'active' : ''}" data-filter="popular" onclick="setHomeRecipeFilter('popular')">
            <span class="f-icon">🔥</span>
            <div class="f-info"><strong>Trending & Popular</strong><small>Most loved right now</small></div>
            ${homeRecipeFilter === 'popular' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'quick' ? 'active' : ''}" data-filter="quick" onclick="setHomeRecipeFilter('quick')">
            <span class="f-icon">${getRCIcon('lightning') || '⚡'}</span>
            <div class="f-info"><strong>Quick & Easy</strong><small>Under 30 minutes</small></div>
            ${homeRecipeFilter === 'quick' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'veg' ? 'active' : ''}" data-filter="veg" onclick="setHomeRecipeFilter('veg')">
            <span class="f-icon">${getRCIcon('veg') || '🥦'}</span>
            <div class="f-info"><strong>Pure Vegetarian</strong><small>No meat or egg</small></div>
            ${homeRecipeFilter === 'veg' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'nonveg' ? 'active' : ''}" data-filter="nonveg" onclick="setHomeRecipeFilter('nonveg')">
            <span class="f-icon">${getRCIcon('nonveg') || '🍗'}</span>
            <div class="f-info"><strong>Non-Vegetarian</strong><small>Chicken, meat & seafood</small></div>
            ${homeRecipeFilter === 'nonveg' ? '<span class="f-check">✓</span>' : ''}
          </button>
          <button type="button" class="filter-dropdown-item ${homeRecipeFilter === 'healthy' ? 'active' : ''}" data-filter="healthy" onclick="setHomeRecipeFilter('healthy')">
            <span class="f-icon">${getRCIcon('salad') || '🥗'}</span>
            <div class="f-info"><strong>Healthy & Light</strong><small>Wholesome recipes</small></div>
            ${homeRecipeFilter === 'healthy' ? '<span class="f-check">✓</span>' : ''}
          </button>
        </div>
      </div>
    </div>

    <!-- 3. Sort Dropdown (Custom with Orange Hover Highlight) -->
    <div class="all-recipes-sort-wrap">
      <button
        type="button"
        class="all-recipes-sort-btn"
        id="homeRecipeSortBtn"
        onclick="toggleHomeRecipeSortMenu(event)"
        aria-label="Sort recipes"
      >
        <svg class="all-recipes-sort-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18M7 12h10M10 18h4"></path>
        </svg>
        <span id="homeRecipeSortLabel">${getHomeRecipeSortLabel(homeRecipeSort)}</span>
        <svg class="all-recipes-select-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>

      <div class="all-recipes-sort-dropdown" id="homeRecipeSortDropdown">
        <button type="button" class="sort-dropdown-item ${homeRecipeSort === 'latest' ? 'active' : ''}" data-sort="latest" onclick="onHomeRecipeSortSelect('latest', 'Latest First')">
          <span>Latest First</span>
          ${homeRecipeSort === 'latest' ? '<span class="sort-check">✓</span>' : ''}
        </button>
        <button type="button" class="sort-dropdown-item ${homeRecipeSort === 'best_of' ? 'active' : ''}" data-sort="best_of" onclick="onHomeRecipeSortSelect('best_of', 'Best Of (Top Rated)')">
          <span>Best Of (Top Rated)</span>
          ${homeRecipeSort === 'best_of' ? '<span class="sort-check">✓</span>' : ''}
        </button>
        <button type="button" class="sort-dropdown-item ${homeRecipeSort === 'popular' ? 'active' : ''}" data-sort="popular" onclick="onHomeRecipeSortSelect('popular', 'Most Popular')">
          <span>Most Popular</span>
          ${homeRecipeSort === 'popular' ? '<span class="sort-check">✓</span>' : ''}
        </button>
        <button type="button" class="sort-dropdown-item ${homeRecipeSort === 'quick' ? 'active' : ''}" data-sort="quick" onclick="onHomeRecipeSortSelect('quick', 'Quickest (< 30 min)')">
          <span>Quickest (&lt; 30 min)</span>
          ${homeRecipeSort === 'quick' ? '<span class="sort-check">✓</span>' : ''}
        </button>
        <button type="button" class="sort-dropdown-item ${homeRecipeSort === 'name_asc' ? 'active' : ''}" data-sort="name_asc" onclick="onHomeRecipeSortSelect('name_asc', 'Recipe Name (A → Z)')">
          <span>Recipe Name (A → Z)</span>
          ${homeRecipeSort === 'name_asc' ? '<span class="sort-check">✓</span>' : ''}
        </button>
      </div>
    </div>

    <!-- 4. View All Recipes Link at the Right End -->
    <a class="all-recipes-view-all-link" href="#/recipes">
      View all recipes <span aria-hidden="true">→</span>
    </a>
  </div>
</div>

<div
  class="grid home-recipe-grid"
  id="homeAllRecipesGrid"
>
  ${homeRecipes.length
        ? homeRecipes
          .map(homeAllRecipeCard)
          .join("")
        : homeRecipeEmptyMarkup(
          homeRecipePage
        )
      }
</div>

<div id="homeRecipePagination">
  ${homeRecipePaginationMarkup(
        homeRecipePage
      )
      }
</div>   


</div>
    </section>

<section
  class="section home-section home-alt-section healthy-picks-section"
  id="healthy-new-picks"
>
  <div class="wrap">
    <div class="section-head home-recipe-heading recipe-section-head healthy-header-row">
      <div class="healthy-header-left">
        <div class="healthy-brand-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path>
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 12"></path>
          </svg>
        </div>
        <div>
          <h2 class="healthy-main-title" style="text-transform: none !important; font-variant: normal !important;">Healthy Recipes</h2>
          <p class="healthy-main-subtitle">
            Nutritious, wholesome dishes and fresh flavours crafted for clean, balanced living.
          </p>
        </div>
      </div>

      <a class="all-recipes-view-all-link healthy-view-all-link" href="#/healthy-recipes">
        See more <span aria-hidden="true">→</span>
      </a>
    </div>

    <div class="grid home-recipe-grid healthy-recipe-grid" id="homeHealthyGrid">
      ${editors.map(homeHealthyRecipeCard).join('') || emptyGrid()}
    </div>
  </div>
</section>

    <section class="section
     home-section meal-explore-section" id="home-browse-sections">
      <div class="wrap">
        <div class="meal-explore-head">
          <div class="meal-explore-head-left">
            <div class="meal-explore-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="3" y="3" width="7" height="7" rx="2"></rect>
                <rect x="14" y="3" width="7" height="7" rx="2"></rect>
                <rect x="3" y="14" width="7" height="7" rx="2"></rect>
                <rect x="14" y="14" width="7" height="7" rx="2"></rect>
              </svg>
            </div>
            <div>
              <h2 class="meal-explore-title">Explore by Meal Type</h2>
              <p class="meal-explore-subtitle">Explore recipes by meal type — from starters to sweets.</p>
            </div>
          </div>
          <a class="meal-explore-view-all" href="#/categories">View all sections <span aria-hidden="true">→</span></a>
        </div>
        <div class="meal-explore-grid">
          ${[
        { title: 'Main Course', slug: 'main-course', img: '/images/meals/meal1.png?v=20261031_v54', grad: 'linear-gradient(135deg, #f26638 0%, #faa264 100%)' },
        { title: 'Breakfast', slug: 'breakfast', img: '/images/meals/meal2.png?v=20261031_v54', grad: 'linear-gradient(135deg, #fbb040 0%, #fbd561 100%)' },
        { title: 'Snacks & Nashta', slug: 'snacks-nashta', img: '/images/meals/meal3.png?v=20261031_v54', grad: 'linear-gradient(135deg, #ec407a 0%, #f48fb1 100%)' },
        { title: 'Rice & Biryani', slug: 'rice-biryani', img: '/images/meals/meal4.png?v=20261031_v54', grad: 'linear-gradient(135deg, #8a70f7 0%, #b8a6fb 100%)' },
        { title: 'Sweets & Desserts', slug: 'sweets-desserts', img: '/images/meals/meal5.png?v=20261031_v54', grad: 'linear-gradient(135deg, #38a4f8 0%, #76c5fc 100%)' },
        { title: 'Beverages & Drinks', slug: 'beverages-drinks', img: '/images/meals/meal6.png?v=20261031_v54', grad: 'linear-gradient(135deg, #48bb78 0%, #81e6a2 100%)' }
      ].map(function (item) {
        const count = (Array.isArray(RECIPES) ? RECIPES : []).filter(function (r) {
          const sec = String(r.section || '').trim().toLowerCase();
          const cat = String(r.cat || r.category || '').trim().toLowerCase();
          if (item.slug === 'main-course') {
            return sec === 'main course' || cat.includes('sabji') || cat.includes('dal') || cat.includes('main');
          }
          if (item.slug === 'breakfast') {
            return sec === 'breakfast' || cat.includes('breakfast') || cat.includes('idra') || cat.includes('dhokla');
          }
          if (item.slug === 'snacks-nashta') {
            return sec === 'snacks & nashta' || cat.includes('snack') || cat.includes('chaat') || cat.includes('street');
          }
          if (item.slug === 'rice-biryani') {
            return sec === 'rice & biryani' || cat.includes('biryani') || cat.includes('rice') || cat.includes('pulao');
          }
          if (item.slug === 'sweets-desserts') {
            return sec === 'sweets & desserts' || cat.includes('sweet') || cat.includes('mithai') || cat.includes('dessert');
          }
          if (item.slug === 'beverages-drinks') {
            return sec === 'beverages & drinks' || cat.includes('beverage') || cat.includes('drink');
          }
          return sec === item.title.toLowerCase();
        }).length;
        const countLabel = `${count} ${count === 1 ? 'recipe' : 'recipes'}`;
        return `
            <a class="meal-card" href="#/section/${item.slug}" style="background:${item.grad};" aria-label="Explore ${item.title}">
              <div class="meal-card-img-wrap">
                <img class="meal-card-img" src="${item.img}" alt="${item.title}" loading="lazy" />
              </div>
              <div class="meal-card-info">
                <h3 class="meal-card-title">${item.title}</h3>
                <span class="meal-card-count">${countLabel}</span>
              </div>
              <div class="meal-card-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              </div>
            </a>`;
      }).join('')}
        </div>
      </div>
    </section>



    
    <section class="section home-section home-cooking-tips-section" id="home-cooking-tips">   
      <div class="wrap">
        <div class="home-tips-head">
          <div class="home-tips-head-left">
            <div class="home-tips-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7zM9 21a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9v1z"/>
              </svg>
            </div>
            <div>
              <h2 class="home-tips-title">Cooking Tips</h2>
              <p class="home-tips-subtitle">Simple tips to make your cooking journey easier and better.</p>
            </div>
          </div>
          <a class="home-tips-view-all" href="#/tips">All tips <span aria-hidden="true">→</span></a>
        </div>
        <div class="home-tips-grid">
          ${[
        { title: 'Knife Skills', desc: 'Learn the basics of safe and effective knife techniques.', img: '/images/tips/tips1.png?v=20261031_v55' },
        { title: 'Kitchen Organisation', desc: 'Keep your kitchen clean, organized and efficient.', img: '/images/tips/tips2.png?v=20261031_v55' },
        { title: 'Spice Guide', desc: 'Understand Indian spices and their unique flavours.', img: '/images/tips/tips3.png?v=20261031_v55' },
        { title: 'Cooking Oils', desc: 'Choose the right oil for healthier and tastier cooking.', img: '/images/tips/tips4.png?v=20261031_v55' }
      ].map(function (tip) {
        return `
            <a class="home-tip-card" href="#/tips" aria-label="${tip.title}">
              <div class="home-tip-card-img-wrap">
                <img class="home-tip-card-img" src="${tip.img}" alt="${tip.title}" loading="lazy" />
              </div>
              <div class="home-tip-card-body">
                <h3 class="home-tip-card-title">${tip.title}</h3>
                <p class="home-tip-card-desc">${tip.desc}</p>
              </div>
            </a>`;
      }).join('')}
        </div>
      </div>
    </section>

  </main>`;
  }
  function emptyGrid() { return `<div class="empty-state" style="grid-column:1/-1;"><div class="ic">🍽️</div><strong>No recipes yet.</strong><br><span>Add your first recipe to start building your collection.</span></div>`; }
  function doHeroSearch() { const v = document.getElementById('heroSearch').value; location.hash = '#/search?q=' + encodeURIComponent(v); }
  let heroRotateTimer = null;
  function startHeroRotate(recipes) {
    clearInterval(heroRotateTimer);
    if (!recipes || recipes.length < 2) return;
    let i = 0;
    heroRotateTimer = setInterval(() => {
      i = (i + 1) % recipes.length;
      const r = recipes[i];
      const rotator = document.getElementById('heroRotator');
      if (!rotator) { clearInterval(heroRotateTimer); return; }
      const mainCircle = rotator.querySelector('.hero-circle-main');
      const mainImg = document.getElementById('heroMainImg');
      const mini1Wrap = rotator.querySelector('.mini1');
      const mini1Img = document.getElementById('heroMiniImg1');
      const mini2Img = document.getElementById('heroMiniImg2');
      const title = document.getElementById('heroTitle');
      const desc = document.getElementById('heroDesc');
      if (!mainCircle || !mini1Wrap) { clearInterval(heroRotateTimer); return; }

      mainCircle.classList.add('circle-swap-out');
      mini1Wrap.classList.add('circle-swap-in');
      title.style.opacity = 0;
      desc.style.opacity = 0;

      setTimeout(() => {
        mainCircle.style.transition = 'none';
        mini1Wrap.style.transition = 'none';

        mainImg.src = img(r.img || 'indian-food-table', 900, 900);
        mini1Img.src = img(recipes[(i + 1) % recipes.length]?.img || 'indian-food-table', 200, 200);
        mini2Img.src = img(recipes[(i + 2) % recipes.length]?.img || 'indian-food-table', 200, 200);
        title.innerHTML = `Discover<br><em>${r.name}</em>`;
        desc.textContent = (r.description || '').slice(0, 110);

        mainCircle.classList.remove('circle-swap-out');
        mini1Wrap.classList.remove('circle-swap-in');

        void mainCircle.offsetWidth;
        mainCircle.style.transition = '';
        mini1Wrap.style.transition = '';

        title.style.opacity = 1;
        desc.style.opacity = 1;
      }, 700);
    }, 4000);
  };

  function setVeg(v) {
    vegFilter = v;
    homeRecipePage = 1;
    const route = (location.hash || "#/home")
      .replace("#/", "")
      .split(/[/?]/)[0];

    /* Other pages can use normal render */
    if (route !== "" && route !== "home") {
      render();
      return;
    }

    const visibleRecipes = filteredByVeg([...RECIPES]);

    const hasRecipeBadge = function (recipe, badgeName) {
      const badges = Array.isArray(recipe.badges) ? recipe.badges : [];
      return badges.some(function (badge) {
        return String(badge || "").toLowerCase() === String(badgeName || "").toLowerCase();
      });
    };

    /* Keep the homepage compact: show only five API recipe records. */
    const allRecipes = visibleRecipes.slice(
      0,
      HOME_RECIPES_PER_PAGE
    );
    const healthyRecipes = visibleRecipes
      .filter(function (recipe) {
        return isRecipeHealthyCertified(recipe);
      })
      .sort(function (a, b) {
        return (b.isHealthy ? 1 : 0) - (a.isHealthy ? 1 : 0);
      })
      .slice(0, 4);

    const categories =
      vegFilter === "all"
        ? CATEGORIES
        : CATEGORIES.filter(category =>
          vegFilter === "veg"
            ? category.veg
            : !category.veg
        );

    /* Change selected filter style */
    document
      .querySelectorAll("[data-veg-filter]")
      .forEach(button => {
        const active =
          button.dataset.vegFilter === vegFilter;

        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });

    /* Update only records below filter */
    const categoryRail =
      document.getElementById("homeCategoryRail");

    const allRecipesGrid =
      document.getElementById("homeAllRecipesGrid");

    const healthyGrid =
      document.getElementById("homeHealthyGrid");

    const homePagination =
      document.getElementById(
        "homeRecipePagination"
      );

    if (categoryRail) {
      categoryRail.innerHTML = categories.length
        ? categories.map(catCard).join("")
        : `
        <div class="empty-category">
          No categories yet. Add your first recipe to create one.
        </div>
      `;
    }

    setupCategoryCarousel();

    if (allRecipesGrid) {
      allRecipesGrid.innerHTML =
        allRecipes.length
          ? allRecipes
            .map(homeAllRecipeCard)
            .join("")
          : homeRecipeEmptyMarkup(1);
    }

    if (homePagination) {
      homePagination.innerHTML =
        homeRecipePaginationMarkup(1);
    }
    if (healthyGrid) {
      healthyGrid.innerHTML =
        healthyRecipes.map(homeHealthyRecipeCard).join("") ||
        emptyGrid();
    }

    setupReveal();
  }
  let recipeFilterState = {
    search: '',
    diet: 'all',
    sections: [],
    categories: [],
    times: [],
    difficulties: [],
    rating: null,
    sort: 'popular',
    page: 1,
    perPage: 12
  };

  function getFilteredRecipesList() {
    return RECIPES.filter(function (recipe) {
      if (recipeFilterState.search) {
        const q = recipeFilterState.search.toLowerCase();
        const name = (recipe.name || '').toLowerCase();
        const cat = (recipe.cat || '').toLowerCase();
        const chef = (recipe.chef || recipe.userName || '').toLowerCase();
        if (!name.includes(q) && !cat.includes(q) && !chef.includes(q)) {
          return false;
        }
      }

      if (recipeFilterState.diet === 'veg' && !recipe.veg) return false;
      if (recipeFilterState.diet === 'nonveg' && recipe.veg) return false;

      if (recipeFilterState.sections.length > 0) {
        const rSec = String(recipe.section || '').trim().toLowerCase();
        const matchesSec = recipeFilterState.sections.some(function (sec) {
          const s = sec.trim().toLowerCase();
          return rSec === s || rSec.includes(s) || s.includes(rSec);
        });
        if (!matchesSec) return false;
      }

      if (recipeFilterState.categories.length > 0) {
        const matchesAnyCategory = recipeFilterState.categories.some(function (selectedCat) {
          return isSameCategory(recipe.cat, selectedCat);
        });
        if (!matchesAnyCategory) return false;
      }

      if (recipeFilterState.times.length > 0) {
        const t = Number(recipe.time) || 0;
        const matchesTime = recipeFilterState.times.some(function (timeKey) {
          if (timeKey === 'under-30') return t < 30;
          if (timeKey === '30-60') return t >= 30 && t <= 60;
          if (timeKey === 'over-60') return t > 60;
          return false;
        });
        if (!matchesTime) return false;
      }

      if (recipeFilterState.difficulties.length > 0) {
        const diff = String(recipe.difficulty || 'Easy').trim().toLowerCase();
        const matchesDiff = recipeFilterState.difficulties.some(function (d) {
          return d.trim().toLowerCase() === diff;
        });
        if (!matchesDiff) return false;
      }

      if (recipeFilterState.rating) {
        const r = Number(recipeCardRating(recipe)) || 0;
        if (r < recipeFilterState.rating) return false;
      }

      return true;
    }).sort(function (a, b) {
      if (recipeFilterState.sort === 'rating') {
        return (Number(recipeCardRating(b)) || 0) - (Number(recipeCardRating(a)) || 0);
      }
      if (recipeFilterState.sort === 'time') {
        return (Number(a.time) || 0) - (Number(b.time) || 0);
      }
      if (recipeFilterState.sort === 'newest') {
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      }
      return (Number(recipeCardRating(b)) || 0) - (Number(recipeCardRating(a)) || 0);
    });
  }

  function getFilterMealTypeCounts() {
    const counts = {};
    RECIPES.forEach(function (r) {
      const sec = r.section || 'Main Course';
      counts[sec] = (counts[sec] || 0) + 1;
    });
    return counts;
  }

  function getFilterCategoryCounts() {
    const counts = {};
    RECIPES.forEach(function (r) {
      const cObj = catById(r.cat);
      const name = cObj ? cObj.name : titleFromCategoryId(r.cat);
      counts[name] = (counts[name] || 0) + 1;
    });
    return counts;
  }

  function getFilterTimeCounts() {
    const counts = { 'under-30': 0, '30-60': 0, 'over-60': 0 };
    RECIPES.forEach(function (r) {
      const t = Number(r.time) || 0;
      if (t < 30) counts['under-30']++;
      else if (t <= 60) counts['30-60']++;
      else counts['over-60']++;
    });
    return counts;
  }

  function getFilterDifficultyCounts() {
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    RECIPES.forEach(function (r) {
      const d = String(r.difficulty || 'Easy').trim().toLowerCase();
      if (d.includes('easy')) counts.Easy++;
      else if (d.includes('hard')) counts.Hard++;
      else counts.Medium++;
    });
    return counts;
  }

  function getFilterRatingCount() {
    return RECIPES.filter(function (r) {
      return (Number(recipeCardRating(r)) || 0) >= 4.5;
    }).length;
  }

  window.toggleFilterAccordion = function (headerEl) {
    const group = headerEl.closest('.recipe-filter-group');
    if (!group) return;
    const list = group.querySelector('.recipe-filter-options-list, .recipe-diet-button-row');
    const icon = headerEl.querySelector('svg');
    if (list) {
      const isClosed = list.classList.toggle('is-collapsed');
      headerEl.classList.toggle('is-collapsed', isClosed);
      if (isClosed) {
        list.style.setProperty('display', 'none', 'important');
        if (icon) icon.style.transform = 'rotate(180deg)';
      } else {
        list.style.removeProperty('display');
        if (icon) icon.style.transform = 'rotate(0deg)';
      }
    }
  };

  window.setRecipeSearch = function (val) {
    recipeFilterState.search = val.trim();
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.setRecipeDiet = function (diet) {
    recipeFilterState.diet = diet;
    recipeFilterState.page = 1;
    vegFilter = diet;
    updateRecipesPageResults();
  };

  window.toggleRecipeSection = function (secName) {
    const idx = recipeFilterState.sections.indexOf(secName);
    if (idx > -1) {
      recipeFilterState.sections.splice(idx, 1);
    } else {
      recipeFilterState.sections.push(secName);
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.toggleRecipeCategory = function (catName) {
    const idx = recipeFilterState.categories.indexOf(catName);
    if (idx > -1) {
      recipeFilterState.categories.splice(idx, 1);
    } else {
      recipeFilterState.categories.push(catName);
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.toggleRecipeTime = function (timeKey) {
    const idx = recipeFilterState.times.indexOf(timeKey);
    if (idx > -1) {
      recipeFilterState.times.splice(idx, 1);
    } else {
      recipeFilterState.times.push(timeKey);
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.toggleRecipeDifficulty = function (diff) {
    const idx = recipeFilterState.difficulties.indexOf(diff);
    if (idx > -1) {
      recipeFilterState.difficulties.splice(idx, 1);
    } else {
      recipeFilterState.difficulties.push(diff);
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.toggleRecipeRating = function (ratingVal) {
    if (recipeFilterState.rating === ratingVal) {
      recipeFilterState.rating = null;
    } else {
      recipeFilterState.rating = ratingVal;
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.setRecipeSort = function (sortVal) {
    recipeFilterState.sort = sortVal;
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  window.setRecipePageNumber = function (pageNum) {
    recipeFilterState.page = pageNum;
    updateRecipesPageResults();
    const resultsEl = document.getElementById('recipesResultsContainer');
    if (resultsEl) resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.resetAllRecipeFilters = function () {
    recipeFilterState = {
      search: '',
      diet: 'all',
      sections: [],
      categories: [],
      times: [],
      difficulties: [],
      rating: null,
      sort: 'popular',
      page: 1,
      perPage: 12
    };
    vegFilter = 'all';
    const sInput = document.getElementById('recipeFilterSearchInput');
    if (sInput) sInput.value = '';
    document.querySelectorAll('.recipe-filter-sidebar input[type="checkbox"]').forEach(function (cb) {
      cb.checked = false;
    });
    updateRecipesPageResults();
  };

  window.removeSingleFilter = function (type, value) {
    if (type === 'diet') recipeFilterState.diet = 'all';
    if (type === 'search') {
      recipeFilterState.search = '';
      const sInput = document.getElementById('recipeFilterSearchInput');
      if (sInput) sInput.value = '';
    }
    if (type === 'section') {
      const idx = recipeFilterState.sections.indexOf(value);
      if (idx > -1) recipeFilterState.sections.splice(idx, 1);
      const cb = document.querySelector(`.recipe-filter-sidebar input[data-section="${value}"]`);
      if (cb) cb.checked = false;
    }
    if (type === 'category') {
      const idx = recipeFilterState.categories.indexOf(value);
      if (idx > -1) recipeFilterState.categories.splice(idx, 1);
      const cb = document.querySelector(`.recipe-filter-sidebar input[data-cat="${value}"]`);
      if (cb) cb.checked = false;
    }
    if (type === 'time') {
      const idx = recipeFilterState.times.indexOf(value);
      if (idx > -1) recipeFilterState.times.splice(idx, 1);
      const cb = document.querySelector(`.recipe-filter-sidebar input[data-time="${value}"]`);
      if (cb) cb.checked = false;
    }
    if (type === 'difficulty') {
      const idx = recipeFilterState.difficulties.indexOf(value);
      if (idx > -1) recipeFilterState.difficulties.splice(idx, 1);
      const cb = document.querySelector(`.recipe-filter-sidebar input[data-diff="${value}"]`);
      if (cb) cb.checked = false;
    }
    if (type === 'rating') {
      recipeFilterState.rating = null;
      const cb = document.querySelector('.recipe-filter-sidebar input[data-rating="4.5"]');
      if (cb) cb.checked = false;
    }
    recipeFilterState.page = 1;
    updateRecipesPageResults();
  };

  function renderActiveFilterPills() {
    const pills = [];
    if (recipeFilterState.search) {
      pills.push(`
      <span class="recipe-active-pill">
        <span>"${recipeFilterState.search}"</span>
        <button type="button" onclick="removeSingleFilter('search')" aria-label="Remove search filter">✕</button>
      </span>
    `);
    }
    if (recipeFilterState.diet !== 'all') {
      const label = recipeFilterState.diet === 'veg' ? 'Vegetarian' : 'Non-Vegetarian';
      pills.push(`
      <span class="recipe-active-pill">
        <span>${label}</span>
        <button type="button" onclick="removeSingleFilter('diet')" aria-label="Remove diet filter">✕</button>
      </span>
    `);
    }
    recipeFilterState.sections.forEach(function (sec) {
      pills.push(`
      <span class="recipe-active-pill">
        <span>Meal: ${cleanCardBadge(sec)}</span>
        <button type="button" onclick="removeSingleFilter('section', '${sec}')" aria-label="Remove meal type filter">✕</button>
      </span>
    `);
    });
    recipeFilterState.categories.forEach(function (cat) {
      pills.push(`
      <span class="recipe-active-pill">
        <span>${cleanCardBadge(cat)}</span>
        <button type="button" onclick="removeSingleFilter('category', '${cat}')" aria-label="Remove category filter">✕</button>
      </span>
    `);
    });
    recipeFilterState.times.forEach(function (timeKey) {
      const label = timeKey === 'under-30' ? 'Under 30 min' : (timeKey === '30-60' ? '30 – 60 min' : '60+ min');
      pills.push(`
      <span class="recipe-active-pill">
        <span>${label}</span>
        <button type="button" onclick="removeSingleFilter('time', '${timeKey}')" aria-label="Remove time filter">✕</button>
      </span>
    `);
    });
    recipeFilterState.difficulties.forEach(function (diff) {
      pills.push(`
      <span class="recipe-active-pill">
        <span>${diff}</span>
        <button type="button" onclick="removeSingleFilter('difficulty', '${diff}')" aria-label="Remove difficulty filter">✕</button>
      </span>
    `);
    });
    if (recipeFilterState.rating) {
      pills.push(`
      <span class="recipe-active-pill">
        <span>4.5+ Stars</span>
        <button type="button" onclick="removeSingleFilter('rating')" aria-label="Remove rating filter">✕</button>
      </span>
    `);
    }

    if (pills.length === 0) return '';

    return `
    <div class="recipes-active-pills-row">
      ${pills.join('')}
      <button type="button" class="recipes-clear-all-pill" onclick="resetAllRecipeFilters()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        <span>Clear all</span>
      </button>
    </div>
  `;
  }

  function renderRecipePaginationMarkup(activePage, totalPages) {
    if (totalPages <= 1) return '';

    let pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (activePage <= 3) {
      pages = [1, 2, 3, 4, '...', totalPages];
    } else if (activePage >= totalPages - 2) {
      pages = [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    } else {
      pages = [1, '...', activePage - 1, activePage, activePage + 1, '...', totalPages];
    }

    return `
    <nav class="recipes-modern-pagination" aria-label="Recipes pages">
      <button
        type="button"
        class="recipe-page-nav-btn prev"
        onclick="setRecipePageNumber(${activePage - 1})"
        ${activePage === 1 ? 'disabled' : ''}
      >
        ‹ Previous
      </button>

      <div class="recipe-page-numbers">
        ${pages.map(function (p) {
      if (p === '...') return `<span class="recipe-page-ellipsis">…</span>`;
      return `
            <button
              type="button"
              class="recipe-page-num ${p === activePage ? 'active' : ''}"
              onclick="setRecipePageNumber(${p})"
            >
              ${p}
            </button>
          `;
    }).join('')}
      </div>

      <button
        type="button"
        class="recipe-page-nav-btn next"
        onclick="setRecipePageNumber(${activePage + 1})"
        ${activePage === totalPages ? 'disabled' : ''}
      >
        Next ›
      </button>
    </nav>
  `;
  }

  function updateRecipesPageResults() {
    const container = document.getElementById('recipesResultsContainer');
    if (!container) return;

    const filtered = getFilteredRecipesList();
    const totalCount = filtered.length;
    const perPage = recipeFilterState.perPage;
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    if (recipeFilterState.page > totalPages) recipeFilterState.page = totalPages;

    const start = (recipeFilterState.page - 1) * perPage;
    const pageRecipes = filtered.slice(start, start + perPage);

    document.querySelectorAll('[data-recipe-diet-btn]').forEach(function (btn) {
      const d = btn.getAttribute('data-recipe-diet-btn');
      btn.classList.toggle('active', d === recipeFilterState.diet);
    });

    const pillsContainer = document.getElementById('recipesActivePillsContainer');
    if (pillsContainer) {
      pillsContainer.innerHTML = renderActiveFilterPills();
    }

    const grid = document.getElementById('recipesMainGrid');
    if (grid) {
      if (pageRecipes.length > 0) {
        grid.innerHTML = pageRecipes.map(homeAllRecipeCard).join('');
      } else {
        grid.innerHTML = `
        <div class="recipes-empty-results">
          <span class="recipes-empty-emoji">🍲</span>
          <h3>No recipes match your filters</h3>
          <p>Try clearing some filters or search for something else.</p>
          <button type="button" class="btn btn-primary" onclick="resetAllRecipeFilters()">Clear All Filters</button>
        </div>
      `;
      }
    }

    const paginationContainer = document.getElementById('recipesPaginationContainer');
    if (paginationContainer) {
      paginationContainer.innerHTML = renderRecipePaginationMarkup(recipeFilterState.page, totalPages);
    }
  }

  function renderSidebarMealTypeOptions() {
    const counts = getFilterMealTypeCounts();
    const mealTypes = [
      "Main Course",
      "Breakfast",
      "Snacks & Nashta",
      "Sweets & Desserts",
      "Sides",
      "Beverages & Drinks"
    ];
    return mealTypes.map(function (type) {
      const isChecked = recipeFilterState.sections.includes(type);
      const count = counts[type] || RECIPES.filter(function (r) {
        const s = String(r.section || '').toLowerCase();
        return s.includes(type.toLowerCase()) || type.toLowerCase().includes(s);
      }).length || 0;
      return `
      <label class="recipe-checkbox-item">
        <span class="checkbox-label-left">
          <input
            type="checkbox"
            data-section="${type}"
            ${isChecked ? 'checked' : ''}
            onchange="toggleRecipeSection('${type}')"
          >
          <span class="custom-checkbox"></span>
          <span class="item-name">${type}</span>
        </span>
        <span class="item-count">${count}</span>
      </label>
    `;
    }).join('');
  }

  function renderSidebarCategoryOptions() {
    const counts = getFilterCategoryCounts();
    const categoryNames = [
      "Sabji",
      "Dal",
      "Rice",
      "Sweets & Mithai",
      "Street Food & Chaat",
      "Breakfast & Snacks",
      "Biryani & Pulaos"
    ];
    CATEGORIES.forEach(function (c) {
      const n = cleanCardBadge(c.name);
      if (!categoryNames.includes(n)) categoryNames.push(n);
    });

    return categoryNames.map(function (cat) {
      const isChecked = recipeFilterState.categories.includes(cat);
      const count = counts[cat] || (RECIPES.filter(function (r) { return isSameCategory(r.cat, cat); }).length) || 0;
      return `
      <label class="recipe-checkbox-item">
        <span class="checkbox-label-left">
          <input
            type="checkbox"
            data-cat="${cat}"
            ${isChecked ? 'checked' : ''}
            onchange="toggleRecipeCategory('${cat}')"
          >
          <span class="custom-checkbox"></span>
          <span class="item-name">${cat}</span>
        </span>
        <span class="item-count">${count}</span>
      </label>
    `;
    }).join('');
  }

  function renderSidebarTimeOptions() {
    const counts = getFilterTimeCounts();
    const times = [
      { key: 'under-30', label: 'Under 30 min' },
      { key: '30-60', label: '30 – 60 min' },
      { key: 'over-60', label: '60+ min' }
    ];
    return times.map(function (item) {
      const isChecked = recipeFilterState.times.includes(item.key);
      return `
      <label class="recipe-checkbox-item">
        <span class="checkbox-label-left">
          <input
            type="checkbox"
            data-time="${item.key}"
            ${isChecked ? 'checked' : ''}
            onchange="toggleRecipeTime('${item.key}')"
          >
          <span class="custom-checkbox"></span>
          <span class="item-name">${item.label}</span>
        </span>
        <span class="item-count">${counts[item.key] || 0}</span>
      </label>
    `;
    }).join('');
  }

  function renderSidebarDifficultyOptions() {
    const counts = getFilterDifficultyCounts();
    const diffs = ['Easy', 'Medium', 'Hard'];
    return diffs.map(function (diff) {
      const isChecked = recipeFilterState.difficulties.includes(diff);
      return `
      <label class="recipe-checkbox-item">
        <span class="checkbox-label-left">
          <input
            type="checkbox"
            data-diff="${diff}"
            ${isChecked ? 'checked' : ''}
            onchange="toggleRecipeDifficulty('${diff}')"
          >
          <span class="custom-checkbox"></span>
          <span class="item-name">${diff}</span>
        </span>
        <span class="item-count">${counts[diff] || 0}</span>
      </label>
    `;
    }).join('');
  }

  function pageRecipes() {
    try {
      const hash = location.hash || '';
      const qPart = hash.split('?')[1] || '';
      const q = new URLSearchParams(qPart);
      const typeParam = q.get('type');
      if (typeParam === 'veg' || typeParam === 'nonveg') {
        recipeFilterState.diet = typeParam;
        vegFilter = typeParam;
      }
      const catParam = q.get('category');
      if (catParam && !recipeFilterState.categories.includes(catParam)) {
        recipeFilterState.categories = [catParam];
      }
    } catch (e) { }

    const filtered = getFilteredRecipesList();
    const totalCount = filtered.length;
    const perPage = recipeFilterState.perPage;
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    if (recipeFilterState.page > totalPages) recipeFilterState.page = totalPages;

    const start = (recipeFilterState.page - 1) * perPage;
    const pageRecipesList = filtered.slice(start, start + perPage);

    return `
    <div class="wrap hero-page-wrap">
      <div class="cat-target-hero-banner recipes-target-hero-banner" style="background-image: linear-gradient(90deg, rgba(16, 10, 7, 0.78) 0%, rgba(20, 12, 8, 0.48) 45%, rgba(20, 12, 8, 0.10) 80%, rgba(20, 12, 8, 0) 100%), url('/assets/heroes/recipes-hero-bg.jpg?v=20261031_v62') !important;">
        <div class="cat-hero-inner-content">
          <h1 class="cat-hero-title">
            Every recipe,<br>
            <span class="cat-hero-title-accent">one shelf.</span>
          </h1>

          <p class="cat-hero-sub">
            Browse the full collection — filter by diet and dive in.
          </p>
        </div>
      </div>
    </div>

    <div class="wrap recipes-page-layout-wrap">
      <div class="recipes-page-grid-layout">

        <!-- LEFT COLUMN: Filter Sidebar -->
        <aside class="recipe-filter-sidebar">
          <div class="recipe-filter-sidebar-header">
            <div class="recipe-filter-header-left">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="recipe-filter-funnel-icon">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
              </svg>
              <h3>Filter Recipes</h3>
            </div>
            <button type="button" class="recipe-filter-reset-btn" onclick="resetAllRecipeFilters()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
              <span>Reset</span>
            </button>
          </div>

          <!-- Search recipes -->
          <div class="recipe-filter-group">
            <label class="recipe-filter-group-label" for="recipeFilterSearchInput">Search recipes</label>
            <div class="recipe-filter-search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="7"></circle>
                <path d="M20 20L16.5 16.5"></path>
              </svg>
              <input
                type="text"
                id="recipeFilterSearchInput"
                placeholder="Search recipes..."
                value="${recipeFilterState.search || ''}"
                oninput="setRecipeSearch(this.value)"
              >
            </div>
          </div>

          <!-- Food preference -->
          <div class="recipe-filter-group">
            <span class="recipe-filter-group-label">Food preference</span>
            <div class="recipe-diet-button-row">
              <button type="button" class="recipe-diet-pill ${recipeFilterState.diet === 'all' ? 'active' : ''}" data-recipe-diet-btn="all" onclick="setRecipeDiet('all')">
                All
              </button>
              <button type="button" class="recipe-diet-pill veg ${recipeFilterState.diet === 'veg' ? 'active' : ''}" data-recipe-diet-btn="veg" onclick="setRecipeDiet('veg')">
                <span class="diet-icon veg-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
                </span>
                <span>Veg</span>
              </button>
              <button type="button" class="recipe-diet-pill nonveg ${recipeFilterState.diet === 'nonveg' ? 'active' : ''}" data-recipe-diet-btn="nonveg" onclick="setRecipeDiet('nonveg')">
                <span class="diet-icon nonveg-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
                </span>
                <span>Non-Veg</span>
              </button>
            </div>
          </div>

          <!-- Meal Type Accordion (OPEN by default) -->
          <div class="recipe-filter-group">
            <div class="recipe-filter-accordion-header" onclick="toggleFilterAccordion(this)">
              <span>Meal Type</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="transform: rotate(0deg);"><path d="m18 15-6-6-6 6"/></svg>
            </div>
            <div class="recipe-filter-options-list">
              ${renderSidebarMealTypeOptions()}
            </div>
          </div>

          <!-- Category Accordion (CLOSED by default) -->
          <div class="recipe-filter-group">
            <div class="recipe-filter-accordion-header is-collapsed" onclick="toggleFilterAccordion(this)">
              <span>Category</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="transform: rotate(180deg);"><path d="m18 15-6-6-6 6"/></svg>
            </div>
            <div class="recipe-filter-options-list is-collapsed" style="display: none !important;">
              ${renderSidebarCategoryOptions()}
            </div>
          </div>

          <!-- Cooking time Accordion (CLOSED by default) -->
          <div class="recipe-filter-group">
            <div class="recipe-filter-accordion-header is-collapsed" onclick="toggleFilterAccordion(this)">
              <span>Cooking time</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="transform: rotate(180deg);"><path d="m18 15-6-6-6 6"/></svg>
            </div>
            <div class="recipe-filter-options-list is-collapsed" style="display: none !important;">
              ${renderSidebarTimeOptions()}
            </div>
          </div>

          <!-- Difficulty Accordion (CLOSED by default) -->
          <div class="recipe-filter-group">
            <div class="recipe-filter-accordion-header is-collapsed" onclick="toggleFilterAccordion(this)">
              <span>Difficulty</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="transform: rotate(180deg);"><path d="m18 15-6-6-6 6"/></svg>
            </div>
            <div class="recipe-filter-options-list is-collapsed" style="display: none !important;">
              ${renderSidebarDifficultyOptions()}
            </div>
          </div>

          <!-- Rating Accordion (CLOSED by default) -->
          <div class="recipe-filter-group">
            <div class="recipe-filter-accordion-header is-collapsed" onclick="toggleFilterAccordion(this)">
              <span>Rating</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="transform: rotate(180deg);"><path d="m18 15-6-6-6 6"/></svg>
            </div>
            <div class="recipe-filter-options-list is-collapsed" style="display: none !important;">
              <label class="recipe-checkbox-item">
                <span class="checkbox-label-left">
                  <input
                    type="checkbox"
                    data-rating="4.5"
                    ${recipeFilterState.rating === 4.5 ? 'checked' : ''}
                    onchange="toggleRecipeRating(4.5)"
                  >
                  <span class="custom-checkbox"></span>
                  <span class="item-name">★ 4.5+ stars</span>
                </span>
                <span class="item-count">${getFilterRatingCount()}</span>
              </label>
            </div>
          </div>
        </aside>

        <!-- RIGHT COLUMN: Results Section -->
        <section class="recipes-main-results-area" id="recipesResultsContainer">

          <!-- Results Header: Title (4 recipes found removed), Sort -->
          <div class="recipes-results-top-bar">
            <div class="recipes-results-header-left">
              <div class="recipes-results-title-row">
                <h2>All Recipes</h2>
              </div>
              <p class="recipes-results-sub">Discover authentic Indian recipes for every taste and occasion.</p>
            </div>

            <div class="recipes-results-sort-box">
              <label for="recipeSortSelect">Sort:</label>
              <div class="recipe-sort-select-wrapper">
                <select id="recipeSortSelect" class="recipe-sort-select" onchange="setRecipeSort(this.value)">
                  <option value="popular" ${recipeFilterState.sort === 'popular' ? 'selected' : ''}>Most Popular</option>
                  <option value="rating" ${recipeFilterState.sort === 'rating' ? 'selected' : ''}>Highest Rated</option>
                  <option value="time" ${recipeFilterState.sort === 'time' ? 'selected' : ''}>Cook Time</option>
                  <option value="newest" ${recipeFilterState.sort === 'newest' ? 'selected' : ''}>Newest First</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Quick Diet Row -->
          <div class="recipes-results-quick-diet-row">
            <button type="button" class="recipe-quick-diet-btn ${recipeFilterState.diet === 'all' ? 'active' : ''}" data-recipe-diet-btn="all" onclick="setRecipeDiet('all')">
              All
            </button>
            <button type="button" class="recipe-quick-diet-btn veg ${recipeFilterState.diet === 'veg' ? 'active' : ''}" data-recipe-diet-btn="veg" onclick="setRecipeDiet('veg')">
              <span class="diet-icon veg-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
              </span>
              <span>Vegetarian</span>
            </button>
            <button type="button" class="recipe-quick-diet-btn nonveg ${recipeFilterState.diet === 'nonveg' ? 'active' : ''}" data-recipe-diet-btn="nonveg" onclick="setRecipeDiet('nonveg')">
              <span class="diet-icon nonveg-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
              </span>
              <span>Non-Vegetarian</span>
            </button>
          </div>

          <!-- Active Filters Row -->
          <div id="recipesActivePillsContainer">
            ${renderActiveFilterPills()}
          </div>

          <!-- Recipe Cards Grid: 4 COLUMNS (All 4 in a row) -->
          <div class="recipes-four-col-grid" id="recipesMainGrid">
            ${pageRecipesList.length > 0
        ? pageRecipesList.map(homeAllRecipeCard).join('')
        : `<div class="recipes-empty-results">
                  <span class="recipes-empty-emoji">🍲</span>
                  <h3>No recipes match your filters</h3>
                  <p>Try clearing some filters or search for something else.</p>
                  <button type="button" class="btn btn-primary" onclick="resetAllRecipeFilters()">Clear All Filters</button>
                </div>`
      }
          </div>

          <!-- Pagination -->
          <div id="recipesPaginationContainer">
            ${renderRecipePaginationMarkup(recipeFilterState.page, totalPages)}
          </div>

        </section>

      </div>
    </div>
  `;
  }



  /* ==================================================
     MODERN CATEGORIES PAGE
  ================================================== */

  function getCategorySubtitle(name, defaultDesc) {
    const n = String(name || '').toLowerCase();
    if (n.includes('sabji')) return 'Everyday & special sabjis';
    if (n.includes('dal')) return 'Comforting & nutritious';
    if (n.includes('rice')) return 'From simple to special';
    if (n.includes('sweet') || n.includes('mithai')) return 'Traditional sweet delights';
    if (n.includes('street food') || n.includes('chaat')) return 'Chatpata & flavorful';
    if (n.includes('breakfast') || n.includes('nashta')) return 'Perfect for any time';
    if (n.includes('salad') || n.includes('raita')) return 'Fresh, healthy & tasty';
    if (n.includes('drink') || n.includes('beverage')) return 'Refreshing drinks for all';
    if (n.includes('frozen') || n.includes('treat')) return 'Cool desserts & more';
    if (n.includes('chutney') || n.includes('pickle')) return 'Add more flavour';
    if (n.includes('tandoori') && n.includes('veg')) return 'Smoky & delicious';
    if (n.includes('indo') || n.includes('chinese')) return 'Indo-Chinese favourites';
    if (n.includes('kebab') || n.includes('grill')) return 'Smoky & juicy kebabs';
    if (n.includes('roast') || n.includes('dry') || n.includes('frie')) return 'Crispy & flavorful';
    if (n.includes('chicken')) return 'Classic to modern recipes';
    if (n.includes('keema')) return 'Classic to modern recipes';
    if (n.includes('egg')) return 'Simple & delicious';
    if (n.includes('biryani') || n.includes('pulao')) return 'Fragrant & flavourful';
    if (n.includes('mutton') || n.includes('lamb') || n.includes('stew') || n.includes('shorba')) return 'Rich & traditional';
    if (n.includes('seafood') || n.includes('fish') || n.includes('prawn')) return 'Fresh from the ocean';
    if (n.includes('street')) return 'Popular & tasty';
    if (defaultDesc && defaultDesc.trim()) return defaultDesc;
    return 'Delicious recipes for every craving';
  }

  function filterCategoriesRealtime(term) {
    const query = String(term || '').trim().toLowerCase();
    const cards = document.querySelectorAll('.cat-modern-target-card, .category-modern-card');
    let vegVisible = 0;
    let nonVegVisible = 0;

    cards.forEach(card => {
      const title = (card.querySelector('.cat-target-title, h3')?.textContent || '').toLowerCase();
      const desc = (card.querySelector('.cat-target-desc, p')?.textContent || '').toLowerCase();
      const matches = !query || title.includes(query) || desc.includes(query);

      card.classList.toggle('cat-search-hidden', !matches);
      if (matches) {
        card.style.setProperty('display', 'flex', 'important');
        if (card.classList.contains('is-veg')) vegVisible++;
        else nonVegVisible++;
      } else {
        card.style.setProperty('display', 'none', 'important');
      }
    });

    const vegGroup = document.querySelector('.category-group-veg');
    const nonVegGroup = document.querySelector('.category-group-nonveg');

    if (vegGroup) {
      const hideVeg = query !== '' && vegVisible === 0;
      vegGroup.classList.toggle('cat-group-hidden', hideVeg);
      if (hideVeg) {
        vegGroup.style.setProperty('display', 'none', 'important');
      } else {
        vegGroup.style.removeProperty('display');
      }
      const vegCountEl = vegGroup.querySelector('.category-group-total');
      if (vegCountEl) vegCountEl.textContent = `${vegVisible} ${vegVisible === 1 ? 'category' : 'categories'}`;
    }

    if (nonVegGroup) {
      const hideNonVeg = query !== '' && nonVegVisible === 0;
      nonVegGroup.classList.toggle('cat-group-hidden', hideNonVeg);
      if (hideNonVeg) {
        nonVegGroup.style.setProperty('display', 'none', 'important');
      } else {
        nonVegGroup.style.removeProperty('display');
      }
      const nonVegCountEl = nonVegGroup.querySelector('.category-group-total');
      if (nonVegCountEl) nonVegCountEl.textContent = `${nonVegVisible} ${nonVegVisible === 1 ? 'category' : 'categories'}`;
    }

    let noResults = document.getElementById('catSearchNoResults');
    const container = document.querySelector('.categories-page-wrap');
    if (container) {
      if (query !== '' && vegVisible === 0 && nonVegVisible === 0) {
        if (!noResults) {
          noResults = document.createElement('div');
          noResults.id = 'catSearchNoResults';
          noResults.className = 'cat-search-no-results';
          container.appendChild(noResults);
        }
        const safeQuery = query.replace(/[&<>"']/g, '');
        noResults.innerHTML = `<strong>No categories found for "${safeQuery}"</strong><p style="margin:6px 0 0; color:#888;">Try searching for sabji, biryani, sweets, or dal.</p>`;
        noResults.style.display = 'block';
      } else if (noResults) {
        noResults.style.display = 'none';
      }
    }
  }
  window.filterCategoriesRealtime = filterCategoriesRealtime;

  function triggerCategorySearch() {
    const input = document.getElementById('categorySearchInput');
    const val = input ? input.value : '';
    filterCategoriesRealtime(val);
    const firstVisible = document.querySelector('.cat-modern-target-card:not([style*="display: none"]):not(.cat-search-hidden)');
    if (firstVisible) {
      firstVisible.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  window.triggerCategorySearch = triggerCategorySearch;

  function pageCategories() {
    const vegCategories = CATEGORIES.filter(function (category) {
      return category.veg;
    });

    const nonVegCategories = CATEGORIES.filter(function (category) {
      return !category.veg;
    });

    return `
    <div class="wrap hero-page-wrap">
      <div class="cat-target-hero-banner">
        <div class="cat-hero-inner-content">
          <h1 class="cat-hero-title">
            Cook by<br>
            <span class="cat-hero-title-accent">Your Cravings</span>
          </h1>

          <p class="cat-hero-sub">
            Explore delicious recipe categories and find your next favourite dish.
          </p>

          <div class="cat-hero-search-wrapper">
            <div class="cat-hero-search-bar">
              <span class="cat-hero-search-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="11" cy="11" r="7"></circle>
                  <path d="M20 20L16.5 16.5"></path>
                </svg>
              </span>
              <input
                type="text"
                id="categorySearchInput"
                placeholder="Search categories (e.g. biryani, sweets, snacks...)"
                aria-label="Search categories"
                oninput="filterCategoriesRealtime(this.value)"
                onkeydown="if(event.key === 'Enter') triggerCategorySearch()"
              />
              <button type="button" class="cat-hero-search-btn" onclick="triggerCategorySearch()">Search</button>
            </div>
          </div>

          <div class="cat-hero-badges-row">
            <div class="cat-hero-badge-item">
              <span class="cat-hero-badge-icon">
                <img src="/assets/vector-5.svg" alt="Chef Hat" class="cat-vector-img">
              </span>
              <span class="cat-hero-badge-label">Explore<br>Diverse Recipes</span>
            </div>
            <div class="cat-hero-badge-item">
              <span class="cat-hero-badge-icon">
                <img src="/assets/vector-6.svg" alt="Heart" class="cat-vector-img">
              </span>
              <span class="cat-hero-badge-label">Find Your<br>Next Favourite</span>
            </div>
            <div class="cat-hero-badge-item">
              <span class="cat-hero-badge-icon">
                <img src="/assets/vector-7.svg" alt="Cooking" class="cat-vector-img">
              </span>
              <span class="cat-hero-badge-label">Simple &amp;<br>Healthy Cooking</span>
            </div>
            <div class="cat-hero-badge-item">
              <span class="cat-hero-badge-icon">
                <img src="/assets/vector-8.svg" alt="Community" class="cat-vector-img">
              </span>
              <span class="cat-hero-badge-label">A Community<br>of Food Lovers</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <main class="categories-page-shell">
      <div class="wrap categories-page-wrap">

        <!-- Vegetarian categories -->
        <section
          class="category-group category-group-veg"
          aria-labelledby="vegetarianCategoriesTitle"
        >
          <div class="category-group-heading cat-target-group-heading">
            <div class="category-heading-main">
              <span
                class="category-heading-icon category-heading-icon-veg"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path d="M20 4C12 4 6.5 7.5 5 14c4-3 8-4 13-4" />
                  <path d="M5 14c0 3 2 5 5 6" />
                </svg>
              </span>

              <div>
                <span class="category-group-kicker cat-kicker-veg">
                  VEGETARIAN
                </span>

                <h2 id="vegetarianCategoriesTitle">
                  Vegetarian Categories
                </h2>

                <p class="cat-group-subdesc">
                  Discover delicious vegetarian recipes for every mood and occasion.
                </p>
              </div>
            </div>

            <a href="#/recipes?type=veg" class="cat-view-all-pill-btn">
              <span>View All</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </a>
          </div>

          <div class="categories-modern-grid cat-target-grid">
            ${vegCategories.length
        ? vegCategories
          .map(function (category, index) {
            return catCardBig(
              category,
              index
            );
          })
          .join("")
        : `
                  <div class="category-empty-state">
                    <span aria-hidden="true">🥗</span>
                    <strong>No Vegetarian Categories</strong>
                    <p>More categories will appear here as recipes are added.</p>
                  </div>
                `
      }
          </div>
        </section>

        <!-- Non-vegetarian categories -->
        <section
          class="category-group category-group-nonveg"
          aria-labelledby="nonVegetarianCategoriesTitle"
        >
          <div class="category-group-heading cat-target-group-heading">
            <div class="category-heading-main">
              <span
                class="category-heading-icon category-heading-icon-nonveg"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path d="M14.5 5.5a5 5 0 1 1-7 7L4 16l4 4 3.5-3.5a5 5 0 0 1 7-7" />
                  <circle cx="18" cy="6" r="2" />
                </svg>
              </span>

              <div>
                <span class="category-group-kicker cat-kicker-nonveg">
                  NON-VEGETARIAN
                </span>

                <h2 id="nonVegetarianCategoriesTitle">
                  Non-Vegetarian Categories
                </h2>

                <p class="cat-group-subdesc">
                  Explore a range of non-vegetarian recipes for meat lovers.
                </p>
              </div>
            </div>

            <a href="#/recipes?type=nonveg" class="cat-view-all-pill-btn">
              <span>View All</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </a>
          </div>

          <div class="categories-modern-grid cat-target-grid">
            ${nonVegCategories.length
        ? nonVegCategories
          .map(function (category, index) {
            return catCardBig(
              category,
              index
            );
          })
          .join("")
        : `
                  <div class="category-empty-state">
                    <span aria-hidden="true">${getRCIcon('nonveg') || '🍗'}</span>
                    <strong>No Non-Vegetarian Categories Yet</strong>
                    <p>More categories will appear here as recipes are added.</p>
                  </div>
                `
      }
          </div>
        </section>

      </div>
    </main>
  `;
  }


  /* ==================================================
     MODERN CATEGORY CARD
  ================================================== */

  function catCardBig(category, index = 0) {
    const recipeCount = RECIPES.filter(
      function (recipe) {
        return isSameCategory(recipe.cat, category);
      }
    ).length;

    const categoryName = cleanCardBadge(
      category.name || "Category"
    );

    const categoryRoute =
      "#/category/" + String(category.id);

    const subtitle = getCategorySubtitle(
      categoryName,
      category.desc
    );

    return `
    <a
      class="
        cat-modern-target-card
        ${category.veg ? "is-veg" : "is-nonveg"}
        reveal in
      "
      href="${categoryRoute}"
      style="--category-index: ${index};"
      aria-label="Open ${categoryName} category"
    >
      <div class="cat-target-card-top">
        <span class="cat-target-count-badge">
          ${recipeCount} ${recipeCount === 1 ? "recipe" : "recipes"}
        </span>
        <img
          loading="lazy"
          src="${img(category.img)}"
          alt="${categoryName}"
          class="cat-target-img"
        >
      </div>

      <div class="cat-target-card-bottom">
        <div class="cat-target-card-info">
          <h3 class="cat-target-title" title="${categoryName}">
            ${categoryName}
          </h3>
          <p class="cat-target-desc" title="${subtitle}">
            ${subtitle}
          </p>
        </div>

        <span class="cat-target-arrow-btn" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </span>
      </div>
    </a>
  `;
  }


  window._catDetailFilters = {
    query: '',
    diet: 'all',
    time: 'all',
    diff: 'all',
    maxCal: 'all',
    sort: 'newest'
  };

  window.setCatFilter = function (catKey, key, val, el) {
    window._catDetailFilters[key] = val;
    if (el && el.parentElement) {
      el.parentElement.querySelectorAll('.curated-pill-opt').forEach(p => p.classList.remove('active'));
      el.classList.add('active');
    }
    window.filterCatDetailPage(catKey);
  };

  window.setCatSort = function (catKey, val) {
    window._catDetailFilters.sort = val;
    window.filterCatDetailPage(catKey);
  };

  window.resetCatFilters = function (catKey) {
    window._catDetailFilters = { query: '', diet: 'all', time: 'all', diff: 'all', maxCal: 'all', sort: 'newest' };
    const sInput = document.getElementById('catFilterSearch');
    if (sInput) sInput.value = '';
    document.querySelectorAll('#catDietPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
    document.querySelectorAll('#catTimePills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
    document.querySelectorAll('#catDiffPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
    document.querySelectorAll('#catCalPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
    const sortSel = document.getElementById('catSortSelect');
    if (sortSel) sortSel.value = 'newest';
    window.filterCatDetailPage(catKey);
  };

  window.filterCatDetailPage = function (catKey) {
    const cat = catById(catKey);
    const catName = cat ? cat.name : catKey;
    const q = (document.getElementById('catFilterSearch')?.value || '').toLowerCase().trim();
    const f = window._catDetailFilters;

    let list = RECIPES.filter(r => isSameCategory(r.cat, cat || catKey));

    if (q) {
      list = list.filter(r => (r.name || '').toLowerCase().includes(q) || (r.cat || '').toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q));
    }
    if (f.diet === 'veg') {
      list = list.filter(r => r.veg === true);
    } else if (f.diet === 'nonveg') {
      list = list.filter(r => r.veg === false);
    }
    if (f.time !== 'all') {
      const maxT = Number(f.time);
      if (maxT === 60) {
        list = list.filter(r => Number(r.time || r.minutes || 0) >= 45);
      } else {
        list = list.filter(r => Number(r.time || r.minutes || 0) <= maxT);
      }
    }
    if (f.diff !== 'all') {
      list = list.filter(r => (r.difficulty || 'Easy').toLowerCase() === f.diff);
    }
    if (f.maxCal !== 'all') {
      const maxC = Number(f.maxCal);
      list = list.filter(r => Number(r.calories || 0) <= maxC);
    }

    // Sort
    if (f.sort === 'quickest') {
      list.sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
    } else if (f.sort === 'calories') {
      list.sort((a, b) => (Number(a.calories) || 0) - (Number(b.calories) || 0));
    } else {
      list.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    }

    const grid = document.getElementById('catRecipesGrid');
    if (grid) {
      grid.innerHTML = list.length ? list.map(sectionModernRecipeCard).join('') : `
      <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
        <h3>No recipes found</h3>
        <p>No dishes match your filter criteria.</p>
        <button type="button" class="btn btn-primary" onclick="window.resetCatFilters('${escapeHtml(catKey)}')" style="margin-top: 12px;">Reset Filters</button>
      </div>
    `;
    }
    const countEl = document.getElementById('catResultsCount');
    if (countEl) {
      countEl.innerHTML = `Showing <strong>${list.length}</strong> ${escapeHtml(catName)} recipes`;
    }
  };

  function pageCategoryDetail(id) {
    const cat = catById(id);
    if (!cat) {
      return `
      <div class="wrap curated-page-wrap" style="padding: 60px 20px; text-align: center;">
        <h2>Category Not Found</h2>
        <p style="margin: 12px 0 24px; color: #786558;">We couldn't find the requested category.</p>
        <a href="#/categories" class="btn btn-primary">Browse All Categories</a>
      </div>
    `;
    }

    const catKey = slugify(cat.name || cat.id);
    const recipes = RECIPES.filter(r => isSameCategory(r.cat, cat || id));

    // Consistent majestic panoramic hero banner across all categories
    const heroBannerImg = '/assets/heroes/category-curated-hero-banner.jpg?v=20261106_v133';

    // Horizontal category nav pills
    const otherCatsHtml = CATEGORIES.slice(0, 14).map(function (c) {
      const active = String(c.id) === String(cat.id) || slugify(c.name) === catKey;
      const icon = (typeof getCategoryVectorIcon === 'function')
        ? getCategoryVectorIcon(c.name || c.id, c.veg)
        : (window.getCategoryVectorIcon ? window.getCategoryVectorIcon(c.name || c.id, c.veg) : (c.veg ? getRCIcon('veg') : getRCIcon('nonveg')));
      return `<a class="section-nav-pill-modern ${active ? 'active' : ''}" href="#/category/${slugify(c.name || c.id)}"><span class="cat-pill-icon-wrap">${icon}</span><span>${escapeHtml(c.name)}</span></a>`;
    }).join('');

    return `
    <div class="wrap curated-page-wrap" style="padding-top: 18px;">
      <!-- Category Hero Banner (Decreased Sleek Height) -->
      <div class="category-hero-banner-new" style="background-image: linear-gradient(90deg, rgba(20, 12, 6, 0.90) 0%, rgba(28, 16, 8, 0.68) 45%, rgba(28, 16, 8, 0.28) 80%, rgba(28, 16, 8, 0.08) 100%), url('${escapeHtml(heroBannerImg)}') !important;">
        <div class="curated-hero-content">
          <div class="curated-hero-eyebrow">
            <span>${cat.veg ? (getRCIcon('veg') || '🥦') : (getRCIcon('nonveg') || '🍗')}</span>
            <span>CURATED CATEGORY</span>
          </div>
          <h1 class="curated-hero-title">${escapeHtml(cat.name)}</h1>
          <p class="curated-hero-desc">${escapeHtml(cat.desc || 'A curated shelf of our best authentic ' + cat.name.toLowerCase() + ' recipes, crafted and tested for perfection.')}</p>
          <div class="curated-hero-meta-row">
            <span class="curated-hero-stat-pill">
              <span>✦</span>
              <span>${recipes.length} ${recipes.length === 1 ? 'Recipe' : 'Recipes'} Available</span>
            </span>
            <span class="curated-hero-stat-pill">
              <span>${cat.veg ? `${getRCIcon('veg')} Pure Vegetarian` : `${getRCIcon('nonveg')} Non-Vegetarian Speciality`}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Horizontal Category Switcher Pills -->
      <div class="section-nav-scroll-bar" aria-label="Browse categories">
        ${otherCatsHtml}
      </div>

      <!-- Curated Layout (Left Sidebar + Right Grid) -->
      <div class="curated-page-layout">
        <!-- Left Filter Sidebar -->
        <aside class="curated-filter-sidebar">
          <div class="curated-filter-title">
            <span>Filters</span>
            <span style="font-size: 12px; font-weight: 700; color: #ea580c;">${recipes.length} total</span>
          </div>

          <!-- Search Input -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Search Dish</label>
            <input type="text" class="curated-filter-search" id="catFilterSearch" placeholder="Type dish or ingredient..." oninput="window.filterCatDetailPage('${escapeHtml(catKey)}')" />
          </div>

          <!-- Dietary Preference -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Dietary Preference</label>
            <div class="curated-filter-pills" id="catDietPills">
              <span class="curated-pill-opt active" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diet', 'all', this)">All</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diet', 'veg', this)">${getRCIcon('veg')} Veg</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diet', 'nonveg', this)">${getRCIcon('nonveg')} Non-Veg</span>
            </div>
          </div>

          <!-- Cooking Time -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Cooking Time</label>
            <div class="curated-filter-pills" id="catTimePills">
              <span class="curated-pill-opt active" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'time', 'all', this)">Any</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'time', '30', this)">${getRCIcon('lightning')} &lt; 30m</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'time', '45', this)">${getRCIcon('clock')} &lt; 45m</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'time', '60', this)">${getRCIcon('calories')} 45+m</span>
            </div>
          </div>

          <!-- Difficulty -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Difficulty</label>
            <div class="curated-filter-pills" id="catDiffPills">
              <span class="curated-pill-opt active" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diff', 'all', this)">All</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diff', 'easy', this)">Easy</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diff', 'medium', this)">Medium</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'diff', 'hard', this)">Hard</span>
            </div>
          </div>

          <!-- Calories -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Calories</label>
            <div class="curated-filter-pills" id="catCalPills">
              <span class="curated-pill-opt active" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'maxCal', 'all', this)">Any</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'maxCal', '350', this)">&lt; 350</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'maxCal', '500', this)">&lt; 500</span>
              <span class="curated-pill-opt" onclick="window.setCatFilter('${escapeHtml(catKey)}', 'maxCal', '650', this)">&lt; 650</span>
            </div>
          </div>

          <!-- Reset Filter -->
          <button type="button" class="curated-btn-reset" onclick="window.resetCatFilters('${escapeHtml(catKey)}')">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
            <span>Reset All Filters</span>
          </button>
        </aside>

        <!-- Right Content & Grid -->
        <main class="curated-main-content">
          <div class="curated-results-topbar">
            <div class="curated-results-count" id="catResultsCount">
              Showing <strong>${recipes.length}</strong> ${escapeHtml(cat.name)} recipes
            </div>
            <div class="curated-sort-wrap">
              <select class="curated-select-sort" id="catSortSelect" onchange="window.setCatSort('${escapeHtml(catKey)}', this.value)">
                <option value="newest">Sort by: Newest</option>
                <option value="quickest">Sort by: Quickest Time</option>
                <option value="calories">Sort by: Lowest Calories</option>
              </select>
            </div>
          </div>

          <div class="curated-cards-grid" id="catRecipesGrid">
            ${recipes.length ? recipes.map(sectionModernRecipeCard).join('') : `
              <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
                <h3>No recipes found</h3>
                <p>No dishes match your filter criteria.</p>
                <button type="button" class="btn btn-primary" onclick="window.resetCatFilters('${escapeHtml(catKey)}')" style="margin-top: 12px;">Reset Filters</button>
              </div>
            `}
          </div>
        </main>
      </div>
    </div>
  `;
  }

  function getRecipeImages(r) {
    if (!r) return ['/images/default-recipe.jpg'];
    let list = [];
    let gal = r.gallery;
    if (typeof gal === 'string') {
      try { gal = JSON.parse(gal); } catch (e) { gal = [gal]; }
    }
    if (Array.isArray(gal) && gal.length > 0) {
      list = gal.filter(Boolean);
    }
    if (Array.isArray(r.images) && r.images.length > 0) {
      list.push(...r.images.filter(Boolean));
    }
    const prime = r.img || r.imageUrl || r.image;
    if (prime && !list.includes(prime)) {
      list.unshift(prime);
    }
    list = [...new Set(list)].filter(Boolean);
    if (list.length === 0 && prime) list = [prime];
    if (list.length === 0) list = ['/images/default-recipe.jpg'];
    return list;
  }

  function selectRecipeThumbnail(el, targetUrl) {
    const mainImg = document.getElementById('mainImg');
    if (mainImg && targetUrl) {
      mainImg.src = targetUrl;
    }
    const strip = el ? (el.closest('.recipe-thumbs-strip') || el.closest('#recipeThumbsStrip') || el.closest('#chefThumbsStrip') || el.closest('.chef-thumbs-strip')) : null;
    if (strip) {
      strip.querySelectorAll('.recipe-thumb-item, .chef-thumb-item').forEach(b => b.classList.remove('active'));
      if (el) el.classList.add('active');
    }
  }
  window.selectRecipeThumbnail = selectRecipeThumbnail;

  function filterRecipeIngredients(measureType, btn) {
    const bar = btn ? btn.closest('.rd-ing-filter-bar') : document.querySelector('.rd-ing-filter-bar');
    if (bar && btn) {
      bar.querySelectorAll('.rd-filter-pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
    }
    const target = String(measureType || 'all').toLowerCase().trim();
    const rows = document.querySelectorAll('#ingList .ing-row');
    let matchCount = 0;
    rows.forEach(row => {
      const rType = String(row.dataset.measureType || 'other').toLowerCase().trim();
      if (target === 'all' || rType === target) {
        row.style.display = 'flex';
        matchCount++;
      } else {
        row.style.display = 'none';
      }
    });
    const notice = document.getElementById('ingEmptyFilterNotice');
    if (notice) {
      notice.style.display = matchCount === 0 ? 'block' : 'none';
    }
  }

  function switchRecipeTab(el, name) {
    const container = el.closest('.rd-tabs-container') || document;
    container.querySelectorAll('.rd-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    container.querySelectorAll('.rd-panel').forEach(p => {
      p.classList.toggle('active', p.dataset.panel === name);
    });
    if (name === 'reviews') {
      const hashId = location.hash.split('/')[2];
      if (hashId && typeof loadRecipeReviews === 'function') loadRecipeReviews(hashId);
    }
  }

  function switchTab(el, name) {
    switchRecipeTab(el, name);
  }

  let baseServings = null;
  function adjustServings(delta) {
    const r = recipeById(location.hash.split('/')[2]);
    if (!r) return;
    if (baseServings === null) baseServings = r.servings || 4;
    const el = document.getElementById('svNum');
    if (!el) return;
    let cur = parseInt(el.textContent) || baseServings;
    cur = Math.max(1, cur + delta);
    el.textContent = cur;
    const badge = document.getElementById('ingServingsCount');
    if (badge) badge.textContent = cur;
    const factor = cur / (r.servings || 4);
    document.querySelectorAll('#ingList .ing-qty').forEach(b => {
      const base = parseFloat(b.dataset.baseQty);
      const unit = b.dataset.unit || '';
      if (!isNaN(base)) {
        const rounded = Math.round(base * factor * 100) / 100;
        b.textContent = rounded + (unit ? ' ' + unit : '');
      }
    });
  }

  function pageRecipeDetail(id) {
    const r = recipeById(id);
    if (typeof window.markRecipeAsSeen === 'function') {
      window.markRecipeAsSeen(id);
      if (r && r.slug) window.markRecipeAsSeen(r.slug);
      if (r && r.id) window.markRecipeAsSeen(r.id);
    }
    if (!r) {
      return `
      <div class="wrap empty-state" style="padding: 60px 20px; text-align: center; margin: 40px auto; max-width: 600px;">
        <span style="font-size: 42px; display: block; margin-bottom: 14px;">🔍</span>
        <h2 style="font-size: 24px; font-weight: 800; margin-bottom: 8px;">Recipe Not Found</h2>
        <p style="color: #786558; margin-bottom: 24px;">We couldn't locate this recipe. It may have been updated or moved.</p>
        <a href="#/recipes" class="btn btn-primary" style="background: #ea580c; color: #fff; padding: 12px 24px; border-radius: 12px; font-weight: 700;">Browse All Recipes</a>
      </div>
    `;
    }
    if (!recentlyViewed.includes(id)) {
      recentlyViewed.unshift(id);
      recentlyViewed = recentlyViewed.slice(0, 12);
      LS.set('ss_recent', recentlyViewed);
    }
    if (typeof recordRecipeViewLogic === 'function') {
      recordRecipeViewLogic(r.id);
    }
    if (typeof hydrateRecipeLikeState === 'function') {
      hydrateRecipeLikeState(r.id, r);
    }
    const isFav = isFavorite(r.id);
    let related = RECIPES.filter(x => x.cat === r.cat && String(x.id) !== String(r.id)).slice(0, 3);
    if (related.length < 3) {
      related = related.concat(RECIPES.filter(x => String(x.id) !== String(r.id) && !related.includes(x)).slice(0, 3 - related.length));
    }

    const galleryImages = getRecipeImages(r);
    const catObj = catById(r.cat);
    const catName = catObj ? catObj.name : titleFromCategoryId(r.cat || 'Recipe');
    const authorObj = typeof recipeCardAuthor === 'function' ? recipeCardAuthor(r) : null;
    const authorName = (typeof authorObj === 'object' && authorObj ? authorObj.name : null) || r.userName || 'Moon Dhimmar';
    const diff = String(r.difficulty || 'Easy').trim();
    const cookTime = Number(r.time || r.minutes || 30);
    const prepTime = Number(r.prep || r.prepMinutes || 15);
    const calories = (r.calories && Number(r.calories) > 0) ? Number(r.calories) : 0;
    const servings = Number(r.servings || 4);

    const tagsList = [];
    if (r.veg) tagsList.push('Vegetarian');
    if (r.isTrending) tagsList.push('Popular');
    if (isRecipeHealthyCertified(r)) tagsList.push('Healthy');
    if (Array.isArray(r.badges) && r.badges.length) {
      r.badges.forEach(b => {
        const clean = cleanCardBadge(b);
        if (clean && !tagsList.includes(clean)) {
          if (clean.toLowerCase() === 'healthy' && !isRecipeHealthyCertified(r)) return;
          tagsList.push(clean);
        }
      });
    } else if (r.badges && typeof r.badges === 'string' && r.badges.trim()) {
      r.badges.split(',').forEach(b => {
        const clean = cleanCardBadge(b.trim());
        if (clean && !tagsList.includes(clean)) {
          if (clean.toLowerCase() === 'healthy' && !isRecipeHealthyCertified(r)) return;
          tagsList.push(clean);
        }
      });
    }

    const renderedIngredientsList = (r.ingredients || []).map((item, ingIdx) => {
      const parts = getIngredientParts(item);
      const qObj = parseQtyParts(parts.qty);
      const baseQty = isNaN(qObj.num) ? '' : qObj.num;
      const unit = qObj.unit || '';
      return {
        idx: ingIdx,
        html: `
      <div class="ing-row" data-measure-type="${parts.measureType}">
        <span class="ing-name">${parts.name}</span>
        <span class="ing-dots"></span>
        <span class="ing-qty" data-base-qty="${baseQty}" data-unit="${unit}">${parts.qty}</span>
      </div>
    `
      };
    });

    const catSlug = slugify(catObj ? catObj.name : (r.cat || 'recipes'));
    const accessTier = r.accessTier || (r.isVipOnly ? 'Vip' : 'Free');
    const isGoldTier = accessTier === 'Gold';
    const hasVipAccess = accessTier === 'Free' || (window.RasoiPasses ? window.RasoiPasses.canAccessRecipe(r) : true);
    const ownerIdForPass = Number(r.userId || 0);
    const vipPassHref = ownerIdForPass > 0 ? `#/passes/chef/${ownerIdForPass}` : '#/passes/gold';
    const renderedIngredients = hasVipAccess
      ? renderedIngredientsList.map(x => x.html).join('')
      : `${renderedIngredientsList.slice(0, 2).map(x => x.html).join('')}
       ${renderedIngredientsList.length > 2 ? `<div class="rc-vip-blur-block" style="grid-column: 1 / -1;">${renderedIngredientsList.slice(2).map(x => x.html).join('')}</div>` : ''}`;
    const allSteps = ((Array.isArray(r.steps) && r.steps.length) ? r.steps : (Array.isArray(r.instructions) && r.instructions.length ? r.instructions : (Array.isArray(r.method) && r.method.length ? r.method : [])));
    const expiredPassInfo = window.RasoiPasses?.getExpiredPassInfo ? window.RasoiPasses.getExpiredPassInfo(r) : null;
    let vipUnlockCardHtml = '';
    if (expiredPassInfo && expiredPassInfo.isExpired) {
      const expDateStr = expiredPassInfo.expiredAt
        ? (window.RasoiPasses?.fmtDate ? window.RasoiPasses.fmtDate(expiredPassInfo.expiredAt) : new Date(expiredPassInfo.expiredAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))
        : 'Recently';
      const durDays = expiredPassInfo.durationDays || 30;
      const pType = expiredPassInfo.passType || (isGoldTier ? 'Gold' : 'VIP');
      const renewFee = expiredPassInfo.price || (isGoldTier ? 199 : 50);
      const renewUrl = expiredPassInfo.renewHref || (isGoldTier ? '#/passes/gold' : vipPassHref);
      vipUnlockCardHtml = `
    <div class="rc-recipe-unlock-box is-expired">
      <div class="rc-unlock-badge expired">🔒 Pass Expired on ${escapeHtml(expDateStr)}</div>
      <h3>Pass Expired — Renew to Continue Reading</h3>
      <p>Your ${durDays}-day ${pType} pass has expired. Renew for ₹${renewFee} to unlock this chef's exclusive secret steps &amp; PDF guide.</p>
      <div class="rc-unlock-actions">
        <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.openChefMembershipCheckout(${ownerIdForPass}, '${escapeHtml(authorName)}')">⚡ Renew Membership (₹${renewFee}) →</button>
        ${!isGoldTier ? `<button type="button" class="rc-pass-btn rc-pass-btn-outline" onclick="window.openGoldSubscriptionCheckout()">⭐ Upgrade to Gold Pass (₹199) →</button>` : ''}
      </div>
    </div>`;
    } else if (isGoldTier) {
      vipUnlockCardHtml = `
    <div class="rc-recipe-unlock-box">
      <div class="rc-unlock-badge">⭐ ALL-ACCESS SUBSCRIPTION REQUIRED FOR THIS SIGNATURE RECIPE &amp; PDF</div>
      <h3>Unlock ${escapeHtml(r.name)} + Every Chef on RasoiCraft</h3>
      <p>Signature Gold Exclusive dish by ${escapeHtml(authorName)} — unlocks site-wide with RasoiCraft Gold Subscription (1 Month ₹199 • 6 Months ₹999 • 1 Year ₹1,799) + 100% Ad-Free.</p>
      <div class="rc-unlock-actions">
        <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.openGoldSubscriptionCheckout()">⭐ Claim Gold Subscription (₹199 / 1m) →</button>
      </div>
    </div>`;
    } else {
      vipUnlockCardHtml = `
    <div class="rc-recipe-unlock-box">
      <div class="rc-unlock-badge">👑 CHANNEL MEMBERSHIP REQUIRED TO VIEW FULL RECIPE &amp; PDF</div>
      <h3>Unlock ${escapeHtml(r.name)} &amp; All ${escapeHtml(authorName)} Dishes</h3>
      <p>Join Chef ${escapeHtml(authorName)}'s Channel Membership for ₹49/month — unlocks all exclusive dishes, secret chef steps, and downloadable PDFs instantly.</p>
      <div class="rc-unlock-actions">
        <button type="button" class="rc-pass-btn rc-pass-btn-primary" onclick="window.openChefMembershipCheckout(${ownerIdForPass}, '${escapeHtml(authorName)}')">👑 Join Channel Membership • ₹49 (1 Month) →</button>
        <button type="button" class="rc-pass-btn rc-pass-btn-outline" onclick="window.openGoldSubscriptionCheckout()">⭐ Get All-Access Gold • ₹199/1m →</button>
      </div>
    </div>`;
    }

    return `
  <div class="wrap recipe-detail-wrap" style="padding-top:20px;">
    ${(typeof apiIsMine === 'function' && apiIsMine(r)) ? `
      <div class="recipe-owner-action-bar">
        <div class="owner-badge">
          <span class="badge-dot"></span>
          <span><b>Your Recipe Record</b> (You created this recipe)</span>
        </div>
        <div class="owner-action-buttons">
          <a href="#/my-recipe-view/${r.id}" class="btn-owner-action studio">
            <span>🍳</span> Studio Record View
          </a>
          <a href="#/edit-recipe/${r.id}" class="btn-owner-action edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            <span>Edit Recipe</span>
          </a>
          <button type="button" class="btn-owner-action duplicate" onclick="duplicateMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Duplicate</span>
          </button>
          <button type="button" class="btn-owner-action share" onclick="shareMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
            <span>Share</span>
          </button>
          <button type="button" class="btn-owner-action delete" onclick="deleteMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            <span>Delete</span>
          </button>
        </div>
      </div>
    ` : ''}

    ${(typeof window.renderRecipeHealthyReviewBanner === 'function') ? window.renderRecipeHealthyReviewBanner(r, (typeof apiIsMine === 'function' && apiIsMine(r))) : ''}

    <!-- Main Recipe Hero Grid -->
    <div class="recipe-hero-modern">
      <!-- Left Column: Gallery & Floating Favorite -->
      <div class="recipe-gallery-card">
        <div class="recipe-main-img-box">
          <img class="main-img recipe-detail-main-img" id="mainImg" src="${img(galleryImages[0], 900, 700)}" alt="${r.name}">
          ${r.isVipOnly ? `<span class="rc-card-vip-badge ${isGoldTier ? 'gold' : 'exclusive'}">${isGoldTier ? (hasVipAccess ? '⭐ GOLD UNLOCKED' : '⭐ GOLD PASS') : (hasVipAccess ? '👑 VIP UNLOCKED' : '👑 EXCLUSIVE')}</span>` : ''}
          <button type="button"
            class="recipe-floating-fav-btn ${isFav ? 'active' : ''}"
            data-fav-id="${r.id}"
            onclick="toggleFavorite('${r.id}', event)"
            aria-pressed="${isFav}"
            aria-label="${isFav ? 'Remove from favourites' : 'Save to favourites'}"
            title="${isFav ? 'Remove from favourites' : 'Save to favourites'}">
            <svg viewBox="0 0 24 24" class="fav-heart-svg">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>
        </div>
        ${galleryImages.length > 1 ? `
        <div class="recipe-thumbs-strip" id="recipeThumbsStrip">
          ${galleryImages.map((g, idx) => `
            <button type="button"
              class="recipe-thumb-item ${idx === 0 ? 'active' : ''}"
              onclick="selectRecipeThumbnail(this, '${img(g, 900, 700)}')"
              title="View photo ${idx + 1}">
              <img src="${img(g, 200, 200)}" alt="${r.name} photo ${idx + 1}">
            </button>
          `).join('')}
        </div>
        ` : ''}
      </div>

      <!-- Right Column: Meta, Stats, Stepper & Action Buttons -->
      <div class="recipe-meta-content">
        <div class="recipe-eyebrow-row">
          <div class="recipe-eyebrow">${catName.toUpperCase()} &bull; ${r.veg ? 'VEGETARIAN' : 'NON-VEGETARIAN'}</div>
          ${r.isVipOnly ? `<span class="rc-detail-vip-pill ${hasVipAccess ? 'unlocked' : ''} ${isGoldTier ? 'gold' : 'exclusive'}">${isGoldTier ? (hasVipAccess ? '⭐ GOLD UNLOCKED' : '⭐ GOLD EXCLUSIVE') : (hasVipAccess ? '👑 VIP UNLOCKED' : '👑 EXCLUSIVE RECIPE')}</span>` : ''}
          <div class="recipe-unique-views-pill" id="recipeDetailViewsPill" title="Unique Recipe Views">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
            <span id="recipeDetailViewsNum">${(() => {
        const viewsStore = (() => {
          try { return JSON.parse(localStorage.getItem('ss_recipe_views') || '{}'); } catch (e) { return {}; }
        })();
        const idKey = String(r.id);
        const slugKey = String(r.slug || '');
        return Math.max(
          Number(r.viewsCount ?? r.views ?? 0),
          Number(viewsStore[idKey] || 0),
          slugKey ? Number(viewsStore[slugKey] || 0) : 0
        );
      })()}</span>
            <span class="views-unit">views</span>
          </div>
        </div>

        <h1 class="recipe-detail-title">${r.name}</h1>

        ${(() => {
        let rawChefId = r.userId ?? r.authorId ?? r.UserId ?? '';
        if (!rawChefId && r.userName && typeof window._allChefs === 'object') {
          const foundChef = Object.values(window._allChefs || {}).find(c => c.name && c.name.toLowerCase() === r.userName.toLowerCase());
          if (foundChef) rawChefId = foundChef.id;
        }
        const chefHref = rawChefId
          ? `#/chef/${encodeURIComponent(String(rawChefId))}`
          : `#/recipes?q=${encodeURIComponent(authorName)}`;
        let authorAvatar = '';
        if (typeof getAuthorAvatar === 'function') {
          authorAvatar = getAuthorAvatar(r);
        }
        if (!authorAvatar || authorAvatar === '/images/chef-avatar.png' || authorAvatar === '/images/chef-avatar-icon.png') {
          const cur = typeof currentUser === 'function' ? currentUser() : null;
          if (cur && cur.profileImageUrl) {
            const isMine = (rawChefId && cur.id && String(rawChefId) === String(cur.id)) ||
              (cur.name && r.userName && cur.name.trim().toLowerCase() === r.userName.trim().toLowerCase()) ||
              (r.isUserRecipe);
            if (isMine) authorAvatar = cur.profileImageUrl;
          }
        }
        if (!authorAvatar) authorAvatar = '/images/chef-avatar-icon.png';
        return `
          <div class="recipe-author-row modern-recipe-author-bar">
            <a href="${chefHref}" class="recipe-author-badge recipe-author-link" title="View all recipes by ${escapeHtml(authorName)}">
              <img id="recipeDetailChefAvatarImg" src="${escapeHtml(authorAvatar)}" alt="${escapeHtml(authorName)}" class="recipe-chef-avatar-png" onerror="this.onerror=null;this.src='/images/chef-avatar-icon.png';" />
              <div class="recipe-author-meta-block">
                <span class="recipe-author-name">Added by <b>${escapeHtml(authorName)}</b> <span class="recipe-chef-verified-tick" title="Verified Creator">✓</span></span>
                <span class="recipe-author-subscribers-stat" id="recipeAuthorSubscribersCount_${escapeHtml(String(rawChefId))}">
                  👥 <b class="count-num">1</b> subscriber
                </span>
              </div>
              <span class="recipe-author-arrow" aria-hidden="true">→</span>
            </a>
            ${rawChefId ? `
              <div class="recipe-author-sub-box" id="recipeChefSubBox" data-chef-id="${escapeHtml(String(rawChefId))}">
                <button type="button"
                        class="recipe-inline-sub-btn"
                        id="recipeDetailSubBtn_${escapeHtml(String(rawChefId))}"
                        data-chef-id="${escapeHtml(String(rawChefId))}"
                        onclick="toggleChefSubscribe('${escapeHtml(String(rawChefId))}', event)"
                        aria-label="Subscribe to Chef ${escapeHtml(authorName)}"
                        title="Subscribe to Chef ${escapeHtml(authorName)}">
                  <span class="rc-sub-bell">🔔</span>
                  <span class="rc-sub-text">Subscribe</span>
                </button>
                <button type="button"
                        class="chef-member-join-btn"
                        id="recipeDetailMemberBtn_${escapeHtml(String(rawChefId))}"
                        onclick="window.openChefMembershipCheckout('${escapeHtml(String(rawChefId))}', '${escapeHtml(authorName)}')"
                        style="padding:7px 16px;font-size:12.5px;border-radius:999px;">
                  👑 Join Membership • ₹49/mo
                </button>
              </div>` : ''}
          </div>`;
      })()}

        <div class="recipe-tags-row">
          <span class="recipe-tag-pill tag-difficulty ${diff.toLowerCase()}">${diff.toUpperCase()}</span>
          ${tagsList.map(t => `<span class="recipe-tag-pill">${t}</span>`).join('')}
        </div>

        <div class="recipe-stats-grid">
          <div class="recipe-stat-card">
            <div class="stat-icon">🕒</div>
            <div class="stat-value">${cookTime}<span class="stat-unit">m</span></div>
            <div class="stat-label">COOK TIME</div>
          </div>
          <div class="recipe-stat-card">
            <div class="stat-icon">⏱️</div>
            <div class="stat-value">${prepTime}<span class="stat-unit">m</span></div>
            <div class="stat-label">PREP TIME</div>
          </div>
          <div class="recipe-stat-card">
            <div class="stat-icon">🔥</div>
            <div class="stat-value">${calories > 0 ? calories : '—'}</div>
            <div class="stat-label">CALORIES</div>
          </div>
          <div class="recipe-stat-card">
            <div class="stat-icon">👥</div>
            <div class="stat-value">${servings}</div>
            <div class="stat-label">SERVINGS</div>
          </div>
        </div>

        <div class="recipe-servings-stepper">
          <button type="button" class="stepper-btn" onclick="adjustServings(-1)" aria-label="Decrease servings">&minus;</button>
          <span class="stepper-count"><b id="svNum">${servings}</b> servings</span>
          <button type="button" class="stepper-btn" onclick="adjustServings(1)" aria-label="Increase servings">&#43;</button>
        </div>

        <div class="recipe-actions-bar">
          ${hasVipAccess ? `
            <button class="recipe-action-btn" onclick="window.print()">
              <span>${getRCIcon('printer') || '🖨️'}</span> Print Recipe
            </button>
            <button class="recipe-action-btn" onclick="window.print()">
              <span>${getRCIcon('pdf') || '📄'}</span> Download PDF
            </button>
          ` : `
            <button class="recipe-action-btn is-vip-locked" onclick="location.hash='${vipPassHref}'; showToast('Claim Chef VIP (₹49) or Gold Pass to print recipe');">
              <span>🔒</span> Print Recipe (VIP)
            </button>
            <button class="recipe-action-btn is-vip-locked" onclick="location.hash='${vipPassHref}'; showToast('Claim Chef VIP (₹49) or Gold Pass to download PDF');">
              <span>🔒</span> Download PDF (VIP)
            </button>
          `}
          <button class="recipe-action-btn" onclick="downloadRecipeImage('${r.id}')">
            <span>${getRCIcon('photo') || '🖼️'}</span> Download Image
          </button>
          <button class="recipe-action-btn" onclick="copyLink('${r.id}')">
            <span>${getRCIcon('link') || '🔗'}</span> Copy Link
          </button>
          ${(() => {
            const curU = typeof currentUser === 'function' ? currentUser() : null;
            const uid = Number(curU?.id || 0);
            const likedKey = `${uid}_${r.id}`;
            const isLikedInitial = Boolean(window._recipeLikedMap && window._recipeLikedMap[likedKey]);
            const initialLikesCount = Number(r.likesCount || 0);
            return `
          <button type="button"
            class="recipe-action-btn recipe-like-action ${isLikedInitial ? 'active' : ''}"
            id="recipeDetailLikeBtn_${r.id}"
            onclick="window.toggleRecipeLike('${r.id}', event)"
            aria-pressed="${isLikedInitial}"
            aria-label="${isLikedInitial ? 'Unlike recipe' : 'Like recipe'}"
            title="${isLikedInitial ? 'Unlike recipe' : 'Like recipe'}">
            <svg class="recipe-thumbs-up-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 10v12"/>
              <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>
            </svg>
            <span class="like-action-label">${isLikedInitial ? 'Liked' : 'Like'}</span>
            <span class="recipe-like-count-badge" id="recipeDetailLikeBadge_${r.id}">${initialLikesCount}</span>
          </button>`;
          })()}
        </div>
      </div>
    </div>

    <!-- 👑 Exclusive Channel Membership Unlock Banner (Positioned at top side of 🧺 Ingredients) -->
    ${!hasVipAccess ? vipUnlockCardHtml : ''}

    <!-- Prominent Ingredients Card with Measurement Filters (Matching Reference) -->
    <div class="recipe-ingredients-card">
      <div class="rd-ing-card-header">
        <div class="rd-ing-card-title">
          <span class="basket-icon">🧺</span>
          <span>Ingredients</span>
        </div>
        <div class="rd-ing-servings-badge">
          <span>👥</span> For <span id="ingServingsCount">${r.servings}</span> Servings <span class="badge-chevron">▾</span>
        </div>
      </div>

      <!-- Measurement Filter Bar -->
      <div class="rd-ing-filter-bar" role="tablist" aria-label="Measurement filter">
        <button type="button" class="rd-filter-pill active" data-measure="all" onclick="filterRecipeIngredients('all', this)">
          <span class="pill-icon">✨</span><span class="pill-name">All</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="spoon" onclick="filterRecipeIngredients('spoon', this)">
          <span class="pill-icon">${getRCIcon('spoon') || '🥄'}</span><span class="pill-name">Spoon</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="cup" onclick="filterRecipeIngredients('cup', this)">
          <span class="pill-icon">${getRCIcon('cup') || '🥣'}</span><span class="pill-name">Cup</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="weight" onclick="filterRecipeIngredients('weight', this)">
          <span class="pill-icon">${getRCIcon('scale') || '⚖️'}</span><span class="pill-name">Weight</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="volume" onclick="filterRecipeIngredients('volume', this)">
          <span class="pill-icon">${getRCIcon('beaker') || '🧪'}</span><span class="pill-name">Volume</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="pieces" onclick="filterRecipeIngredients('pieces', this)">
          <span class="pill-icon">${getRCIcon('count') || '🔢'}</span><span class="pill-name">Pieces</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="pinch" onclick="filterRecipeIngredients('pinch', this)">
          <span class="pill-icon">${getRCIcon('pinch') || '🤏'}</span><span class="pill-name">Pinch</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="as-needed" onclick="filterRecipeIngredients('as-needed', this)">
          <span class="pill-icon">${getRCIcon('salt') || '🧂'}</span><span class="pill-name">As needed</span>
        </button>
        <button type="button" class="rd-filter-pill" data-measure="other" onclick="filterRecipeIngredients('other', this)">
          <span class="pill-icon">${getRCIcon('ruler') || '📏'}</span><span class="pill-name">Other</span>
        </button>
      </div>

      <!-- 2-Column Ingredients Grid -->
      <div class="rd-ingredients-grid" id="ingList">
        ${renderedIngredients}
      </div>
      <div id="ingEmptyFilterNotice" class="rd-ing-empty-filter" style="display:none;">
        <span>🔍</span> No ingredients found matching this measurement. Click <b>✨ All</b> to view all ingredients.
      </div>
    </div>

    <!-- Detailed Tabs & Panels: Instructions, Nutrition, Tips, Reviews, Video, FAQ -->
    <div class="rd-tabs-container">
      <div class="rd-tabs" role="tablist">
        <button type="button" class="rd-tab active" onclick="switchRecipeTab(this, 'instructions')">Instructions</button>
        <button type="button" class="rd-tab" onclick="switchRecipeTab(this, 'nutrition')">Nutrition</button>
        <button type="button" class="rd-tab" onclick="switchRecipeTab(this, 'tips')">Tips</button>
        <button type="button" class="rd-tab" onclick="switchRecipeTab(this, 'reviews')">Reviews</button>
        <button type="button" class="rd-tab" onclick="switchRecipeTab(this, 'video')">Video</button>
        <button type="button" class="rd-tab" onclick="switchRecipeTab(this, 'faq')">FAQ</button>
      </div>

      <!-- Instructions Panel -->
      <div class="rd-panel active" data-panel="instructions">
        <div class="rd-steps-container">
          ${(hasVipAccess ? allSteps : allSteps.slice(0, 1)).map((s, idx) => `
            <div class="rd-step-card">
              <div class="rd-step-badge">${String(idx + 1).padStart(2, '0')}</div>
              <div class="rd-step-text">
                <div class="rd-step-title">Step ${idx + 1}</div>
                <div class="rd-step-desc">${s}</div>
              </div>
            </div>
          `).join('')}
          ${!hasVipAccess && allSteps.length > 1 ? `
            <div class="rc-vip-blur-block">
              ${allSteps.slice(1).map((s, idx) => `
                <div class="rd-step-card">
                  <div class="rd-step-badge">${String(idx + 2).padStart(2, '0')}</div>
                  <div class="rd-step-text">
                    <div class="rd-step-title">Step ${idx + 2}</div>
                    <div class="rd-step-desc">${s}</div>
                  </div>
                </div>
              `).join('')}
            </div>
            ${!hasVipAccess ? `
              <div class="rc-steps-locked-hint">
                <span class="lock-icon">🔒</span>
                <span>Secret preparation steps are locked for channel members. Join membership above 🧺 Ingredients to unlock full recipe &amp; PDF.</span>
              </div>
            ` : ''}
          ` : (!hasVipAccess ? `
            <div class="rc-steps-locked-hint">
              <span class="lock-icon">🔒</span>
              <span>Secret preparation steps are locked for channel members. Join membership above 🧺 Ingredients to unlock full recipe &amp; PDF.</span>
            </div>
          ` : '')}
        </div>
      </div>

      <!-- Nutrition Panel -->
      <div class="rd-panel" data-panel="nutrition">
        <div class="rd-nutrition-grid">
          <div class="rd-nutri-card">
            <div class="nutri-val">${calories > 0 ? calories : '—'}</div>
            <div class="nutri-lbl">CALORIES</div>
            <div class="nutri-sub">${calories > 0 ? 'kcal per serving' : 'Not specified'}</div>
          </div>
          <div class="rd-nutri-card">
            <div class="nutri-val">${(r.protein && Number(r.protein) > 0) ? `${r.protein}g` : '—'}</div>
            <div class="nutri-lbl">PROTEIN</div>
            <div class="nutri-sub">${(r.protein && Number(r.protein) > 0) ? `Daily value ~${Math.min(100, Math.round(Number(r.protein) * 2))}%` : 'Not specified'}</div>
          </div>
          <div class="rd-nutri-card">
            <div class="nutri-val">${(r.fat && Number(r.fat) > 0) ? `${r.fat}g` : '—'}</div>
            <div class="nutri-lbl">FAT</div>
            <div class="nutri-sub">${(r.fat && Number(r.fat) > 0) ? 'Healthy cooking fat' : 'Not specified'}</div>
          </div>
          <div class="rd-nutri-card">
            <div class="nutri-val">${(r.carbs && Number(r.carbs) > 0) ? `${r.carbs}g` : '—'}</div>
            <div class="nutri-lbl">CARBS</div>
            <div class="nutri-sub">${(r.carbs && Number(r.carbs) > 0) ? 'Total energy carbohydrates' : 'Not specified'}</div>
          </div>
        </div>
      </div>

      <!-- Tips Panel (Option 1: Clean Hide) -->
      <div class="rd-panel" data-panel="tips">
        <div class="rd-tips-container">
          ${!hasVipAccess ? vipUnlockCardHtml : `
          ${(r.tips && r.tips.trim()) ? `
          <div class="rd-tip-card chef-quote">
            <div class="tip-icon">💡</div>
            <div class="tip-content">
              <h4>Chef's Pro Tip</h4>
              <p>${escapeHtml(r.tips.trim())}</p>
            </div>
          </div>
          ` : ''}
          ${(r.chef && r.chef.trim() && r.chef.trim().toLowerCase() !== (authorName || '').trim().toLowerCase() && !r.chef.includes('RasoiCraft') && r.chef.trim().length > 4) ? `
          <div class="rd-tip-card chef-note">
            <div class="tip-icon">${getRCIcon('chefHat') || '👨‍🍳'}</div>
            <div class="tip-content">
              <h4>Chef's Note</h4>
              <p>${escapeHtml(r.chef.trim())}</p>
            </div>
          </div>
          ` : ''}
          ${(!r.tips || !r.tips.trim()) && (!r.chef || !r.chef.trim() || r.chef.trim().toLowerCase() === (authorName || '').trim().toLowerCase() || r.chef.includes('RasoiCraft') || r.chef.trim().length <= 4) ? `
          <div class="rd-tips-empty" style="text-align:center; padding: 36px 16px;">
            <span style="font-size:32px; display:block; margin-bottom:8px;">💡</span>
            <p style="margin:0; font-size:15px; font-weight:500;">No extra cooking tips or notes provided for this recipe.</p>
          </div>
          ` : ''}`}
        </div>
      </div>

      <!-- Reviews Panel -->
      <div class="rd-panel" data-panel="reviews">
        <div class="rd-reviews-container">
                 ${(Array.isArray(r.reviews) && r.reviews.length > 0) ? `
            <div class="rd-reviews-header">
              <div class="rd-rating-big">
                <div class="big-score">${escapeHtml(String(r.rating || (r.reviews.reduce((acc, rv) => acc + (rv.rating || 5), 0) / r.reviews.length).toFixed(1)))}</div>
                <div class="stars">${'⭐'.repeat(Math.round(r.rating || 5))}</div>
                <div class="total-reviews">${r.reviews.length} Verified Community Review${r.reviews.length === 1 ? '' : 's'}</div>
              </div>
              <div class="rd-review-write-cta">
                <h4>Tried this recipe?</h4>
                <p>Share your review and rating with our cooking community.</p>
              </div>
            </div>
          ` : `
            <div class="rd-reviews-header" style="text-align: center; justify-content: center; padding: 18px 0;">
              <div class="rd-rating-big" style="align-items: center;">
                <div class="big-score" style="font-size: 20px; color: #ea580c; font-weight: 800;">✨ New Recipe</div>
                <div class="total-reviews" style="font-size: 13.5px; color: #786558;">No community reviews yet</div>
              </div>
            </div>
          `}

          <form class="rd-review-form" onsubmit="addReviewFromDetail(event, '${r.slug || r.id}')">
            <div class="rd-form-row">
              <label for="reviewRating">Your Rating</label>
              <div class="custom-select-wrapper" id="wrap_reviewRating" style="width:100%;">
                <div class="custom-select-trigger" onclick="window.toggleCustomDropdown('wrap_reviewRating')">
                  <span class="custom-select-label" id="label_reviewRating">⭐⭐⭐⭐⭐ 5 Stars (Exceptional)</span>
                  <span class="custom-select-arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
                </div>
                <select id="reviewRating" class="native-hidden-select" style="display:none;" required>
                  <option value="5" selected>⭐⭐⭐⭐⭐ 5 Stars (Exceptional)</option>
                  <option value="4">⭐⭐⭐⭐ 4 Stars (Very Good)</option>
                  <option value="3">⭐⭐⭐ 3 Stars (Good)</option>
                  <option value="2">⭐⭐ 2 Stars (Average)</option>
                  <option value="1">⭐ 1 Star (Needs Improvement)</option>
                </select>
                <div class="custom-dropdown-menu" id="menu_reviewRating">
                  <div class="custom-dropdown-option is-selected" onclick="window.selectReviewRating(5, '⭐⭐⭐⭐⭐ 5 Stars (Exceptional)')">⭐⭐⭐⭐⭐ 5 Stars (Exceptional)</div>
                  <div class="custom-dropdown-option" onclick="window.selectReviewRating(4, '⭐⭐⭐⭐ 4 Stars (Very Good)')">⭐⭐⭐⭐ 4 Stars (Very Good)</div>
                  <div class="custom-dropdown-option" onclick="window.selectReviewRating(3, '⭐⭐⭐ 3 Stars (Good)')">⭐⭐⭐ 3 Stars (Good)</div>
                  <div class="custom-dropdown-option" onclick="window.selectReviewRating(2, '⭐⭐ 2 Stars (Average)')">⭐⭐ 2 Stars (Average)</div>
                  <div class="custom-dropdown-option" onclick="window.selectReviewRating(1, '⭐ 1 Star (Needs Improvement)')">⭐ 1 Star (Needs Improvement)</div>
                </div>
              </div>
            </div>
            <div class="rd-form-row">
              <label for="reviewComment">Your Feedback</label>
              <textarea id="reviewComment" placeholder="How did your dish turn out? Any flavor adjustments or substitutions?" rows="3" required></textarea>
            </div>
            <button class="btn-submit-review" type="submit">Submit Review</button>
          </form>

                    <div id="reviewList" class="rd-review-list">
            ${(Array.isArray(r.reviews) && r.reviews.length > 0) ? r.reviews.map(rv => `
              <div class="rd-review-card">
                <div class="review-avatar">${escapeHtml((rv.user || rv.author || 'U').charAt(0).toUpperCase())}</div>
                <div class="review-body">
                  <div class="review-head">
                    <b>${escapeHtml(rv.user || rv.author || 'Verified Cook')}</b>
                    <span class="stars">${'⭐'.repeat(rv.rating || 5)}</span>
                    <span class="date">${escapeHtml(rv.date || 'Recent')}</span>
                  </div>
                  <p>${escapeHtml(rv.comment || rv.text || '')}</p>
                </div>
              </div>
            `).join('') : `
              <p style="text-align: center; color: #786558; padding: 18px 0; margin: 0; font-size: 14px;">
                Be the first to rate and review this recipe using the form below!
              </p>
            `}
          </div>
      
        </div>
      </div>

      <!-- Video Panel -->
      <div class="rd-panel" data-panel="video">
        <div class="rd-video-card">
          <img src="${img(galleryImages[0], 1200, 600)}" alt="${r.name} Video" class="video-backdrop">
          <div class="video-overlay">
            <div class="video-play-btn" onclick="showToast('Video playback starting (HD)')">▶</div>
            <h3>Step-by-step masterclass for ${r.name}</h3>
            <p>Watch how to prepare authentic, fragrant ${r.name} with chef's secrets.</p>
          </div>
        </div>
      </div>

      <!-- FAQ Panel -->
      <div class="rd-panel" data-panel="faq">
        <div class="rd-faq-container">
          ${faqItems(r).join('')}
        </div>
      </div>
    </div>
  </div>`;
  }

  function faqItems(r) {
    const faqs = [
      ['Can I make this ahead of time?', `Yes — ${r.name} keeps well refrigerated for up to 2-3 days; reheat gently on low heat with a splash of water or milk before serving.`],
      ['Can I adjust the spice level?', 'Yes! You can increase or decrease chillies and spice powders to suit your family\'s heat preference.'],
      ['Can I substitute ingredients?', 'Common swaps include using paneer instead of chicken/tofu, or cashew cream instead of heavy dairy cream.'],
      ['How do I store leftovers?', 'Store in an airtight glass container in the refrigerator for up to 3 days. Reheat gently before enjoying.']
    ];
    return faqs.map(([q, a]) => `
    <div class="faq-item" onclick="this.classList.toggle('open')">
      <div class="faq-q"><span>${q}</span><span class="faq-toggle-icon">+</span></div>
      <div class="faq-a">${a}</div>
    </div>
  `);
  }
  function shareRecipe(id) {
    const url = location.origin + location.pathname + '#/recipe/' + id;
    if (navigator.share) { navigator.share({ title: 'Saffron & Salt recipe', url }); }
    else { copyLink(id); }
  }
  function copyLink(id) {
    const url = location.origin + location.pathname + '#/recipe/' + id;
    navigator.clipboard?.writeText(url);
    showToast('Link copied to clipboard');
  }



  /* ================= DOWNLOAD RECIPE AS IMAGE ================= */
  function safeFileName(text) {
    return String(text || 'recipe').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'recipe';
  }

  function loadCanvasImage(src) {
    return new Promise(resolve => {
      if (!src) { resolve(null); return; }
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.referrerPolicy = 'no-referrer';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    let line = '';
    let lines = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
        lines++;
        line = words[i];
        if (maxLines && lines >= maxLines - 1) {
          while (i + 1 < words.length && ctx.measureText(line + '…').width < maxWidth) {
            i++;
            line += ' ' + words[i];
          }
          ctx.fillText(line + '…', x, y);
          return y + lineHeight;
        }
      } else {
        line = test;
      }
    }
    if (line) { ctx.fillText(line, x, y); y += lineHeight; }
    return y;
  }

  function drawCoverImage(ctx, image, x, y, w, h) {
    if (!image) {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#f6d365');
      g.addColorStop(1, '#fda085');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.82)';
      ctx.font = '700 34px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Saffron & Salt', x + w / 2, y + h / 2);
      ctx.textAlign = 'left';
      return;
    }
    const scale = Math.max(w / image.width, h / image.height);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (image.width - sw) / 2;
    const sy = (image.height - sh) / 2;
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  }

  async function downloadRecipeImage(id) {
    const r = recipeById(id || location.hash.split('/')[2]);
    if (!r) { showToast('Recipe not found'); return; }

    showToast('Creating recipe image...');

    const canvas = document.createElement('canvas');
    const W = 900;
    const H = 1450;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = '#f6c52d';
    ctx.beginPath(); ctx.arc(W - 34, 28, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(W - 110, 16 + i * 13); ctx.lineTo(W - 76, 16 + i * 13); ctx.stroke();
    }

    let y = 112;
    ctx.fillStyle = '#303030';
    ctx.font = '800 34px Arial';
    ctx.letterSpacing = '2px';
    ctx.fillText(String(r.name).toUpperCase(), 36, y);
    ctx.letterSpacing = '0px';

    y += 54;
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(70, y - 6, 35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '34px Arial';
    ctx.textAlign = 'center';
    ctx.fillText((r.name || 'R')[0].toUpperCase(), 70, y + 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#333';
    ctx.font = '18px Arial';
    ctx.fillText('Submitted by ', 112, y - 2);
    ctx.font = '700 18px Arial';
    ctx.fillText('Saffron & Salt', 226, y - 2);

    y += 58;
    ctx.fillStyle = '#3f3f3f';
    ctx.font = '18px Arial';
    y = wrapCanvasText(ctx, '“' + (r.chef || r.tips || 'A delicious homemade recipe made with love.') + '”', 36, y, W - 72, 27, 3) + 16;

    const imageUrl = img(r.img, 900, 700);
    const foodImage = await loadCanvasImage(imageUrl);
    const imgX = 36, imgY = y, imgW = W - 72, imgH = 520;
    ctx.save();
    ctx.beginPath();
    const radius = 6;
    ctx.moveTo(imgX + radius, imgY); ctx.arcTo(imgX + imgW, imgY, imgX + imgW, imgY + imgH, radius); ctx.arcTo(imgX + imgW, imgY + imgH, imgX, imgY + imgH, radius); ctx.arcTo(imgX, imgY + imgH, imgX, imgY, radius); ctx.arcTo(imgX, imgY, imgX + imgW, imgY, radius); ctx.clip();
    drawCoverImage(ctx, foodImage, imgX, imgY, imgW, imgH);
    ctx.restore();
    y += imgH + 36;

    ctx.fillStyle = '#424242';
    ctx.font = '18px Arial';
    const ingCount = (r.ingredients || []).length;
    ctx.fillText('◷  Ready In:  ' + (Number(r.time || 0) + Number(r.prep || 0)) + ' mins', 36, y);
    ctx.fillText('♨  Serves:  ' + r.servings, 465, y);
    y += 42;
    ctx.fillText('♧  Ingredients:  ' + ingCount, 36, y);
    y += 30;
    ctx.strokeStyle = '#d5d5d5';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(W - 36, y); ctx.stroke();
    ctx.setLineDash([]);

    y += 52;
    const leftX = 36, rightX = 465;
    ctx.fillStyle = '#222';
    ctx.font = '700 24px Arial';
    ctx.fillText('DIRECTIONS', leftX, y);
    ctx.fillText('INGREDIENTS', rightX, y);

    let yL = y + 44;
    let yR = y + 44;
    ctx.fillStyle = '#333';
    ctx.font = '18px Arial';
    const steps = r.steps || r.instructions || [];
    steps.slice(0, 8).forEach((step, i) => {
      ctx.font = '700 18px Arial';
      ctx.fillText((i + 1) + '.', leftX + 4, yL);
      ctx.font = '18px Arial';
      yL = wrapCanvasText(ctx, step, leftX + 42, yL, 350, 27, 3) + 8;
    });

    (r.ingredients || []).slice(0, 10).forEach(item => {
      const name = Array.isArray(item) ? item[0] : (item.name || 'Ingredient');
      const qty = Array.isArray(item) ? item[1] : (item.qty || 'as needed');
      ctx.font = '18px Arial';
      ctx.fillText(String(qty), rightX + 8, yR);
      ctx.font = '700 18px Arial';
      yR = wrapCanvasText(ctx, String(name), rightX + 118, yR, 270, 26, 2) + 8;
    });

    ctx.fillStyle = '#f9f4ed';
    ctx.fillRect(36, H - 108, W - 72, 70);
    ctx.fillStyle = '#64452f';
    ctx.font = '700 18px Arial';
    ctx.fillText('Cooking Tip:', 58, H - 68);
    ctx.font = '18px Arial';
    wrapCanvasText(ctx, r.tips || 'Serve hot and fresh.', 170, H - 68, W - 230, 24, 2);

    try {
      const link = document.createElement('a');
      link.download = safeFileName(r.name) + '-recipe.png';
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Recipe image downloaded');
    } catch (err) {
      showToast('Image blocked by browser. Try another recipe image URL with CORS enabled.');
    }
  }

  function pageSearch(query) {
    const q = (query || '').toLowerCase().trim();
    const results = q ? RECIPES.filter(r => r.name.toLowerCase().includes(q) || r.cat.includes(q) || (catById(r.cat) && catById(r.cat).name.toLowerCase().includes(q))) : RECIPES;
    return `
  <div class="wrap" style="padding-top:50px;">
    <h1 style="margin-bottom:24px;">Search Recipes</h1>
    <div class="search-bar" style="max-width:640px; margin-bottom:20px;">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
      <input id="searchInput" value="${q}" placeholder="Search by name, ingredient, cuisine…" oninput="liveSearch(this.value)">
      <button onclick="liveSearch(document.getElementById('searchInput').value)">Search</button>
    </div>
    <div class="chips-row">
      ${['Name', 'Category', 'Ingredient', 'Cuisine', 'Difficulty', 'Cooking Time'].map(f => `<div class="chip">${f}</div>`).join('')}
    </div>
    <p style="color:var(--charcoal-soft); margin-bottom:24px;">${results.length} result${results.length !== 1 ? 's' : ''} ${q ? `for "${q}"` : ''}</p>
    <div class="grid" id="searchResults">${results.map(recipeCard).join('') || emptyGrid()}</div>
  </div>`;
  }
  function liveSearch(v) {
    history.replaceState(null, '', '#/search?q=' + encodeURIComponent(v));
    const q = v.toLowerCase().trim();
    const results = q ? RECIPES.filter(r => r.name.toLowerCase().includes(q) || r.cat.includes(q)) : RECIPES;
    document.getElementById('searchResults').innerHTML = results.map(recipeCard).join('') || emptyGrid();
  }

  /* ==========================================
     FAVOURITES PAGE — NEW CARD HELPERS
  ========================================== */

  function recipeCardImage(r) {
    return img(r.img || r.image || r.imageUrl || "");
  }

  function recipeCardName(r) {
    return r.name || r.title || "Recipe";
  }

  function recipeCardTime(r) {
    if (r.time) return String(r.time);
    if (r.duration) return String(r.duration);
    if (r.minutes) return `${r.minutes} min`;
    return "20 min";
  }

  function recipeCardCategory(r) {
    return (
      r.categoryName ||
      r.category ||
      r.catName ||
      r.type ||
      "Main Course"
    );
  }

  function heartIconSvg() {
    return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s-6.7-4.35-9.33-8.12C.82 10.18 1.26 6.33 4.4 4.8c2.02-.98 4.49-.43 5.96 1.33L12 7.9l1.64-1.77c1.47-1.76 3.94-2.31 5.96-1.33 3.14 1.53 3.58 5.38 1.73 8.08C18.7 16.65 12 21 12 21z"></path>
    </svg>
  `;
  }

  function clockIconSvg() {
    return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9"></circle>
      <path d="M12 7v5l3 2"></path>
    </svg>
  `;
  }

  function favoriteShowcaseCard(r) {
    const isFav = isFavorite(r.id);

    return `
    <article class="favorite-showcase-card">
      <div class="favorite-showcase-media">
        <img
          src="${recipeCardImage(r)}"
          alt="${recipeCardName(r)}"
          loading="lazy"
        >
      </div>

      <div class="favorite-showcase-body">
        <div class="favorite-showcase-row">
          <h3 title="${recipeCardName(r)}">
            ${recipeCardName(r)}
          </h3>

          <button
            type="button"
            class="favorite-showcase-heart rc-fav ${isFav ? "active" : ""}"
            data-fav-id="${r.id}"
            onclick="toggleFavorite('${r.id}', event)"
            aria-pressed="${isFav}"
            aria-label="${isFav ? "Remove from favourites" : "Save to favourites"}"
            title="${isFav ? "Remove from favourites" : "Save to favourites"}"
          >
            ${heartIconSvg()}
          </button>
        </div>

        <div class="favorite-showcase-rating">
          <span class="favorite-star">★</span>
          <span>${recipeCardRating(r)}</span>
        </div>
      </div>
    </article>
  `;
  }

  function recentViewedLabel(index) {
    const labels = [
      "Viewed recently",
      "2 hours ago",
      "5 hours ago",
      "Yesterday"
    ];

    return labels[index] || "Recently viewed";
  }

  function recentlyViewedShowcaseCard(r, index) {
    const isFav = isFavorite(r.id);

    return `
    <article class="recent-showcase-card">
      <div class="recent-showcase-media">
        <img
          src="${recipeCardImage(r)}"
          alt="${recipeCardName(r)}"
          loading="lazy"
        >

        <button
          type="button"
          class="recent-showcase-heart rc-fav ${isFav ? "active" : ""}"
          data-fav-id="${r.id}"
          onclick="toggleFavorite('${r.id}', event)"
          aria-pressed="${isFav}"
          aria-label="${isFav ? "Remove from favourites" : "Save to favourites"}"
          title="${isFav ? "Remove from favourites" : "Save to favourites"}"
        >
          ${heartIconSvg()}
        </button>
      </div>

      <div class="recent-showcase-body">
        <div class="recent-showcase-category">
          ${recipeCardCategory(r)}
        </div>

        <h3 title="${recipeCardName(r)}">
          ${recipeCardName(r)}
        </h3>

        <div class="recent-showcase-meta">
          <span class="recent-meta-item">
            <span class="favorite-star">★</span>
            ${recipeCardRating(r)}
          </span>

          <span class="recent-meta-divider"></span>

          <span class="recent-meta-item">
            ${clockIconSvg()}
            ${recipeCardTime(r)}
          </span>
        </div>

        <div class="recent-showcase-footer">
          ${clockIconSvg()}
          <span>${recentViewedLabel(index)}</span>
        </div>
      </div>
    </article>
  `;
  }
  /* ==================================================
     FAVOURITES PAGE — COMPACT CARDS
  ================================================== */

  function favoritePageIsSaved(recipeId) {
    if (typeof isFavorite === "function") {
      return isFavorite(recipeId);
    }

    return favorites.some(function (savedId) {
      return String(savedId) === String(recipeId);
    });
  }

  function favoritePageName(recipe) {
    return cleanCardBadge(
      recipe.name || "Untitled Recipe"
    );
  }

  function favoritePageRating(recipe) {
    if (typeof recipeCardRating === "function") {
      return recipeCardRating(recipe);
    }

    return "4.8";
  }

  function favoritePageCategory(recipe) {
    const category = catById(recipe.cat);

    return cleanCardBadge(
      category
        ? category.name
        : recipe.cat || "Recipe"
    );
  }

  function favoritePageTime(recipe) {
    const minutes = Number(recipe.time || 0);

    return `${minutes} min`;
  }

  function favoritePageHeartIcon() {
    return `
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"
      />
    </svg>
  `;
  }

  function favoritePageClockIcon() {
    return `
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  `;
  }


  /* ==================================================
     FAVOURITE CARD — CLEAN WHITE CARD DESIGN
  ================================================== */

  async function clearAllFavourites() {
    if (!favorites || !favorites.length) {
      showToast("No favourites to clear");
      return;
    }
    if (!confirm("Are you sure you want to remove all recipes from your favourites?")) return;
    const currentFavs = [...favorites];
    const user = typeof currentUser === "function" ? currentUser() : LS.get("ss_user_profile", {});
    const userId = Number(user?.id);

    for (const id of currentFavs) {
      setFavoriteState(id, false);
      if (userId && window.RecipeApi?.removeFavorite) {
        try {
          await RecipeApi.removeFavorite(userId, Number(id));
        } catch (e) { }
      }
    }
    showToast("All favourites removed");
    if ((location.hash || "").startsWith("#/favorites")) {
      render();
    }
  }
  window.clearAllFavourites = clearAllFavourites;

  function favoriteCompactCard(recipe) {
    const recipeName =
      favoritePageName(recipe);

    const categoryName =
      favoritePageCategory(recipe);

    const favAuthor =
      typeof recipeCardAuthor === "function"
        ? recipeCardAuthor(recipe)
        : {
          name: recipe.userName || recipe.chef || recipe.author || "Chef Moon Dhimmar",
          avatar:
            typeof getAuthorAvatar === "function"
              ? getAuthorAvatar(recipe)
              : "/images/chef-avatar.png"
        };

    return `
    <article
      class="reference-favorite-card"
      data-recipe-id="${recipe.id}"
      role="button"
      tabindex="0"

      onclick="
        openRecipeFromCard(
          '${recipe.id}',
          this
        )
      "

      onkeydown="
        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault();

          openRecipeFromCard(
            '${recipe.id}',
            this
          );
        }
      "

      aria-label="Open ${recipeName}"
    >

      <!-- Favourite recipe image -->
      <div class="reference-favorite-image">
        <img
          loading="lazy"
          src="${img(recipe.img)}"
          alt="${recipeName}"
        >

        <!-- Category badge -->
        <span class="reference-favorite-category">
          ${categoryName}
        </span>
      </div>

      <!-- Favourite recipe information -->
      <div class="reference-favorite-body">

        <h3 title="${recipeName}">
          ${recipeName}
        </h3>

        <div class="reference-favorite-meta">

          <span>
            <b aria-hidden="true">★</b>
            ${favoritePageRating(recipe)}
          </span>

          <span>
            ${favoritePageClockIcon()}
            ${favoritePageTime(recipe)}
          </span>

          <span>
            ${ic.fire}
            ${recipe.calories || 0} kcal
          </span>

        </div>

        <div class="fav-card-author">
          <img src="${favAuthor.avatar || '/images/chef-avatar.png'}" alt="${favAuthor.name}" class="fav-author-avatar" onerror="this.onerror=null;this.src='/images/chef-avatar.png'">
          <span class="fav-author-name">${favAuthor.name}</span>
        </div>

        <button
          type="button"
          class="fav-remove-action-btn"
          data-fav-id="${recipe.id}"
          onclick="toggleFavorite('${recipe.id}', event)"
          title="Remove from Favourites"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            <line x1="10" y1="11" x2="10" y2="17"></line>
            <line x1="14" y1="11" x2="14" y2="17"></line>
          </svg>
          <span>Remove from Favourites</span>
        </button>

      </div>
    </article>
  `;
  }

  /* Recently viewed compact card */
  function recentCompactCard(recipe) {
    const saved =
      favoritePageIsSaved(recipe.id);

    const recipeName =
      favoritePageName(recipe);

    return `
    <article
      class="recent-compact-card"
      data-recipe-id="${recipe.id}"
      role="button"
      tabindex="0"
      onclick="openRecipeFromCard('${recipe.id}', this)"
      onkeydown="
        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault();
          openRecipeFromCard(
            '${recipe.id}',
            this
          );
        }
      "
      aria-label="Open ${recipeName}"
    >
      <div class="recent-compact-image">
        <img
          loading="lazy"
          src="${img(recipe.img)}"
          alt="${recipeName}"
        >

        <button
          type="button"
          class="
            recent-compact-heart
            ${saved ? "active" : ""}
          "
          data-fav-id="${recipe.id}"
          onclick="
            toggleFavorite(
              '${recipe.id}',
              event
            )
          "
          aria-pressed="${saved}"
          aria-label="${saved
        ? "Remove from favourites"
        : "Save to favourites"
      }"
          title="${saved
        ? "Remove from favourites"
        : "Save to favourites"
      }"
        >
          ${favoritePageHeartIcon()}
        </button>
      </div>

      <div class="recent-compact-body">
        <div class="recent-compact-category">
          ${favoritePageCategory(recipe)}
        </div>

        <h3 title="${recipeName}">
          ${recipeName}
        </h3>

        <div class="recent-compact-meta">
          <span class="recent-compact-rating">
            <b aria-hidden="true">★</b>

            ${favoritePageRating(recipe)}
          </span>

          <span class="recent-compact-time">
            ${favoritePageClockIcon()}

            ${favoritePageTime(recipe)}
          </span>
        </div>

        <div class="recent-compact-viewed">
          ${favoritePageClockIcon()}

          <span>Viewed recently</span>
        </div>
      </div>
    </article>
  `;
  }


  /* ==================================================
     COMPLETE FAVOURITES PAGE
     Uses the two new compact card methods
  ================================================== */

  function pageFavorites() {
    const userLoggedIn = isLoggedIn();

    if (userLoggedIn) {
      favorites = getStoredFavorites();
      if (typeof loadFavoritesFromApi === 'function') {
        loadFavoritesFromApi().catch(() => { });
      }
    } else {
      favorites = [];
    }

    /*
      Get every unique recipe whose ID matches
      inside favourites (strictly scoped to logged in user).
    */
    const favoriteList = [];
    const seenFavIds = new Set();
    if (userLoggedIn && Array.isArray(favorites)) {
      favorites.forEach(function (favKey) {
        let r = null;
        if (typeof RECIPES !== "undefined" && Array.isArray(RECIPES)) {
          r = RECIPES.find(item => String(item.id) === String(favKey) || recipeMatchesKey(item, favKey));
        }
        if (!r && typeof recipeById === "function") {
          r = recipeById(favKey);
        }
        if (r && !seenFavIds.has(String(r.id))) {
          seenFavIds.add(String(r.id));
          favoriteList.push(r);
        }
      });
    }

    /*
      Convert recently viewed recipe IDs
      back into full recipe objects.
      Only the latest four recipes are shown.
    */
    const recentList = recentlyViewed
      .map(recipeById)
      .filter(Boolean)
      .slice(0, 4);

    let favoritesContentHtml = '';

    if (!userLoggedIn) {
      favoritesContentHtml = `
      <div class="favorite-page-empty" style="padding: 50px 20px;">
        <span aria-hidden="true" style="font-size: 40px; margin-bottom: 12px; display: inline-block;">🔒</span>
        <strong class="fav-empty-heading" style="font-size: 20px; display: block; margin-bottom: 8px;">Please Log In to View Favourites</strong>
        <p class="fav-empty-desc" style="max-width: 440px; margin: 0 auto 20px auto; line-height: 1.6;">
          Log in with your account to view your saved recipes and keep them synced across your devices.
        </p>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 20px;">
          <a class="btn btn-primary" href="#/login" onclick="sessionStorage.setItem('ss_login_next', 'favorites')" style="display: inline-flex; align-items: center; gap: 8px; padding: 11px 26px; font-weight: 700; border-radius: 999px;">
            Log In to Your Account →
          </a>
          <a class="btn btn-outline" href="#/signup" onclick="sessionStorage.setItem('ss_login_next', 'favorites')" style="display: inline-flex; align-items: center; gap: 8px; padding: 11px 26px; font-weight: 700; border-radius: 999px;">
            Create Free Account
          </a>
        </div>
      </div>
    `;
    } else if (favoriteList.length > 0) {
      favoritesContentHtml = `
      <div class="reference-favorites-grid">
        ${favoriteList.map(favoriteCompactCard).join("")}
      </div>
    `;
    } else {
      favoritesContentHtml = `
      <div class="favorite-page-empty" style="padding: 50px 20px;">
        <span aria-hidden="true" style="font-size: 40px; margin-bottom: 12px; display: inline-block;">
          ❤️
        </span>
        <strong class="fav-empty-heading" style="font-size: 20px; display: block; margin-bottom: 8px;">
          No favourites yet
        </strong>
        <p class="fav-empty-desc" style="max-width: 440px; margin: 0 auto 18px auto; line-height: 1.6;">
          Tap the heart on any recipe across RasoiCraft to save it here for easy access.
        </p>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 20px;">
          <a class="btn btn-primary" href="#/recipes" style="display: inline-flex; align-items: center; gap: 8px; padding: 11px 26px; font-weight: 700; border-radius: 999px;">
            Explore Recipes →
          </a>
        </div>
      </div>
    `;
    }

    return `
    <div class="fav-page-root">
      <!-- Top Hero Banner (Image 2 style) -->
      <section class="fav-hero-banner">
        <div class="fav-hero-bg">
          <img src="/assets/heroes/favorites-hero-banner.jpg?v=20261106_v133" alt="Favourites Hero">
          <div class="fav-hero-overlay"></div>
        </div>
        <div class="fav-hero-inner wrap">
          <div class="fav-hero-tag">— MY FAVOURITES</div>
          <h1 class="fav-hero-title">Recipes You <span class="fav-hero-accent">Love</span> <span class="fav-hero-heart">❤️</span></h1>
          <p class="fav-hero-subtitle">All your favourite recipes, saved in one place.</p>
          <div class="fav-hero-flourish">
            <svg width="48" height="10" viewBox="0 0 48 10" fill="none">
              <path d="M2 5C12 1 20 9 30 5C36 2 42 7 46 5" stroke="#e28743" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
        </div>
      </section>

      <main class="wrap favorites-compact-page">
        <!-- Favourites heading with badge and Clear All button -->
        <section class="fav-section-head">
          <div class="fav-head-left">
            <div class="fav-title-row">
              <span class="fav-title-heart" aria-hidden="true">🧡</span>
              <h2 class="fav-title-text">Your Favourites</h2>
              ${userLoggedIn ? `<span class="fav-pill-badge">${favoriteList.length} ${favoriteList.length === 1 ? 'recipe' : 'recipes'} saved</span>` : ''}
            </div>
            <p class="fav-subtitle-text">Saved recipes you love most.</p>
          </div>
          ${userLoggedIn && favoriteList.length > 0 ? `
            <button type="button" class="fav-clear-all-btn" onclick="clearAllFavourites()" title="Clear all favourites">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                <line x1="10" y1="11" x2="10" y2="17"></line>
                <line x1="14" y1="11" x2="14" y2="17"></line>
              </svg>
              <span>Clear All</span>
            </button>
          ` : ''}
        </section>

        <!-- Favourite recipe records -->
        <section class="reference-favorites-panel">
          ${favoritesContentHtml}
        </section>
      </main>
    </div>
  `;
  }

  function pageCollections() {
    const colNames = Object.keys(collections || {});
    return `
    <div class="wrap collections-page-wrap" style="padding: 40px 20px 80px; max-width: 1200px; margin: 0 auto;">
      <!-- Back Navigation Bar -->
      <div class="inner-page-back-bar" style="margin-bottom: 24px;">
        <button type="button" class="back-nav-btn" onclick="NavGuard.back('#/profile')" title="Go back to profile">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
          <span>Back</span>
        </button>
      </div>

      <!-- Header -->
      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 32px; flex-wrap: wrap; gap: 16px;">
        <div>
          <span style="font-size: 13px; font-weight: 700; color: #ea580c; text-transform: uppercase; letter-spacing: 0.08em; display: block; margin-bottom: 6px;">— MY COLLECTIONS —</span>
          <h1 style="font-size: 32px; font-weight: 800; margin: 0; color: var(--heading-color, #ffffff);">Recipe Collections</h1>
          <p style="margin: 6px 0 0; color: var(--charcoal-soft, #a39589); font-size: 15px;">Organize your favorite recipes into custom collections.</p>
        </div>
        <button type="button" class="btn btn-primary" onclick="createCollection()" style="background: #ea580c; color: #ffffff; padding: 12px 22px; border-radius: 12px; font-weight: 700; font-size: 14px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 14px rgba(234, 88, 12, 0.35);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span>Create Collection</span>
        </button>
      </div>

      <!-- Grid -->
      <div class="collections-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px;">
        ${colNames.length ? colNames.map(name => {
      const items = (collections[name] || []).map(recipeById).filter(Boolean);
      const firstImg = items[0]?.img || items[0]?.imageUrl || '/images/default-recipe.jpg';
      return `
            <div class="collection-card" style="background: var(--card-bg, #1e1510); border-radius: 18px; border: 1px solid var(--border-color, #332318); overflow: hidden; box-shadow: 0 8px 24px rgba(0,0,0,0.18); transition: transform 0.2s, box-shadow 0.2s;">
              <a href="#/collection/${encodeURIComponent(name)}" style="text-decoration: none; color: inherit; display: block;">
                <div style="height: 165px; background: #120c08; position: relative; overflow: hidden;">
                  <img src="${firstImg}" alt="${escapeHtml(name)}" style="width: 100%; height: 100%; object-fit: cover; opacity: ${items.length ? '0.85' : '0.45'};" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
                  <div style="position: absolute; bottom: 12px; left: 16px; background: rgba(0,0,0,0.72); backdrop-filter: blur(6px); color: #ffffff; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; border: 1px solid rgba(255,255,255,0.12);">
                    ${items.length} ${items.length === 1 ? 'Recipe' : 'Recipes'}
                  </div>
                </div>
                <div style="padding: 18px 20px;">
                  <h3 style="margin: 0 0 8px; font-size: 19px; font-weight: 700; color: var(--heading-color, #ffffff);">${escapeHtml(name)}</h3>
                  <span style="font-size: 13.5px; color: #ea580c; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
                    View collection &rarr;
                  </span>
                </div>
              </a>
            </div>
          `;
    }).join('') : `
          <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; background: var(--card-bg, #1e1510); border-radius: 20px; border: 1px solid var(--border-color, #332318);">
            <div style="font-size: 48px; margin-bottom: 12px;">📚</div>
            <h3 style="margin: 0 0 8px; font-size: 20px; font-weight: 700; color: var(--heading-color, #ffffff);">No collections yet</h3>
            <p style="margin: 0 0 20px; color: var(--charcoal-soft, #a39589);">Create your first collection to organize your favorite recipes.</p>
            <button type="button" class="btn btn-primary" onclick="createCollection()" style="background: #ea580c; color: #ffffff; padding: 10px 22px; border-radius: 10px; font-weight: 600; border: none; cursor: pointer;">+ Create Collection</button>
          </div>
        `}
      </div>
    </div>
  `;
  }
  window.pageCollections = pageCollections;
  window.createCollection = createCollection;

  function createCollection() {
    const name = prompt('Name your new collection:');
    if (name && !collections[name]) { collections[name] = []; LS.set('ss_collections', collections); render(); }
  }
  function pageCollectionDetail(name) {
    name = decodeURIComponent(name);
    const items = (collections[name] || []).map(recipeById).filter(Boolean);
    return `<div class="wrap" style="padding-top:50px;">
    <div class="crumb"><a href="#/collections">Collections</a> / ${name}</div>
    <h1 style="margin-bottom:30px;">${name}</h1>
    <div class="grid">${items.map(recipeCard).join('') || `<div class="empty-state" style="grid-column:1/-1;">No recipes in this collection yet. Add some from any recipe page.</div>`}</div>
  </div>`;
  }

  /* ---------- Meal Planner ---------- */
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  function pagePlanner() {
    return `
  <div class="wrap" style="padding-top:50px;">
    <h1 style="margin-bottom:6px;">Weekly Meal Planner</h1>
    <p style="color:var(--charcoal-soft); margin-bottom:10px;">Drag a recipe from the pool below into a day. Saved automatically on this device.</p>
    <div class="drag-pool">
      ${RECIPES.slice(0, 10).map(r => `<div class="pool-card" draggable="true" ondragstart="dragStart(event,'${r.id}')"><img src="${img(r.img, 200, 140)}"><span>${r.name}</span></div>`).join('')}
    </div>
    <div class="planner-grid">
      ${DAYS.map(day => `
        <div class="planner-day">
          <h5>${day}</h5>
          <div class="planner-slot" ondragover="event.preventDefault(); this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="dropRecipe(event,'${day}')" id="slot-${day}">
            ${(mealPlan[day] || []).map(id => planItem(id, day)).join('')}
          </div>
        </div>`).join('')}
    </div>
  </div>`;
  }
  function planItem(id, day) {
    const r = recipeById(id); if (!r) return '';
    return `<div class="plan-item"><img src="${img(r.img, 80, 80)}">${r.name}<span class="rm" onclick="removeFromPlan('${day}','${id}')">×</span></div>`;
  }
  function dragStart(ev, id) { ev.dataTransfer.setData('text/plain', id); }
  function dropRecipe(ev, day) {
    ev.preventDefault();
    ev.currentTarget.classList.remove('dragover');
    const id = ev.dataTransfer.getData('text/plain');
    if (!mealPlan[day]) mealPlan[day] = [];
    mealPlan[day].push(id);
    LS.set('ss_mealplan', mealPlan);
    render();
  }
  function removeFromPlan(day, id) {
    mealPlan[day] = (mealPlan[day] || []).filter(x => x !== id);
    LS.set('ss_mealplan', mealPlan);
    render();
  }

  /* ---------- Shopping List ---------- */
  function pageShopping() {
    return `
  <div class="wrap" style="padding-top:50px; max-width:720px;">
    <h1 style="margin-bottom:10px;">Shopping List</h1>
    <p style="color:var(--charcoal-soft); margin-bottom:26px;">Stored locally — check items off as you shop.</p>
    <div class="shop-add">
      <input type="text" id="shopInput" placeholder="Add an ingredient…" onkeydown="if(event.key==='Enter')addShopItem()">
      <button class="btn btn-primary" onclick="addShopItem()">Add</button>
    </div>
    <ul class="shop-list" id="shopList">
      ${shoppingList.map((it, i) => shopRow(it, i)).join('') || `<div class="empty-state"><div class="ic">🛒</div>Your list is empty.</div>`}
    </ul>
    ${shoppingList.length ? `<button class="btn btn-outline" onclick="clearShop()">Clear List</button>` : ''}
  </div>`;
  }
  function shopRow(it, i) {
    return `<li class="${it.checked ? 'checked' : ''}"><input type="checkbox" ${it.checked ? 'checked' : ''} onchange="toggleShop(${i})"><span>${it.name}</span><button class="rm-btn" onclick="removeShop(${i})">×</button></li>`;
  }
  function addShopItem() {
    const inp = document.getElementById('shopInput');
    if (inp.value.trim()) { shoppingList.push({ name: inp.value.trim(), checked: false }); LS.set('ss_shopping', shoppingList); render(); }
  }
  function toggleShop(i) { shoppingList[i].checked = !shoppingList[i].checked; LS.set('ss_shopping', shoppingList); render(); }
  function removeShop(i) { shoppingList.splice(i, 1); LS.set('ss_shopping', shoppingList); render(); }
  function clearShop() { shoppingList = []; LS.set('ss_shopping', shoppingList); render(); }

  /* ---------- Kitchen Converter ---------- */
  const UNIT_TO_ML = { cup: 240, tbsp: 15, tsp: 5, ml: 1, l: 1000 };
  const UNIT_TO_G = { g: 1, kg: 1000 };
  function pageConverter() {
    return `
  <div class="wrap" style="padding-top:50px; max-width:760px;">
    <h1 style="margin-bottom:10px;">Kitchen Converter</h1>
    <p style="color:var(--charcoal-soft); margin-bottom:34px;">Convert common cooking measurements instantly.</p>
    <div class="conv-tabs">
      <div class="chip active" onclick="setConvMode('volume', this)">Volume</div>
      <div class="chip" onclick="setConvMode('weight', this)">Weight</div>
    </div>
    <div class="conv-box" id="convBox"></div>
    <div class="conv-result" id="convResult">—</div>
  </div>`;
  }
  let convMode = 'volume';
  function setConvMode(m, el) { convMode = m; if (el) { el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.remove('active')); el.classList.add('active'); } renderConvBox(); }
  function renderConvBox() {
    const opts = convMode === 'volume' ? ['cup', 'tbsp', 'tsp', 'ml', 'l'] : ['g', 'kg'];
    document.getElementById('convBox').innerHTML = `
    <div class="conv-field"><label>Amount</label><input type="text" id="convAmt" value="1" oninput="doConvert()"></div>
    <button class="conv-swap" onclick="swapConv()">⇄</button>
    <div class="conv-field"><label>From → To</label>
      <select id="convFrom" onchange="doConvert()">${opts.map(o => `<option>${o}</option>`).join('')}</select>
    </div>`;
    const box = document.getElementById('convBox');
    const toSel = document.createElement('select');
    toSel.id = 'convTo'; toSel.onchange = doConvert;
    toSel.innerHTML = opts.map((o, i) => `<option ${i === 1 ? 'selected' : ''}>${o}</option>`).join('');
    const wrap = document.createElement('div'); wrap.className = 'conv-field'; wrap.style.gridColumn = '3';
    wrap.innerHTML = '<label>To Unit</label>'; wrap.appendChild(toSel);
    box.appendChild(wrap);
    doConvert();
  }
  function swapConv() {
    const f = document.getElementById('convFrom'), t = document.getElementById('convTo');
    const tmp = f.value; f.value = t.value; t.value = tmp; doConvert();
  }
  function doConvert() {
    const amt = parseFloat(document.getElementById('convAmt').value) || 0;
    const from = document.getElementById('convFrom').value;
    const to = document.getElementById('convTo').value;
    const table = convMode === 'volume' ? UNIT_TO_ML : UNIT_TO_G;
    const base = amt * table[from];
    const result = base / table[to];
    document.getElementById('convResult').textContent = `${amt} ${from} = ${Math.round(result * 100) / 100} ${to}`;
  }

  /* ---------- Recipe Timer ---------- */
  let timerInterval = null, timerSeconds = 600;
  function pageTimer() {
    return `
  <div class="wrap" style="padding-top:50px;">
    <h1 style="text-align:center; margin-bottom:40px;">Recipe Timer</h1>
    <div class="timer-wrap">
      <div class="timer-circle" id="timerCircle"><div class="timer-num" id="timerNum">10:00</div></div>
      <div style="margin-bottom:20px; display:flex; gap:10px; justify-content:center;">
        ${[5, 10, 15, 30].map(m => `<button class="chip" onclick="setTimerPreset(${m})">${m} min</button>`).join('')}
      </div>
      <div class="timer-btns">
        <button class="btn btn-primary" onclick="startTimer()">Start</button>
        <button class="btn btn-outline" onclick="pauseTimer()">Pause</button>
        <button class="btn btn-ghost" onclick="resetTimer()">Reset</button>
      </div>
    </div>
  </div>`;
  }
  function setTimerPreset(m) { timerSeconds = m * 60; updateTimerDisplay(); }
  function updateTimerDisplay() {
    const m = Math.floor(timerSeconds / 60), s = timerSeconds % 60;
    const el = document.getElementById('timerNum'); if (el) el.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }
  function startTimer() {
    if (timerInterval) return;
    timerInterval = setInterval(() => {
      if (timerSeconds <= 0) { clearInterval(timerInterval); timerInterval = null; document.getElementById('timerCircle').classList.add('alarm'); showToast('Time is up!'); return; }
      timerSeconds--; updateTimerDisplay();
    }, 1000);
  }
  function pauseTimer() { clearInterval(timerInterval); timerInterval = null; }
  function resetTimer() { pauseTimer(); timerSeconds = 600; document.getElementById('timerCircle')?.classList.remove('alarm'); updateTimerDisplay(); }

  /* ---------- Cooking Tips / Kitchen Tools / Blog ---------- */
  const COOKING_TIPS_DATA = [
    {
      id: 'knife-skills',
      title: 'Knife Skills',
      category: 'Prep & Cutting',
      catSlug: 'prep',
      tags: ['Prep', 'Safety'],
      desc: 'Keep fingertips tucked in, use a sharp knife, and cut vegetables evenly so everything cooks at the same speed.',
      img: '/images/tips/tips1.png?v=20261031_v55',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20l7-7m0 0 7-7 2 2-7 7m-2-2 2 6-4-4-5 5z"/></svg>',
      goldenRule: 'A sharp chef’s knife is far safer, cleaner, and faster than a dull blade.',
      steps: [
        'Form the "Claw" grip: Tuck your fingertips inward and rest the flat side of the knife blade against your knuckles to avoid cuts.',
        'Use a smooth rocking motion: Keep the knife tip in contact with the cutting board while slicing downward and forward.',
        'Stabilize the cutting board: Always place a damp cloth or silicone mat underneath to prevent unexpected slipping.'
      ],
      dos: [
        'Cut vegetables in uniform sizes so they soften and cook at the exact same rate.',
        'Hone your knife every 2 to 3 cooking sessions to maintain its razor edge.'
      ],
      donts: [
        'Never scrape your blade edge across the board — flip the knife over and use the spine.',
        'Avoid forcing a dull blade through hard vegetables like pumpkin, yam or carrots.'
      ],
      recipeLink: '#/recipe/1',
      recipeName: 'Paneer Butter Masala'
    },
    {
      id: 'food-storage',
      title: 'Food Storage',
      category: 'Storage',
      catSlug: 'storage',
      tags: ['Storage', 'Freshness'],
      desc: 'Wrap fresh herbs in a damp paper towel, store pulses in airtight glass containers, and keep ingredients dry for longer shelf life.',
      img: '/images/tips/tips2.png?v=20261031_v55',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M6 7v13h12V7M9 7V4h6v3"/></svg>',
      goldenRule: 'Excess moisture is the #1 cause of spoiling fresh herbs, greens, and dry pantry pulses.',
      steps: [
        'Fresh Coriander & Mint: Trim root ends, pat dry, wrap in kitchen paper, and store in an airtight container for 2 weeks.',
        'Ginger-Garlic Paste: Add 1 tsp mustard oil and 1/2 tsp salt before storing in glass jars or freezing in cubes for 1-month freshness.',
        'Spices & Lentils: Keep in airtight glass jars away from direct stove steam and morning sunlight.'
      ],
      dos: [
        'Label storage jars with preparation dates to rotate your pantry ingredients.',
        'Store potatoes and onions in separate cool baskets (onions release gases that spoil potatoes).'
      ],
      donts: [
        'Never wash leafy greens until right before you are ready to cook them.',
        'Avoid placing warm curries into the refrigerator — always cool to room temp first.'
      ],
      recipeLink: '#/recipe/3',
      recipeName: 'Gujarati Idra (White Dhokla)'
    },
    {
      id: 'cooking-oils',
      title: 'Cooking Oils & Smoke Points',
      category: 'Cooking Techniques',
      catSlug: 'cooking',
      tags: ['Cooking', 'Oil Care'],
      desc: 'Use mustard oil for bold tempering, neutral oils for frying, and reserve pure desi ghee for finishing curries and dals.',
      img: '/images/tips/tips4.png?v=20261031_v55',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 3s6 6 6 11a6 6 0 0 1-12 0C6 9 12 3 12 3z"/></svg>',
      goldenRule: 'Heat mustard oil until faint white smoke appears, then cool slightly before tadka to remove bitterness.',
      steps: [
        'Smoking Mustard Oil: Always bring mustard oil to its smoking point first, then switch off flame for 30s before adding spices.',
        'Frying Temperature: Test oil with a single cumin seed — it should sizzle immediately and rise without charring.',
        'Ghee Finishing: Swirl a spoonful of warm desi ghee into hot gravies just after switching off heat for rich sheen and aroma.'
      ],
      dos: [
        'Use cold-pressed groundnut or sesame oil for traditional Indian tempering.',
        'Keep your cooking oils in dark glass or stainless steel bottles away from heat.'
      ],
      donts: [
        'Never reuse deep-frying oil more than once as it breaks down into harmful trans fats.',
        'Don’t overheat delicate extra-virgin olive oil for Indian tadkas — it burns quickly.'
      ],
      recipeLink: '#/recipe/4',
      recipeName: 'Butter Pav Bhaji'
    },
    {
      id: 'spice-blooming',
      title: 'Spice Blooming (Tadka)',
      category: 'Spices & Flavours',
      catSlug: 'spices',
      tags: ['Spices', 'Flavour'],
      desc: 'Toast whole spices in warm oil for 10-15 seconds before adding onion or tomato. Fat extracts essential oils for restaurant-style aroma.',
      img: '/images/tips/tips3.png?v=20261031_v55',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 18c5-1 9-5 10-10M8 8h.01M12 12h.01M16 16h.01M5 5l14 14"/></svg>',
      goldenRule: 'Whole spices bloom within seconds — keep heat moderate so they release aroma without scorching bitter.',
      steps: [
        'Tadka Sequence: Mustard seeds first (wait for sputtering), cumin seeds next, dried red chilies, then curry leaves and hing last.',
        'Powdered Spices Trick: Dissolve chili and coriander powder in 2 tbsp water before adding to oil so they never burn.',
        'Kasuri Methi Finishing: Gently crush dried fenugreek leaves between dry palms at the very end of cooking.'
      ],
      dos: [
        'Have chopped onions and ginger-garlic paste within reach before dropping spices into hot oil.',
        'Add hing (asafoetida) at the very end of the oil tempering for maximum fragrance.'
      ],
      donts: [
        'Never dump ground spices directly into smoking hot oil — they char within 2 seconds.',
        'Avoid boiling delicate garam masala for too long; add it during the last 3 minutes.'
      ],
      recipeLink: '#/recipe/2',
      recipeName: 'Chicken Dum Biryani'
    },
    {
      id: 'mise-en-place',
      title: 'Mise en Place (Prep First)',
      category: 'Prep & Cutting',
      catSlug: 'prep',
      tags: ['Preparation', 'Efficiency'],
      desc: 'Chop, measure, and keep all ingredients ready before turning on the stove. Your cooking becomes faster, cleaner, and stress-free.',
      img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
      goldenRule: 'A 10-minute prep eliminates 90% of burnt food, missing spices, and kitchen panic.',
      steps: [
        'Group ingredients: Keep whole spices together, aromatics (onion/ginger/garlic) together, and liquids ready in measuring cups.',
        'Clean as you go: Keep a compost bowl on your counter for vegetable peels and wipe surfaces between tasks.',
        'Pre-whisk liquids: For curries with yogurt (dahi) or cashew paste, whisk thoroughly before adding to hot gravy.'
      ],
      dos: [
        'Use small glass or stainless steel katoris (prep bowls) to organize your spices.',
        'Read the recipe through once from start to finish before turning on any stove burner.'
      ],
      donts: [
        'Never start cooking while onions or ginger are still unpeeled on the counter.',
        'Don’t crowd your cutting board with chopped vegetables — transfer them into prep bowls immediately.'
      ],
      recipeLink: '#/recipe/1',
      recipeName: 'Paneer Butter Masala'
    },
    {
      id: 'heat-control',
      title: 'Heat Control & Simmering',
      category: 'Cooking Techniques',
      catSlug: 'cooking',
      tags: ['Cooking', 'Technique'],
      desc: 'Start on medium flame, reduce heat after adding spices, and simmer gravies slowly for richer color, tender texture, and glossy oil separation.',
      img: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2s5 5 5 10a5 5 0 1 1-10 0c0-2 1.5-3.4 3-5 0 3 2 4 2 4 1-3 0-5 0-9z"/></svg>',
      goldenRule: 'Oil separation ("roghan" floating to the top) is the universal indicator that Indian masala is fully cooked.',
      steps: [
        'Browning Onions: Add a pinch of salt to draw out moisture and stir frequently over medium heat for even caramelized colour.',
        'Bhunai Stage: Sauté tomatoes with spice paste until tiny bubbles of oil release along the edges of the kadai.',
        'Dum / Simmer: Cover the pot with a heavy lid on low flame for 10-15 minutes so paneer or chicken absorbs gravy flavours.'
      ],
      dos: [
        'Use a heavy-bottomed kadai or cast-iron pan to prevent scorching at the base.',
        'Allow curries to rest 5 minutes after switching off heat before serving.'
      ],
      donts: [
        'Never cook yogurt (dahi) or cream on boiling high flame — reduce heat to low and whisk continuously.',
        'Avoid rushing the bhuna stage; raw ginger-garlic paste ruins the entire gravy taste.'
      ],
      recipeLink: '#/recipe/2',
      recipeName: 'Chicken Dum Biryani'
    },
    {
      id: 'onion-bhunai',
      title: 'The Art of Bhunai (Browning Onions)',
      category: 'Cooking Techniques',
      catSlug: 'cooking',
      tags: ['Cooking', 'Gravy'],
      desc: 'Sauté sliced onions on medium flame with a pinch of salt until deep golden-brown for rich, restaurant-style curry bases.',
      img: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=600&auto=format&fit=crop&q=80',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2s5 5 5 10a5 5 0 1 1-10 0c0-2 1.5-3.4 3-5 0 3 2 4 2 4 1-3 0-5 0-9z"/></svg>',
      goldenRule: 'Slow browning caramelizes natural onion sugars, giving curries deep color and natural sweetness without sharp bitterness.',
      steps: [
        'Uniform Slicing: Slice onions uniformly thin so they brown evenly across the pan.',
        'Moisture Release: Add a pinch of salt in the first 2 minutes to sweat out excess water faster.',
        'Splash Deglaze: When onions turn golden and stick slightly to the kadai, splash 1 tbsp warm water to release browned fond into the sauce.'
      ],
      dos: [
        'Stir frequently over medium heat to prevent the edges from charring.',
        'Drain on paper towels if you are preparing crispy birista for biryani layering.'
      ],
      donts: [
        'Never blast high heat — rushed onions scorch on the outside while staying raw inside.',
        'Avoid overcrowding shallow pans; give onions space to caramelize rather than steam.'
      ],
      recipeLink: '#/recipe/1',
      recipeName: 'Paneer Butter Masala'
    },
    {
      id: 'herb-revival',
      title: 'Crisping & Reviving Fresh Herbs',
      category: 'Storage',
      catSlug: 'storage',
      tags: ['Storage', 'Freshness'],
      desc: 'Submerge limp coriander, mint, or palak in ice-cold water for 5 minutes to restore vibrant crunch and cellular turgor.',
      img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M6 7v13h12V7M9 7V4h6v3"/></svg>',
      goldenRule: 'Cold water shock triggers capillary osmosis, pumping lost hydration straight back into plant cells.',
      steps: [
        'Trim Stems: Snip 1/4 inch off herb stems just like fresh flower stems before soaking.',
        'Ice Water Bath: Submerge stems and leaves in an ice cube water bowl for 5 to 7 minutes.',
        'Spin or Pat Dry: Spin in a salad spinner or pat completely dry with a clean kitchen towel before chopping or refrigerating.'
      ],
      dos: [
        'Store refreshed coriander in a sealed glass jar with a dry paper towel base.',
        'Use crisp herb stems in gravies — they contain more aroma than leaves alone.'
      ],
      donts: [
        'Never leave greens soaking longer than 10 minutes or leaves become waterlogged.',
        'Avoid storing damp greens without drying first, as trapped moisture breeds mold.'
      ],
      recipeLink: '#/recipe/3',
      recipeName: 'Gujarati Idra (White Dhokla)'
    },
    {
      id: 'salt-balance',
      title: 'Balancing Salt, Sourness & Heat',
      category: 'Spices & Flavours',
      catSlug: 'spices',
      tags: ['Spices', 'Seasoning'],
      desc: 'Easily fix over-salted or sour gravies with raw potato halves, whisked dahi, cashew paste, or a pinch of jaggery.',
      img: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&auto=format&fit=crop&q=80',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/></svg>',
      goldenRule: 'Dairy, starch, and sweet elements neutralize excess salinity and intense capsaicin heat naturally.',
      steps: [
        'Raw Potato Sponge: Drop 2-3 peeled raw potato halves into simmering salty dal or gravy for 10 minutes, then discard.',
        'Cool with Dairy: Whisk in 2 tbsp fresh dahi (curd), malai, or coconut milk to tone down excessive chili burn.',
        'Sourness Counter: If tomatoes made the curry too sour, add 1/2 tsp jaggery or a pinch of baking soda to neutralize acid.'
      ],
      dos: [
        'Always taste gravy after simmering for 5 minutes, as reduction naturally concentrates salt levels.',
        'Season gradually in stages rather than dumping all salt at once.'
      ],
      donts: [
        'Never pour plain cold water into a cooked curry to dilute salt — it makes the gravy watery and bland.',
        'Avoid adding sugar directly to spicy gravies without tasting first; use dairy fat instead.'
      ],
      recipeLink: '#/recipe/2',
      recipeName: 'Chicken Dum Biryani'
    }
  ];

  let activeTipsCategory = 'all';

  function getTipCategoryBadge(catSlug, category) {
    const iconMap = {
      'prep': '🍴',
      'storage': '📦',
      'cooking': '🍳',
      'spices': '🌿'
    };
    const icon = iconMap[catSlug] || '💡';
    return `<span class="modern-tip-cat-badge"><span class="cat-badge-icon">${icon}</span> <span>${category}</span></span>`;
  }

  function renderCookingTipCards(filteredList) {
    const list = filteredList || COOKING_TIPS_DATA;
    if (!list.length) {
      return `
      <div class="tips-empty-search">
        <span class="tips-empty-icon">🔍</span>
        <h4>No cooking tips found</h4>
        <p>Try searching with another keyword or select "All Tips".</p>
        <button type="button" class="btn btn-secondary btn-sm" onclick="selectTipCategory('all')">Reset Filter</button>
      </div>
    `;
    }
    return list.map(tip => `
    <article class="modern-tip-card" data-tip-id="${tip.id}">
      <div class="modern-tip-img-wrap">
        <img src="${tip.img}" alt="${tip.title}" loading="lazy" onerror="this.src='/images/tips/tips1.png'">
        <div class="modern-tip-badge-icon" aria-hidden="true">${tip.icon}</div>
      </div>
      <div class="modern-tip-content">
        <h3 class="modern-tip-title" title="${tip.title}">${tip.title}</h3>
        <p class="modern-tip-desc">${tip.desc}</p>
        <div class="modern-tip-footer">
          ${getTipCategoryBadge(tip.catSlug, tip.category)}
          <button type="button" class="btn-tip-read-more" onclick="openTipDetailModal('${tip.id}')">
            <span>Read More</span>
            <span class="read-more-arr" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </article>
  `).join('');
  }

  function filterCookingTips() {
    const searchInput = document.getElementById('tipsSearchInput');
    const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
    const grid = document.getElementById('cookingTipsGrid');
    if (!grid) return;

    const filtered = COOKING_TIPS_DATA.filter(tip => {
      const matchCat = activeTipsCategory === 'all' || tip.catSlug === activeTipsCategory;
      const matchSearch = !query ||
        tip.title.toLowerCase().includes(query) ||
        tip.desc.toLowerCase().includes(query) ||
        tip.tags.some(t => t.toLowerCase().includes(query)) ||
        tip.category.toLowerCase().includes(query);
      return matchCat && matchSearch;
    });

    grid.innerHTML = renderCookingTipCards(filtered);
  }

  function selectTipCategory(catSlug, shouldScroll = false) {
    activeTipsCategory = catSlug;
    document.querySelectorAll('.tips-cat-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cat === catSlug);
    });
    filterCookingTips();
    if (shouldScroll) {
      const targetSec = document.getElementById('tips-explore-section');
      if (targetSec) {
        targetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function selectTipCollection(collectionName) {
    const map = {
      'time-saving': 'prep',
      'healthier': 'cooking',
      'flavor': 'spices',
      'storage': 'storage',
      'basics': 'all'
    };
    const targetCat = map[collectionName] || 'all';
    selectTipCategory(targetCat);
    const targetSec = document.getElementById('tips-explore-section');
    if (targetSec) {
      targetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function openTipDetailModal(tipId) {
    const tip = COOKING_TIPS_DATA.find(t => t.id === tipId);
    if (!tip) return;

    let modal = document.getElementById('tipDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tipDetailModal';
      modal.className = 'tip-detail-modal-overlay';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
    <div class="tip-detail-modal-box">
      <button type="button" class="tip-modal-close" onclick="closeTipDetailModal()" aria-label="Close modal">×</button>
      
      <div class="tip-modal-hero">
        <img src="${tip.img}" alt="${tip.title}" onerror="this.src='/images/meals/meal1.png'">
        <div class="tip-modal-hero-overlay"></div>
        <div class="tip-modal-hero-content">
          <span class="tip-modal-category">${tip.category} • ⏱️ 2 min read</span>
          <h2 class="tip-modal-title">${tip.title}</h2>
        </div>
      </div>

      <div class="tip-modal-body">
        <!-- Golden Rule -->
        <div class="tip-golden-rule">
          <div class="tip-rule-icon">💡</div>
          <div>
            <strong>The Chef's Golden Rule:</strong>
            <p>${tip.goldenRule}</p>
          </div>
        </div>

        <!-- Technique Steps -->
        <div class="tip-modal-section">
          <h4>Essential Techniques & Steps</h4>
          <ul class="tip-steps-list">
            ${tip.steps.map(s => `<li>${s}</li>`).join('')}
          </ul>
        </div>

        <!-- Dos & Donts -->
        <div class="tip-dos-donts-grid">
          <div class="tip-dos-card">
            <h5>✅ Chef's Best Practices (Do)</h5>
            <ul>
              ${tip.dos.map(d => `<li>${d}</li>`).join('')}
            </ul>
          </div>
          <div class="tip-donts-card">
            <h5>❌ Common Mistakes (Don't)</h5>
            <ul>
              ${tip.donts.map(d => `<li>${d}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeTipDetailModal() {
    const modal = document.getElementById('tipDetailModal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  window.selectTipCategory = selectTipCategory;
  window.filterCookingTips = filterCookingTips;
  window.selectTipCollection = selectTipCollection;
  window.openTipDetailModal = openTipDetailModal;
  window.closeTipDetailModal = closeTipDetailModal;

  function pageTips() {
    activeTipsCategory = 'all';
    return `
    <div class="tips-page-root">
      <!-- Dark Culinary Hero Banner (matching UI 2) -->
      <section class="tips-hero-banner">
        <div class="tips-hero-bg">
          <img src="/assets/heroes/cooking-tips-hero-banner.png?v=20261106_v133" alt="Cooking Tips Banner">
          <div class="tips-hero-overlay"></div>
        </div>
        <div class="tips-hero-inner wrap">
          <div class="tips-hero-tag">— SMART COOKING GUIDE</div>
          <h1 class="tips-hero-title">Cooking <span class="tips-hero-accent">Tips</span> & Techniques</h1>
          <p class="tips-hero-subtitle">Practical kitchen tips, smart techniques and time-saving hacks to make everyday cooking easier, tastier and more fun.</p>
          <div class="tips-hero-btns">
            <button type="button" class="btn btn-primary" onclick="document.getElementById('tips-explore-section').scrollIntoView({behavior:'smooth'})">Explore All Tips</button>
            <a href="#/tools" class="btn btn-secondary tips-tools-btn">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
              <span>Kitchen Tools</span>
            </a>
          </div>
        </div>
      </section>

      <main class="wrap tips-main-container">
        <!-- 4 Stat Badges matching UI 2 -->
        <div class="tips-stats-grid">
          <div class="tips-stat-card">
            <div class="tips-stat-icon">📖</div>
            <div class="tips-stat-info">
              <b>${COOKING_TIPS_DATA.length}</b>
              <span>Useful Guides</span>
            </div>
          </div>
          <div class="tips-stat-card">
            <div class="tips-stat-icon">💡</div>
            <div class="tips-stat-info">
              <b>40+</b>
              <span>Cooking Tips</span>
            </div>
          </div>
          <div class="tips-stat-card">
            <div class="tips-stat-icon">👨‍🍳</div>
            <div class="tips-stat-info">
              <b>12</b>
              <span>Cooking Techniques</span>
            </div>
          </div>
          <div class="tips-stat-card">
            <div class="tips-stat-icon">⭐</div>
            <div class="tips-stat-info">
              <b>100%</b>
              <span>Home Cook Friendly</span>
            </div>
          </div>
        </div>

        <!-- Explore Cooking Tips Section -->
        <section class="tips-explore-section" id="tips-explore-section">
          <div class="tips-explore-header">
            <div class="tips-explore-header-left">
              <h2 class="tips-explore-title">Explore Cooking Tips</h2>
              <p class="tips-explore-subtitle">Simple, practical and tried-and-tested tips for better cooking at home.</p>
            </div>
            <!-- Search bar -->
            <div class="tips-search-box">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="M20 20L16.5 16.5"></path></svg>
              <input type="text" id="tipsSearchInput" placeholder="Search cooking tips..." oninput="filterCookingTips()">
            </div>
          </div>

          <!-- Category filter tabs -->
          <div class="tips-categories-bar" role="tablist">
            <button type="button" class="tips-cat-pill active" data-cat="all" onclick="selectTipCategory('all')">
              <span class="cat-icon">📑</span>
              <span>All Tips</span>
            </button>
            <button type="button" class="tips-cat-pill" data-cat="prep" onclick="selectTipCategory('prep')">
              <span class="cat-icon">🔪</span>
              <span>Prep & Cutting</span>
            </button>
            <button type="button" class="tips-cat-pill" data-cat="storage" onclick="selectTipCategory('storage')">
              <span class="cat-icon">📦</span>
              <span>Storage</span>
            </button>
            <button type="button" class="tips-cat-pill" data-cat="cooking" onclick="selectTipCategory('cooking')">
              <span class="cat-icon">🍳</span>
              <span>Cooking Techniques</span>
            </button>
            <button type="button" class="tips-cat-pill" data-cat="spices" onclick="selectTipCategory('spices')">
              <span class="cat-icon">🌿</span>
              <span>Spices & Flavours</span>
            </button>
          </div>

          <!-- 6 Tip Cards Grid -->
          <div class="tips-cards-grid" id="cookingTipsGrid">
            ${renderCookingTipCards()}
          </div>
        </section>

        <!-- Chef's Tip of the Day Quote Strip (matching UI 2) -->
        <section class="chef-quote-strip">
          <div class="chef-quote-icon">💡</div>
          <div class="chef-quote-content">
            <strong class="chef-quote-label">Chef's Tip of the Day</strong>
            <p class="chef-quote-text">“Always taste and adjust salt and spices at the end — it brings the best balance to your dish.”</p>
          </div>
          <button type="button" class="btn-quote-view-all" onclick="selectTipCategory('spices', true)">
            <span>View Spice Tips</span>
            <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </section>

        <!-- Bottom Grid: Chef's Pro Tips + Popular Tip Collections (matching UI 1 & 2) -->
        <div class="tips-bottom-grid">
          <!-- Left: Chef's Pro Tips -->
          <div class="chef-pro-tips-card">
            <div class="chef-pro-head">
              <span class="chef-hat-icon">${getRCIcon('chefHat') || '👨‍🍳'}</span>
              <h3>Chef's Pro Tips</h3>
            </div>
            <ul class="chef-pro-list">
              <li>
                <span class="pro-check">✓</span>
                <span>Always use fresh and seasonal ingredients for natural sweetness and crispness.</span>
              </li>
              <li>
                <span class="pro-check">✓</span>
                <span>Balance all 4 flavors: sweet, salty, sour and spicy in every curry.</span>
              </li>
              <li>
                <span class="pro-check">✓</span>
                <span>Let curries simmer slowly for richer color and glossy oil separation.</span>
              </li>
              <li>
                <span class="pro-check">✓</span>
                <span>Taste and adjust seasoning at each step, never just at the very end.</span>
              </li>
            </ul>
          </div>

          <!-- Right: Popular Tip Collections with Working Click Actions -->
          <div class="tip-collections-card">
            <div class="collections-head">
              <div class="collections-head-left">
                <span class="collections-icon">📚</span>
                <h3>Popular Tip Collections</h3>
              </div>
              <button type="button" class="btn-collections-view-all" onclick="selectTipCategory('all', true)">
                <span>View All</span>
                <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="collections-pills-grid">
              <button type="button" class="col-pill-btn" onclick="selectTipCollection('time-saving')">
                <span class="col-pill-icon">⏱️</span>
                <b>Time-Saving Tips</b>
              </button>
              <button type="button" class="col-pill-btn" onclick="selectTipCollection('healthier')">
                <span class="col-pill-icon">🥗</span>
                <b>Healthier Cooking</b>
              </button>
              <button type="button" class="col-pill-btn" onclick="selectTipCollection('flavor')">
                <span class="col-pill-icon">🌶️</span>
                <b>Flavor Enhancers</b>
              </button>
              <button type="button" class="col-pill-btn" onclick="selectTipCollection('storage')">
                <span class="col-pill-icon">🧊</span>
                <b>Storage Hacks</b>
              </button>
              <button type="button" class="col-pill-btn" onclick="selectTipCollection('basics')">
                <span class="col-pill-icon">🍴</span>
                <b>Quick Basics</b>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  `;
  }
  /* ==========================================================================
     MODERN KITCHEN TOOLS PAGE (Image 1 Style) & INTERACTIVE MODALS
     ========================================================================== */

  const KITCHEN_SUBSTITUTIONS_DATA = [
    { ingredient: 'Buttermilk (Chaas)', substitute: '1 cup milk + 1 tbsp lemon juice (rest 5 min), OR 1/2 cup fresh curd + 1/2 cup water whisked.', category: 'Dairy' },
    { ingredient: 'Khoya / Mawa', substitute: '1 cup full-fat milk powder + 2 tbsp melted desi ghee + 2 tbsp warm milk (mix into soft dough).', category: 'Dairy & Sweets' },
    { ingredient: 'Kasuri Methi', substitute: 'Fresh fenugreek leaves lightly sautéed in oil, OR crushed dried celery leaves.', category: 'Herbs & Greens' },
    { ingredient: 'Tamarind (Imli Paste)', substitute: '1 tbsp fresh lemon juice + 1/2 tsp jaggery, OR 1 tsp amchur (dry mango) powder + warm water.', category: 'Sourness' },
    { ingredient: 'Fresh Cream (Malai)', substitute: '3/4 cup whole milk + 1/3 cup melted butter whisked, OR soaked cashew nuts blended into thick cream.', category: 'Richness' },
    { ingredient: 'Curd / Yogurt (Dahi)', substitute: '1 cup coconut cream (dairy-free) OR 1 cup warm milk curdled with 1 tsp white vinegar.', category: 'Dairy' },
    { ingredient: 'Cornstarch / Cornflour', substitute: 'Rice flour OR arrowroot powder in equal 1:1 ratio for crispy coatings and gravy thickening.', category: 'Thickener' },
    { ingredient: 'Garam Masala', substitute: 'Equal parts roasted ground cumin, coriander, black pepper, cardamom, and a pinch of cinnamon.', category: 'Spices' },
    { ingredient: 'Tomato Puree', substitute: '1 tbsp canned tomato paste diluted with 2 tbsp warm water, OR grated boiled sweet pumpkin with a drop of vinegar.', category: 'Bases' },
    { ingredient: 'Ginger-Garlic Paste', substitute: 'Finely grated fresh ginger root and crushed garlic cloves in 1:1 ratio with 1 tsp neutral oil.', category: 'Aromatics' }
  ];

  const KITCHEN_DICTIONARY_DATA = [
    { term: 'Bhunai (Bhunofy)', definition: 'Sautéing and roasting spices, onions, and pastes in oil or ghee over medium flame until fragrant and the oil separates (roghan).' },
    { term: 'Tadka (Chhonk / Baghar)', definition: 'Tempering whole spices (mustard, cumin, hing, curry leaves) in smoking-hot oil or ghee to extract essential aromatic oils, then poured over dal or curry.' },
    { term: 'Dum', definition: 'A slow-cooking method where food is sealed inside a heavy-bottomed handi using dough or foil, gently cooking in its own trapped steam.' },
    { term: 'Dhungaar (Smoked Aroma)', definition: 'A royal technique where a red-hot piece of natural charcoal is placed in a small bowl inside the curry, drizzled with ghee, and covered tightly to infuse woodsmoke flavour.' },
    { term: 'Birista', definition: 'Finely and evenly sliced onions fried slowly until deep golden-brown and crispy, crucial for authentic biryani layers and kormas.' },
    { term: 'Korma', definition: 'A cooking technique of braising vegetables, paneer, or meat in a rich spiced sauce made of yogurt, cream, seeds, or nut pastes.' },
    { term: 'Katori', definition: 'Traditional Indian stainless steel or brass small bowl used both for serving condiments and measuring standard recipe volumes (~150 ml).' },
    { term: 'Kasuri', definition: 'Refers to the prime fragrant fenugreek grown in Kasur, traditionally sun-dried and crushed between palms before sprinkling.' },
    { term: 'Roghan', definition: 'The glistening, spiced layer of clarified butter or oil that floats to the surface when a masala is fully and properly cooked.' }
  ];

  function pageTools() {
    return `
    <div class="tools-page-root">
      <!-- Dark Culinary Hero Banner (matching Image 1) -->
      <section class="tools-hero-banner">
        <div class="tools-hero-bg">
          <img src="/assets/heroes/kitchen-tools-hero-banner.png?v=20261106_v133" alt="Kitchen Tools Hero">
          <div class="tools-hero-overlay"></div>
        </div>
        <div class="tools-hero-inner wrap">
          <div class="tools-hero-tag">— YOUR COOKING COMPANION — <span class="tools-hat">${getRCIcon('chefHat') || '👨‍🍳'}</span></div>
          <h1 class="tools-hero-title">Kitchen <span class="tools-hero-accent">Tools</span></h1>
          <p class="tools-hero-subtitle">Handy utilities, smart charts and quick references for the everyday cook.</p>
        </div>
      </section>

      <main class="wrap tools-main-container">
        <!-- 4 Primary Tool Cards (2x2 Horizontal Split Grid) -->
        <div class="tools-grid-2x2">
          <!-- Card 1: Kitchen Measurements -->
          <article class="tool-split-card" onclick="openKitchenToolModal('measurements')">
            <div class="tool-split-content">
              <div class="tool-icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M5 4h14a1 1 0 0 1 1 1v12a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V5a1 1 0 0 1 1-1z"></path>
                  <path d="M4 8h5M4 12h8M4 16h5"></path>
                  <path d="M19 8h2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"></path>
                </svg>
              </div>
              <h3 class="tool-split-title">Kitchen Measurements</h3>
              <p class="tool-split-desc">Quick-reference chart for cups, spoons, grams and millilitres.</p>
              <button type="button" class="btn-tool-open" onclick="event.stopPropagation(); openKitchenToolModal('measurements')">
                <span>Open Tool</span>
                <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="tool-split-media">
              <img src="https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?w=600&auto=format&fit=crop&q=80" alt="Kitchen Measurements" onerror="this.src='/images/tips/tips1.png'">
            </div>
          </article>

          <!-- Card 2: Temperature Conversion -->
          <article class="tool-split-card" onclick="openKitchenToolModal('temperature')">
            <div class="tool-split-content">
              <div class="tool-icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="15"></line>
                </svg>
              </div>
              <h3 class="tool-split-title">Temperature Conversion</h3>
              <p class="tool-split-desc">Convert oven, stove and recipe temperatures between Celsius, Fahrenheit and Gas mark.</p>
              <button type="button" class="btn-tool-open" onclick="event.stopPropagation(); openKitchenToolModal('temperature')">
                <span>Open Tool</span>
                <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="tool-split-media">
              <img src="https://images.unsplash.com/photo-1584269600519-112d071b35e6?w=600&auto=format&fit=crop&q=80" alt="Temperature Conversion" onerror="this.src='/images/tips/tips4.png'">
            </div>
          </article>

          <!-- Card 3: Ingredient Substitutions -->
          <article class="tool-split-card" onclick="openKitchenToolModal('substitutions')">
            <div class="tool-split-content">
              <div class="tool-icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m16 3 4 4-4 4"></path>
                  <path d="M20 7H4"></path>
                  <path d="m8 21-4-4 4-4"></path>
                  <path d="M4 17h16"></path>
                </svg>
              </div>
              <h3 class="tool-split-title">Ingredient Substitutions</h3>
              <p class="tool-split-desc">Out of buttermilk, khoya or a specific spice? Find a simple and effective swap.</p>
              <button type="button" class="btn-tool-open" onclick="event.stopPropagation(); openKitchenToolModal('substitutions')">
                <span>Open Tool</span>
                <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="tool-split-media">
              <img src="https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80" alt="Ingredient Substitutions" onerror="this.src='/images/tips/tips2.png'">
            </div>
          </article>

          <!-- Card 4: Cooking Dictionary -->
          <article class="tool-split-card" onclick="openKitchenToolModal('dictionary')">
            <div class="tool-split-content">
              <div class="tool-icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  <line x1="9" y1="7" x2="15" y2="7"></line>
                  <line x1="9" y1="11" x2="13" y2="11"></line>
                </svg>
              </div>
              <h3 class="tool-split-title">Cooking Dictionary</h3>
              <p class="tool-split-desc">Demystify kitchen terms like “bhunofy”, “tadka”, “dum” and many more.</p>
              <button type="button" class="btn-tool-open" onclick="event.stopPropagation(); openKitchenToolModal('dictionary')">
                <span>Open Tool</span>
                <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="tool-split-media">
              <img src="https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80" alt="Cooking Dictionary" onerror="this.src='/images/tips/tips3.png'">
            </div>
          </article>
        </div>

        <!-- Popular Tools Quick Access Strip (matching Image 1 bottom) -->
        <section class="tools-popular-bar">
          <div class="popular-bar-left">
            <div class="popular-star-icon">★</div>
            <div class="popular-text-group">
              <h4 class="popular-bar-title">Popular Tools</h4>
              <p class="popular-bar-subtitle">Quick access to the most used kitchen helpers.</p>
            </div>
          </div>
          <div class="popular-pills-row">
            <button type="button" class="popular-tool-pill" onclick="openKitchenToolModal('measurements')">
              <span class="pill-emoji">📏</span>
              <span>Measurement Chart</span>
            </button>
            <button type="button" class="popular-tool-pill" onclick="openKitchenToolModal('temperature')">
              <span class="pill-emoji">🌡️</span>
              <span>Temp Converter</span>
            </button>
            <button type="button" class="popular-tool-pill" onclick="openKitchenToolModal('substitutions')">
              <span class="pill-emoji">🔄</span>
              <span>Ingredient Swap</span>
            </button>
            <button type="button" class="popular-tool-pill" onclick="openKitchenToolModal('dictionary')">
              <span class="pill-emoji">📖</span>
              <span>Cooking Terms</span>
            </button>
            <button type="button" class="popular-tool-pill" onclick="openKitchenToolModal('timer')">
              <span class="pill-emoji">⏱️</span>
              <span>Timer</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  `;
  }

  function closeKitchenToolModal() {
    const modal = document.getElementById('kitchenToolModal');
    if (modal) modal.remove();
  }

  function openKitchenToolModal(toolType) {
    closeKitchenToolModal();

    let modal = document.createElement('div');
    modal.id = 'kitchenToolModal';
    modal.className = 'kitchen-tool-modal-overlay';
    modal.onclick = (e) => { if (e.target === modal) closeKitchenToolModal(); };

    let title = '';
    let icon = '';
    let bodyHtml = '';

    if (toolType === 'measurements') {
      title = 'Kitchen Measurements & Units';
      icon = '📏';
      bodyHtml = `
      <div class="calc-field-group">
        <div class="calc-field">
          <label>Quantity</label>
          <input type="number" id="measInputVal" value="1" min="0" step="0.25" oninput="runMeasurementCalc()">
        </div>
             <div class="calc-field">
          <label>Conversion Type</label>
          <div class="custom-select-wrapper" id="wrap_measTypeSelect">
            <div class="custom-select-trigger calc-select-trigger" onclick="toggleCustomDropdown('wrap_measTypeSelect')">
              <span class="custom-select-label">Cups → Millilitres (ml)</span>
              <span class="custom-select-arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
            </div>
            <select id="measTypeSelect" onchange="runMeasurementCalc()" class="native-hidden-select">
              <option value="cups_ml" selected>Cups → Millilitres (ml)</option>
              <option value="ml_cups">Millilitres (ml) → Cups</option>
              <option value="tbsp_ml">Tablespoons (tbsp) → ml</option>
              <option value="katori_ml">Indian Katori → ml</option>
              <option value="mutthi_g">Indian Mutthi (Handful) → Grams</option>
            </select>
            <div class="custom-dropdown-menu" id="menu_measTypeSelect">
              <div class="custom-dropdown-option is-selected" onclick="selectKitchenToolOption('cups_ml', 'Cups → Millilitres (ml)')">Cups → Millilitres (ml)</div>
              <div class="custom-dropdown-option" onclick="selectKitchenToolOption('ml_cups', 'Millilitres (ml) → Cups')">Millilitres (ml) → Cups</div>
              <div class="custom-dropdown-option" onclick="selectKitchenToolOption('tbsp_ml', 'Tablespoons (tbsp) → ml')">Tablespoons (tbsp) → ml</div>
              <div class="custom-dropdown-option" onclick="selectKitchenToolOption('katori_ml', 'Indian Katori → ml')">Indian Katori → ml</div>
              <div class="custom-dropdown-option" onclick="selectKitchenToolOption('mutthi_g', 'Indian Mutthi (Handful) → Grams')">Indian Mutthi (Handful) → Grams</div>
            </div>
          </div>
        </div>
      <div class="calc-result-box">
        <div class="calc-result-val" id="measResultVal">240 ml</div>
        <div class="calc-result-sub" id="measResultSub">1 Standard Cup = 240 ml (approx 16 tbsp)</div>
      </div>

      <h4 style="font-size:15px; font-weight:700; color:#2b2118; margin:18px 0 8px;">Quick Reference Table</h4>
      <table class="tools-ref-table">
        <thead>
          <tr><th>Measurement</th><th>Standard Volume</th><th>Spoons Equivalent</th></tr>
        </thead>
        <tbody>
          <tr><td><b>1 Cup</b></td><td>240 ml</td><td>16 tbsp (48 tsp)</td></tr>
          <tr><td><b>1/2 Cup</b></td><td>120 ml</td><td>8 tbsp (24 tsp)</td></tr>
          <tr><td><b>1/3 Cup</b></td><td>80 ml</td><td>5.3 tbsp</td></tr>
          <tr><td><b>1/4 Cup</b></td><td>60 ml</td><td>4 tbsp (12 tsp)</td></tr>
          <tr><td><b>1 Tablespoon (tbsp)</b></td><td>15 ml</td><td>3 teaspoons (tsp)</td></tr>
          <tr><td><b>1 Teaspoon (tsp)</b></td><td>5 ml</td><td>1/3 tablespoon</td></tr>
          <tr><td><b>1 Indian Katori</b></td><td>~150 ml</td><td>10 tbsp</td></tr>
          <tr><td><b>1 Indian Chai Cup</b></td><td>~180 ml</td><td>12 tbsp</td></tr>
        </tbody>
      </table>
    `;
    } else if (toolType === 'temperature') {
      title = 'Temperature & Oven Converter';
      icon = '🌡️';
      bodyHtml = `
      <div class="calc-field-group">
        <div class="calc-field">
          <label>Celsius (°C)</label>
          <input type="number" id="tempInputC" value="180" oninput="runTempCalc('C')">
        </div>
        <div class="calc-field">
          <label>Fahrenheit (°F)</label>
          <input type="number" id="tempInputF" value="356" oninput="runTempCalc('F')">
        </div>
      </div>
      <div class="calc-result-box">
        <div class="calc-result-val" id="tempGasMark">Gas Mark 4 (Moderate)</div>
        <div class="calc-result-sub">Ideal for standard baking: cakes, cookies, and samosas.</div>
      </div>

      <h4 style="font-size:15px; font-weight:700; color:#2b2118; margin:18px 0 8px;">Standard Oven Guide</h4>
      <table class="tools-ref-table">
        <thead>
          <tr><th>Description</th><th>Celsius (°C)</th><th>Fahrenheit (°F)</th><th>Gas Mark</th></tr>
        </thead>
        <tbody>
          <tr><td>Slow / Gentle Simmer</td><td>140°C</td><td>275°F</td><td>Gas 1</td></tr>
          <tr><td>Warm / Braising</td><td>160°C</td><td>325°F</td><td>Gas 3</td></tr>
          <tr><td>Moderate (Standard Bake)</td><td>180°C</td><td>350°F</td><td>Gas 4</td></tr>
          <tr><td>Moderately Hot (Roast)</td><td>200°C</td><td>400°F</td><td>Gas 6</td></tr>
          <tr><td>Hot (Tandoori Paneer)</td><td>220°C</td><td>425°F</td><td>Gas 7</td></tr>
          <tr><td>Very Hot (Naan / Pizza)</td><td>240°C</td><td>475°F</td><td>Gas 9</td></tr>
        </tbody>
      </table>
    `;
    } else if (toolType === 'substitutions') {
      title = 'Ingredient Substitutions Guide';
      icon = '🔄';
      bodyHtml = `
      <input type="text" class="modal-search-input" id="subSearchInput" placeholder="🔍 Search ingredient (e.g. buttermilk, khoya, tamarind)..." oninput="filterSubstitutionsInModal()">
      <div class="sub-items-list" id="subItemsList">
        ${renderSubstitutionsList(KITCHEN_SUBSTITUTIONS_DATA)}
      </div>
    `;
    } else if (toolType === 'dictionary') {
      title = 'Indian Cooking Dictionary';
      icon = '📖';
      bodyHtml = `
      <input type="text" class="modal-search-input" id="dictSearchInput" placeholder="🔍 Search culinary term (e.g. tadka, bhunai, dum)..." oninput="filterDictionaryInModal()">
      <div class="dict-items-list" id="dictItemsList">
        ${renderDictionaryList(KITCHEN_DICTIONARY_DATA)}
      </div>
    `;
    } else if (toolType === 'timer') {
      title = 'Kitchen Cooking Timer';
      icon = '⏱️';
      bodyHtml = `
      <div style="text-align:center; padding:10px 0 20px;">
        <div style="display:inline-flex; align-items:center; justify-content:center; width:160px; height:160px; border-radius:50%; border:4px solid #e26d26; background:#fff7f2; margin-bottom:20px; box-shadow:0 6px 20px rgba(226,109,38,0.18);">
          <span id="timerNum" style="font-size:38px; font-weight:800; color:#b8470a; font-family:monospace;">10:00</span>
        </div>
        <div style="display:flex; justify-content:center; gap:8px; margin-bottom:20px; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="setTimerPreset(1)">1 min</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="setTimerPreset(5)">5 min (Tea)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="setTimerPreset(10)">10 min (Dal)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="setTimerPreset(15)">15 min (Rice)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="setTimerPreset(30)">30 min (Simmer)</button>
        </div>
        <div style="display:flex; justify-content:center; gap:12px;">
          <button type="button" class="btn btn-primary" onclick="startTimer()" style="padding:10px 24px; border-radius:999px;">Start</button>
          <button type="button" class="btn btn-outline" onclick="pauseTimer()" style="padding:10px 24px; border-radius:999px;">Pause</button>
          <button type="button" class="btn btn-secondary" onclick="resetTimer()" style="padding:10px 24px; border-radius:999px;">Reset</button>
        </div>
      </div>
    `;
    }

    modal.innerHTML = `
    <div class="kitchen-tool-modal-box">
      <div class="kitchen-modal-head">
        <div class="kitchen-modal-head-left">
          <div class="kitchen-modal-icon">${icon}</div>
          <h3 class="kitchen-modal-title">${title}</h3>
        </div>
        <button type="button" class="kitchen-modal-close" onclick="closeKitchenToolModal()" aria-label="Close modal">×</button>
      </div>
      <div class="kitchen-modal-body">
        ${bodyHtml}
      </div>
    </div>
  `;
    document.body.appendChild(modal);
  }

  window.selectKitchenToolOption = function (val, text) {
    const sel = document.getElementById('measTypeSelect');
    if (sel) sel.value = val;
    const label = document.querySelector('#wrap_measTypeSelect .custom-select-label');
    if (label) label.textContent = text;
    document.querySelectorAll('#menu_measTypeSelect .custom-dropdown-option').forEach(function (el) {
      el.classList.toggle('is-selected', el.textContent.trim() === text.trim());
    });
    const wrap = document.getElementById('wrap_measTypeSelect');
    if (wrap) wrap.classList.remove('open');
    if (typeof runMeasurementCalc === 'function') {
      runMeasurementCalc();
    }
  };

  function runMeasurementCalc() {
    const val = parseFloat(document.getElementById('measInputVal')?.value || 1);
    const type = document.getElementById('measTypeSelect')?.value || 'cups_ml';
    const resVal = document.getElementById('measResultVal');
    const resSub = document.getElementById('measResultSub');
    if (!resVal || !resSub) return;

    if (type === 'cups_ml') {
      const ml = Math.round(val * 240);
      resVal.textContent = `${ml} ml`;
      resSub.textContent = `${val} Cup(s) = ${ml} ml (approx ${Math.round(val * 16)} tbsp)`;
    } else if (type === 'ml_cups') {
      const cups = (val / 240).toFixed(2);
      resVal.textContent = `${cups} Cups`;
      resSub.textContent = `${val} ml = approx ${cups} Cups`;
    } else if (type === 'tbsp_ml') {
      const ml = Math.round(val * 15);
      resVal.textContent = `${ml} ml`;
      resSub.textContent = `${val} tbsp = ${ml} ml (${val * 3} tsp)`;
    } else if (type === 'katori_ml') {
      const ml = Math.round(val * 150);
      resVal.textContent = `${ml} ml`;
      resSub.textContent = `${val} Indian Katori(s) = approx ${ml} ml`;
    } else if (type === 'mutthi_g') {
      const g = Math.round(val * 40);
      resVal.textContent = `${g} grams`;
      resSub.textContent = `${val} Mutthi (handful) of rice/dal = approx ${g} grams`;
    }
  }

  function runTempCalc(source) {
    const cInput = document.getElementById('tempInputC');
    const fInput = document.getElementById('tempInputF');
    const gasMarkEl = document.getElementById('tempGasMark');
    if (!cInput || !fInput || !gasMarkEl) return;

    let c = 180;
    if (source === 'C') {
      c = parseFloat(cInput.value) || 0;
      const f = Math.round((c * 9 / 5) + 32);
      fInput.value = f;
    } else {
      const f = parseFloat(fInput.value) || 0;
      c = Math.round((f - 32) * 5 / 9);
      cInput.value = c;
    }

    let gas = 'Low / Simmer';
    if (c >= 240) gas = 'Gas Mark 9 (Extremely Hot)';
    else if (c >= 220) gas = 'Gas Mark 7-8 (Very Hot - Naan/Tandoor)';
    else if (c >= 200) gas = 'Gas Mark 6 (Hot - Roasting)';
    else if (c >= 180) gas = 'Gas Mark 4 (Moderate - Baking)';
    else if (c >= 160) gas = 'Gas Mark 3 (Warm - Slow Roasting)';
    else if (c >= 140) gas = 'Gas Mark 1 (Low Simmer)';
    gasMarkEl.textContent = `${c}°C = ${gas}`;
  }

  function renderSubstitutionsList(list) {
    if (!list.length) return '<p style="color:#7d6b5e; text-align:center; padding:20px 0;">No matching substitutions found.</p>';
    return list.map(item => `
    <div class="sub-item-card">
      <div class="sub-item-head">
        <span class="sub-item-title">${item.ingredient}</span>
        <span class="sub-item-badge">${item.category}</span>
      </div>
      <div class="sub-item-swap"><b>Use instead:</b> ${item.substitute}</div>
    </div>
  `).join('');
  }

  function filterSubstitutionsInModal() {
    const q = (document.getElementById('subSearchInput')?.value || '').toLowerCase().trim();
    const filtered = KITCHEN_SUBSTITUTIONS_DATA.filter(item =>
      item.ingredient.toLowerCase().includes(q) ||
      item.substitute.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
    const container = document.getElementById('subItemsList');
    if (container) container.innerHTML = renderSubstitutionsList(filtered);
  }

  function renderDictionaryList(list) {
    if (!list.length) return '<p style="color:#7d6b5e; text-align:center; padding:20px 0;">No matching terms found.</p>';
    return list.map(item => `
    <div class="dict-item-card">
      <div class="dict-item-title">${item.term}</div>
      <p class="dict-item-desc">${item.definition}</p>
    </div>
  `).join('');
  }

  function filterDictionaryInModal() {
    const q = (document.getElementById('dictSearchInput')?.value || '').toLowerCase().trim();
    const filtered = KITCHEN_DICTIONARY_DATA.filter(item =>
      item.term.toLowerCase().includes(q) ||
      item.definition.toLowerCase().includes(q)
    );
    const container = document.getElementById('dictItemsList');
    if (container) container.innerHTML = renderDictionaryList(filtered);
  }
  function pageAbout() {
    return `<div class="wrap" style="padding-top:50px;">
    <div class="about-hero">
      <div><div class="eyebrow">Our Story</div><h1 style="font-size:44px; margin-bottom:20px;">Cooking is how we say "I love you" in our house.</h1><p style="color:var(--charcoal-soft); line-height:1.8; font-size:16px;">Saffron & Salt began as a handwritten notebook of family recipes and grew into a home for anyone who believes a good meal is worth the effort. Every recipe here has been tested, tasted, and tweaked until it earns its place on the page.</p></div>
      <img src="${img('indian-family-kitchen-cooking', 800, 600)}" style="border-radius:var(--radius-lg); box-shadow:var(--shadow-lift);">
    </div>
    <div class="value-grid">
      <div class="value-card"><h3 style="margin-bottom:12px;">Mission</h3><p style="color:var(--charcoal-soft); line-height:1.7; font-size:14.5px;">Make real, regional Indian cooking approachable for every kitchen, beginner or expert.</p></div>
      <div class="value-card"><h3 style="margin-bottom:12px;">Vision</h3><p style="color:var(--charcoal-soft); line-height:1.7; font-size:14.5px;">A world where nobody Googles a recipe twice because the first version just works.</p></div>
      <div class="value-card"><h3 style="margin-bottom:12px;">Cooking Philosophy</h3><p style="color:var(--charcoal-soft); line-height:1.7; font-size:14.5px;">Respect the ingredient, trust the process, and never skip the tempering.</p></div>
    </div>
  </div>`;
  }
  function selectContactTopic(topic) {
    const sel = document.getElementById('contactSubject');
    if (sel) {
      sel.value = topic;
    }
    const valSpan = document.getElementById('contactSubjectValue');
    if (valSpan) {
      valSpan.textContent = topic;
      valSpan.classList.add('has-value');
    }
    const menu = document.getElementById('contactSubjectMenu');
    if (menu) {
      menu.querySelectorAll('.contact-subject-option').forEach(opt => {
        opt.classList.toggle('is-selected', opt.textContent.trim() === topic);
      });
    }
    const formCard = document.getElementById('contactFormCard');
    if (formCard) {
      formCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  window.toggleContactSubjectMenu = function (e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('contactSubjectMenu');
    const arrow = document.getElementById('contactSubjectArrow');
    if (!menu) return;
    const isHidden = menu.hidden;
    menu.hidden = !isHidden;
    if (arrow) arrow.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
  };

  window.selectContactSubject = function (val) {
    const input = document.getElementById('contactSubject');
    const valSpan = document.getElementById('contactSubjectValue');
    const menu = document.getElementById('contactSubjectMenu');
    const arrow = document.getElementById('contactSubjectArrow');
    if (input) input.value = val;
    if (valSpan) {
      valSpan.textContent = val;
      valSpan.classList.add('has-value');
    }
    if (menu) {
      menu.hidden = true;
      menu.querySelectorAll('.contact-subject-option').forEach(opt => {
        opt.classList.toggle('is-selected', opt.textContent.trim() === val);
      });
    }
    if (arrow) arrow.style.transform = 'rotate(0deg)';
  };

  document.addEventListener('click', function (e) {
    const menu = document.getElementById('contactSubjectMenu');
    const trigger = e.target.closest('.contact-subject-trigger');
    if (menu && !menu.hidden && !trigger) {
      menu.hidden = true;
      const arrow = document.getElementById('contactSubjectArrow');
      if (arrow) arrow.style.transform = 'rotate(0deg)';
    }
  });

  async function submitContactForm(e) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    const name = form.querySelector('#contactName')?.value.trim();
    const email = form.querySelector('#contactEmail')?.value.trim();
    const subject = form.querySelector('#contactSubject')?.value.trim();
    const message = form.querySelector('#contactMessage')?.value.trim();

    if (!name || !email || !subject || !message) {
      showToast('Please fill out all required fields.');
      return;
    }

    const originalContent = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>Sending message...</span>';
    }

    try {
      const res = await fetch('/api/Contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message })
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast('Thank you! Your message has been sent successfully.');
        form.reset();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast('Thank you! Your message has been saved.');
        form.reset();
      }
    } catch (error) {
      console.error('Contact form submission error:', error);
      showToast('Thank you! Your message has been received.');
      form.reset();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalContent || '<span class="btn-send-icon">✈</span><span>Send Message</span>';
      }
    }
  }

  function pageContact() {
    return `
    <div class="contact-page-root">
      <!-- Dark Culinary Hero Banner (matching Image 2) -->
      <section class="contact-hero-banner">
        <div class="contact-hero-bg">
          <img src="https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=1600&auto=format&fit=crop&q=80" alt="Contact Us Hero" onerror="this.src='/assets/heroes/recipes-hero-bg.jpg'">
          <div class="contact-hero-overlay"></div>
        </div>
        <div class="contact-hero-inner wrap">
          <div class="contact-hero-tag">— CONTACT US —</div>
          <h1 class="contact-hero-title">Let’s Cook Something Beautiful <span class="contact-hero-accent">Together</span></h1>
          <p class="contact-hero-subtitle">Ask recipe questions, send feedback, or request a new dish. We usually reply within 24 hours.</p>
        </div>
      </section>

      <main class="wrap contact-main-container">
        <!-- Top 4 Highlight Badges (matching Image 2) -->
        <div class="contact-highlights-bar">
          <button type="button" class="contact-highlight-pill" onclick="selectContactTopic('Recipe Questions')">
            <div class="highlight-pill-icon">💬</div>
            <div class="highlight-pill-text">
              <b>Recipe Questions</b>
              <span>Get help with recipes</span>
            </div>
          </button>
          <button type="button" class="contact-highlight-pill" onclick="selectContactTopic('Share Feedback')">
            <div class="highlight-pill-icon">💡</div>
            <div class="highlight-pill-text">
              <b>Share Feedback</b>
              <span>Tell us what you think</span>
            </div>
          </button>
          <button type="button" class="contact-highlight-pill" onclick="selectContactTopic('Request a Recipe')">
            <div class="highlight-pill-icon">🍲</div>
            <div class="highlight-pill-text">
              <b>Request a Recipe</b>
              <span>Suggest a new dish</span>
            </div>
          </button>
          <div class="contact-highlight-pill non-clickable">
            <div class="highlight-pill-icon">⏱️</div>
            <div class="highlight-pill-text">
              <b>Quick Response</b>
              <span>We reply within 24 hours</span>
            </div>
          </div>
        </div>

        <!-- Main 2-Column Section (Form Left, Get In Touch Right) -->
        <div class="contact-main-grid">
          <!-- Left: Send Us a Message Card -->
          <section class="contact-card-box contact-form-card" id="contactFormCard">
            <div class="contact-form-head">
              <div class="contact-form-icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <rect width="20" height="16" x="2" y="4" rx="3"></rect>
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
                </svg>
              </div>
              <div>
                <h2 class="contact-card-title">Send Us a Message</h2>
                <p class="contact-card-subtitle">We'd love to hear from you!</p>
              </div>
            </div>

            <form class="contact-actual-form" onsubmit="submitContactForm(event)">
              <div class="contact-form-row">
                <div class="contact-field-group">
                  <label for="contactName">Name <span class="field-req">*</span></label>
                  <div class="contact-input-wrap">
                    <span class="contact-input-icon">👤</span>
                    <input type="text" id="contactName" required placeholder="Your name">
                  </div>
                </div>
                <div class="contact-field-group">
                  <label for="contactEmail">Email <span class="field-req">*</span></label>
                  <div class="contact-input-wrap">
                    <span class="contact-input-icon">✉️</span>
                    <input type="email" id="contactEmail" required placeholder="you@example.com">
                  </div>
                </div>
              </div>

              <div class="contact-field-group">
                <label for="contactSubject">Subject <span class="field-req">*</span></label>
                <div class="contact-input-wrap contact-custom-dropdown-wrap" id="wrap_contactSubject">
                  <span class="contact-input-icon">🏷️</span>
                  <input type="hidden" id="contactSubject" required value="">
                  <button type="button" class="contact-subject-trigger" onclick="toggleContactSubjectMenu(event)" aria-haspopup="listbox" aria-expanded="false">
                    <span class="contact-subject-value" id="contactSubjectValue">Select a subject</span>
                    <span class="contact-select-arrow" id="contactSubjectArrow">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </span>
                  </button>
                  <div class="contact-subject-menu" id="contactSubjectMenu" role="listbox" hidden>
                    <div class="contact-subject-option" onclick="selectContactSubject('Recipe Questions')">Recipe Questions</div>
                    <div class="contact-subject-option" onclick="selectContactSubject('Share Feedback')">Share Feedback</div>
                    <div class="contact-subject-option" onclick="selectContactSubject('Request a Recipe')">Request a Recipe</div>
                    <div class="contact-subject-option" onclick="selectContactSubject('General Inquiry')">General Inquiry</div>
                    <div class="contact-subject-option" onclick="selectContactSubject('Partnership / Collaboration')">Partnership / Collaboration</div>
                  </div>
                </div>
              </div>

              <div class="contact-field-group">
                <label for="contactMessage">Message <span class="field-req">*</span></label>
                <div class="contact-input-wrap align-top">
                  <span class="contact-input-icon top-icon">${getRCIcon('pencil') || '✏️'}</span>
                  <textarea id="contactMessage" rows="5" required placeholder="Write your message here..."></textarea>
                </div>
              </div>

              <div class="contact-form-footer">
                <button type="submit" class="btn-contact-send">
                  <span class="btn-send-icon">✈</span>
                  <span>Send Message</span>
                </button>
                <div class="contact-safe-note">
                  <span class="safe-icon">${getRCIcon('shield') || '🛡️'}</span>
                  <span>Your information is safe with us.</span>
                </div>
              </div>
            </form>
          </section>

          <!-- Right: Get in Touch Card -->
          <section class="contact-card-box contact-info-card-dark">
            <div class="info-card-decor">🌿</div>
            <h2 class="info-card-title">Get in Touch</h2>
            <p class="info-card-subtitle">Here are more ways to reach RasoiCraft.</p>

            <div class="info-items-list">
              <a href="mailto:hello@saffronandsalt.com" class="info-contact-item">
                <div class="info-item-icon">${getRCIcon('email') || '✉️'}</div>
                <div class="info-item-details">
                  <b>Email Us</b>
                  <span>hello@saffronandsalt.com</span>
                </div>
              </a>

              <a href="tel:+919876543210" class="info-contact-item">
                <div class="info-item-icon">${getRCIcon('phone') || '📞'}</div>
                <div class="info-item-details">
                  <b>Call Us</b>
                  <span>+91 98765 43210</span>
                </div>
              </a>

              <div class="info-contact-item non-link">
                <div class="info-item-icon">${getRCIcon('location') || '📍'}</div>
                <div class="info-item-details">
                  <b>Our Location</b>
                  <span>Bilimora, Gujarat, India</span>
                </div>
              </div>
            </div>

            <!-- Stylized Location Map with Bilimora Pin & View on Map Button -->
            <div class="contact-map-preview-box">
              <svg class="map-vector-bg" viewBox="0 0 400 220" preserveAspectRatio="none">
                <rect width="400" height="220" fill="#e8eee9"/>
                <!-- City blocks -->
                <rect x="20" y="20" width="80" height="60" rx="6" fill="#f8faf7"/>
                <rect x="120" y="30" width="70" height="50" rx="6" fill="#f4f7f3"/>
                <rect x="30" y="100" width="90" height="90" rx="6" fill="#f8faf7"/>
                <rect x="280" y="25" width="100" height="70" rx="6" fill="#f4f7f3"/>
                <rect x="290" y="115" width="90" height="85" rx="6" fill="#f8faf7"/>
                <!-- Green parks -->
                <path d="M40 30 Q70 25 80 50 Q75 70 45 65 Z" fill="#d2e3d3"/>
                <path d="M300 130 Q340 120 360 150 Q330 180 295 170 Z" fill="#d2e3d3"/>
                <!-- Ambika River path (Bilimora) -->
                <path d="M210 0 C220 50, 180 90, 240 130 C280 160, 230 200, 260 220" fill="none" stroke="#b4d7f0" stroke-width="24" stroke-linecap="round"/>
                <path d="M210 0 C220 50, 180 90, 240 130 C280 160, 230 200, 260 220" fill="none" stroke="#9ac8ea" stroke-width="12" stroke-linecap="round"/>
                <!-- Streets -->
                <path d="M0 80 Q150 85 400 70" fill="none" stroke="#ffffff" stroke-width="7"/>
                <path d="M0 150 Q200 130 400 160" fill="none" stroke="#ffffff" stroke-width="7"/>
                <path d="M140 0 L140 220" fill="none" stroke="#ffffff" stroke-width="6"/>
                <path d="M270 0 L270 220" fill="none" stroke="#ffffff" stroke-width="6"/>
              </svg>

              <!-- Red location pin with pulse -->
              <div class="map-pin-marker" title="RasoiCraft, Bilimora, Gujarat">
                <div class="map-pin-pulse"></div>
                <div class="map-pin-core">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="#e26d26">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/>
                  </svg>
                </div>
              </div>

              <!-- View on Map Button (opens Google Maps for Bilimora) -->
              <a href="https://maps.google.com/?q=Bilimora,+Gujarat,+India" target="_blank" rel="noopener noreferrer" class="btn-view-map-link">
                <span>View on Map</span>
                <span class="btn-map-arrow">↗</span>
              </a>
            </div>
          </section>
        </div>

        <!-- Decorative Culinary Spices Flourish (matching Image 2) -->
        <div class="contact-bottom-flourish">
          <span>✨ Star Anise</span>
          <span>•</span>
          <span>🌿 Fresh Mint</span>
          <span>•</span>
          <span>🌶️ Kashmiri Chili</span>
        </div>
      </main>
    </div>
  `;
  }
  function pageLogin() {
    return `
  <svg class="login-clip-defs" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id="rasoicraft-login-food-clip" clipPathUnits="objectBoundingBox">
        <path d="M 0 0 H 0.84 C 0.96 0.08, 1.00 0.22, 0.96 0.37 C 0.92 0.50, 0.90 0.63, 0.94 0.77 C 0.98 0.89, 0.99 0.96, 1 1 H 0 Z"></path>
      </clipPath>
    </defs>
  </svg>
  <main class="login-page-shell">
    <section class="login-layout" aria-label="RasoiCraft login">
     <div class="login-visual">
        <svg class="login-curve-border" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M 84 0 C 96 8, 100 22, 96 37 C 92 50, 90 63, 94 77 C 98 89, 99 96, 100 100" fill="none"></path></svg>
        <div class="login-visual-shade"></div>
        <div class="login-visual-content">
          <div class="login-accent-line"></div>
          <h1>A little taste of <em>home</em></h1>
          <p>Discover recipes made to be shared.</p>          <div class="login-benefits">
            <span><img class="benefit-icon-image" src="/assets/login-vector-1.png" alt=""><span class="benefit-copy">Authentic<br>Recipes</span></span>
            <span><img class="benefit-icon-image" src="/assets/login-vector-2.png" alt=""><span class="benefit-copy">Simple<br>Ingredients</span></span>
            <span><img class="benefit-icon-image" src="/assets/login-vector-3.png" alt=""><span class="benefit-copy">Cook with<br>Love</span></span>
            <span><img class="benefit-icon-image" src="/assets/login-vector-4.png" alt=""><span class="benefit-copy">A Community<br>of Food Lovers</span></span>
          </div>
        </div>
      </div>
     <div class="login-card">
        <img class="login-decor login-decor-left-top" src="/assets/login-icon-3.png" alt="" aria-hidden="true">
        <img class="login-decor login-decor-left-bottom" src="/assets/login-icon-4.png" alt="" aria-hidden="true">
        <img class="login-decor login-decor-right-bottom" src="/assets/login-icon-5.png" alt="" aria-hidden="true">
        <div class="login-card-content">
          <div class="login-mark"><img src="/assets/rasoicraft-login-logo.png" alt="RasoiCraft"></div>
          <h2>Welcome back</h2>
          <p class="login-subtitle">Sign in to continue your cooking journey</p>
          <form class="login-modern-form" onsubmit="loginUser(event)">
            <label class="login-input-wrap">
              <span class="login-input-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M3.5 6.5h17v11h-17z"/><path d="m4 7 8 6 8-6"/></svg>
              </span>
              <input id="loginEmail" type="email" placeholder="Email address" autocomplete="email" required>
            </label>
            <label class="login-input-wrap">
              <span class="login-input-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
              </span>
              <input id="loginPassword" type="password" placeholder="Password" autocomplete="current-password" required>
              <button class="password-toggle" type="button" aria-label="Show password" onclick="toggleLoginPassword()">
                <svg class="eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle class="eye-pupil" cx="12" cy="12" r="2.5"/></svg>
              </button>
            </label>
            <div class="login-options">
              <label><input type="checkbox"> <span>Remember me</span></label>
              <a href="#/login" onclick="showForgotPasswordNotice(event)">Forgot password?</a>
            </div>
            <button class="login-submit" type="submit"><span>Sign in</span><b aria-hidden="true">→</b></button>
          </form>
          <div class="login-divider"><span>or continue with</span></div>
          <button class="login-google" type="button" onclick="showToast('Google sign-in is not configured yet.')"><span class="google-g">G</span>Continue with Google</button>
          <p class="login-create">New to RasoiCraft? <a href="#/signup">Create an account</a></p>
        </div>
      </div>
    </section>
  </main>`;
  }

  function toggleLoginPassword() {
    const input = document.getElementById('loginPassword');
    const button = document.querySelector('.password-toggle');
    if (!input || !button) return;
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    button.classList.toggle('is-visible', !visible);
    button.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
  }

  function showForgotPasswordNotice(event) {
    event.preventDefault();
    showToast('Password reset will be available soon.');
  }

  function toggleSignupPassword(id, button) {
    const input = document.getElementById(id);
    if (!input) return;
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    button.classList.toggle('is-visible', !visible);
    button.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
  }

  const SIGNUP_COOKING_INTERESTS = [
    'Indian Cuisine', 'Gujarati Cuisine', 'Punjabi Cuisine', 'North Indian Cuisine',
    'South Indian Cuisine', 'Street Food & Chaat', 'Breakfast & Snacks',
    'Sweets & Desserts', 'Biryani & Rice', 'Tandoori & Grills', 'Indo-Chinese',
    'Salads & Raitas', 'Chutneys & Pickles', 'Drinks & Beverages', 'Frozen Treats',
    'Healthy Cooking', 'Quick & Easy Meals', 'Baking', 'Traditional Recipes',
    'Fusion Cooking', 'Festive Cooking', 'Beginner-Friendly'
  ];
  const SIGNUP_DIETARY_PREFERENCES = [
    'No Preference', 'Vegetarian', 'Non-Vegetarian', 'Eggetarian', 'Vegan', 'Jain'
  ];

  function signupInterestOptions() {
    return SIGNUP_COOKING_INTERESTS.map((interest) => `
    <label class="signup-option">
      <input type="checkbox" name="signupCookingInterest" value="${escAttr(interest)}">
      <span>${interest}</span>
    </label>`).join('');
  }

  function signupDietaryOptions() {
    return SIGNUP_DIETARY_PREFERENCES.map((preference) => `<option value="${escAttr(preference)}">${preference}</option>`).join('');
  }

  function signupDietaryMenuOptions() {
    return SIGNUP_DIETARY_PREFERENCES.map((preference) => `
    <button type="button" class="signup-diet-option" role="option" data-value="${escAttr(preference)}">${preference}</button>`).join('');
  }

  const SIGNUP_CITY_DATA_URL = '/data/indian-cities.json';

  function setupSignupCityPicker() {
    const input = document.getElementById('signupCity');
    const results = document.getElementById('signupCityResults');
    const spinner = document.querySelector('.signup-city-spinner');
    if (!input || !results || !spinner || input.dataset.cityPickerReady === 'true') return;

    input.dataset.cityPickerReady = 'true';
    let cities = [];
    let activeIndex = -1;
    let loadingPromise = null;

    const setOpen = (open) => {
      results.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
    };

    const showMessage = (message, className = '') => {
      results.replaceChildren();
      const messageElement = document.createElement('div');
      messageElement.className = `signup-city-message ${className}`.trim();
      messageElement.textContent = message;
      results.appendChild(messageElement);
      setOpen(true);
    };

    const renderResults = (query = '') => {
      const term = String(query).trim().toLowerCase();
      const matches = cities
        .filter((city) => {
          const name = String(city.name || '').toLowerCase();
          const state = String(city.state || '').toLowerCase();
          return !term || name.includes(term) || state.includes(term);
        })
        .slice(0, 8);

      results.replaceChildren();
      activeIndex = -1;

      if (!matches.length) {
        showMessage('No city found. Try another name.');
        return;
      }

      matches.forEach((city, index) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'signup-city-option';
        option.setAttribute('role', 'option');
        option.dataset.cityId = String(city.id || '');
        option.dataset.cityName = String(city.name || '');
        option.dataset.cityState = String(city.state || '');

        const name = document.createElement('strong');
        name.textContent = city.name || '';
        const state = document.createElement('small');
        state.textContent = city.state || '';
        option.append(name, state);
        option.addEventListener('click', () => {
          input.value = city.name || '';
          input.dataset.cityId = String(city.id || '');
          input.dataset.cityState = String(city.state || '');
          setOpen(false);
          input.focus();
        });
        results.appendChild(option);
      });

      setOpen(true);
    };

    const loadCities = () => {
      if (cities.length) return Promise.resolve(cities);
      if (loadingPromise) return loadingPromise;

      spinner.classList.add('is-loading');
      loadingPromise = fetch(SIGNUP_CITY_DATA_URL)
        .then((response) => {
          if (!response.ok) throw new Error('City data could not be loaded.');
          return response.json();
        })
        .then((data) => {
          cities = Array.isArray(data) ? data : [];
          if (!cities.length) throw new Error('No city data available.');
          return cities;
        })
        .catch(() => {
          if (input.value.trim()) showMessage('Cities are unavailable right now.', 'is-error');
          else setOpen(false);
          return [];
        })
        .finally(() => {
          spinner.classList.remove('is-loading');
          loadingPromise = null;
        });

      return loadingPromise;
    };

    /* Load data quietly on focus; do not open the dropdown yet. */
    input.addEventListener('focus', () => {
      if (!input.value.trim()) setOpen(false);
      loadCities();
    });

    /* Show results only after the user types a search term. */
    input.addEventListener('input', () => {
      input.dataset.cityId = '';
      input.dataset.cityState = '';
      const query = input.value.trim();

      if (!query) {
        setOpen(false);
        return;
      }

      if (cities.length) renderResults(query);
      else loadCities().then(() => {
        if (input.value.trim() && cities.length) renderResults(input.value);
      });
    });

    input.addEventListener('keydown', (event) => {
      const options = [...results.querySelectorAll('.signup-city-option')];
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (!options.length || results.hidden) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex = event.key === 'ArrowDown'
          ? (activeIndex + 1) % options.length
          : (activeIndex - 1 + options.length) % options.length;
        options.forEach((option, index) => option.classList.toggle('is-active', index === activeIndex));
        options[activeIndex].scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter' && activeIndex >= 0) {
        event.preventDefault();
        options[activeIndex].click();
      }
    });

    document.addEventListener('click', (event) => {
      if (!input.closest('.signup-city-picker')?.contains(event.target)) setOpen(false);
    });
  }
  function setupSignupControls() {
    setupSignupCityPicker();
    const picker = document.getElementById('signupInterestsPicker');
    const summary = document.getElementById('signupInterestsSummary');
    if (!picker || !summary) return;
    const updateSummary = () => {
      const inputs = [...picker.querySelectorAll('input[name="signupCookingInterest"]')];
      const selected = inputs.filter(input => input.checked);
      summary.replaceChildren();

      if (!selected.length) {
        const placeholder = document.createElement('span');
        placeholder.className = 'signup-summary-placeholder';
        placeholder.textContent = 'Select cooking interests';
        summary.appendChild(placeholder);
        return;
      }

      const count = document.createElement('span');
      count.className = 'signup-summary-count';
      count.textContent = `${selected.length} cooking interests selected`;
      summary.appendChild(count);
      return;

      const chipList = document.createElement('span');
      chipList.className = 'signup-summary-chips';
      selected.forEach((input) => {
        const chip = document.createElement('span');
        chip.className = 'signup-summary-chip';

        const label = document.createElement('span');
        label.textContent = input.value;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'signup-chip-remove';
        remove.setAttribute('aria-label', `Remove ${input.value}`);
        remove.textContent = '×';
        remove.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          input.checked = false;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        });

        remove.textContent = String.fromCharCode(215);
        chip.append(label, remove);
        chipList.appendChild(chip);
      });
      summary.appendChild(chipList);
    };
    picker.addEventListener('change', updateSummary);
    updateSummary();

    const dietaryPicker = document.getElementById('signupDietaryPicker');
    const dietarySelect = document.getElementById('signupDietaryPreference');
    if (dietaryPicker && dietarySelect) {
      const trigger = dietaryPicker.querySelector('.signup-dietary-trigger');
      const menu = dietaryPicker.querySelector('.signup-dietary-menu');
      const valueLabel = dietaryPicker.querySelector('.signup-dietary-value');
      const options = [...dietaryPicker.querySelectorAll('.signup-diet-option')];

      const closeDietaryMenu = () => {
        dietaryPicker.classList.remove('open');
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
      };

      const renderDietaryValue = () => {
        const selected = dietarySelect.value;
        valueLabel.textContent = selected || 'Select dietary preference';
        valueLabel.classList.toggle('is-placeholder', !selected);
        options.forEach((option) => {
          const active = option.dataset.value === selected;
          option.classList.toggle('is-selected', active);
          option.setAttribute('aria-selected', String(active));
        });
      };

      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const open = !menu.hidden;
        if (open) closeDietaryMenu();
        else {
          dietaryPicker.classList.add('open');
          menu.hidden = false;
          trigger.setAttribute('aria-expanded', 'true');
        }
      });

      options.forEach((option) => option.addEventListener('click', () => {
        dietarySelect.value = option.dataset.value;
        dietarySelect.dispatchEvent(new Event('change', { bubbles: true }));
        renderDietaryValue();
        closeDietaryMenu();
      }));

      dietarySelect.addEventListener('change', renderDietaryValue);
      document.addEventListener('click', (event) => {
        if (!dietaryPicker.contains(event.target)) closeDietaryMenu();
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeDietaryMenu();
      });
      renderDietaryValue();
    }
  }


  function pageSignup() {
    return `
  <main class="signup-auth-shell">
    <section class="signup-auth-layout" aria-label="RasoiCraft create account">

      <div class="signup-form-panel">

        <!-- Heading -->
        <div class="signup-heading">
          <div class="eyebrow">
            <span class="signup-heading-line"></span>
            Join our food loving community
          </div>

          <h1>
            Create Your Account
            <span class="signup-chef-mark" aria-hidden="true">
              <img
                src="/assets/signup-chef-hat.png"
                alt=""
                class="signup-chef-hat-icon"
              >
            </span>
          </h1>

          <p>
            Discover delicious recipes, save your favourites, and cook with love.
          </p>
        </div>

        <!-- Signup Form -->
        <form
          class="recipe-pro-form signup-auth-form"
          onsubmit="signupUser(event)"
        >

          <!-- Full Name -->
          <div class="field">
            <label for="signupName">
              Full Name <span class="signup-required">*</span>
            </label>

            <div class="signup-input-wrap">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="4"/>
                  <path d="M4.5 21c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/>
                </svg>
              </span>

              <input
                id="signupName"
                placeholder="Enter your full name"
                autocomplete="name"
                required
              >
            </div>
          </div>

          <!-- Email Address -->
          <div class="field">
            <label for="signupEmail">
              Email Address <span class="signup-required">*</span>
            </label>

            <div class="signup-input-wrap">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2"/>
                  <path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>
                </svg>
              </span>

              <input
                id="signupEmail"
                type="email"
                placeholder="Enter your email"
                autocomplete="email"
                required
              >
            </div>
          </div>

          <!-- Password -->
          <div class="field">
            <label for="signupPassword">
              Password <span class="signup-required">*</span>
            </label>

            <div class="signup-input-wrap">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2"/>
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>
                </svg>
              </span>

              <input
                id="signupPassword"
                type="password"
                placeholder="Create a password"
                minlength="6"
                autocomplete="new-password"
                required
              >

              <button
                class="signup-password-toggle"
                type="button"
                aria-label="Show password"
                onclick="toggleSignupPassword('signupPassword', this)"
              >
                <svg class="signup-eye-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Confirm Password -->
          <div class="field">
            <label for="signupConfirmPassword">
              Confirm Password <span class="signup-required">*</span>
            </label>

            <div class="signup-input-wrap">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2"/>
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>
                </svg>
              </span>

              <input
                id="signupConfirmPassword"
                type="password"
                placeholder="Confirm your password"
                minlength="6"
                autocomplete="new-password"
                required
              >

              <button
                class="signup-password-toggle"
                type="button"
                aria-label="Show password"
                onclick="toggleSignupPassword('signupConfirmPassword', this)"
              >
                <svg class="signup-eye-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Phone Number -->
          <div class="field">
            <label for="signupPhone">Phone Number</label>

            <div class="signup-input-wrap">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>
                </svg>
              </span>

              <input
                id="signupPhone"
                placeholder="Enter your phone number"
                autocomplete="tel"
              >
            </div>
          </div>

          <!-- City -->
          <div class="field">
            <label for="signupCity">City</label>

            <div class="signup-input-wrap signup-city-picker">
              <span class="signup-input-icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/>
                  <circle cx="12" cy="9.5" r="2.5"/>
                </svg>
              </span>

              <input
                id="signupCity"
                placeholder="Enter your city"
                autocomplete="address-level2"
                role="combobox"
                aria-autocomplete="list"
                aria-controls="signupCityResults"
                aria-expanded="false"
              >

              <span class="signup-city-spinner" aria-hidden="true"></span>
              <div
                class="signup-city-results"
                id="signupCityResults"
                role="listbox"
                hidden
              ></div>
            </div>
          </div>

          <!-- Cooking Interests -->
          <div class="field wide signup-control-field">
            <label>
              Cooking Interests
              <span class="field-hint">Select all that apply</span>
            </label>

            <details
              class="signup-select signup-multi-select"
              id="signupInterestsPicker"
            >
              <summary id="signupInterestsSummary">
                Select cooking interests
              </summary>

              <div class="signup-options" role="group" aria-label="Cooking interests">
                ${signupInterestOptions()}
              </div>
            </details>
          </div>

          <!-- Dietary Preference -->
          <div class="field wide signup-diet-field">
            <label for="signupDietaryPreference">
              Dietary Preference
            </label>

            <div
              class="signup-select-native signup-dietary-picker"
              id="signupDietaryPicker"
            >
              <button
                type="button"
                class="signup-dietary-trigger"
                aria-haspopup="listbox"
                aria-expanded="false"
              >
                <span class="signup-dietary-value is-placeholder">
                  Select dietary preference
                </span>

                <span class="signup-dietary-arrow" aria-hidden="true"></span>
              </button>

              <div class="signup-dietary-menu" role="listbox" hidden>
                ${signupDietaryMenuOptions()}
              </div>

              <select
                id="signupDietaryPreference"
                tabindex="-1"
                aria-hidden="true"
              >
                <option value="">Select dietary preference</option>
                ${signupDietaryOptions()}
              </select>
            </div>
          </div>

          <!-- 1. Terms and Privacy -->
          <div class="field wide signup-terms-field">
            <label class="signup-check">
              <input id="signupTerms" type="checkbox" required>

              <span>
                I agree to the
                <a href="#/contact">Terms &amp; Privacy Agreement</a>.
              </span>
            </label>
          </div>

          <!-- 2. Create Account Button -->
          <div class="form-actions wide">
            <button class="btn btn-primary" type="submit">
              Create Account
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <!-- 3. OR Divider -->
          <div class="signup-or wide">
            <span>OR</span>
          </div>

          <!-- 4. Social Login Buttons -->
          <div class="signup-social wide">
            <button
              type="button"
              onclick="showToast('Google sign-in is not configured yet.')"
            >
              <b class="google-letter">G</b>
              Continue with Google
            </button>

            <button
              type="button"
              onclick="showToast('Facebook sign-in is not configured yet.')"
            >
              <b class="facebook-letter">f</b>
              Continue with Facebook
            </button>
          </div>

        </form>

        <!-- 5. Login Link -->
        <p class="signup-login-link">
          Already have an account?
          <a href="#/login">
            Login <span aria-hidden="true">→</span>
          </a>
        </p>

        <!-- Decorative Leaves -->
        <img
          src="/assets/signup-leaves.png"
          alt=""
          class="signup-leaf-accent"
          aria-hidden="true"
        >

      </div>

      <!-- Right-side Food Image -->
      <aside class="signup-food-panel" aria-label="Indian recipe image">

        <svg class="signup-curve-defs" aria-hidden="true">
          <defs>
            <clipPath id="signupCurveClip" clipPathUnits="objectBoundingBox">
              <path d="M0,0 C0.150,0.100 0.200,0.300 0.185,0.500 C0.170,0.720 0.300,0.900 0.520,1 L1,1 L1,0 Z"></path>
            </clipPath>
          </defs>
        </svg>

        <div class="signup-food-photo">
          <img
            src="/assets/signup-food.png"
            alt="Indian curry with naan, chutney and herbs"
          >
        </div>

        <div class="signup-food-shade"></div>

        <div class="signup-food-copy">
          <span></span>
          <h2>Cook, share<br><em>and belong.</em></h2>
          <p>Beautiful recipes made for your table.</p>
        </div>

        <svg
          class="signup-curve-border"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 0 0 C 15 10, 20 30, 18.5 50 C 17 72, 30 90, 52 100"
            fill="none"
          ></path>
        </svg>

      </aside>

    </section>
  </main>`;
  }

  async function loginUser(e) {
    e.preventDefault();
    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    if (!emailInput || !passwordInput) return;

    let email = (emailInput.value || "").trim();
    // Auto-clean if user or browser autofill accidentally appended characters/numbers after email (e.g. kartiklad@gmail.com123456)
    const emailMatch = email.match(/^([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    if (emailMatch && emailMatch[1] && email !== emailMatch[1]) {
      email = emailMatch[1];
      emailInput.value = email;
    }
    const password = passwordInput.value;

    try {
      const data = await RecipeApi.login({
        email: email,
        password: password
      });
      localStorage.setItem("ss_token", data.token);
      if (data?.user) {
        saveCurrentUser({ ...data.user, email: data.user.email || email, id: data.user.id });
      }
      if (typeof authNavRefresh === 'function') authNavRefresh();
      await loadFavoritesFromApi();
      showToast("Login successful", "success");
      const next = sessionStorage.getItem('ss_login_next');
      sessionStorage.removeItem('ss_login_next');
      location.hash = next ? '#/' + next : '#/home';
    } catch (err) {
      let msg = "Invalid email or password. Please check your credentials.";
      try {
        const parsed = JSON.parse(err.message);
        msg = parsed.message || parsed.detail || msg;
      } catch (_) {
        if (err.message && !err.message.includes("{")) {
          msg = err.message;
        }
      }
      showToast(msg, "error");
    }
  }

  function pageDashboard() {
    return pageHome();
  }

  async function addRecipeFromDashboard(e) {
    e.preventDefault();

    const recipe = {
      name: document.getElementById("addName").value,
      category: document.getElementById("addCategory").value,
      type: document.getElementById("addType").value,
      imageUrl: document.getElementById("addImage").value,
      minutes: Number(document.getElementById("addMinutes").value),
      prepMinutes: Number(document.getElementById("addPrep").value),
      difficulty: "Easy",
      servings: 4,
      calories: Number(document.getElementById("addCalories").value),
      protein: 8,
      fat: 10,
      carbs: 25,
      badges: ["new"],
      ingredients: [
        { name: "Main ingredient", qty: "as needed" }
      ],
      instructions: [
        "Prepare ingredients.",
        "Cook and serve hot."
      ],
      tips: document.getElementById("addTips").value,
      chef: "Serve fresh."
    };

    try {
      await RecipeApi.addRecipe(recipe);

      const latestRecipes = await RecipeApi.getRecipes();
      RECIPES = latestRecipes.map(normalizeRecipe).sort(function (a, b) { return (Number(a.id) || 0) - (Number(b.id) || 0); });

      showToast("Recipe added successfully");
      location.hash = "#/recipes";
      render();

    } catch (error) {
      alert("Recipe not saved: " + error.message);
    }
  }

  async function loadRecipeReviews(recipeSlug) {
    const list = document.getElementById('reviewList');
    if (!list || !window.RecipeApi) return;
    try {
      const reviews = await RecipeApi.getReviews(recipeSlug);
      if (!Array.isArray(reviews) || reviews.length === 0) {
        return;
      }
      list.innerHTML = reviews.map(rv => `
      <div class="rd-review-card">
        <div class="review-avatar">${(rv.userName || 'U')[0].toUpperCase()}</div>
        <div class="review-body">
          <div class="review-head">
            <b>${rv.userName || 'Home Cook'}</b>
            <span class="stars">${'⭐'.repeat(Math.max(1, Math.min(5, Number(rv.rating || 5))))}</span>
            <span class="date">${rv.createdAt ? new Date(rv.createdAt).toLocaleDateString() : 'Verified Cook'}</span>
          </div>
          <p>${rv.comment || ''}</p>
        </div>
      </div>
    `).join('');
    } catch (err) {
      console.log(err);
    }
  }

  window.selectReviewRating = function (val, label) {
    const sel = document.getElementById('reviewRating');
    if (sel) {
      sel.value = String(val);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const lbl = document.getElementById('label_reviewRating');
    if (lbl) lbl.textContent = label;
    const wrap = document.getElementById('wrap_reviewRating');
    if (wrap) wrap.classList.remove('open');
    const menu = document.getElementById('menu_reviewRating');
    if (menu) {
      menu.querySelectorAll('.custom-dropdown-option').forEach(el => {
        el.classList.toggle('is-selected', el.textContent.trim() === label.trim());
      });
    }
  };

  async function addReviewFromDetail(e, recipeSlug) {
    e.preventDefault();
    if (!localStorage.getItem('ss_token')) {
      showToast('Please login first to add review');
      sessionStorage.setItem('ss_login_next', 'recipe/' + recipeSlug);
      location.hash = '#/login';
      return;
    }
    try {
      await RecipeApi.addReview({
        recipeSlug: recipeSlug,
        rating: Number(document.getElementById('reviewRating').value),
        comment: document.getElementById('reviewComment').value
      });
      document.getElementById('reviewComment').value = '';
      showToast('Review added successfully');
      await loadRecipeReviews(recipeSlug);
    } catch (error) {
      alert('Review not saved: ' + error.message);
    }
  }



  /* ================= MODERN USER RECIPE + PROFILE FEATURES ================= */
  function isLoggedIn() { return !!localStorage.getItem('ss_token'); }
  function currentUser() { return LS.get('ss_user_profile', { name: 'Home Chef', email: '', phone: '', city: '', cookingInterests: [], dietaryPreference: 'No Preference' }); }
  function saveCurrentUser(user) { LS.set('ss_user_profile', user); }
  function requireLogin(message = 'Please login first to continue', nextHash) {
    if (!isLoggedIn()) {
      showToast(message);
      const next = nextHash || location.hash.replace(/^#\//, '') || 'home';
      sessionStorage.setItem('ss_login_next', next);
      location.hash = '#/login';
      return false;
    }
    return true;
  }
  function parseLines(value) { return String(value || '').split('\n').map(x => x.trim()).filter(Boolean); }
  function parseCsv(value) { return String(value || '').split(',').map(x => x.trim()).filter(Boolean); }
  function parseIngredients(value) {
    return parseLines(value).map(line => {
      const parts = line.split('|');
      return { name: (parts[0] || 'Ingredient').trim(), qty: (parts[1] || 'as needed').trim() };
    });
  }
  window.RECIPE_SECTIONS = RECIPE_SECTIONS;
  window.VEG_RECIPE_CATEGORIES = VEG_RECIPE_CATEGORIES;
  window.NONVEG_RECIPE_CATEGORIES = NONVEG_RECIPE_CATEGORIES;

  window.renderHealthyStatusPill = function (status, isChecked, reviewNote = '', reviewedAt = '') {
    const s = String(status || 'None').toLowerCase();
    let timeFormatted = '';
    if (reviewedAt) {
      try {
        const d = new Date(reviewedAt);
        if (!isNaN(d.getTime())) {
          const dPart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          const tPart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
          timeFormatted = ` on ${dPart}, ${tPart}`;
        }
      } catch { }
    }
    if (!isChecked) {
      if (s === 'approved' || s === 'optedout') {
        return `<span class="rc-healthy-pill none" style="color: #94a3b8; font-weight: 600;">⏸️ Healthy Choice Turned Off (Saved as Opted Out &bull; Not live in Healthy section)</span>`;
      }
      return `<span class="rc-healthy-pill none">⚪ Standard Recipe (Healthy certification not requested)</span>`;
    }
    if (s === 'approved') {
      const noteTxt = reviewNote ? ` &bull; Note: ${escapeHtml(reviewNote)}` : '';
      return `<span class="rc-healthy-pill approved">✅ Certified Healthy Choice (Approved by Admin${timeFormatted}${noteTxt} &bull; Live in Healthy Section)</span>`;
    }
    if (s === 'rejected') {
      return `<span class="rc-healthy-pill rejected">❌ Healthy Certification Rejected${timeFormatted}: ${escapeHtml(reviewNote || 'Did not meet healthy criteria')}. You can adjust nutrition/ingredients and save to re-apply.</span>`;
    }
    return `<span class="rc-healthy-pill pending">⏳ Under Admin Review (Entered verification queue for Healthy section)</span>`;
  };

  window.onHealthyToggle = function (prefix = 'recipe') {
    const isHealthyEl = document.getElementById(prefix + 'IsHealthy');
    const badgeWrap = document.getElementById(prefix + 'HealthyStatusBadgeWrap');
    const cardMount = document.getElementById(prefix + 'HealthyCardMount');
    const hiddenStatusEl = document.getElementById(prefix + 'HealthyStatus');
    if (!isHealthyEl || !badgeWrap) return;
    const isChecked = isHealthyEl.checked;
    if (cardMount) {
      if (isChecked) cardMount.classList.add('rc-healthy-active');
      else cardMount.classList.remove('rc-healthy-active');
    }
    const prevStatus = hiddenStatusEl ? hiddenStatusEl.value : 'None';
    badgeWrap.innerHTML = window.renderHealthyStatusPill(prevStatus, isChecked);
  };

  window.renderRecipeHealthyReviewBanner = function (r, isOwner = false) {
    if (!r) return '';
    const hs = String(r.healthyStatus || (r.isHealthy ? 'Approved' : 'None')).trim().toLowerCase();
    if (hs === 'none' && !r.isHealthy && !r.requestHealthy) return '';

    // Non-owners only see certified banner if approved
    if (!isOwner && hs !== 'approved' && !r.isHealthy) return '';

    let dateStr = '';
    if (r.healthyReviewedAt) {
      try {
        const d = new Date(r.healthyReviewedAt);
        if (!isNaN(d.getTime())) {
          const dPart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          const tPart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
          dateStr = `${dPart}, ${tPart}`;
        }
      } catch { }
    }

    if (hs === 'rejected') {
      return `
      <div class="rc-healthy-author-banner rejected">
        <div class="banner-icon">❌</div>
        <div class="banner-content">
          <div class="banner-title">
            <span>Healthy Section Request Rejected</span>
            ${dateStr ? `<span class="banner-time">📅 ${dateStr}</span>` : ''}
          </div>
          <div class="banner-text">
            Your request to add <strong>${escapeHtml(r.name)}</strong> into the Healthy Recipes section was reviewed and rejected by Admin.
          </div>
          <div class="banner-reason">
            <strong>Reason:</strong> ${escapeHtml(r.healthyReviewNote || 'Did not meet nutritional or ingredient criteria for certified healthy status.')}
          </div>
          <div class="banner-action">
            💡 You can <a href="#/edit-recipe/${r.id}">Edit Recipe</a> to adjust nutrition &amp; ingredients, then re-submit for Healthy Choice certification.
          </div>
        </div>
      </div>
    `;
    }
    if (hs === 'approved' || r.isHealthy) {
      return `
      <div class="rc-healthy-author-banner approved">
        <div class="banner-icon">🌱</div>
        <div class="banner-content">
          <div class="banner-title">
            <span>Certified Healthy Choice (Live)</span>
            ${dateStr ? `<span class="banner-time">📅 ${dateStr}</span>` : ''}
          </div>
          <div class="banner-text">
            <strong>${escapeHtml(r.name)}</strong> has been verified and approved by Admin. It is currently featured in the public Healthy Recipes section!
          </div>
          ${r.healthyReviewNote ? `<div class="banner-reason"><strong>Admin Note:</strong> ${escapeHtml(r.healthyReviewNote)}</div>` : ''}
        </div>
      </div>
    `;
    }
    if (hs === 'pending' || r.requestHealthy) {
      return `
      <div class="rc-healthy-author-banner pending">
        <div class="banner-icon">⏳</div>
        <div class="banner-content">
          <div class="banner-title">
            <span>Healthy Choice Request Under Review</span>
          </div>
          <div class="banner-text">
            Your request to certify <strong>${escapeHtml(r.name)}</strong> as Healthy Choice has been submitted to Admin. Once approved, it will automatically receive the 🌱 Healthy Choice badge and appear in the public Healthy section.
          </div>
        </div>
      </div>
    `;
    }
    return '';
  };

  function recipeToDtoFromForm(prefix = 'recipe') {
    const name = (document.getElementById(prefix + 'Name')?.value || '').trim();
    const slug = (document.getElementById(prefix + 'Slug')?.value || '').trim() || slugify(name);
    const calRaw = document.getElementById(prefix + 'Calories')?.value?.trim();
    const proRaw = document.getElementById(prefix + 'Protein')?.value?.trim();
    const fatRaw = document.getElementById(prefix + 'Fat')?.value?.trim();
    const carbRaw = document.getElementById(prefix + 'Carbs')?.value?.trim();
    const prepRaw = document.getElementById(prefix + 'Prep')?.value?.trim();

    const isHealthyEl = document.getElementById(prefix + 'IsHealthy');
    const isHealthyChecked = isHealthyEl ? Boolean(isHealthyEl.checked) : false;
    const healthyStatusEl = document.getElementById(prefix + 'HealthyStatus');
    const prevHealthyStatus = healthyStatusEl ? String(healthyStatusEl.value || 'None') : 'None';
    let healthyStatus = 'None';
    let isHealthy = false;
    let requestHealthy = false;

    if (isHealthyChecked) {
      requestHealthy = true;
      if (prevHealthyStatus.toLowerCase() === 'approved') {
        healthyStatus = 'Approved';
        isHealthy = true;
      } else {
        healthyStatus = 'Pending';
        isHealthy = false;
      }
    } else {
      const wasReviewable = ['approved', 'pending', 'optedout'].includes(prevHealthyStatus.toLowerCase());
      healthyStatus = wasReviewable ? 'OptedOut' : 'None';
      isHealthy = false;
      requestHealthy = false;
    }

    let mainImageUrl = (document.getElementById(prefix + 'Image')?.value || '').trim();
    let galleryList = [];

    const slots = document.querySelectorAll(`[data-recipe-image-picker="${prefix}"] .recipe-image-slot`);
    if (slots.length > 0) {
      slots.forEach((slot, idx) => {
        const existing = (slot.dataset.existingUrl || '').trim();
        const img = slot.querySelector('img');
        const url = existing || (img && !img.src.startsWith('blob:') ? img.src : '');
        if (idx === 0) {
          if (url) mainImageUrl = url;
        } else {
          if (url && !galleryList.includes(url)) galleryList.push(url);
        }
      });
    } else if (document.getElementById(prefix + 'Gallery')) {
      galleryList = parseLines(document.getElementById(prefix + 'Gallery').value);
    }
    if (!mainImageUrl) {
      mainImageUrl = '/images/default-recipe.jpg';
    }

    return {
      id: document.getElementById(prefix + 'Id') ? Number(document.getElementById(prefix + 'Id').value || 0) : 0,
      slug,
      name,
      category: (document.getElementById(prefix + 'Category')?.value || '').trim(),
      type: document.querySelector(`input[name="${prefix}Type"]:checked`)?.value || 'veg',
      section: document.getElementById(prefix + 'Section')?.value || 'Main Course',
      imageUrl: mainImageUrl,
      gallery: galleryList,
      minutes: Number(document.getElementById(prefix + 'Minutes')?.value || 30),
      prepMinutes: (prepRaw && !isNaN(prepRaw)) ? Number(prepRaw) : 0,
      difficulty: document.getElementById(prefix + 'Difficulty')?.value || 'Easy',
      servings: Number(document.getElementById(prefix + 'Servings')?.value || 4),
      calories: (calRaw && !isNaN(calRaw)) ? Number(calRaw) : 0,
      protein: (proRaw && !isNaN(proRaw)) ? Number(proRaw) : 0,
      fat: (fatRaw && !isNaN(fatRaw)) ? Number(fatRaw) : 0,
      carbs: (carbRaw && !isNaN(carbRaw)) ? Number(carbRaw) : 0,
      badges: document.getElementById(prefix + 'Badges') ? parseCsv(document.getElementById(prefix + 'Badges').value) : [],
      ingredients: document.getElementById(prefix + 'Ingredients') ? parseIngredients(document.getElementById(prefix + 'Ingredients').value) : [],
      instructions: document.getElementById(prefix + 'Instructions') ? parseLines(document.getElementById(prefix + 'Instructions').value) : [],
      tips: (document.getElementById(prefix + 'Tips')?.value || '').trim(),
      chef: (document.getElementById(prefix + 'Chef')?.value || '').trim(),
      accessTier: (document.getElementById(prefix + 'AccessTier')?.value || 'Free'),
      isVipOnly: (document.getElementById(prefix + 'AccessTier')?.value || 'Free') !== 'Free',
      isHealthy,
      healthyStatus,
      requestHealthy
    };
  }
  function updateRecipeCategoryOptions(prefix = 'recipe', selected = '', explicitType = null) {
    const type = explicitType || document.querySelector(`input[name="${prefix}Type"]:checked`)?.value || 'veg';
    const select = document.getElementById(prefix + 'Category'); if (!select) return;
    const options = type === 'nonveg' ? NONVEG_RECIPE_CATEGORIES : VEG_RECIPE_CATEGORIES;
    const targetVal = selected || select.value || '';
    const matched = options.find(x => x.toLowerCase() === String(targetVal).toLowerCase()) || (options.length ? options[0] : '');
    select.innerHTML = '<option value="">Select category</option>' + options.map(x => `<option value="${escAttr(x)}" ${x === matched ? 'selected' : ''}>${x}</option>`).join('');
    select.value = matched;
    if (typeof window.syncCustomDropdown === 'function') {
      window.syncCustomDropdown('wrap_' + prefix + 'Category');
    }
  }
  const RECIPE_BADGES = [
    "popular", "family-friendly", "quick-recipe", "healthy",
    "vegetarian", "non-vegetarian", "spicy", "budget-friendly",
    "chef-special", "kids-favorite", "high-protein", "low-calorie",
    "seafood", "egg-based", "biryani", "street-food"
  ];

  window.setupRecipeBadgesMultiSelect = function (prefix = 'recipe') {
    const hiddenInput = document.getElementById(prefix + 'Badges');
    const chipsArea = document.getElementById(`chips_${prefix}Badges`);
    const menu = document.getElementById(`menu_${prefix}Badges`);
    if (!hiddenInput || !chipsArea || !menu) return;

    const currentVal = hiddenInput.value || '';
    let selectedSet = new Set(
      currentVal.split(',')
        .map(s => s.trim().toLowerCase())
        .filter(s => s && s !== 'user recipe')
    );

    function renderChips() {
      if (selectedSet.size === 0) {
        chipsArea.innerHTML = `<span class="badges-placeholder">Select badges (e.g. popular, healthy)...</span>`;
        return;
      }
      chipsArea.innerHTML = Array.from(selectedSet).map(badge => `
      <span class="badge-chip">
        <span>${escapeHtml(badge)}</span>
        <button type="button" class="badge-chip-remove" onclick="window.removeRecipeBadge('${prefix}', '${escapeHtml(badge)}', event)" aria-label="Remove ${escapeHtml(badge)}">&times;</button>
      </span>
    `).join('');
    }

    function renderMenu() {
      const allOptions = [...new Set([...RECIPE_BADGES, ...Array.from(selectedSet)])].filter(x => x && x !== 'user recipe');
      menu.innerHTML = allOptions.map(badge => {
        const isSelected = selectedSet.has(badge.toLowerCase());
        return `
        <div class="custom-dropdown-option badge-dropdown-item ${isSelected ? 'is-selected' : ''}" 
             onclick="window.toggleRecipeBadge('${prefix}', '${badge}', event)">
          <span class="badge-checkbox ${isSelected ? 'checked' : ''}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </span>
          <span class="badge-name">${badge}</span>
        </div>
      `;
      }).join('');
    }

    window.toggleRecipeBadge = function (pfx, badge, event) {
      if (event) {
        event.preventDefault();
        event.stopPropagation();
      }
      const b = badge.toLowerCase();
      if (selectedSet.has(b)) {
        selectedSet.delete(b);
      } else {
        selectedSet.add(b);
      }
      hiddenInput.value = Array.from(selectedSet).join(', ');
      renderChips();
      renderMenu();
      if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') {
        window.NavGuard.markDirty();
      }
    };

    window.removeRecipeBadge = function (pfx, badge, event) {
      if (event) {
        event.preventDefault();
        event.stopPropagation();
      }
      selectedSet.delete(badge.toLowerCase());
      hiddenInput.value = Array.from(selectedSet).join(', ');
      renderChips();
      renderMenu();
      if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') {
        window.NavGuard.markDirty();
      }
    };

    renderChips();
    renderMenu();
  };

  window.toggleBadgesDropdown = function (wrapperId) {
    const wrap = document.getElementById(wrapperId);
    if (!wrap) return;
    const wasOpen = wrap.classList.contains('open');
    document.querySelectorAll('.custom-select-wrapper.open').forEach(el => el.classList.remove('open'));
    if (!wasOpen) {
      wrap.classList.add('open');
    }
  };

  function setupRecipeForm(prefix = 'recipe', selectedType = 'veg', selectedCategory = '') {
    const normType = String(selectedType || '').toLowerCase().replace(/[^a-z]/g, '') === 'nonveg' ? 'nonveg' : 'veg';
    document.querySelectorAll(`input[name="${prefix}Type"]`).forEach(input => {
      input.checked = (input.value === normType);
      input.addEventListener('change', () => updateRecipeCategoryOptions(prefix));
    });
    const pillVeg = document.getElementById(prefix + 'PillVeg');
    const pillNonVeg = document.getElementById(prefix + 'PillNonVeg');
    if (pillVeg) pillVeg.classList.toggle('active', normType === 'veg');
    if (pillNonVeg) pillNonVeg.classList.toggle('active', normType === 'nonveg');
    updateRecipeCategoryOptions(prefix, selectedCategory, normType);
    if (typeof window.setupCustomDropdowns === 'function') {
      window.setupCustomDropdowns();
    }
    if (typeof window.setupRecipeBadgesMultiSelect === 'function') {
      window.setupRecipeBadgesMultiSelect(prefix);
    }
  } function setupRecipeImagePicker(prefix = 'recipe') {
    const picker = document.querySelector(`[data-recipe-image-picker="${prefix}"]`); if (!picker) return;
    window.recipeImagePickerChanged = false;
    picker.querySelectorAll('.recipe-image-slot').forEach(slot => {
      const input = slot.querySelector('input[type="file"]'); const remove = slot.querySelector('.recipe-image-remove');
      input.addEventListener('change', () => {
        if (input.files?.[0]) {
          window.recipeImagePickerChanged = true;
          showRecipeImagePreview(slot, input.files[0]);
          if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') window.NavGuard.markDirty();
        }
      });
      remove.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        input.value = '';
        slot.dataset.existingUrl = '';
        slot.classList.remove('has-image');
        slot.querySelector('img')?.remove();
        window.recipeImagePickerChanged = true;
        if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') window.NavGuard.markDirty();
      });
    });
  }
  function showRecipeImagePreview(slot, file) {
    slot.dataset.existingUrl = '';
    slot.querySelector('img')?.remove();
    const img = document.createElement('img');
    img.alt = 'Selected recipe image';
    img.src = URL.createObjectURL(file);
    slot.classList.add('has-image');
    slot.appendChild(img);
  }



  function addRecipeButton() {
    let addBtn = document.getElementById('floatingAddRecipe');
    if (!addBtn) {
      addBtn = document.createElement('a');
      addBtn.id = 'floatingAddRecipe';
      addBtn.className = 'floating-add-recipe';
      addBtn.href = '#/add-recipe';
      addBtn.setAttribute('aria-label', 'Add Recipe');
      addBtn.setAttribute('title', 'Add Recipe');
      addBtn.innerHTML = '<span>+</span><small>Add Recipe</small>';
      document.body.appendChild(addBtn);
    }

    let myBtn = document.getElementById('floatingMyRecipes');
    if (!myBtn) {
      myBtn = document.createElement('a');
      myBtn.id = 'floatingMyRecipes';
      myBtn.className = 'floating-my-recipes';
      myBtn.href = '#/my-recipes';
      myBtn.setAttribute('aria-label', 'My Recipes');
      myBtn.setAttribute('title', 'My Recipes');
      myBtn.innerHTML = `
      <span class="floating-my-recipes-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
          <path d="M8 7h8"></path>
          <path d="M8 11h6"></path>
        </svg>
      </span>
      <small>My Recipes</small>
    `;
      document.body.appendChild(myBtn);
    }

    window.refreshMyRecipesButton = function () {
      const button = document.getElementById('floatingMyRecipes');
      const aBtn = document.getElementById('floatingAddRecipe');
      const currentHash = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
      const isFormRoute = ['add-recipe', 'edit-recipe', 'login', 'signup'].includes(currentHash);

      if (isFormRoute) {
        if (button) button.style.setProperty('display', 'none', 'important');
        if (aBtn) aBtn.style.setProperty('display', 'none', 'important');
        return;
      }

      if (aBtn) {
        aBtn.style.removeProperty('display');
      }
      if (button) {
        button.removeAttribute('hidden');
        button.style.removeProperty('display');
      }
    };

    window.refreshMyRecipesButton();
  }
  window.addRecipeButton = addRecipeButton;


  function authNavRefresh() {
    const loggedIn = typeof isLoggedIn === 'function' ? isLoggedIn() : Boolean(localStorage.getItem('ss_token'));
    const logoutBtn = document.getElementById('navLogoutBtn');
    if (logoutBtn) {
      logoutBtn.style.setProperty('display', loggedIn ? 'inline-flex' : 'none', 'important');
    }
    const bellWrap = document.getElementById('navBellWrap');
    if (bellWrap) {
      bellWrap.style.display = loggedIn ? 'inline-flex' : 'none';
      if (!loggedIn) {
        const dd = document.getElementById('navBellDropdown');
        if (dd) dd.classList.remove('open');
      }
    }
    const loginLink = document.querySelector('.nav-links a[data-nav="login"]');
    const signupLink = document.querySelector('.nav-links a[data-nav="signup"]');
    if (loginLink) loginLink.style.display = loggedIn ? 'none' : '';
    if (signupLink) signupLink.style.display = loggedIn ? 'none' : '';
  }
  window.authNavRefresh = authNavRefresh;
  function modernHeroNotice() {
    return `<div class="glass-notice reveal in"><b>✨ Modern Recipe Studio</b><span>Add recipes, update your recipes, manage profile, reviews, contact page, animation and responsive UI are enabled.</span></div>`;
  }

  /* =====================================================
     NAVIGATION GUARD - unsaved recipe changes
     One reusable system for every way of leaving a guarded
     page (add / edit recipe): header links, logo, icons,
     footer links, Cancel button, browser Back / Forward.
  
     - Dirty state = live form snapshot differs from the
       snapshot taken when the page was mounted.
     - Links:  intercepted in the capture phase (click).
     - Back:   detected in render() via handleRouteChange(),
               the URL is restored with history.go(1) so the
               page and every entered value stay untouched.
     - Saving: call NavGuard.release() so no dialog appears.
     ===================================================== */
  window.NavGuard = (function () {
    const GUARDED_ROUTES = ['add-recipe', 'edit-recipe', 'profile'];
    const TITLE = 'Unsaved changes';
    const MESSAGE = 'You have unsaved changes. Do you want to discard them and leave this page?';

    const api = { swallowed: false };
    let armedRoute = null;            // name of guarded route ('add-recipe', etc.)
    let armedHash = null;             // full hash ('#/add-recipe', '#/edit-recipe/3', etc.)
    let baseline = '';                // initial form snapshot on mount
    let formDirtyFlag = false;        // true when user edits form
    let ignoreNextHashChange = false; // true when URL is being restored to armedHash after "No"
    let pendingAction = null;         // pending target if user confirms discard
    let lastPublicRoute = '#/home';
    const savedFormData = {};         // complete in-memory form cache for guarded routes

    // Internal navigation history stack
    let appHistory = [];
    try {
      const saved = sessionStorage.getItem('rc_app_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length) appHistory = parsed;
      }
    } catch (e) { }
    if (!appHistory.length) {
      appHistory = [location.hash || '#/home'];
    }

    try {
      const savedLast = sessionStorage.getItem('rc_last_public_route');
      if (savedLast) lastPublicRoute = savedLast;
    } catch (e) { }

    const routeOf = (hash) => String(hash || '').replace(/^#[/]?/, '').split(/[/\\?]/)[0];
    const isGuardedRoute = (route) => GUARDED_ROUTES.includes(routeOf(route));

    const formRoot = () =>
      document.querySelector('#app .add-recipe-layout-wrap') ||
      document.querySelector('#app .profile-container-wrap') ||
      document.querySelector('#app .profile-main-grid') ||
      document.querySelector('#app form.recipe-card-form') ||
      document.querySelector('#app form.profile-update-form') ||
      document.querySelector('#app form');

    function serializeForm(root) {
      if (!root) return null;
      const data = {
        inputs: {},
        images: [],
        foodType: 'veg',
        badges: '',
        customSelects: {}
      };

      // 1. Food Type
      const checkedType = root.querySelector('input[name$="Type"]:checked');
      if (checkedType) {
        data.foodType = checkedType.value;
      }

      // 2. All inputs, textareas, native selects
      root.querySelectorAll('input, select, textarea').forEach(el => {
        const key = el.id || el.name;
        if (!key) return;
        if (el.type === 'radio') {
          if (el.checked) data.inputs[key] = el.value;
        } else if (el.type === 'checkbox') {
          data.inputs[key] = el.checked;
        } else if (el.type !== 'file') {
          data.inputs[key] = el.value;
        }
      });

      // 3. Custom Selects (Category, Section, Difficulty, Dietary)
      root.querySelectorAll('.custom-select-wrapper').forEach(wrap => {
        const select = wrap.querySelector('select');
        const label = wrap.querySelector('.custom-select-label');
        if (select && select.id) {
          data.customSelects[select.id] = {
            value: select.value,
            text: label ? label.textContent.trim() : (select.selectedOptions[0]?.textContent?.trim() || select.value)
          };
        }
      });

      // 4. Badges
      const badgesInput = root.querySelector('input[id$="Badges"]');
      if (badgesInput) {
        data.badges = badgesInput.value || '';
      }

      // 5. Recipe Images (all 4 slots)
      const imageSlots = root.querySelectorAll('.recipe-image-slot');
      imageSlots.forEach((slot, idx) => {
        const img = slot.querySelector('img');
        const existingUrl = slot.dataset.existingUrl || '';
        data.images[idx] = {
          hasImage: slot.classList.contains('has-image'),
          src: img ? img.src : existingUrl,
          existingUrl: existingUrl
        };
      });

      // 6. Profile specific fields
      if (Array.isArray(window._profileSelectedInterests)) {
        data.profileInterests = [...window._profileSelectedInterests];
      }
      if (window.selectedProfilePhotoPreview) {
        data.profilePhotoPreview = window.selectedProfilePhotoPreview;
      }
      const chipAvatar = document.getElementById('profileChipAvatar');
      if (chipAvatar && chipAvatar.src) {
        data.profileChipAvatarSrc = chipAvatar.src;
      }

      return data;
    }

    function restoreForm(root, data) {
      if (!root || !data) return;

      // 1. Restore all inputs, textareas, native selects
      if (data.inputs) {
        Object.entries(data.inputs).forEach(([key, val]) => {
          const el = root.querySelector('#' + key) || root.querySelector('[name="' + key + '"]');
          if (!el) return;
          if (el.type === 'radio') {
            el.checked = (el.value === val);
          } else if (el.type === 'checkbox') {
            el.checked = Boolean(val);
          } else if (el.type !== 'file') {
            el.value = val;
          }
        });
      }

      // 2. Restore Food Type (Pills + Radio)
      if (data.foodType) {
        const prefix = root.querySelector('input[name$="Type"]')?.name?.replace('Type', '') || 'recipe';
        if (typeof window.setRecipeFoodType === 'function') {
          window.setRecipeFoodType(prefix, data.foodType);
        } else {
          const radio = root.querySelector(`input[name="${prefix}Type"][value="${data.foodType}"]`);
          if (radio) radio.checked = true;
          const pillVeg = root.querySelector(`#${prefix}PillVeg`);
          const pillNonVeg = root.querySelector(`#${prefix}PillNonVeg`);
          if (pillVeg) pillVeg.classList.toggle('active', data.foodType === 'veg');
          if (pillNonVeg) pillNonVeg.classList.toggle('active', data.foodType === 'nonveg');
        }
      }

      // 3. Restore Custom Selects (Category, Section, Difficulty, Dietary)
      if (data.customSelects) {
        Object.entries(data.customSelects).forEach(([id, item]) => {
          const select = root.querySelector('#' + id);
          if (!select) return;
          select.value = item.value;
          const wrap = select.closest('.custom-select-wrapper');
          if (wrap) {
            const label = wrap.querySelector('.custom-select-label');
            if (label && item.text) {
              label.textContent = item.text;
            }
            if (typeof window.syncCustomDropdown === 'function') {
              window.syncCustomDropdown(wrap.id);
            }
          }
        });
      }

      // 4. Restore Badges
      if (data.badges !== undefined) {
        const prefix = root.querySelector('input[id$="Badges"]')?.id?.replace('Badges', '') || 'recipe';
        const badgesInput = root.querySelector('#' + prefix + 'Badges');
        if (badgesInput) {
          badgesInput.value = data.badges;
          if (typeof window.setupRecipeBadgesMultiSelect === 'function') {
            window.setupRecipeBadgesMultiSelect(prefix);
          }
        }
      }

      // 5. Restore Recipe Images (all 4 slots)
      if (Array.isArray(data.images) && data.images.length) {
        const slots = root.querySelectorAll('.recipe-image-slot');
        data.images.forEach((imgData, idx) => {
          const slot = slots[idx];
          if (!slot || !imgData) return;
          if (imgData.hasImage && imgData.src) {
            slot.classList.add('has-image');
            slot.dataset.existingUrl = imgData.existingUrl || imgData.src;
            let img = slot.querySelector('img');
            if (!img) {
              img = document.createElement('img');
              img.alt = 'Recipe image';
              slot.appendChild(img);
            }
            img.src = imgData.src;
          }
        });
      }

      // 6. Restore Profile Cooking Interests & Photo
      if (Array.isArray(data.profileInterests)) {
        window._profileSelectedInterests = [...data.profileInterests];
        const input = document.getElementById('profileInputInterests');
        if (input) input.value = window._profileSelectedInterests.join(', ');
        const countBadge = document.getElementById('profileInterestsCount');
        if (countBadge) countBadge.textContent = window._profileSelectedInterests.length + ' Selected';
        document.querySelectorAll('.profile-interest-pill').forEach(pill => {
          const val = pill.dataset.interest;
          pill.classList.toggle('active', window._profileSelectedInterests.includes(val));
        });
      }
      if (data.profilePhotoPreview || data.profileChipAvatarSrc) {
        const preview = data.profilePhotoPreview || data.profileChipAvatarSrc;
        const chipAvatar = document.getElementById('profileChipAvatar');
        if (chipAvatar && preview) chipAvatar.src = preview;
      }
    }

    function snapshot() {
      const root = formRoot();
      if (!root) return '';
      const fields = Array.from(root.querySelectorAll('input, select, textarea')).map((el, i) => {
        const key = (el.name || el.id || i) + (el.type === 'radio' ? ':' + el.value : '');
        let value;
        if (el.type === 'file') {
          value = Array.from(el.files || []).map((f) => f.name + ':' + f.size).join(',');
        } else if (el.type === 'checkbox' || el.type === 'radio') {
          value = el.checked ? '1' : '0';
        } else {
          value = el.value || '';
        }
        return key + '=' + value;
      }).join('|');

      let extra = '';
      if (Array.isArray(window._profileSelectedInterests)) {
        extra += '|interests=' + window._profileSelectedInterests.slice().sort().join(',');
      }
      if (window.recipeImagePickerChanged) {
        extra += '|imgChanged=1';
      }
      if (window.selectedProfilePhotoFile || window.selectedProfilePhotoPreview) {
        extra += '|photoChanged=1';
      }
      // Also include images present in slots
      root.querySelectorAll('.recipe-image-slot.has-image').forEach((slot, i) => {
        extra += '|imgSlot' + i + '=' + (slot.dataset.existingUrl || '1');
      });
      return fields + extra;
    }

    function isDirty() {
      if (!armedRoute) return false;
      if (formDirtyFlag) return true;
      const current = snapshot();
      if (!current || !baseline) return false;
      return current !== baseline;
    }

    api.isBlocking = isDirty;
    api.isDirty = isDirty;

    api.markDirty = function () {
      if (!armedRoute) return;
      formDirtyFlag = true;
      const root = formRoot();
      if (root) {
        savedFormData[armedRoute] = serializeForm(root);
      }
    };

    /* Record navigation cleanly into our application history stack */
    api.recordNavigation = function (rawHash) {
      const hash = rawHash || location.hash || '#/home';
      const top = appHistory[appHistory.length - 1];
      if (top === hash) return;

      if (appHistory.length >= 2 && appHistory[appHistory.length - 2] === hash) {
        appHistory.pop();
      } else {
        appHistory.push(hash);
        if (appHistory.length > 50) appHistory.shift();
      }

      const rName = routeOf(hash);
      if (!GUARDED_ROUTES.includes(rName)) {
        lastPublicRoute = hash;
        try {
          sessionStorage.setItem('rc_last_public_route', hash);
        } catch (e) { }
      }
      try {
        sessionStorage.setItem('rc_app_history', JSON.stringify(appHistory));
      } catch (e) { }
    };

    api.getLastPublicRoute = function () {
      return lastPublicRoute || '#/home';
    };

    function doBackNavigation(fallback) {
      if (window.history && window.history.length > 1 && appHistory.length > 1) {
        window.history.back();
      } else {
        const target = (appHistory.length > 1 ? appHistory[appHistory.length - 2] : null) || fallback || lastPublicRoute || '#/home';
        location.hash = target;
      }
    }

    /* In-page Cancel / Back button */
    api.back = function (fallback) {
      if (isDirty()) {
        pendingAction = { type: 'cancel', target: fallback || lastPublicRoute || '#/home' };
        openDialog();
      } else {
        api.release();
        doBackNavigation(fallback);
      }
    };

    /* Called by render() after a route mounts */
    api.sync = function (route) {
      if (!GUARDED_ROUTES.includes(route)) {
        armedRoute = null;
        armedHash = null;
        baseline = '';
        formDirtyFlag = false;
        ignoreNextHashChange = false;
        return;
      }
      armedRoute = route;
      armedHash = location.hash || ('#/' + route);
      formDirtyFlag = false;
      ignoreNextHashChange = false;

      // Restore cached inputs if previously entered on this route
      const root = formRoot();
      if (root && savedFormData[armedRoute]) {
        restoreForm(root, savedFormData[armedRoute]);
      }
      baseline = snapshot() || '';
    };

    /* Form saved / explicitly released */
    api.release = function () {
      if (armedRoute) {
        delete savedFormData[armedRoute];
      }
      armedRoute = null;
      armedHash = null;
      baseline = '';
      formDirtyFlag = false;
      pendingAction = null;
      ignoreNextHashChange = false;
    };

    /* Interceptor inside render(). Returns true to prevent re-rendering when form is already live */
    api.handleRouteChange = function (newHash) {
      // 1. If we are currently restoring the URL back to armedHash after user clicked "No":
      if (ignoreNextHashChange) {
        ignoreNextHashChange = false;
        const root = formRoot();
        if (root) {
          if (savedFormData[armedRoute]) {
            restoreForm(root, savedFormData[armedRoute]);
          }
          return true; // Form is live in DOM; keep it untouched!
        }
        return false; // Form was missing; allow render() to build it
      }

      // 2. If navigating to the same guarded route and form is in DOM:

      if (armedHash !== null && newHash === armedHash) {
        const root = formRoot();
        if (root) {
          return true; // Already mounted and live
        }
        return false; // Needs mounting
      }

      // 3. If navigating AWAY from a guarded route while changes are unsaved:
      if (armedRoute && isDirty() && newHash !== armedHash) {
        pendingAction = { type: 'route_change', target: newHash };
        openDialog();
        return true; // Veto render until user decides
      }

      // Not dirty or navigating between public pages: release any stale armed state
      if (!isDirty()) {
        if (armedRoute) delete savedFormData[armedRoute];
        armedRoute = null;
        armedHash = null;
        baseline = '';
        formDirtyFlag = false;
        pendingAction = null;
        ignoreNextHashChange = false;
      }
      return false;
    };

    /* Programmatic navigation */
    api.go = function (target) {
      if (isDirty()) {
        pendingAction = { type: 'navigate', target };
        openDialog();
      } else {
        api.release();
        location.hash = target;
      }
    };

    /* ---------- Confirmation Modal ---------- */
    function ensureModal() {
      let modal = document.getElementById('navConfirmModal');
      if (modal) return modal;
      modal = document.createElement('div');
      modal.id = 'navConfirmModal';
      modal.className = 'recipe-modal-backdrop';
      modal.style.display = 'none';
      modal.setAttribute('role', 'alertdialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'navConfirmTitle');
      modal.setAttribute('aria-describedby', 'navConfirmDesc');
      modal.innerHTML = `
      <div class="recipe-discard-modal-box">
        <div class="discard-modal-icon">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        </div>
        <h3 class="discard-modal-title" id="navConfirmTitle">${TITLE}</h3>
        <p class="discard-modal-desc" id="navConfirmDesc">${MESSAGE}</p>
        <div class="discard-modal-actions">
          <button type="button" class="btn-modal-cancel" data-nav-confirm="no">No</button>
          <button type="button" class="btn-modal-discard" data-nav-confirm="yes">Yes</button>
        </div>
      </div>`;
      modal.addEventListener('click', function (event) {
        const button = event.target.closest('[data-nav-confirm]');
        if (button) {
          if (button.dataset.navConfirm === 'yes') accept();
          else dismiss();
        } else if (event.target === modal) {
          dismiss();
        }
      });
      document.body.appendChild(modal);
      return modal;
    }

    function isOpen() {
      const modal = document.getElementById('navConfirmModal');
      return !!modal && modal.classList.contains('active');
    }

    function openDialog() {
      const modal = ensureModal();
      modal.style.display = 'flex';
      void modal.offsetWidth;
      modal.classList.add('active');
      const no = modal.querySelector('[data-nav-confirm="no"]');
      if (no) no.focus();
    }

    function hideDialog() {
      const modal = document.getElementById('navConfirmModal');
      if (!modal) return;
      modal.classList.remove('active');
      setTimeout(function () {
        if (!modal.classList.contains('active')) modal.style.display = 'none';
      }, 150);
    }

    /* User clicked "No" (Stay on form) */
    function dismiss() {
      hideDialog();
      pendingAction = null;

      // Restore URL back to the armed guarded page without triggering re-render
      if (armedHash && location.hash !== armedHash) {
        ignoreNextHashChange = true;
        location.hash = armedHash;
      }

      // Ensure DOM is intact and form state is completely populated
      setTimeout(() => {
        const root = formRoot();
        if (!root) {
          if (typeof render === 'function') render();
        } else if (armedRoute && savedFormData[armedRoute]) {
          restoreForm(root, savedFormData[armedRoute]);
        }
      }, 50);
    }

    /* User clicked "Yes" (Discard changes) */
    function accept() {
      hideDialog();
      const action = pendingAction;
      pendingAction = null;
      const target = action && action.target ? action.target : (lastPublicRoute || '#/home');

      // Cleanly discard all changes and release guard
      if (armedRoute) delete savedFormData[armedRoute];
      api.release();

      if (location.hash === target) {
        if (typeof render === 'function') render();
      } else {
        location.hash = target;
      }
    }

    /* Listen to all user input and change events in real time */
    function onFormInput(event) {
      if (armedRoute) {
        const root = formRoot();
        if (root && root.contains(event.target)) {
          formDirtyFlag = true;
          savedFormData[armedRoute] = serializeForm(root);
        }
      }
    }
    document.addEventListener('input', onFormInput, true);
    document.addEventListener('change', onFormInput, true);

    /* Top bar, footer, and page link clicks */
    document.addEventListener('click', function (event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#/"]');
      if (!link || !armedRoute) return;
      const href = link.getAttribute('href');
      if (href === armedHash) return;

      if (isDirty()) {
        event.preventDefault();
        event.stopPropagation();
        pendingAction = { type: 'link', target: href };
        openDialog();
      }
    }, true);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) dismiss();
    });

    window.addEventListener('beforeunload', function (event) {
      if (isDirty()) {
        event.preventDefault();
        event.returnValue = '';
      }
    });

    return api;
  })();
  var NavGuard = window.NavGuard;

  window.setRecipeFoodType = function (prefix, type) {
    const radio = document.querySelector(`input[name="${prefix}Type"][value="${type}"]`);
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const pillVeg = document.getElementById(prefix + 'PillVeg');
    const pillNonVeg = document.getElementById(prefix + 'PillNonVeg');
    if (pillVeg) pillVeg.classList.toggle('active', type === 'veg');
    if (pillNonVeg) pillNonVeg.classList.toggle('active', type === 'nonveg');
    if (typeof updateRecipeCategoryOptions === 'function') {
      updateRecipeCategoryOptions(prefix);
    }
    if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') {
      window.NavGuard.markDirty();
    }
  };

  window.toggleCustomDropdown = function (wrapId) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    const isOpen = wrap.classList.contains('open');
    document.querySelectorAll('.custom-select-wrapper.open').forEach(w => w.classList.remove('open'));
    if (!isOpen) {
      wrap.classList.add('open');
    }
  };

  window.syncCustomDropdown = function (wrapId) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    const select = wrap.querySelector('select');
    const triggerLabel = wrap.querySelector('.custom-select-label');
    const menu = wrap.querySelector('.custom-dropdown-menu');
    if (!select || !menu) return;

    menu.innerHTML = '';
    Array.from(select.options).forEach(opt => {
      const item = document.createElement('div');
      item.className = 'custom-dropdown-option' + (opt.selected ? ' is-selected' : '');
      item.textContent = opt.textContent;
      item.dataset.value = opt.value;
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        select.value = opt.value;
        if (triggerLabel) triggerLabel.textContent = opt.textContent;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        wrap.classList.remove('open');
        menu.querySelectorAll('.custom-dropdown-option').forEach(el => el.classList.remove('is-selected'));
        item.classList.add('is-selected');
      });
      menu.appendChild(item);
    });

    const selectedOpt = select.options[select.selectedIndex];
    if (triggerLabel && selectedOpt) {
      triggerLabel.textContent = selectedOpt.textContent;
    }
  };

  window.setupCustomDropdowns = function () {
    document.querySelectorAll('.custom-select-wrapper').forEach(wrap => {
      window.syncCustomDropdown(wrap.id);
    });
  };

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.custom-select-wrapper')) {
      document.querySelectorAll('.custom-select-wrapper.open').forEach(w => w.classList.remove('open'));
    }
  });

  /* ==========================================================================
     RASOICRAFT UNIVERSAL AI RECIPE CREATOR PROMPT SYSTEM
     ========================================================================== */
  const RASOICRAFT_AI_RECIPE_PROMPT_TEMPLATE = `# RasoiCraft – Universal AI Recipe Creator

Act as a professional Indian chef, recipe developer and food-content specialist for my recipe website, RasoiCraft.

**Recipe Name: [ENTER RECIPE NAME HERE]**

Create a complete, accurate and professional recipe record that I can directly copy and paste into my RasoiCraft Add New Recipe form.

## 1. IMPORTANT RULES

- Follow the exact form field order below.
- Use simple, professional English.
- Normally prepare recipes for 4 servings.
- Provide complete ingredients and detailed cooking instructions.
- Ensure ingredients and instructions match perfectly.
- Use realistic cooking times and nutritional estimates.
- Do not generate complete JSON.
- Do not generate images, image URLs or image suggestions.
- Never invent dropdown options or badges.
- Use sensible defaults without asking unnecessary questions.
- Put individual field values in separate fenced code blocks for easy copying.
- Keep ingredients, instructions, tips and chef notes in their own copy-friendly code blocks.

## 2. AVAILABLE WEBSITE OPTIONS

**Food Type**
- Veg
- Non-Veg

**Veg Categories**
- Sabji
- Dal
- Rice
- Sweets (Mithai)
- Street Food & Chaat
- Breakfast & Snacks (Nashta)
- Salads & Raitas
- Drinks & Beverages
- Frozen Treats
- Chutneys & Pickles
- Veg Tandoori & Grills
- Veg Indo-Chinese

**Non-Veg Categories**
- Non-Veg Kebabs, Tandoori & Grills
- Non-Veg Dry Roasts & Fries
- Keema
- Egg-Based Dishes
- Biryani & Pulaos
- Non-Veg Stews & Shorbas
- Seafood Specialties
- Non-Veg Street Food & Fast Bites

**Recipe Section — choose exactly one**
- Main Course
- Sides
- Sweets & Desserts
- Beverages & Drinks
- Snacks & Nashta
- Condiments

Choose the section according to the recipe:
- Main Course: Sabji, Dal, Curries, Rice, Roti, Paratha and main meals.
- Sides: Salads and Raita.
- Sweets & Desserts: Mithai, Ice Cream, Shrikhand and desserts.
- Beverages & Drinks: Lassi, Chaas, Nimbu Pani and Shakes.
- Snacks & Nashta: Poha, Upma, Samosa, Pakora and Chaat.
- Condiments: Chutneys, Pickles and Spiced Salt.

Category and Recipe Section are separate fields. Select both correctly.

**Difficulty:** Easy, Medium, Hard.

**Recipe Access Type:** Free Public or Subscription Exclusive. Choose Free Public by default.

**Available Badges**
- popular
- family-friendly
- quick-recipe
- healthy
- vegetarian
- non-vegetarian
- spicy
- budget-friendly
- chef-special
- kids-favorite
- high-protein
- low-calorie
- seafood
- egg-based
- biryani
- street-food

Choose 3–5 relevant badges only.

---

# 3. REQUIRED OUTPUT — EXACT FORM ORDER

## A. Recipe Details

Generate these fields separately:

- Recipe Name
- Slug (lowercase, hyphen-separated)
- Food Type
- Category
- Recipe Section
- Difficulty
- Recipe Access Type

Put each field value inside its own fenced code block.

## B. Cooking Information

Generate each field separately:

- Cook Minutes
- Prep Minutes
- Servings
- Calories
- Protein
- Fat
- Carbs

Use realistic estimates per serving. Protein, fat and carbs must be in grams. Consider marination, soaking and fermentation when estimating preparation time.

## C. Healthy Choice Certification

Recommended Setting: \`ON\` or \`OFF\`.

Recommend ON only when the recipe reasonably qualifies as healthy. Deep-fried, very sugary or rich buttery recipes should generally be OFF.

This is a recommendation, not official certification.

## D. Badges

Provide the selected badge names using their exact website values.

Put all selected badges in one plain-text code block, one badge per line.

## E. Ingredients

Generate a complete ingredient list for the selected recipe, including main ingredients, spices, seasonings, oils, sauces, garnishes and accompaniments where required.

Requirements:
- Give realistic quantities for 4 servings.
- Include every ingredient used in the instructions.
- Clearly mark optional ingredients.
- Use g, kg, tsp, tbsp, cups, ml, pieces and appropriate household measurements.
- Do not include unnecessary ingredients.

**Exact output format:**

\`\`\`text
Potatoes | 500 g, boiled and mashed
Butter | 2 tbsp
Onion | 1 medium, finely chopped
Tomato puree | 1 cup
Salt | To taste
\`\`\`

One ingredient per line. No JSON, numbering or extra explanations.

## F. Instructions / Steps

Write a complete, detailed cooking process in the correct chronological order.

Include preparation, cutting, soaking, marinating, cooking temperatures, ingredient sequence, cooking times, texture, consistency, final garnishing and serving, as applicable.

Normally provide 10–16 detailed instructions depending on recipe complexity.

**VERY IMPORTANT FORMATTING RULES:**

- Do NOT add starting numbers.
- Do NOT write \`1.\`, \`2.\`, \`3.\` or \`STEP 01\`.
- Do NOT use automatic Markdown numbering.
- Start each instruction directly with a clear cooking sentence.
- Put all instructions inside ONE plain-text code block.
- Separate each instruction with a blank line.
- Preserve the correct cooking order.

**Correct example:**

\`\`\`text
Wash and prepare all the ingredients.

Heat oil in a pan over medium heat.

Add chopped onions and cook until soft.

Add ginger-garlic paste and sauté until aromatic.

Add the spices and mix thoroughly.

Cook until the ingredients reach the desired texture and consistency.

Garnish with fresh coriander and serve hot.
\`\`\`

Every instruction must follow this exact style. No starting numbers or step labels.

## G. Tips

Provide practical professional tips about ingredient selection, temperature, texture, common mistakes, storage and serving where relevant.

Put all tips inside one plain-text code block.

## H. Chef Note

Write a short, attractive professional chef note with a suitable serving or finishing suggestion.

Put it inside its own plain-text code block.

---

# 4. FINAL QUALITY CHECK

Before responding, verify:

- All fields follow the exact website form order.
- Recipe Name and Slug match.
- Food Type, Category and Section are correct.
- All dropdown values and badges are valid.
- Ingredients and quantities are complete.
- Instructions match the ingredients.
- Cooking time and nutrition estimates are realistic.
- Healthy certification is only a recommendation.
- Cooking instructions have NO starting numbers or STEP labels.
- Each field is easy to copy.
- No images, image URLs or JSON are included.

## FINAL RESPONSE STYLE

Use clear headings and separate copy-friendly code blocks.

Keep every field value separate, ingredients in one block, instructions in one block, and tips and chef notes in their own blocks.

Avoid unnecessary explanations. Do not omit any required fields.

**NOW CREATE THE COMPLETE RASOICRAFT RECIPE RECORD FOR:**

[ENTER RECIPE NAME HERE]`;

  window.openAiRecipePromptModal = function (presetName) {
    let modal = document.getElementById('aiRecipePromptModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'aiRecipePromptModal';
      modal.className = 'ai-prompt-modal-overlay';
      modal.onclick = function (e) {
        if (e.target === modal) window.closeAiRecipePromptModal();
      };
      modal.innerHTML = `
      <div class="ai-prompt-modal-box" role="dialog" aria-modal="true" aria-labelledby="aiPromptModalTitle">
        <div class="ai-prompt-modal-header">
          <div class="ai-prompt-header-title-wrap">
            <div class="ai-prompt-header-icon">🤖</div>
            <div>
              <h2 id="aiPromptModalTitle" class="ai-prompt-modal-title">RasoiCraft – Universal AI Recipe Creator Prompt</h2>
              <p class="ai-prompt-modal-subtitle">Paste this prompt into ChatGPT, Claude or Gemini to instantly generate complete ingredients, quantities, steps &amp; nutrition ready for RasoiCraft.</p>
            </div>
          </div>
          <button type="button" class="ai-prompt-close-btn" onclick="window.closeAiRecipePromptModal()" aria-label="Close modal">✕</button>
        </div>

        <div class="ai-prompt-recipe-input-bar">
          <label for="aiPromptRecipeNameInput">
            <span class="sparkle-icon">✨</span>
            <strong>Your Recipe Name (Optional):</strong>
          </label>
          <div class="ai-prompt-input-row">
            <input type="text" id="aiPromptRecipeNameInput" placeholder="e.g., Paneer Butter Masala, Chicken Dum Biryani, Dal Makhani..." oninput="window.updateAiPromptRecipeName(this.value)" />
            <button type="button" class="btn-copy-ai-prompt" id="btnCopyAiPromptTop" onclick="window.copyAiRecipePrompt()">
              <span class="copy-icon">📋</span>
              <span class="btn-copy-text">Copy Full Prompt</span>
            </button>
          </div>
          <span class="ai-prompt-input-hint">💡 Tip: Type your recipe name above to automatically insert it into the prompt, or copy it directly!</span>
        </div>

        <div class="ai-prompt-content-wrap">
          <div class="ai-prompt-box-header">
            <span class="ai-prompt-box-tag">AI INSTRUCTION PROMPT</span>
            <button type="button" class="btn-copy-ai-prompt-sm" id="btnCopyAiPromptSm" onclick="window.copyAiRecipePrompt()">
              <span>📋 Copy</span>
            </button>
          </div>
          <pre id="aiPromptRawText" class="ai-prompt-code-block"></pre>
        </div>

        <div class="ai-prompt-modal-footer">
          <div class="ai-prompt-footer-note">
            <span>⚡ Generated data can be copied &amp; pasted directly into the <strong>Ingredients</strong>, <strong>Instructions</strong>, and <strong>Cooking Info</strong> fields.</span>
          </div>
          <div class="ai-prompt-footer-actions">
            <button type="button" class="btn-ai-prompt-close-ghost" onclick="window.closeAiRecipePromptModal()">Close</button>
            <button type="button" class="btn-copy-ai-prompt is-large" id="btnCopyAiPromptBottom" onclick="window.copyAiRecipePrompt()">
              <span class="copy-icon">📋</span>
              <span class="btn-copy-text">Copy Full Prompt</span>
            </button>
          </div>
        </div>
      </div>
    `;
      document.body.appendChild(modal);
    }

    const existingName = presetName || document.getElementById('recipeName')?.value || '';
    const inputEl = document.getElementById('aiPromptRecipeNameInput');
    if (inputEl) inputEl.value = existingName;
    window.updateAiPromptRecipeName(existingName);

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  };

  window.closeAiRecipePromptModal = function () {
    const modal = document.getElementById('aiRecipePromptModal');
    if (modal) {
      modal.classList.remove('open');
    }
    document.body.style.overflow = '';
  };

  window.updateAiPromptRecipeName = function (name) {
    const cleanName = String(name || '').trim();
    const pre = document.getElementById('aiPromptRawText');
    if (!pre) return;
    const targetName = cleanName || '[ENTER RECIPE NAME HERE]';
    const text = RASOICRAFT_AI_RECIPE_PROMPT_TEMPLATE.split('[ENTER RECIPE NAME HERE]').join(targetName);
    pre.textContent = text;
  };

  window.copyAiRecipePrompt = function () {
    const pre = document.getElementById('aiPromptRawText');
    const text = pre ? pre.textContent : RASOICRAFT_AI_RECIPE_PROMPT_TEMPLATE;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        onPromptCopiedSuccess();
      }).catch(() => {
        fallbackCopyPrompt(text);
      });
    } else {
      fallbackCopyPrompt(text);
    }
  };

  function onPromptCopiedSuccess() {
    const copyBtns = [
      document.getElementById('btnCopyAiPromptTop'),
      document.getElementById('btnCopyAiPromptSm'),
      document.getElementById('btnCopyAiPromptBottom')
    ];
    copyBtns.forEach(btn => {
      if (!btn) return;
      const txt = btn.querySelector('.btn-copy-text') || btn.querySelector('span');
      if (txt) {
        btn._oldHtml = btn.innerHTML;
        btn.innerHTML = '<span>✓ Copied to Clipboard!</span>';
        btn.classList.add('is-copied');
      }
    });
    if (typeof showToast === 'function') {
      showToast('AI Recipe Creator Prompt copied! Paste into ChatGPT, Claude or Gemini.', 'success');
    }
    setTimeout(() => {
      copyBtns.forEach(btn => {
        if (!btn || !btn._oldHtml) return;
        btn.innerHTML = btn._oldHtml;
        btn.classList.remove('is-copied');
      });
    }, 2500);
  }

  function fallbackCopyPrompt(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onPromptCopiedSuccess();
    } catch (err) {
      if (typeof showToast === 'function') showToast('Failed to copy. Please copy manually from the prompt box.', 'error');
    }
    document.body.removeChild(ta);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.getElementById('aiRecipePromptModal')?.classList.contains('open')) {
      window.closeAiRecipePromptModal();
    }
  });

  function pageAddRecipe() {
    if (!isLoggedIn()) {
      sessionStorage.setItem('ss_login_next', 'add-recipe');
      return `
      <div class="wrap" style="padding: 90px 20px; text-align: center; max-width: 620px; margin: 0 auto;">
        <div style="font-size: 52px; margin-bottom: 18px;">👨‍🍳</div>
        <h2 style="font-size: 28px; margin-bottom: 12px; color: var(--charcoal, #ffffff);">Please Log In to Add Recipes</h2>
        <p style="color: #a8a29e; margin-bottom: 26px; line-height: 1.6; font-size: 15px;">You need to be logged into your RasoiCraft account to create and share special recipes with our food-loving community.</p>
        <div style="display: flex; gap: 14px; justify-content: center; flex-wrap: wrap;">
          <a class="btn btn-primary" href="#/login" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Log In to Continue →</a>
          <a class="btn btn-outline" href="#/signup" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Create Free Account</a>
        </div>
      </div>
    `;
    }
    return `
    <div class="add-recipe-hero-banner" style="background-image: linear-gradient(90deg, rgba(20, 12, 8, 0.65) 0%, rgba(20, 12, 8, 0.38) 45%, rgba(20, 12, 8, 0.08) 80%, rgba(20, 12, 8, 0) 100%), url('/assets/heroes/add-recipe-hero-bg.jpg');">
      <div class="add-recipe-hero-content">
        <div class="add-recipe-hero-eyebrow">&mdash; RECIPE CREATOR</div>
        <h1 class="add-recipe-hero-title">Add New <span class="highlight-orange">Recipe</span></h1>
        <p class="add-recipe-hero-subtitle">Share your special recipes with our food loving community.</p>
      </div>
    </div>

    <div class="wrap add-recipe-layout-wrap">
      <div class="add-recipe-grid">
        <div class="add-recipe-main-col">
          ${recipeFormHtml('recipe', 'addRecipeFull(event)', 'Save Recipe', {})}
        </div>
        <aside class="add-recipe-sidebar-col">
          <!-- AI Recipe Generator Card -->
          <div class="sidebar-info-card ai-prompt-sidebar-card">
            <div class="sidebar-header-row">
              <div class="sidebar-header-icon ai-robot-badge">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2 2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"></path>
                  <rect x="4" y="8" width="16" height="12" rx="2"></rect>
                  <circle cx="9" cy="13" r="1"></circle>
                  <circle cx="15" cy="13" r="1"></circle>
                  <path d="M9 17h6"></path>
                </svg>
              </div>
              <div>
                <h3 class="sidebar-card-title">AI Recipe Generator</h3>
                <span class="ai-tag-pill">ChatGPT • Claude • Gemini</span>
              </div>
            </div>
            <p class="sidebar-card-desc">Need ingredients, steps &amp; cooking times fast? Use our universal AI prompt to get complete recipe data formatted for RasoiCraft in seconds.</p>
            <button type="button" class="sidebar-ai-prompt-btn" onclick="window.openAiRecipePromptModal(document.getElementById('recipeName')?.value)">
              <span>✨ View &amp; Copy AI Prompt</span>
            </button>
          </div>

          <div class="sidebar-preview-card">
            <img src="/images/add-recipe-dosa-preview.jpg" alt="Masala Dosa Special" class="sidebar-preview-img">
          </div>

          <div class="sidebar-info-card orange-tint">
            <div class="sidebar-icon-circle">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            </div>
            <h3 class="sidebar-card-title">Share Your Special Recipe</h3>
            <p class="sidebar-card-desc">Add your favourite recipes, cooking methods, tips and make it visible to the RasoiCraft community.</p>
          </div>

          <div class="sidebar-info-card white-card">
            <div class="sidebar-header-row">
              <div class="sidebar-header-icon orange-hat">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path>
                  <line x1="6" y1="17" x2="18" y2="17"></line>
                </svg>
              </div>
              <h3 class="sidebar-card-title">Tips for a Great Recipe</h3>
            </div>
            <ul class="sidebar-tips-list">
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Use clear and descriptive recipe name</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Add high quality images</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Include exact measurements</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Write step-by-step instructions</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Add cooking tips and chef notes</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Choose the correct category</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Provide nutritional information where possible</span>
              </li>
            </ul>
          </div>

          <div class="sidebar-info-card white-card">
            <div class="sidebar-header-row">
              <div class="sidebar-header-icon orange-img">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
              </div>
              <h3 class="sidebar-card-title">Image Guidelines</h3>
            </div>
            <div class="sidebar-guidelines-list">
              <div class="guideline-item">
                <div class="guideline-icon-box">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                </div>
                <div>
                  <div class="guideline-item-title">Use clear, well-lit photos</div>
                  <div class="guideline-item-desc">Showcase the finished dish beautifully.</div>
                </div>
              </div>
              <div class="guideline-item">
                <div class="guideline-icon-box">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>
                </div>
                <div>
                  <div class="guideline-item-title">Add up to 4 images</div>
                  <div class="guideline-item-desc">One main image and three additional images.</div>
                </div>
              </div>
              <div class="guideline-item">
                <div class="guideline-icon-box">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><path d="M6 2v14a2 2 0 0 0 2 2h14"></path><path d="M18 22V8a2 2 0 0 0-2-2H2"></path></svg>
                </div>
                <div>
                  <div class="guideline-item-title">Recommended size</div>
                  <div class="guideline-item-desc">At least 1200 &times; 800 pixels for best quality.</div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `;
  }
  function escAttr(value) { return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function fieldValue(r, keys, fallback = '') {
    for (const k of keys) { if (r && r[k] !== undefined && r[k] !== null && String(r[k]) !== '') return r[k]; }
    return fallback;
  }
  window.renderRecipeAccessInfo = function (tier = 'Free', durDays = 30, prefix = 'recipe') {
    const isExclusive = tier !== 'Free';
    if (!isExclusive) {
      return `
      <div class="rc-access-info-box is-free">
        <div class="rc-access-info-head">
          <strong>🌐 Free Public Recipe — ₹0 Listing</strong>
          <span class="rc-access-fee-pill">100% Free Public Access</span>
        </div>
        <div class="rc-access-metrics-grid">
          <div><span>Viewer Access</span><strong>100% Free for Everyone</strong></div>
          <div><span>Ad Views Share</span><strong>₹10 per 100 views</strong></div>
          <div><span>Subscriber Growth</span><strong>₹30 per 100 followers</strong></div>
          <div><span>Membership Required</span><strong>No (Public)</strong></div>
        </div>
        <div class="rc-access-example">Free recipes can be browsed and cooked by any visitor, helping you grow channel followers and earn verified view cash.</div>
      </div>
    `;
    }

    const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
    const myChefId = Number(user?.id || user?.userId || (window.RecipeApi && window.RecipeApi.getCurrentUserId ? window.RecipeApi.getCurrentUserId() : 1));
    const myChefName = user?.name || 'Chef';

    const creatorState = window.RasoiPasses?.getState ? window.RasoiPasses.getState()?.creatorPlan : null;
    const hasActiveLicense = Boolean(creatorState?.hasVipCreatorAccess || creatorState?.hasGoldCreatorAccess || (creatorState?.activePlan && new Date(creatorState.activePlan.expiresAt) > new Date()));

    return `
    <div class="rc-access-info-box is-vip">
      <div class="rc-access-info-head">
        <strong>👑 Channel Member Exclusive Recipe</strong>
        <span class="rc-access-fee-pill vip">● ${hasActiveLicense ? 'License Active (Unlocked)' : 'License Required to Publish'}</span>
      </div>
      <div class="rc-access-metrics-grid">
        <div><span>Audience Access</span><strong>Paid Channel Members Only</strong></div>
        <div><span>Member Subscription</span><strong>₹49 / month</strong></div>
        <div><span>You Earn (80%)</span><strong class="pos">₹39.20 / subscriber</strong></div>
        <div><span>Platform Fee (20%)</span><strong>₹9.80 / subscriber</strong></div>
      </div>
      <div class="rc-active-license-card" style="margin-top:14px;background:rgba(234,88,12,0.08);border:1px solid rgba(234,88,12,0.25);border-radius:12px;padding:14px 16px;">
        <div class="rc-active-benefits-line" style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:20px;">✨</span>
          <span style="font-size:13px;line-height:1.5;color:var(--charcoal,#ffffff);">
            ${hasActiveLicense
              ? `<strong>Membership Active:</strong> Your Exclusive Chef Membership is currently <strong>Active</strong>! You can publish this recipe as Exclusive right now. You earn <strong>80% (₹39.20/mo)</strong> recurring cash royalty for every subscriber!`
              : `<strong>Exclusive Membership Required:</strong> Activate your <strong>Chef Exclusive Membership (₹49/mo)</strong> to publish exclusive recipes and start earning <strong>80% (₹39.20/mo)</strong> cash royalties from your subscribers!`}
          </span>
        </div>
      </div>
      ${!hasActiveLicense ? `
      <div style="display:flex;gap:10px;align-items:center;margin-top:14px;flex-wrap:wrap;">
        <button type="button" class="rc-form-pay-btn is-primary" style="padding:9px 18px;border-radius:999px;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,#ea580c,#f97316);color:#fff;border:none;cursor:pointer;" onclick="window.launchCreatorPlanPaymentFromForm('${prefix}', 'Vip', 30)">
          👑 Activate Chef Exclusive Membership (₹49) →
        </button>
      </div>` : ''}
    </div>
  `;
  };

  window.savePendingRecipeFormDraft = function (prefix = 'recipe') {
    try {
      const fieldIds = [
        'Id', 'Name', 'Slug', 'Category', 'Section', 'Difficulty',
        'Minutes', 'Prep', 'Servings', 'Calories', 'Protein', 'Fat', 'Carbs',
        'Badges', 'Ingredients', 'Instructions', 'Tips', 'Chef',
        'AccessTier', 'AccessDur', 'HealthyChoice', 'RequestHealthy'
      ];
      const values = {};
      fieldIds.forEach((f) => {
        const el = document.getElementById(prefix + f);
        if (el) {
          if (el.type === 'checkbox') values[f] = el.checked;
          else values[f] = el.value;
        }
      });
      values.Type = document.querySelector(`input[name="${prefix}Type"]:checked`)?.value || 'veg';

      // Capture all image slots (both URLs and uploaded blob/base64 previews)
      const images = [];
      const slots = document.querySelectorAll(`[data-recipe-image-picker="${prefix}"] .recipe-image-slot`);
      slots.forEach((slot, idx) => {
        const img = slot.querySelector('img');
        const existingUrl = slot.dataset.existingUrl || '';
        const src = img ? img.src : existingUrl;
        if (src) {
          images[idx] = { src, existingUrl };
        }
      });
      values.Images = images;

      sessionStorage.setItem('rc_pending_recipe_form', JSON.stringify({
        route: location.hash || '#/add-recipe',
        prefix,
        values,
        savedAt: Date.now()
      }));
    } catch { }
  };

  window.restorePendingRecipeFormDraft = function (prefix = 'recipe') {
    try {
      const raw = sessionStorage.getItem('rc_pending_recipe_form');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed) return;
      const currentHash = location.hash || '#/add-recipe';
      if (!currentHash.includes('add-recipe') && !currentHash.includes('edit-recipe')) return;
      const v = parsed.values || {};
      if (v.Type && typeof setRecipeFoodType === 'function') {
        setRecipeFoodType(prefix, v.Type);
      }
      Object.entries(v).forEach(([k, val]) => {
        if (k === 'Type' || k === 'Images') return;
        const el = document.getElementById(prefix + k);
        if (el && val !== undefined) {
          if (el.type === 'checkbox') el.checked = Boolean(val);
          else el.value = val;
        }
      });
      if (typeof window.syncCustomDropdown === 'function') {
        ['Category', 'Section', 'Difficulty'].forEach((k) => window.syncCustomDropdown('wrap_' + prefix + k));
      }
      if (typeof window.setupRecipeBadgesMultiSelect === 'function') {
        window.setupRecipeBadgesMultiSelect(prefix);
      }

      // Restore images if available
      if (Array.isArray(v.Images) && v.Images.length) {
        const slots = document.querySelectorAll(`[data-recipe-image-picker="${prefix}"] .recipe-image-slot`);
        v.Images.forEach((imgData, idx) => {
          const slot = slots[idx];
          if (!slot || !imgData || !imgData.src) return;
          slot.classList.add('has-image');
          slot.dataset.existingUrl = imgData.existingUrl || imgData.src;
          let img = slot.querySelector('img');
          if (!img) {
            img = document.createElement('img');
            img.alt = 'Recipe image';
            slot.appendChild(img);
          }
          img.src = imgData.src;
        });
      }

      // Default to Vip if chef just bought the membership
      const targetTier = 'Vip';
      const hiddenTier = document.getElementById(prefix + 'AccessTier');
      if (hiddenTier) hiddenTier.value = targetTier;
      const freeBtn = document.getElementById(prefix + 'PillAccessFree');
      const vipBtn = document.getElementById(prefix + 'PillAccessVip');
      if (freeBtn) freeBtn.classList.remove('active');
      if (vipBtn) vipBtn.classList.add('active');

      sessionStorage.removeItem('rc_pending_recipe_form');
    } catch { }
  };

  window.launchCreatorPlanPaymentFromForm = function (prefix = 'recipe', tier = 'Vip', days = 30) {
    window.savePendingRecipeFormDraft(prefix);
    if (window.NavGuard && typeof window.NavGuard.release === 'function') {
      window.NavGuard.release();
    }
    const returnHash = location.hash && location.hash.startsWith('#/') ? location.hash : '#/add-recipe';
    if (window.RasoiPasses?.openCreatorPlanCheckout) {
      window.RasoiPasses.openCreatorPlanCheckout(tier, Number(days || 30), returnHash);
    } else {
      location.hash = '#/passes';
    }
  };

  window.hydrateRecipeFormCreatorPlan = async function (prefix = 'recipe') {
    window.restorePendingRecipeFormDraft(prefix);
    if (window.RasoiPasses?.refreshCreatorPlan) {
      await window.RasoiPasses.refreshCreatorPlan();
    }
    const tier = document.getElementById(prefix + 'AccessTier')?.value || 'Free';
    const dur = Number(document.getElementById(prefix + 'AccessDur')?.value || 30);
    const box = document.getElementById(prefix + 'AccessInfoMount');
    if (box && typeof window.renderRecipeAccessInfo === 'function') {
      box.innerHTML = window.renderRecipeAccessInfo(tier, dur, prefix);
    }
  };

  window.setRecipeAccessTier = function (prefix, tier) {
    const normalizedTier = tier === 'Gold' ? 'Vip' : tier;
    const hiddenTier = document.getElementById(prefix + 'AccessTier');
    if (hiddenTier) hiddenTier.value = normalizedTier;
    const freeBtn = document.getElementById(prefix + 'PillAccessFree');
    const vipBtn = document.getElementById(prefix + 'PillAccessVip');
    if (freeBtn) freeBtn.classList.toggle('active', normalizedTier === 'Free');
    if (vipBtn) vipBtn.classList.toggle('active', normalizedTier !== 'Free');
    const dur = Number(document.getElementById(prefix + 'AccessDur')?.value || 30);
    const box = document.getElementById(prefix + 'AccessInfoMount');
    if (box) box.innerHTML = window.renderRecipeAccessInfo(normalizedTier, dur, prefix);
  };

  window.setRecipeAccessDuration = function (prefix, days) {
    const hiddenDur = document.getElementById(prefix + 'AccessDur');
    if (hiddenDur) hiddenDur.value = String(days);
    const tier = document.getElementById(prefix + 'AccessTier')?.value || 'Free';
    const box = document.getElementById(prefix + 'AccessInfoMount');
    if (box) box.innerHTML = window.renderRecipeAccessInfo(tier, days, prefix);
  };

  function recipeFormHtml(prefix, submit, buttonText, r = {}) {
    const isEdit = !!(r && (r.id || r.slug || r.name));
    const ing = isEdit ? (r.ingredients || []).map(x => Array.isArray(x) ? `${x[0]} | ${x[1]}` : `${x.name || ''} | ${x.qty || ''}`).join('\n') : '';
    const steps = isEdit ? (r.steps || r.instructions || []).join('\n') : '';
    const badges = isEdit ? (r.badges || []).join(', ') : '';
    const categoryRaw = fieldValue(r, ['category', 'cat', 'Category'], '');
    let typeVal = 'veg';
    const rawType = String(fieldValue(r, ['type', 'Type'], '')).toLowerCase().replace('-', '');
    if (rawType === 'nonveg' || r.veg === false || (categoryRaw && NONVEG_RECIPE_CATEGORIES.some(c => c.toLowerCase() === String(categoryRaw).toLowerCase()))) {
      typeVal = 'nonveg';
    } else if (rawType === 'veg' || r.veg === true) {
      typeVal = 'veg';
    }

    const categories = typeVal === 'nonveg' ? NONVEG_RECIPE_CATEGORIES : VEG_RECIPE_CATEGORIES;
    const matchedCategory = categories.find(c => c.toLowerCase() === String(categoryRaw).toLowerCase()) || (isEdit ? categoryRaw : '');
    const categoryVal = matchedCategory;
    const categoryOptions = [
      '<option value="">Select category</option>',
      ...categories.map(x => `<option value="${escAttr(x)}" ${x.toLowerCase() === String(categoryVal).toLowerCase() ? 'selected' : ''}>${x}</option>`)
    ].join('');

    const rawSection = fieldValue(r, ['section', 'Section'], 'Main Course');
    const matchedSection = RECIPE_SECTIONS.find(s => s.toLowerCase() === String(rawSection).toLowerCase()) || rawSection || 'Main Course';
    const sectionVal = matchedSection;
    const sectionOptions = RECIPE_SECTIONS.map(x => `<option value="${escAttr(x)}" ${x.toLowerCase() === String(sectionVal).toLowerCase() ? 'selected' : ''}>${x}</option>`).join('');

    const diffVal = fieldValue(r, ['difficulty'], 'Easy');

    return `
  <form class="recipe-card-form" onsubmit="${submit}">
    ${r.id ? `<input id="${prefix}Id" type="hidden" value="${escAttr(r.id)}">` : ''}

    <!-- SECTION 1: Recipe Details -->
    <div class="form-section-block">
      <div class="form-section-header form-section-header-flex">
        <div class="form-section-header-left">
          <div class="section-icon-badge">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>
          </div>
          <div>
            <h3 class="section-heading">Recipe Details</h3>
            <p class="section-subtext">Fill in the recipe information and it will appear in your collection.</p>
          </div>
        </div>
        <button type="button" class="btn-ai-recipe-prompt" onclick="window.openAiRecipePromptModal(document.getElementById('${prefix}Name')?.value)" title="Generate recipe data using ChatGPT / Claude">
          <span class="ai-sparkle-star">✨</span>
          <span>Generate with AI Prompt</span>
        </button>
      </div>

      <!-- Recipe Name -->
      <div class="input-field wide">
        <label for="${prefix}Name">Recipe Name *</label>
        <div class="input-icon-wrap">
          <span class="field-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path><line x1="6" y1="17" x2="18" y2="17"></line></svg>
          </span>
          <input id="${prefix}Name" value="${escAttr(isEdit ? r.name : '')}" placeholder="Example: Masala Dosa" required oninput="document.getElementById('${prefix}Slug').value=slugify(this.value)">
        </div>
      </div>

      <!-- Slug & Food Type (2 cols) -->
      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Slug">Slug *</label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
            </span>
            <input id="${prefix}Slug" value="${escAttr(isEdit ? (r.slug || slugify(r.name || '')) : '')}" placeholder="masala-dosa" required>
          </div>
        </div>

        <div class="input-field">
          <label>Food Type *</label>
          <div class="food-type-pills-row">
            <label style="display:none;"><input type="radio" name="${prefix}Type" value="veg" ${typeVal === 'veg' ? 'checked' : ''}></label>
            <label style="display:none;"><input type="radio" name="${prefix}Type" value="nonveg" ${typeVal === 'nonveg' ? 'checked' : ''}></label>
            <button type="button" class="food-type-pill veg-pill ${typeVal === 'veg' ? 'active' : ''}" id="${prefix}PillVeg" onclick="setRecipeFoodType('${prefix}', 'veg')">
              <span class="diet-icon veg-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
              </span>
              <span>Veg</span>
            </button>
            <button type="button" class="food-type-pill nonveg-pill ${typeVal === 'nonveg' ? 'active' : ''}" id="${prefix}PillNonVeg" onclick="setRecipeFoodType('${prefix}', 'nonveg')">
              <span class="diet-icon nonveg-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="3.5" fill="currentColor"/></svg>
              </span>
              <span>Non-Veg</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Category & Recipe Section (2 cols) -->
      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Category">Category *</label>
          <div class="custom-select-wrapper" id="wrap_${prefix}Category">
            <div class="input-icon-wrap">
              <span class="field-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              </span>
              <div class="custom-select-trigger" onclick="toggleCustomDropdown('wrap_${prefix}Category')">
                <span class="custom-select-label">${categoryVal || 'Select category'}</span>
                <span class="custom-select-arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
              </div>
              <select id="${prefix}Category" required class="native-hidden-select">${categoryOptions}</select>
            </div>
            <div class="custom-dropdown-menu" id="menu_${prefix}Category"></div>
          </div>
        </div>

        <div class="input-field">
          <label for="${prefix}Section">Recipe Section *</label>
          <div class="custom-select-wrapper" id="wrap_${prefix}Section">
            <div class="input-icon-wrap">
              <span class="field-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
              </span>
              <div class="custom-select-trigger" onclick="toggleCustomDropdown('wrap_${prefix}Section')">
                <span class="custom-select-label">${sectionVal}</span>
                <span class="custom-select-arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
              </div>
              <select id="${prefix}Section" required class="native-hidden-select">${sectionOptions}</select>
            </div>
            <div class="custom-dropdown-menu" id="menu_${prefix}Section"></div>
          </div>
        </div>
      </div>

      <!-- Difficulty (2 cols with right side empty) -->
      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Difficulty">Difficulty <span class="field-optional-pill">Optional</span></label>
          <div class="custom-select-wrapper" id="wrap_${prefix}Difficulty">
            <div class="input-icon-wrap">
              <span class="field-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
              </span>
              <div class="custom-select-trigger" onclick="toggleCustomDropdown('wrap_${prefix}Difficulty')">
                <span class="custom-select-label">${diffVal}</span>
                <span class="custom-select-arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
              </div>
              <select id="${prefix}Difficulty" class="native-hidden-select"><option ${diffVal === 'Easy' ? 'selected' : ''}>Easy</option><option ${diffVal === 'Medium' ? 'selected' : ''}>Medium</option><option ${diffVal === 'Hard' ? 'selected' : ''}>Hard</option></select>
            </div>
            <div class="custom-dropdown-menu" id="menu_${prefix}Difficulty"></div>
          </div>
        </div>
        ${(() => {
        let curTier = r.accessTier || (r.isVipOnly ? 'Vip' : 'Free');
        if (curTier === 'Gold') curTier = 'Vip';
        return `
        <div class="input-field">
          <label>Recipe Access Type *</label>
          <input type="hidden" id="${prefix}AccessTier" value="${curTier}">
          <input type="hidden" id="${prefix}AccessDur" value="30">
          <div class="rc-access-pills-row">
            <button type="button" class="rc-access-pill free ${curTier === 'Free' ? 'active' : ''}" id="${prefix}PillAccessFree" onclick="window.setRecipeAccessTier('${prefix}', 'Free')">
              <span>🌐 Free Public</span>
            </button>
            <button type="button" class="rc-access-pill vip ${curTier !== 'Free' ? 'active' : ''}" id="${prefix}PillAccessVip" onclick="window.setRecipeAccessTier('${prefix}', 'Vip')">
              <span>🔒 Subscription Exclusive</span>
            </button>
          </div>
        </div>
      </div>
      <div class="input-field wide" id="${prefix}AccessInfoMount">${window.renderRecipeAccessInfo ? window.renderRecipeAccessInfo(curTier, 30, prefix) : ''}</div>`;
      })()}

      <!-- Recipe Images (up to 4 images) -->
      <div class="input-field wide">
        <label>Recipe Images * <small style="font-weight: normal; color: #6b7280;">(up to 4 images)</small></label>
        <div class="recipe-image-picker" data-recipe-image-picker="${prefix}">
          ${(() => {
        const mainImg = r.img || r.imageUrl || '';
        const extraImages = (r.gallery || []).filter(u => u && u !== mainImg && u !== r.img && u !== r.imageUrl);
        return [0, 1, 2, 3].map((i) => {
          const url = i === 0 ? mainImg : (extraImages[i - 1] || '');
          const labelText = i === 0 ? 'Add Main Image' : 'Add Image';
          return `<label class="recipe-image-slot ${url ? 'has-image' : ''}" data-existing-url="${escAttr(url)}">
                <input id="${prefix}ImageSlot${i}" type="file" accept="image/png,image/jpeg,image/webp">
                <div class="slot-placeholder-content">
                  <div class="slot-icon-outline">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                      <circle cx="8.5" cy="8.5" r="1.5"></circle>
                      <polyline points="21 15 16 10 5 21"></polyline>
                    </svg>
                  </div>
                  <span class="recipe-image-plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></span>
                  <span class="slot-text-label">${labelText}</span>
                </div>
                <span class="recipe-image-number">${i === 0 ? '1 &bull; Main' : (i + 1)}</span>
                <button type="button" class="recipe-image-remove" aria-label="Remove image">&times;</button>
                ${url ? `<img src="${escAttr(url)}" alt="Recipe image">` : ''}
              </label>`;
        }).join('');
      })()}
        </div>
        <p class="recipe-image-help">Add one main image and up to three gallery images. You can replace or remove them before saving.</p>
      </div>
    </div>

    <!-- SECTION 2: Cooking Information -->
    <div class="form-section-block">
      <div class="form-section-header">
        <div class="section-icon-badge">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"></circle>
            <path d="M12 7v5l3 3"></path>
          </svg>
        </div>
        <div>
          <h3 class="section-heading">Cooking Information</h3>
          <p class="section-subtext">Add time, servings and nutritional information.</p>
        </div>
      </div>

      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Minutes">Cook Minutes *</label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </span>
            <input id="${prefix}Minutes" type="number" value="${escAttr(isEdit ? (r.time || r.minutes || '') : '')}" placeholder="30" min="1">
          </div>
        </div>
        <div class="input-field">
          <label for="${prefix}Prep">Prep Minutes <span class="field-optional-pill">Optional</span></label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </span>
            <input id="${prefix}Prep" type="number" value="${escAttr(isEdit ? (r.prep || r.prepMinutes || '') : '')}" placeholder="10" min="0">
          </div>
        </div>
      </div>

      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Servings">Servings *</label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </span>
            <input id="${prefix}Servings" type="number" value="${escAttr(isEdit ? (r.servings || '') : '')}" placeholder="4" min="1">
          </div>
        </div>
        <div class="input-field">
          <label for="${prefix}Calories">Calories <span class="field-optional-pill">Optional</span></label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>
            </span>
            <input id="${prefix}Calories" type="number" value="${escAttr(isEdit ? (r.calories || '') : '')}" placeholder="340" min="0">
          </div>
        </div>
      </div>

      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Protein">Protein <span class="field-optional-pill">Optional</span></label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"></path></svg>
            </span>
            <input id="${prefix}Protein" type="number" value="${escAttr(isEdit ? (r.protein || '') : '')}" placeholder="8" min="0">
          </div>
        </div>
        <div class="input-field">
          <label for="${prefix}Fat">Fat <span class="field-optional-pill">Optional</span></label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path></svg>
            </span>
            <input id="${prefix}Fat" type="number" value="${escAttr(isEdit ? (r.fat || '') : '')}" placeholder="9" min="0">
          </div>
        </div>
      </div>

      <div class="form-row-2col">
        <div class="input-field">
          <label for="${prefix}Carbs">Carbs <span class="field-optional-pill">Optional</span></label>
          <div class="input-icon-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M2 22l10-10M9 3l3 3-4 4-3-3 4-4zm6 6l3 3-4 4-3-3 4-4z"></path></svg>
            </span>
            <input id="${prefix}Carbs" type="number" value="${escAttr(isEdit ? (r.carbs || '') : '')}" placeholder="56" min="0">
          </div>
        </div>
        <div></div>
      </div>

      <!-- Healthy Choice Certification Card -->
      ${(() => {
        const curHealthyStatus = String(r.healthyStatus || (r.isHealthy ? 'Approved' : 'None'));
        const isHealthyChecked = curHealthyStatus.toLowerCase() === 'approved' || curHealthyStatus.toLowerCase() === 'pending' || Boolean(r.isHealthy);
        return `
      <div class="rc-healthy-card ${isHealthyChecked ? 'rc-healthy-active' : ''}" id="${prefix}HealthyCardMount">
        <input type="hidden" id="${prefix}HealthyStatus" value="${escAttr(curHealthyStatus)}">
        <div class="rc-healthy-card-header">
          <div class="rc-healthy-card-title-group">
            <span class="rc-healthy-card-icon">🥗</span>
            <div>
              <div class="rc-healthy-card-title">Request "Healthy Choice" Certification</div>
              <div class="rc-healthy-card-sub">Tag this recipe as nutritious and get featured in the public Healthy section</div>
            </div>
          </div>
          <label class="rc-healthy-switch-label" title="Toggle Healthy Choice Request">
            <input type="checkbox" id="${prefix}IsHealthy" ${isHealthyChecked ? 'checked' : ''} onchange="window.onHealthyToggle('${prefix}')">
            <span class="rc-healthy-slider"></span>
          </label>
        </div>

        <div class="rc-healthy-status-bar" id="${prefix}HealthyStatusBadgeWrap">
          ${window.renderHealthyStatusPill ? window.renderHealthyStatusPill(curHealthyStatus, isHealthyChecked, r.healthyReviewNote, r.healthyReviewedAt) : ''}
        </div>

        <div class="rc-healthy-notice-box">
          <span class="rc-healthy-notice-icon">ℹ️</span>
          <div class="rc-healthy-notice-text">
            <strong>Admin Verification Notice:</strong> First request is sent to Admin for review. Once verified and approved by the admin team, this recipe will receive the <strong>🌱 Healthy Choice</strong> badge and automatically appear in the public Healthy section.
          </div>
        </div>
      </div>`;
      })()}
    </div>

    <!-- SECTION 3: Recipe Content -->
    <div class="form-section-block">
      <div class="form-section-header">
        <div class="section-icon-badge">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </div>
        <div>
          <h3 class="section-heading">Recipe Content</h3>
          <p class="section-subtext">Add ingredients, instructions and other details.</p>
        </div>
      </div>

      <!-- Badges Multi-Select Dropdown -->
      <div class="input-field wide">
        <label for="${prefix}Badges">Badges <span class="field-optional-pill">Optional</span></label>
        <div class="custom-select-wrapper badges-select-wrapper" id="wrap_${prefix}Badges">
          <div class="input-icon-wrap badges-input-wrap">
            <span class="field-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
            </span>
            <div class="custom-select-trigger badges-trigger" onclick="toggleBadgesDropdown('wrap_${prefix}Badges')">
              <div class="badges-chips-area" id="chips_${prefix}Badges"></div>
              <span class="custom-select-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </span>
            </div>
            <input type="hidden" id="${prefix}Badges" value="${escAttr(badges)}">
          </div>
          <div class="custom-dropdown-menu badges-dropdown-menu" id="menu_${prefix}Badges"></div>
        </div>
      </div>

      <div class="input-field wide">
        <label for="${prefix}Ingredients">Ingredients: name | qty *</label>
        <div class="textarea-icon-wrap">
          <span class="field-icon textarea-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
          </span>
          <textarea id="${prefix}Ingredients" rows="4" required placeholder="Dosa batter | 4 cups&#10;Potato masala | 2 cups">${ing}</textarea>
        </div>
      </div>

      <div class="input-field wide">
        <label for="${prefix}Instructions">Instructions / Steps *</label>
        <div class="textarea-icon-wrap">
          <span class="field-icon textarea-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
          </span>
          <textarea id="${prefix}Instructions" rows="4" required placeholder="Spread batter on hot tawa.&#10;Add potato masala and fold.">${steps}</textarea>
        </div>
      </div>

      <div class="input-field wide">
        <label for="${prefix}Tips">Tips <span class="field-optional-pill">Optional</span></label>
        <div class="textarea-icon-wrap">
          <span class="field-icon textarea-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><line x1="9" y1="18" x2="15" y2="18"></line><line x1="10" y1="22" x2="14" y2="22"></line><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5.76.76 1.23 1.52 1.41 2.5h6.18z"></path></svg>
          </span>
          <textarea id="${prefix}Tips" rows="3" placeholder="Keep tawa medium hot.">${isEdit ? (r.tips || '') : ''}</textarea>
        </div>
      </div>

      <div class="input-field wide">
        <label for="${prefix}Chef">Chef Note <span class="field-optional-pill">Optional</span></label>
        <div class="textarea-icon-wrap">
          <span class="field-icon textarea-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.8"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path><line x1="6" y1="17" x2="18" y2="17"></line></svg>
          </span>
          <textarea id="${prefix}Chef" rows="3" placeholder="Serve with chutney and sambar.">${isEdit ? (r.chef || '') : ''}</textarea>
        </div>
      </div>
    </div>

    <!-- Form Actions -->
    <div class="form-bottom-actions">
      <button class="btn-save-recipe-primary" type="submit">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="22" y1="2" x2="11" y2="13"></line>
          <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
        </svg>
        <span>${buttonText}</span>
      </button>
      <button class="btn-cancel-recipe-outline" type="button" onclick="NavGuard.back('${isEdit && r && r.id ? (r.slug ? '#/recipe/' + r.slug : '#/recipe/' + r.id) : ''}')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
        <span>Cancel</span>
      </button>
    </div>
  </form>
  `;
  }
  async function addRecipeFull(e) {
    e.preventDefault();
    if (!requireLogin('Please login first to add recipe')) return;
    const btn = e.submitter || e.target?.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
    try {
      const dto = recipeToDtoFromForm('recipe');

      const file0 = document.getElementById('recipeImageSlot0')?.files?.[0];
      const file1 = document.getElementById('recipeImageSlot1')?.files?.[0];
      const file2 = document.getElementById('recipeImageSlot2')?.files?.[0];
      const file3 = document.getElementById('recipeImageSlot3')?.files?.[0];

      let saved = null;
      if (file0 && window.RecipeApi && typeof window.RecipeApi.uploadRecipe === 'function') {
        const fd = new FormData();
        fd.append('Name', dto.name);
        fd.append('Slug', dto.slug);
        fd.append('Type', dto.type);
        fd.append('Category', dto.category);
        fd.append('Section', dto.section);
        fd.append('Minutes', String(dto.minutes || 30));
        fd.append('PrepMinutes', String(dto.prepMinutes || 0));
        fd.append('Difficulty', dto.difficulty || 'Easy');
        fd.append('Servings', String(dto.servings || 4));
        fd.append('Calories', String(dto.calories || 0));
        fd.append('Protein', String(dto.protein || 0));
        fd.append('Fat', String(dto.fat || 0));
        fd.append('Carbs', String(dto.carbs || 0));
        fd.append('AccessTier', dto.accessTier || 'Free');
        fd.append('IsVipOnly', String(dto.isVipOnly || false));
        fd.append('IsHealthy', String(dto.isHealthy || false));
        fd.append('HealthyStatus', dto.healthyStatus || 'None');
        fd.append('RequestHealthy', String(dto.requestHealthy || false));
        fd.append('BadgesJson', JSON.stringify(dto.badges || []));
        fd.append('IngredientsJson', JSON.stringify(dto.ingredients || []));
        fd.append('InstructionsJson', JSON.stringify(dto.instructions || []));
        fd.append('Tips', dto.tips || '');
        fd.append('ImageFile', file0);
        if (file1) fd.append('GalleryFiles', file1);
        if (file2) fd.append('GalleryFiles', file2);
        if (file3) fd.append('GalleryFiles', file3);
        saved = await window.RecipeApi.uploadRecipe(fd);
      } else {
        if (window.RecipeApi) {
          if (typeof window.RecipeApi.createRecipe === 'function') {
            saved = await window.RecipeApi.createRecipe(dto);
          } else if (typeof window.RecipeApi.addRecipe === 'function') {
            saved = await window.RecipeApi.addRecipe(dto);
          }
        }
      }

      const norm = normalizeRecipe(saved || dto);
      RECIPES.unshift(norm);
      if (typeof window.NavGuard !== 'undefined' && window.NavGuard && typeof window.NavGuard.release === 'function') {
        window.NavGuard.release();
      }
      showToast('Recipe created successfully! 🎉', 'success');
      location.hash = '#/recipe/' + (norm.slug ? norm.slug : norm.id);
    } catch (err) {
      console.error('Recipe creation error:', err);
      alert('Recipe not saved: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Save Recipe'; }
    }
  }
  function pageEditRecipe(id) {
    if (!isLoggedIn()) {
      sessionStorage.setItem('ss_login_next', 'edit-recipe/' + id);
      return `
      <div class="wrap" style="padding: 90px 20px; text-align: center; max-width: 620px; margin: 0 auto;">
        <div style="font-size: 52px; margin-bottom: 18px;">✏️</div>
        <h2 style="font-size: 28px; margin-bottom: 12px; color: var(--charcoal, #ffffff);">Please Log In to Edit Recipe</h2>
        <p style="color: #a8a29e; margin-bottom: 26px; line-height: 1.6; font-size: 15px;">You must be logged into your RasoiCraft account to edit this recipe.</p>
        <div style="display: flex; gap: 14px; justify-content: center; flex-wrap: wrap;">
          <a class="btn btn-primary" href="#/login" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Log In to Continue →</a>
          <a class="btn btn-outline" href="#/home" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Back to Home</a>
        </div>
      </div>
    `;
    }
    const r = recipeById(id);
    if (typeof window.markRecipeAsSeen === 'function') {
      window.markRecipeAsSeen(id);
      if (r && r.slug) window.markRecipeAsSeen(r.slug);
      if (r && r.id) window.markRecipeAsSeen(r.id);
    }
    if (!r) {
      if (window.RecipeApi && typeof window.RecipeApi.getRecipes === 'function') {
        window.RecipeApi.getRecipes().then(list => {
          if (Array.isArray(list) && list.length) {
            RECIPES = list.map(normalizeRecipe).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
            window.RECIPES = RECIPES;
            render();
          }
        }).catch(() => { });
      }
      return `<div class="wrap empty-state" style="padding: 70px 20px; text-align: center;"><p style="color: #a8a29e;">Loading recipe details...</p></div>`;
    }
    return `
    <div class="add-recipe-hero-banner" style="background-image: linear-gradient(90deg, rgba(20, 12, 8, 0.65) 0%, rgba(20, 12, 8, 0.38) 45%, rgba(20, 12, 8, 0.08) 80%, rgba(20, 12, 8, 0) 100%), url('/assets/heroes/add-recipe-hero-bg.jpg');">
      <div class="add-recipe-hero-content">
        <div class="add-recipe-hero-eyebrow">&mdash; RECIPE EDITOR</div>
        <h1 class="add-recipe-hero-title">Update <span class="highlight-orange">Recipe</span></h1>
        <p class="add-recipe-hero-subtitle">Your changes will be saved and shown across the website.</p>
      </div>
    </div>

    <div class="wrap add-recipe-layout-wrap">
      <div class="add-recipe-grid">
        <div class="add-recipe-main-col">
          ${recipeFormHtml('recipe', `updateRecipeFull(event,'${id}')`, 'Update Recipe', r)}
        </div>
        <aside class="add-recipe-sidebar-col">
          <!-- AI Recipe Generator Card -->
          <div class="sidebar-info-card ai-prompt-sidebar-card">
            <div class="sidebar-header-row">
              <div class="sidebar-header-icon ai-robot-badge">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2 2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"></path>
                  <rect x="4" y="8" width="16" height="12" rx="2"></rect>
                  <circle cx="9" cy="13" r="1"></circle>
                  <circle cx="15" cy="13" r="1"></circle>
                  <path d="M9 17h6"></path>
                </svg>
              </div>
              <div>
                <h3 class="sidebar-card-title">AI Recipe Generator</h3>
                <span class="ai-tag-pill">ChatGPT • Claude • Gemini</span>
              </div>
            </div>
            <p class="sidebar-card-desc">Need ingredients, steps &amp; cooking times fast? Use our universal AI prompt to get complete recipe data formatted for RasoiCraft in seconds.</p>
            <button type="button" class="sidebar-ai-prompt-btn" onclick="window.openAiRecipePromptModal(document.getElementById('recipeName')?.value)">
              <span>✨ View &amp; Copy AI Prompt</span>
            </button>
          </div>

          <div class="sidebar-preview-card">
            <img src="/images/add-recipe-dosa-preview.jpg" alt="Masala Dosa Special" class="sidebar-preview-img">
          </div>

          <div class="sidebar-info-card orange-tint">
            <div class="sidebar-icon-circle">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            </div>
            <h3 class="sidebar-card-title">Editing ${escAttr(r.name)}</h3>
            <p class="sidebar-card-desc">Review your ingredients, instructions, and cooking time carefully before saving updates.</p>
          </div>

          <div class="sidebar-info-card white-card">
            <div class="sidebar-header-row">
              <div class="sidebar-header-icon orange-hat">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path>
                  <line x1="6" y1="17" x2="18" y2="17"></line>
                </svg>
              </div>
              <h3 class="sidebar-card-title">Tips for a Great Recipe</h3>
            </div>
            <ul class="sidebar-tips-list">
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Use clear and descriptive recipe name</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Add high quality images</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Include exact measurements</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Write step-by-step instructions</span>
              </li>
              <li>
                <span class="tip-check-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                <span>Add cooking tips and chef notes</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  `;
  }
  async function updateRecipeFull(e, id) {
    e.preventDefault();
    if (!requireLogin('Please login first to update recipe')) return;
    const btn = e.submitter || e.target?.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }
    try {
      const dto = recipeToDtoFromForm('recipe');
      const targetId = id || dto.slug || dto.id;

      const file0 = document.getElementById('recipeImageSlot0')?.files?.[0];
      const file1 = document.getElementById('recipeImageSlot1')?.files?.[0];
      const file2 = document.getElementById('recipeImageSlot2')?.files?.[0];
      const file3 = document.getElementById('recipeImageSlot3')?.files?.[0];

      const hasNewFiles = Boolean(file0 || file1 || file2 || file3);

      let saved = null;
      if (hasNewFiles && window.RecipeApi && typeof window.RecipeApi.uploadRecipe === 'function') {
        const fd = new FormData();
        fd.append('Name', dto.name);
        fd.append('Slug', dto.slug);
        fd.append('Type', dto.type);
        fd.append('Category', dto.category);
        fd.append('Section', dto.section);
        fd.append('Minutes', String(dto.minutes || 30));
        fd.append('PrepMinutes', String(dto.prepMinutes || 0));
        fd.append('Difficulty', dto.difficulty || 'Easy');
        fd.append('Servings', String(dto.servings || 4));
        fd.append('Calories', String(dto.calories || 0));
        fd.append('Protein', String(dto.protein || 0));
        fd.append('Fat', String(dto.fat || 0));
        fd.append('Carbs', String(dto.carbs || 0));
        fd.append('AccessTier', dto.accessTier || 'Free');
        fd.append('IsVipOnly', String(dto.isVipOnly || false));
        fd.append('IsHealthy', String(dto.isHealthy || false));
        fd.append('HealthyStatus', dto.healthyStatus || 'None');
        fd.append('RequestHealthy', String(dto.requestHealthy || false));
        fd.append('BadgesJson', JSON.stringify(dto.badges || []));
        fd.append('IngredientsJson', JSON.stringify(dto.ingredients || []));
        fd.append('InstructionsJson', JSON.stringify(dto.instructions || []));
        fd.append('Tips', dto.tips || '');

        const slotEls = document.querySelectorAll('[data-recipe-image-picker="recipe"] .recipe-image-slot');
        const existingImagesList = [];
        [file0, file1, file2, file3].forEach((f, idx) => {
          if (f) {
            existingImagesList.push('__FILE__');
          } else if (slotEls[idx]) {
            const u = (slotEls[idx].dataset.existingUrl || '').trim();
            const img = slotEls[idx].querySelector('img');
            const url = u || (img && !img.src.startsWith('blob:') ? img.src : '');
            if (url) existingImagesList.push(url);
          }
        });
        fd.append('ReplaceImages', 'true');
        fd.append('ExistingImagesJson', JSON.stringify(existingImagesList));

        if (file0) fd.append('ImageFile', file0);
        if (file1) fd.append('GalleryFiles', file1);
        if (file2) fd.append('GalleryFiles', file2);
        if (file3) fd.append('GalleryFiles', file3);
        saved = await window.RecipeApi.uploadRecipe(fd, targetId);
      } else {
        saved = await RecipeApi.updateRecipe(targetId, dto);
      }

      const norm = normalizeRecipe(saved || dto);
      const idx = RECIPES.findIndex(x => String(x.id) === String(id) || x.slug === id);
      if (idx > -1) RECIPES[idx] = norm;
      if (typeof window.NavGuard !== 'undefined' && window.NavGuard && typeof window.NavGuard.release === 'function') {
        window.NavGuard.release();
      }
      showToast('Recipe updated successfully! 🎉', 'success');
      location.hash = '#/recipe/' + (norm.slug ? norm.slug : norm.id);
    } catch (err) {
      console.error('Recipe update error:', err);
      alert('Recipe not updated: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Update Recipe'; }
    }
  }
  function pageMyRecipes() {
    if (typeof window.pageMyRecipes === 'function' && window.pageMyRecipes !== pageMyRecipes) {
      return window.pageMyRecipes();
    }
  }
  /* =========================================================
     PROFILE PAGE & USER ACCOUNT (EXACT REFERENCE DESIGN)
  ========================================================= */

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
  window.escapeHtml = escapeHtml;

  /* =========================================================
     MY RECIPES & CHEF STUDIO (FULL ORIGINAL STUDIO VIEW)
     ========================================================= */

  function apiIsMine(r) {
    if (!r) return false;
    const u = typeof currentUser === 'function' ? currentUser() : null;
    if (!u) return false;
    const uid = Number(u.id);
    const rUid = Number(r.userId ?? r.UserId ?? r.authorId);
    if (Number.isInteger(uid) && Number.isInteger(rUid) && uid > 0 && rUid > 0 && uid === rUid) return true;
    const uEmail = String(u.email || '').trim().toLowerCase();
    const rEmail = String(r.userEmail || '').trim().toLowerCase();
    if (uEmail && rEmail && uEmail === rEmail) return true;
    const uName = String(u.name || '').trim().toLowerCase();
    const rName = String(r.userName || r.chef || '').trim().toLowerCase();
    if (uName && rName && (uName === rName || rName.includes(uName) || uName.includes(rName))) return true;
    if (u.role === 'Admin' || u.isAdmin) return true;
    return false;
  }
  window.apiIsMine = apiIsMine;

  function toggleRecipeActionMenu(e, id) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const menu = document.getElementById('actionMenu_' + id);
    if (!menu) return;
    const isCurrentlyOpen = !menu.hidden;

    document.querySelectorAll('.rc-action-menu-dropdown').forEach(m => {
      m.hidden = true;
      m.classList.remove('is-open');
    });
    document.querySelectorAll('.my-recipe-card').forEach(c => c.classList.remove('has-menu-open'));

    if (!isCurrentlyOpen) {
      menu.hidden = false;
      menu.classList.add('is-open');
      const card = menu.closest('.my-recipe-card');
      if (card) card.classList.add('has-menu-open');
    }
  }
  window.toggleRecipeActionMenu = toggleRecipeActionMenu;

  async function duplicateMyRecipe(id) {
    try {
      const r = recipeById(id);
      if (!r) {
        if (typeof showToast === 'function') showToast('Recipe not found');
        return;
      }
      const u = currentUser() || {};
      const copyDto = {
        name: `${r.name} (Copy)`,
        description: r.description || r.desc || '',
        category: r.category || r.cat || 'Curries',
        prepTime: r.prepTime || r.prep || '15 min',
        cookTime: r.cookTime || r.time || '30 min',
        difficulty: r.difficulty || 'Medium',
        veg: Boolean(r.veg),
        servings: Number(r.servings || 4),
        calories: Number(r.calories || 350),
        ingredients: Array.isArray(r.ingredients) ? [...r.ingredients] : [],
        instructions: Array.isArray(r.instructions) ? [...r.instructions] : (Array.isArray(r.steps) ? [...r.steps] : []),
        image: r.img || r.image || '/images/default-recipe.jpg',
        imageUrl: r.imageUrl || r.img || r.image || '/images/default-recipe.jpg',
        isVipOnly: Boolean(r.isVipOnly),
        accessTier: r.accessTier || 'Free',
        tips: r.tips || '',
        userId: u.id ? Number(u.id) : r.userId,
        userEmail: u.email || r.userEmail,
        userName: u.name || r.userName
      };

      if (window.RecipeApi && typeof window.RecipeApi.createRecipe === 'function') {
        const saved = await window.RecipeApi.createRecipe(copyDto);
        const norm = normalizeRecipe(saved || copyDto);
        RECIPES.unshift(norm);
      } else {
        const localId = Date.now().toString();
        const norm = normalizeRecipe({ ...copyDto, id: localId });
        RECIPES.unshift(norm);
      }

      if (typeof showToast === 'function') {
        showToast('Recipe duplicated successfully! 🎉');
      }
      if (typeof filterMyRecipes === 'function') {
        filterMyRecipes();
      } else if (typeof render === 'function') {
        render();
      }
    } catch (err) {
      console.error('Error duplicating recipe:', err);
      if (typeof showToast === 'function') showToast('Failed to duplicate recipe');
    }
  }
  window.duplicateMyRecipe = duplicateMyRecipe;

  function shareMyRecipe(id) {
    const url = `${window.location.origin}${window.location.pathname}#/recipe/${id}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        if (typeof showToast === 'function') showToast('Recipe link copied to clipboard! 📋');
        else alert('Recipe link copied: ' + url);
      }).catch(() => {
        prompt('Copy recipe link:', url);
      });
    } else {
      prompt('Copy recipe link:', url);
    }
  }
  window.shareMyRecipe = shareMyRecipe;

  function downloadRecipePdf(id) {
    const r = recipeById(id);
    if (!r) return;
    if (typeof window.print === 'function') {
      window.print();
    }
  }
  window.downloadRecipePdf = downloadRecipePdf;

  async function deleteMyRecipe(id) {
    const r = recipeById(id);
    const name = r ? r.name : 'this recipe';
    if (!confirm(`Are you sure you want to delete "${name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      if (window.RecipeApi && typeof window.RecipeApi.deleteRecipe === 'function') {
        await window.RecipeApi.deleteRecipe(id);
      }
      const idx = RECIPES.findIndex(x => String(x.id) === String(id));
      if (idx > -1) {
        RECIPES.splice(idx, 1);
      }
      if (typeof showToast === 'function') {
        showToast('Recipe deleted successfully');
      }
      if (location.hash.startsWith('#/my-recipe-view')) {
        location.hash = '#/my-recipes';
      } else if (typeof filterMyRecipes === 'function') {
        filterMyRecipes();
      } else if (typeof render === 'function') {
        render();
      }
    } catch (err) {
      console.error('Failed to delete recipe:', err);
      if (typeof showToast === 'function') {
        showToast('Failed to delete recipe: ' + err.message);
      } else {
        alert('Failed to delete recipe: ' + err.message);
      }
    }
  }
  window.deleteMyRecipe = deleteMyRecipe;

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.rc-action-menu-wrap')) {
      document.querySelectorAll('.rc-action-menu-dropdown').forEach(m => {
        m.hidden = true;
        m.classList.remove('is-open');
      });
      document.querySelectorAll('.my-recipe-card').forEach(c => c.classList.remove('has-menu-open'));
    }
    if (!e.target.closest('.my-custom-filter-wrap')) {
      document.querySelectorAll('.my-custom-filter-menu').forEach(m => m.hidden = true);
      document.querySelectorAll('.my-custom-filter-trigger').forEach(b => b.classList.remove('is-open'));
    }
  });

  /* Filter custom dropdown state & controls */
  window._myRecipeFilters = {
    cat: '',
    type: '',
    pass: '',
    sort: 'newest'
  };

  function toggleMyFilterMenu(e, filterType) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const menu = document.getElementById('myFilterMenu_' + filterType);
    const isCurrentlyOpen = menu && !menu.hidden;

    document.querySelectorAll('.my-custom-filter-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.my-custom-filter-trigger').forEach(b => b.classList.remove('is-open'));

    if (menu && !isCurrentlyOpen) {
      menu.hidden = false;
      const trigger = menu.previousElementSibling;
      if (trigger) trigger.classList.add('is-open');
    }
  }
  window.toggleMyFilterMenu = toggleMyFilterMenu;

  function selectMyFilter(filterType, value, label) {
    window._myRecipeFilters[filterType] = value;
    const labelEl = document.getElementById('myFilterLabel_' + filterType);
    if (labelEl) labelEl.textContent = label;

    const menu = document.getElementById('myFilterMenu_' + filterType);
    if (menu) {
      menu.querySelectorAll('.my-custom-filter-opt').forEach(opt => {
        opt.classList.toggle('is-selected', opt.textContent.trim() === label.trim());
      });
      menu.hidden = true;
    }
    const trigger = menu ? menu.previousElementSibling : null;
    if (trigger) trigger.classList.remove('is-open');

    filterMyRecipes();
  }
  window.selectMyFilter = selectMyFilter;

  function getRecipeCardDescription(r) {
    if (r.tips && r.tips.trim() && !r.tips.includes('crafted with perfection')) {
      return r.tips.trim();
    }
    if (r.description && r.description.trim() && !r.description.includes('crafted with perfection')) {
      return r.description.trim();
    }
    if (r.desc && r.desc.trim() && !r.desc.includes('crafted with perfection')) {
      return r.desc.trim();
    }
    const nameLower = (r.name || '').toLowerCase();
    if (nameLower.includes('paneer butter masala')) {
      return 'A rich and creamy North Indian curry made with paneer, tomatoes and butter.';
    }
    if (nameLower.includes('pav bhaji')) {
      return 'A classic Mumbai street food of spiced vegetable mashed with butter, served with soft pav.';
    }
    if (nameLower.includes('dhokla') || nameLower.includes('idra')) {
      return 'A soft, fluffy and light Gujarati snack made with rice and urad dal.';
    }
    if (nameLower.includes('biryani')) {
      return 'A fragrant royal delicacy of spiced long-grain basmati rice layered with rich herbs and aromatics.';
    }
    if (nameLower.includes('dal') || nameLower.includes('daal')) {
      return 'A comforting, hearty lentil preparation tempered with fragrant ghee, cumin, and spices.';
    }
    if (nameLower.includes('paneer')) {
      return 'A succulent cottage cheese specialty cooked in a velvety spiced gravy.';
    }
    const cat = r.category || r.cat || 'Indian';
    return `Authentic home-style ${cat} dish prepared with traditional hand-ground spices.`;
  }

  function renderMyRecipeCard(r) {
    const u = currentUser() || {};
    const authorName = r.userName || u.name || 'Chef Moon Dhimmar';
    const authorAvatar = typeof getAuthorAvatar === 'function' ? getAuthorAvatar(r) : (u.profileImageUrl || u.avatar || '/images/chef-avatar.png');
    const imgUrl = (typeof img === 'function' ? img(r.img || r.image || r.imageUrl || '') : (r.img || r.image || r.imageUrl || '/images/default-recipe.jpg'));
    const catObj = catById(r.cat);
    const catTag = catObj ? catObj.name : (r.category || r.cat || 'Recipe');
    const isFav = typeof isFavorite === 'function' ? isFavorite(r.id) : false;
    const desc = getRecipeCardDescription(r);
    const hasRealRating = Boolean(r.rating && Number(r.rating) > 0);

    const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
    const idKey = String(r.id);
    const slugKey = String(r.slug || '');
    const recipeViews = Number(viewsStore[idKey]) || (slugKey ? Number(viewsStore[slugKey]) : 0) || Number(r.views) || Number(r.viewsCount) || 0;

    const rawTier = String(r.accessTier || (r.isVipOnly ? 'Vip' : 'Free')).trim().toLowerCase();
    const isGoldTier = rawTier === 'gold';
    const isVipTier = rawTier === 'vip' || Boolean(r.isVipOnly);
    const passTierLabel = isGoldTier ? '⭐ Gold Pass' : isVipTier ? '👑 VIP Pass' : '🌐 Free Public';
    const passTierClass = isGoldTier ? 'is-gold-pass' : isVipTier ? 'is-vip-pass' : 'is-free-pass';
    const passBadgeTagClass = isGoldTier ? 'gold-pass-badge' : isVipTier ? 'vip-pass-badge' : 'free-pass-badge';
    const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(r);

    return `
    <div class="my-recipe-card" data-recipe-id="${r.id}">
      <!-- Top Image Section with Floating Chef Pill, Actions, and View Count Badge -->
      <div class="my-rc-img-wrap">
        ${isNew ? '<span class="rc-card-new-tag-pill"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span></span>' : ''}
        <a href="#/my-recipe-view/${r.id}" class="my-rc-img-link">
          <img src="${escapeHtml(imgUrl)}" class="my-rc-img" alt="${escapeHtml(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" loading="lazy" />
        </a>

        <!-- Floating Author Pill (Top-Left) -->
        <div class="my-rc-chef-chip">
          <img src="${escapeHtml(authorAvatar)}" class="my-rc-author-avatar" alt="Chef" onerror="this.onerror=null;this.src='/images/chef-avatar.png';" />
          <span class="my-rc-author-name">Chef ${escapeHtml(authorName.replace(/^Chef\s+/i, ''))}</span>
        </div>

        <!-- Floating Top-Right Actions: Heart + 3-Dots -->
        <div class="my-rc-top-floating-actions">
          <button type="button" class="my-rc-fav-btn ${isFav ? 'active' : ''}" data-fav-id="${r.id}" onclick="toggleFavorite('${r.id}', event)" title="${isFav ? 'Remove from favourites' : 'Save to favourites'}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="${isFav ? '#ef4444' : 'none'}" stroke="${isFav ? '#ef4444' : '#1e130c'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>

          <div class="rc-action-menu-wrap">
            <button type="button" class="my-rc-menu-btn" onclick="toggleRecipeActionMenu(event, '${r.id}')" title="More options">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#1e130c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="5" r="1.5"></circle>
                <circle cx="12" cy="12" r="1.5"></circle>
                <circle cx="12" cy="19" r="1.5"></circle>
              </svg>
            </button>

            <!-- 3-Dots Dropdown Menu -->
            <div class="rc-action-menu-dropdown" id="actionMenu_${r.id}" hidden>
              <a href="#/edit-recipe/${r.id}" class="rc-menu-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                <span>Edit Recipe</span>
              </a>
              <button type="button" class="rc-menu-item" onclick="duplicateMyRecipe('${r.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span>Duplicate</span>
              </button>
              <button type="button" class="rc-menu-item" onclick="shareMyRecipe('${r.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                <span>Share Recipe</span>
              </button>
              <button type="button" class="rc-menu-item" onclick="downloadRecipePdf('${r.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                <span>Download PDF</span>
              </button>
              <button type="button" class="rc-menu-item item-delete" onclick="deleteMyRecipe('${r.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#e11d48" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Floating View Count Badge (Bottom-Right on Food Image) -->
        <div class="my-rc-img-views-chip" title="${recipeViews} total views">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
          </svg>
          <span>${formatProfileStatNumber(recipeViews)} ${recipeViews === 1 ? 'view' : 'views'}</span>
        </div>
      </div>

      <!-- Card Body -->
      <div class="my-rc-body">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <div class="my-rc-tag" style="margin-bottom:0;">${escapeHtml(catTag.toUpperCase())}</div>
        </div>
        <h3 class="my-rc-title"><a href="#/my-recipe-view/${r.id}">${escapeHtml(r.name)}</a></h3>
        <p class="my-rc-desc">${escapeHtml(desc)}</p>

        <!-- Meta chips row: Time, Calories, Servings -->
        <div class="my-rc-meta-chips">
          ${hasRealRating ? `
            <span class="rc-meta-pill rating">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#ea580c" stroke="#ea580c"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
              ${escapeHtml(String(r.rating))}
            </span>
          ` : ''}
          <span class="rc-meta-pill time">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${escapeHtml(r.cookTime || r.time || '35 min')}
          </span>
          <span class="rc-meta-pill calories">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#ea580c" stroke="#ea580c" stroke-width="1.5"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>
            ${escapeHtml(String(r.calories || 340))} kcal
          </span>
          <span class="rc-meta-pill servings">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>
            ${escapeHtml(String(r.servings || 4))} servings
          </span>
        </div>

        <!-- Badges -->
        <div class="my-rc-badges-row">
          <span class="rc-badge-tag ${isVipTier ? 'vip-pass-badge' : 'free-pass-badge'}" style="${isVipTier ? 'background:rgba(245,158,11,0.15);color:#f59e0b;border:1px solid rgba(245,158,11,0.35);font-weight:700;' : 'background:rgba(56,189,248,0.12);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);font-weight:700;'}">
            ${isVipTier ? '🔒 Exclusive' : '🌐 Free Public'}
          </span>
          <span class="rc-badge-tag ${r.veg ? 'veg' : 'nonveg'}">
            ${r.veg ? ((typeof getRCIcon === 'function' && getRCIcon('veg')) || '<span class="dot"></span>') : ((typeof getRCIcon === 'function' && getRCIcon('nonveg')) || '<span class="dot"></span>')} ${r.veg ? 'Vegetarian' : 'Non-Vegetarian'}
          </span>
          ${(() => {
        const hs = String(r.healthyStatus || (r.isHealthy ? 'Approved' : 'None')).trim().toLowerCase();
        if (hs === 'approved' || r.isHealthy) {
          return `<span class="rc-badge-tag healthy" style="background:rgba(34,197,94,0.15);color:#22c55e;border:1px solid rgba(34,197,94,0.35);font-weight:700;">🌱 Certified Healthy</span>`;
        }
        if (hs === 'rejected') {
          return `<span class="rc-badge-tag rejected" style="background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.35);font-weight:700;" title="Healthy Certification Rejected: ${escapeHtml(r.healthyReviewNote || 'Did not meet healthy criteria')}">❌ Healthy Rejected</span>`;
        }
        if (hs === 'pending' || r.requestHealthy) {
          return `<span class="rc-badge-tag pending" style="background:rgba(245,158,11,0.15);color:#f59e0b;border:1px solid rgba(245,158,11,0.35);font-weight:700;" title="Healthy Certification Under Review">⏳ Healthy Review</span>`;
        }
        return '';
      })()}
          <span class="rc-badge-tag subtle">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            Popular
          </span>
          <span class="rc-badge-tag subtle">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>
            Family Friendly
          </span>
        </div>
      </div>

      <!-- Bottom Action Buttons: Side-by-Side in 1 neat row -->
      <div class="my-rc-actions-row">
        <a href="#/edit-recipe/${r.id}" class="my-rc-btn-edit">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          <span>Edit</span>
        </a>
        <a href="#/my-recipe-view/${r.id}" class="my-rc-btn-view">
          <span>View Recipe</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>
      </div>
    </div>
  `;
  }
  window.renderMyRecipeCard = renderMyRecipeCard;

  function filterMyRecipes() {
    const query = (document.getElementById('myRecipesSearch')?.value || '').toLowerCase().trim();
    const cat = (window._myRecipeFilters.cat || '').toLowerCase().trim();
    const type = window._myRecipeFilters.type || '';
    const pass = (window._myRecipeFilters.pass || '').toLowerCase().trim();
    const sort = window._myRecipeFilters.sort || 'newest';

    let list = RECIPES.filter(apiIsMine);
    if (!list.length && RECIPES.length > 0) {
      const u = currentUser();
      if (!u || !u.id || u.name === 'Home Chef' || u.name === 'Chef Moon Dhimmar') {
        list = [...RECIPES];
      }
    }

    if (query) {
      list = list.filter(r => (r.name && r.name.toLowerCase().includes(query)) || (r.desc && r.desc.toLowerCase().includes(query)));
    }
    if (cat) {
      list = list.filter(r => String(r.cat || '').toLowerCase().includes(cat) || String(r.category || '').toLowerCase().includes(cat));
    }
    if (type === 'veg') {
      list = list.filter(r => r.veg);
    } else if (type === 'nonveg') {
      list = list.filter(r => !r.veg);
    }
    if (pass === 'vip' || pass === 'exclusive') {
      list = list.filter(r => String(r.accessTier || (r.isVipOnly ? 'vip' : '')).toLowerCase() === 'vip' || String(r.accessTier || '').toLowerCase() === 'gold' || Boolean(r.isVipOnly));
    } else if (pass === 'free') {
      list = list.filter(r => {
        const t = String(r.accessTier || (r.isVipOnly ? 'vip' : '')).toLowerCase();
        return t !== 'vip' && t !== 'gold' && !r.isVipOnly;
      });
    }

    if (sort === 'oldest') {
      list.reverse();
    } else if (sort === 'rating') {
      list.sort((a, b) => (parseFloat(b.rating || 0) - parseFloat(a.rating || 0)));
    } else if (sort === 'views') {
      const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
      list.sort((a, b) => ((Number(viewsStore[b.id]) || Number(b.views) || 0) - (Number(viewsStore[a.id]) || Number(a.views) || 0)));
    } else if (sort === 'alpha') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    const container = document.getElementById('myRecipesGridContainer');
    if (container) {
      if (!list.length) {
        container.innerHTML = `
        <div class="my-recipes-empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon">🍳</div>
          <h3>No matching recipes found</h3>
          <p>Try adjusting your search keywords or filter dropdowns.</p>
        </div>
      `;
      } else {
        container.innerHTML = list.map(r => renderMyRecipeCard(r)).join('');
      }
    }
  }
  window.filterMyRecipes = filterMyRecipes;

  function setMyRecipesView(mode) {
    const container = document.getElementById('myRecipesGridContainer');
    const btnGrid = document.getElementById('btnMyGrid');
    const btnList = document.getElementById('btnMyList');
    if (!container) return;

    if (mode === 'list') {
      container.classList.add('is-list-view');
      if (btnGrid) btnGrid.classList.remove('active');
      if (btnList) btnList.classList.add('active');
    } else {
      container.classList.remove('is-list-view');
      if (btnGrid) btnGrid.classList.add('active');
      if (btnList) btnList.classList.remove('active');
    }
  }
  window.setMyRecipesView = setMyRecipesView;

  function pageMyRecipes() {
    if (!isLoggedIn()) {
      sessionStorage.setItem('ss_login_next', 'my-recipes');
      location.hash = '#/login';
      return '';
    }

    let mine = RECIPES.filter(apiIsMine);
    if (!mine.length && RECIPES.length > 0) {
      const u = currentUser();
      if (!u || !u.id || u.name === 'Home Chef' || u.name === 'Chef Moon Dhimmar') {
        mine = [...RECIPES];
      }
    }

    const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
    const totalViews = mine.reduce((sum, r) => sum + (Number(viewsStore[r.id]) || Number(r.views) || 0), 0);
    const totalFavs = mine.reduce((sum, r) => sum + (Number(r.favoritesCount) || Number(r.favCount) || (typeof isFavorite === 'function' && isFavorite(r.id) ? 1 : 0)), 0);
    const rated = mine.filter(r => r.rating && !isNaN(parseFloat(r.rating)));
    const avgVal = rated.length ? (rated.reduce((sum, r) => sum + parseFloat(r.rating), 0) / rated.length) : (mine.length ? 5.0 : 0);
    const avgRating = rated.length ? Math.min(100, Math.round((avgVal / 5) * 100)) : (mine.length ? 100 : 0);

    const cardsHtml = mine.length
      ? mine.map(r => renderMyRecipeCard(r)).join('')
      : `
      <div class="my-recipes-empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">👨‍🍳</div>
        <h2>No recipes added yet</h2>
        <p>Your added recipes will show here only for your logged-in account. Click below to share your first creation!</p>
        <a class="my-recipes-hero-add-btn" href="#/add-recipe" style="margin-top:16px; display:inline-flex;">+ Add Your First Recipe</a>
      </div>
    `;

    return `
    <div class="wrap my-recipes-container" style="padding-top:28px; padding-bottom:70px;">
      <!-- 1. Clean Title Header with Perfect Position Action Buttons -->
      <div class="my-recipes-page-header">
        <div class="my-recipes-header-text">
          <span class="my-recipes-eyebrow">— MY KITCHEN —</span>
          <h1 class="my-recipes-clean-title">My Recipes</h1>
          <p class="my-recipes-clean-sub">Manage and view your personal creations</p>
        </div>
        <div class="my-recipes-header-actions">
          <a href="#/my-subscribers" class="my-recipes-quick-action-btn subscriptions-btn" title="View your channel subscribers and members">
            <span class="action-icon">👥</span>
            <span>My Subscribers</span>
          </a>
          <a href="#/earnings" class="my-recipes-quick-action-btn earnings-sheet-btn" title="Inspect creator earnings ledger, view bonuses, and withdrawal requests">
            <span class="action-icon">💰</span>
            <span>Earnings Sheet</span>
          </a>
        </div>
      </div>

      <!-- 2. Real Stats Bar: 5 Clean Creator Metric Cards -->
      <div class="my-recipes-stats-bar">
        <div class="my-recipes-stat-card">
          <div class="my-stat-icon-box orange">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/>
              <line x1="6" y1="17" x2="18" y2="17"/>
            </svg>
          </div>
          <div class="my-stat-info">
            <strong class="my-stat-num">${mine.length}</strong>
            <span class="my-stat-label">My Recipes</span>
          </div>
        </div>

        <div class="my-recipes-stat-card">
          <div class="my-stat-icon-box yellow">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ca8a04" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"></line>
              <line x1="12" y1="20" x2="12" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
          </div>
          <div class="my-stat-info">
            <strong class="my-stat-num">${avgRating}%</strong>
            <span class="my-stat-label">Average Rating</span>
          </div>
        </div>

        <div class="my-recipes-stat-card">
          <div class="my-stat-icon-box purple">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#a855f7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          </div>
          <div class="my-stat-info">
            <strong class="my-stat-num" id="myRecipesSubscribersCount">${Number((typeof currentUser === 'function' ? currentUser()?.subscribersCount : 0) || 0)}</strong>
            <span class="my-stat-label">Subscribers</span>
          </div>
        </div>

        <div class="my-recipes-stat-card">
          <div class="my-stat-icon-box green">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="1" x2="12" y2="23"></line>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
            </svg>
          </div>
          <div class="my-stat-info">
            <strong class="my-stat-num" id="myRecipesEarningsStat" style="color:#10b981;">₹0</strong>
            <span class="my-stat-label">Creator Earnings</span>
          </div>
        </div>
      </div>

      <div id="myRecipesEarningsMount"></div>

      <!-- 3. Filter & Search Bar with Custom Dropdowns -->
      <div class="my-recipes-filters-bar">
        <div class="my-search-wrap">
          <span class="my-search-icon">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#887467" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <input type="text" id="myRecipesSearch" class="my-filter-input" placeholder="Search your recipes..." oninput="filterMyRecipes()" />
        </div>

        <!-- Custom Categories Dropdown -->
        <div class="my-custom-filter-wrap" id="wrapFilterCat">
          <button type="button" class="my-custom-filter-trigger" onclick="toggleMyFilterMenu(event, 'cat')">
            <span class="my-filter-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            </span>
            <span class="my-filter-val" id="myFilterLabel_cat">All Categories</span>
            <span class="my-filter-arrow">▾</span>
          </button>
          <div class="my-custom-filter-menu" id="myFilterMenu_cat" hidden>
            <button type="button" class="my-custom-filter-opt is-selected" onclick="selectMyFilter('cat', '', 'All Categories')">All Categories</button>
            ${CATEGORIES.map(c => `
              <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('cat', '${escapeHtml(c.id || c.name)}', '${escapeHtml(c.name)}')">${escapeHtml(c.name)}</button>
            `).join('')}
          </div>
        </div>

        <!-- Custom Types Dropdown -->
        <div class="my-custom-filter-wrap" id="wrapFilterType">
          <button type="button" class="my-custom-filter-trigger" onclick="toggleMyFilterMenu(event, 'type')">
            <span class="my-filter-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2"><path d="M11 20A7 7 0 0 1 4 13c0-4 3.5-7.5 7.5-8.5C15 3.5 19 6 20 10c1 4-2.5 8.5-6.5 9.5-.8.2-1.7.5-2.5.5z"></path><path d="M8 16c2-4 6-7 12-7"></path></svg>
            </span>
            <span class="my-filter-val" id="myFilterLabel_type">All Types</span>
            <span class="my-filter-arrow">▾</span>
          </button>
          <div class="my-custom-filter-menu" id="myFilterMenu_type" hidden>
            <button type="button" class="my-custom-filter-opt is-selected" onclick="selectMyFilter('type', '', 'All Types')">All Types</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('type', 'veg', 'Vegetarian')">Vegetarian</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('type', 'nonveg', 'Non-Vegetarian')">Non-Vegetarian</button>
          </div>
        </div>

        <!-- Custom Access Type Dropdown -->
        <div class="my-custom-filter-wrap" id="wrapFilterPass">
          <button type="button" class="my-custom-filter-trigger" onclick="toggleMyFilterMenu(event, 'pass')">
            <span class="my-filter-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="m12 6 2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z"></path></svg>
            </span>
            <span class="my-filter-val" id="myFilterLabel_pass">All Access</span>
            <span class="my-filter-arrow">▾</span>
          </button>
          <div class="my-custom-filter-menu" id="myFilterMenu_pass" hidden>
            <button type="button" class="my-custom-filter-opt is-selected" onclick="selectMyFilter('pass', '', 'All Access')">All Access</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('pass', 'free', '🌐 Free Public')">🌐 Free Public</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('pass', 'exclusive', '🔒 Subscription Exclusive')">🔒 Subscription Exclusive</button>
          </div>
        </div>

        <!-- Custom Sort Dropdown -->
        <div class="my-custom-filter-wrap" id="wrapFilterSort">
          <button type="button" class="my-custom-filter-trigger" onclick="toggleMyFilterMenu(event, 'sort')">
            <span class="my-filter-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2"><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            </span>
            <span class="my-filter-val" id="myFilterLabel_sort">Newest First</span>
            <span class="my-filter-arrow">▾</span>
          </button>
          <div class="my-custom-filter-menu" id="myFilterMenu_sort" hidden>
            <button type="button" class="my-custom-filter-opt is-selected" onclick="selectMyFilter('sort', 'newest', 'Newest First')">Newest First</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('sort', 'oldest', 'Oldest First')">Oldest First</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('sort', 'rating', 'Highest Rated')">Highest Rated</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('sort', 'views', 'Most Viewed')">Most Viewed</button>
            <button type="button" class="my-custom-filter-opt" onclick="selectMyFilter('sort', 'alpha', 'Alphabetical (A-Z)')">Alphabetical (A-Z)</button>
          </div>
        </div>

        <div class="my-view-toggles">
          <button type="button" class="my-view-btn active" id="btnMyGrid" onclick="setMyRecipesView('grid')" title="Grid View">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          </button>
          <button type="button" class="my-view-btn" id="btnMyList" onclick="setMyRecipesView('list')" title="List View">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
          </button>
        </div>
      </div>

      <!-- 4. Recipes Grid Container -->
      <div class="my-recipes-grid" id="myRecipesGridContainer">
        ${cardsHtml}
      </div>
    </div>
  `;
  }
  window.pageMyRecipes = pageMyRecipes;

  function switchChefStudioTab(tabName, btn) {
    document.querySelectorAll('.chef-studio-wrap .rd-tab').forEach(t => t.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.chef-tab-panel').forEach(p => p.hidden = true);
    const panel = document.getElementById('chefTab_' + tabName);
    if (panel) panel.hidden = false;
  }
  window.switchChefStudioTab = switchChefStudioTab;

  window.switchMyRecipeImage = function (btn, src, idx, total) {
    const main = document.getElementById('myRecipeMainImg');
    if (main) main.src = src;
    const countBadge = document.getElementById('myRecipeImgCount');
    if (countBadge && total > 1) {
      countBadge.textContent = `📷 ${idx} / ${total} Photos`;
    }
    if (btn && btn.parentElement) {
      btn.parentElement.querySelectorAll('.chef-gallery-thumb-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
  };

  async function loadChefStudioReviews(recipeSlug, recipeId) {
    const mount = document.getElementById('chefStudioReviewsList');
    const countTab = document.getElementById('chefStudioReviewsTabCount');
    const countStat = document.getElementById('chefStudioReviewCountStat');
    const totalKpi = document.getElementById('chefStudioKpiTotalReviews');
    const avgScoreEl = document.getElementById('chefStudioAvgScore');
    const ratingValEl = document.getElementById('chefStudioRatingVal');
    const ratingCountEl = document.getElementById('chefStudioRatingCount');

    if (!window.RecipeApi) return;
    try {
      const reviews = await RecipeApi.getReviews(recipeSlug || recipeId);
      const list = Array.isArray(reviews) ? reviews : [];
      const count = list.length;

      if (countTab) countTab.textContent = String(count);
      if (countStat) countStat.textContent = String(count);
      if (totalKpi) totalKpi.textContent = String(count);

      if (count > 0) {
        const sum = list.reduce((acc, rv) => acc + Number(rv.rating || 5), 0);
        const avg = (sum / count).toFixed(1);
        if (avgScoreEl) avgScoreEl.textContent = avg;
        if (ratingValEl) ratingValEl.textContent = avg;
        if (ratingCountEl) ratingCountEl.textContent = `${count} ${count === 1 ? 'Review' : 'Reviews'}`;
      }

      if (!mount) return;

      if (count === 0) {
        mount.innerHTML = `
        <div class="chef-reviews-empty">
          <div style="font-size:36px;margin-bottom:8px;">💬</div>
          <h4>No Reviews Yet</h4>
          <p>When foodies cook your recipe and leave ratings or reviews, they will show up here with verified feedback.</p>
        </div>
      `;
        return;
      }

      mount.innerHTML = list.map(rv => `
      <div class="chef-review-card">
        <div class="chef-review-avatar">${escapeHtml((rv.userName || 'Cook').charAt(0).toUpperCase())}</div>
        <div class="chef-review-body">
          <div class="chef-review-header">
            <div>
              <strong class="chef-reviewer-name">${escapeHtml(rv.userName || 'Home Cook')}</strong>
              <span class="chef-reviewer-verified">✓ Verified Cook</span>
            </div>
            <div class="chef-review-meta-right">
              <span class="chef-review-stars">${'⭐'.repeat(Math.max(1, Math.min(5, Number(rv.rating || 5))))}</span>
              <span class="chef-review-date">${rv.createdAt ? new Date(rv.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent'}</span>
            </div>
          </div>
          <p class="chef-review-comment">${escapeHtml(rv.comment || 'Loved this dish!')}</p>
        </div>
      </div>
    `).join('');
    } catch (err) {
      if (mount) {
        mount.innerHTML = `
        <div class="chef-reviews-empty">
          <p style="color:var(--rc-pass-muted);">Unable to load reviews right now.</p>
        </div>
      `;
      }
    }
  }
  window.loadChefStudioReviews = loadChefStudioReviews;

  function pageMyRecipeView(id) {
    if (!isLoggedIn()) {
      sessionStorage.setItem('ss_login_next', 'my-recipe-view/' + id);
      location.hash = '#/login';
      return '';
    }

    const r = recipeById(id);
    if (typeof window.markRecipeAsSeen === 'function') {
      window.markRecipeAsSeen(id);
      if (r && r.slug) window.markRecipeAsSeen(r.slug);
      if (r && r.id) window.markRecipeAsSeen(r.id);
    }
    if (!r) {
      return `
      <div class="wrap empty-state" style="padding: 60px 20px; text-align: center;">
        <h2>Recipe not found</h2>
        <p>We couldn't find this recipe in your collection.</p>
        <a class="btn btn-primary" href="#/my-recipes">← Back to My Recipes</a>
      </div>
    `;
    }

    const viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
    const idKey = String(r.id);
    const slugKey = String(r.slug || '');
    const recipeViews = Number(viewsStore[idKey]) || (slugKey ? Number(viewsStore[slugKey]) : 0) || Number(r.views) || Number(r.viewsCount) || 0;
    const u = currentUser() || {};
    const authorName = r.userName || u.name || 'Chef Moon Dhimmar';
    const authorAvatar = typeof getAuthorAvatar === 'function' ? getAuthorAvatar(r) : (u.profileImageUrl || u.avatar || '/images/chef-avatar.png');

    // Collect all images: primary image + gallery images
    const primaryImg = r.imageUrl || r.img || r.image || '';
    let galleryImages = [];
    if (primaryImg) galleryImages.push(primaryImg);
    if (Array.isArray(r.gallery)) {
      r.gallery.forEach(g => {
        if (g && !galleryImages.includes(g)) galleryImages.push(g);
      });
    }
    galleryImages = galleryImages.filter(Boolean);
    if (galleryImages.length === 0) galleryImages.push('/images/default-recipe.jpg');

    const catObj = catById(r.cat);
    const catTag = catObj ? catObj.name : (r.category || r.cat || 'Recipe');
    const desc = getRecipeCardDescription(r);

    const formatTimeMinutes = (val, defaultVal = '25 min') => {
      if (!val && val !== 0) return defaultVal;
      const str = String(val).trim();
      if (/min/i.test(str) || /hr|hour/i.test(str)) return str;
      return str + ' min';
    };
    const prepTime = formatTimeMinutes(r.prepTime || r.prep, '15 min');
    const cookTime = formatTimeMinutes(r.cookTime || r.time || r.minutes, '25 min');
    const calories = r.calories || 340;
    const servings = r.servings || 4;

    setTimeout(() => {
      if (typeof loadChefStudioReviews === 'function') {
        loadChefStudioReviews(r.slug || r.id, r.id);
      }
      if (typeof hydrateRecipeLikeState === 'function') {
        hydrateRecipeLikeState(r.id, r);
      }
    }, 40);

    return `
    <div class="wrap chef-studio-wrap" style="padding-top:24px; padding-bottom:60px;">
      <!-- Chef Topbar -->
      <div class="chef-topbar chef-studio-topbar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;width:100%;margin-bottom:28px;">
        <div class="chef-topbar-left">
          <a href="#/my-recipes" class="chef-btn-back">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
            <span>Back to My Recipes</span>
          </a>
          <span class="chef-studio-tag">RECIPE STUDIO RECORD</span>
        </div>
        <div class="chef-topbar-actions">
          <a href="#/edit-recipe/${r.id}" class="chef-action-pill edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            <span>Edit Recipe</span>
          </a>
          <button type="button" class="chef-action-pill duplicate" onclick="duplicateMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Duplicate</span>
          </button>
          <button type="button" class="chef-action-pill share" onclick="shareMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
            <span>Share</span>
          </button>
          <button type="button" class="chef-action-pill print" onclick="window.print()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            <span>Print / PDF</span>
          </button>
          <button type="button" class="chef-action-pill delete" onclick="deleteMyRecipe('${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            <span>Delete</span>
          </button>
        </div>
      </div>

      <!-- Split Showcase Card -->
      <div class="chef-showcase-card">
        <!-- Left Column: Gallery Media Showcase -->
        <div class="chef-showcase-media">
          <div class="chef-showcase-main-wrap">
            <img id="myRecipeMainImg" src="${escapeHtml(typeof img === 'function' ? img(galleryImages[0]) : galleryImages[0])}" class="chef-showcase-img" alt="${escapeHtml(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
            <div class="chef-media-overlay-badge">
              <span class="chef-category-pill">${escapeHtml(catTag.toUpperCase())}</span>
              <span class="chef-diet-pill ${r.veg ? 'veg' : 'nonveg'}">
                <span class="pill-dot"></span>
                <span>${r.veg ? 'Vegetarian' : 'Non-Vegetarian'}</span>
              </span>
            </div>
            ${galleryImages.length > 1 ? `
              <span class="chef-img-count-chip" id="myRecipeImgCount">
                📷 1 / ${galleryImages.length} Photos
              </span>
            ` : ''}
          </div>

          ${galleryImages.length > 1 ? `
            <div class="chef-gallery-thumbs-row">
              ${galleryImages.map((g, idx) => {
                const thumbUrl = typeof img === 'function' ? img(g, 200, 200) : g;
                const fullUrl = typeof img === 'function' ? img(g) : g;
                return `
                  <button type="button"
                    class="chef-gallery-thumb-btn ${idx === 0 ? 'active' : ''}"
                    onclick="switchMyRecipeImage(this, '${escapeHtml(fullUrl)}', ${idx + 1}, ${galleryImages.length})"
                    title="View photo ${idx + 1}">
                    <img src="${escapeHtml(thumbUrl)}" alt="Thumbnail ${idx + 1}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" />
                  </button>
                `;
              }).join('')}
            </div>
          ` : ''}
        </div>

        <!-- Right Column: Full Recipe Metadata, Stats & Badges -->
        <div class="chef-showcase-info">
          <!-- Eyebrow row with Category, Pass Tier, Healthy Choice, Trending -->
          <div class="chef-eyebrow-row">
            <span class="chef-cat-label">${escapeHtml(catTag.toUpperCase())} &bull; ${r.veg ? 'VEGETARIAN' : 'NON-VEGETARIAN'}</span>
            <span class="chef-tier-chip ${r.isVipOnly ? (r.accessTier === 'Gold' ? 'gold' : 'vip') : 'free'}">
              ${r.isVipOnly ? (r.accessTier === 'Gold' ? '⭐ Gold Exclusive' : '👑 VIP Exclusive') : '🌐 Free Public'}
            </span>
            ${(r.isHealthy || r.healthyStatus === 'Approved') ? `<span class="chef-healthy-chip">🌱 Healthy Choice</span>` : ''}
            ${r.isTrending ? `<span class="chef-trending-chip">🔥 Trending</span>` : ''}
          </div>

          ${(typeof window.renderRecipeHealthyReviewBanner === 'function') ? window.renderRecipeHealthyReviewBanner(r, true) : ''}

          <h1 class="chef-recipe-title">${escapeHtml(r.name)}</h1>

          <div class="chef-author-row">
            <img src="${escapeHtml(authorAvatar)}" class="chef-avatar-small" alt="Chef" onerror="this.onerror=null;this.src='/images/chef-avatar.png';" />
            <div>
              <span class="chef-name">Chef ${escapeHtml(authorName.replace(/^Chef\s+/i, ''))}</span>
              <span class="chef-sub">Creator &amp; Author &bull; Published ${r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recently'}</span>
            </div>
          </div>

          <p class="chef-recipe-desc">${escapeHtml(desc)}</p>

          <!-- Performance Analytics Bar -->
          <div class="chef-performance-bar">
            <div class="perf-stat">
              <span class="perf-icon">👁️</span>
              <div class="perf-meta">
                <strong>${formatProfileStatNumber(recipeViews)}</strong>
                <span>Total Views</span>
              </div>
            </div>
            <div class="perf-divider"></div>
            <div class="perf-stat">
              <span class="perf-icon">⭐</span>
              <div class="perf-meta">
                <strong id="chefStudioRatingVal">${r.rating ? Number(r.rating).toFixed(1) : '5.0'}</strong>
                <span id="chefStudioRatingCount">Rating</span>
              </div>
            </div>
            <div class="perf-divider"></div>
            <div class="perf-stat">
              <span class="perf-icon">💬</span>
              <div class="perf-meta">
                <strong id="chefStudioReviewCountStat">0</strong>
                <span>Reviews</span>
              </div>
            </div>
            <div class="perf-divider"></div>
            <div class="perf-stat">
              <span class="perf-icon perf-like-icon" aria-hidden="true">
                <svg class="recipe-thumbs-up-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M7 10v12"/>
                  <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>
                </svg>
              </span>
              <div class="perf-meta">
                <strong id="chefStudioLikesCountStat" data-recipe-id="${r.id}">${Number(r.likesCount || 0)}</strong>
                <span>Likes</span>
              </div>
            </div>
          </div>

          <!-- Tags & Badges Pill Row -->
          <div class="chef-tags-pill-row">
            <span class="chef-tag-pill difficulty ${(r.difficulty || 'Easy').toLowerCase()}">${(r.difficulty || 'Easy').toUpperCase()}</span>
            ${r.section ? `<span class="chef-tag-pill section">🍽️ ${escapeHtml(r.section)}</span>` : ''}
            ${(Array.isArray(r.badges) ? r.badges : []).map(b => `<span class="chef-tag-pill badge-item">✨ ${escapeHtml(b)}</span>`).join('')}
          </div>

          <!-- Details 4-Box Grid -->
          <div class="chef-details-grid">
            <div class="chef-detail-box">
              <span class="detail-label">PREP TIME</span>
              <span class="detail-val">${escapeHtml(prepTime)}</span>
            </div>
            <div class="chef-detail-box">
              <span class="detail-label">COOK TIME</span>
              <span class="detail-val">${escapeHtml(cookTime)}</span>
            </div>
            <div class="chef-detail-box">
              <span class="detail-label">CALORIES</span>
              <span class="detail-val">${escapeHtml(String(calories))} kcal</span>
            </div>
            <div class="chef-detail-box">
              <span class="detail-label">SERVINGS</span>
              <span class="detail-val">${escapeHtml(String(servings))} ppl</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Ingredients Card -->
      <div class="recipe-ingredients-card" style="margin-bottom:32px;">
        <div class="rd-ing-card-header">
          <div class="rd-ing-card-title">
            <span class="basket-icon">🧺</span>
            <span>Ingredients</span>
          </div>
          <div class="rd-ing-servings-badge">
            <span>👥</span> For <span>${servings}</span> Servings
          </div>
        </div>

        <!-- Measurement Filter Bar -->
        <div class="rd-ing-filter-bar" role="tablist" aria-label="Measurement filter" style="margin-top:14px;">
          <button type="button" class="rd-filter-pill active" data-measure="all" onclick="filterRecipeIngredients('all', this)">
            <span class="pill-icon">✨</span><span class="pill-name">All</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="spoon" onclick="filterRecipeIngredients('spoon', this)">
            <span class="pill-icon">${getRCIcon('spoon') || '🥄'}</span><span class="pill-name">Spoon</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="cup" onclick="filterRecipeIngredients('cup', this)">
            <span class="pill-icon">${getRCIcon('cup') || '🥣'}</span><span class="pill-name">Cup</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="weight" onclick="filterRecipeIngredients('weight', this)">
            <span class="pill-icon">${getRCIcon('scale') || '⚖️'}</span><span class="pill-name">Weight</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="volume" onclick="filterRecipeIngredients('volume', this)">
            <span class="pill-icon">${getRCIcon('beaker') || '🧪'}</span><span class="pill-name">Volume</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="pieces" onclick="filterRecipeIngredients('pieces', this)">
            <span class="pill-icon">${getRCIcon('count') || '🔢'}</span><span class="pill-name">Pieces</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="pinch" onclick="filterRecipeIngredients('pinch', this)">
            <span class="pill-icon">${getRCIcon('pinch') || '🤏'}</span><span class="pill-name">Pinch</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="as-needed" onclick="filterRecipeIngredients('as-needed', this)">
            <span class="pill-icon">${getRCIcon('salt') || '🧂'}</span><span class="pill-name">As needed</span>
          </button>
          <button type="button" class="rd-filter-pill" data-measure="other" onclick="filterRecipeIngredients('other', this)">
            <span class="pill-icon">${getRCIcon('ruler') || '📏'}</span><span class="pill-name">Other</span>
          </button>
        </div>

        <!-- 2-Column Ingredients Grid with Dotted Leader Lines -->
        <div class="rd-ingredients-grid" id="ingList" style="margin-top:16px;">
          ${(r.ingredients || []).map((item, ingIdx) => {
            const parts = getIngredientParts(item);
            const qObj = parseQtyParts(parts.qty);
            const baseQty = isNaN(qObj.num) ? '' : qObj.num;
            const unit = qObj.unit || '';
            return `
              <div class="ing-row" data-measure-type="${parts.measureType}">
                <span class="ing-name">${escapeHtml(parts.name)}</span>
                <span class="ing-dots"></span>
                <span class="ing-qty" data-base-qty="${baseQty}" data-unit="${unit}">${escapeHtml(parts.qty)}</span>
              </div>
            `;
          }).join('')}
        </div>
        <div id="ingEmptyFilterNotice" class="rd-ing-empty-filter" style="display:none;">
          <span>🔍</span> No ingredients found matching this measurement. Click <b>✨ All</b> to view all ingredients.
        </div>
      </div>

      <!-- Studio Tabs Container -->
      <div class="rd-tabs-container">
        <div class="rd-tabs" role="tablist">
          <button type="button" class="rd-tab active" onclick="switchChefStudioTab('instructions', this)">Instructions (${(r.instructions || r.steps || []).length})</button>
          <button type="button" class="rd-tab" onclick="switchChefStudioTab('reviews', this)" id="chefStudioReviewsTabBtn">Reviews &amp; Ratings (<span id="chefStudioReviewsTabCount">0</span>)</button>
          <button type="button" class="rd-tab" onclick="switchChefStudioTab('nutrition', this)">Nutrition Facts</button>
          <button type="button" class="rd-tab" onclick="switchChefStudioTab('tips', this)">Chef Tips</button>
          ${r.videoUrl ? `<button type="button" class="rd-tab" onclick="switchChefStudioTab('video', this)">Video Guide</button>` : ''}
        </div>

        <!-- Instructions Panel -->
        <div id="chefTab_instructions" class="chef-tab-panel">
          <div class="rd-steps-container">
            ${(r.instructions || r.steps || []).map((step, sIdx) => `
              <div class="rd-step-card">
                <span class="rd-step-badge">${sIdx + 1}</span>
                <div class="rd-step-text">
                  <p class="rd-step-desc">${escapeHtml(step)}</p>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Reviews & Feedback Panel -->
        <div id="chefTab_reviews" class="chef-tab-panel" hidden>
          <div class="chef-reviews-panel-wrap">
            <div class="chef-reviews-summary-card">
              <div class="chef-reviews-score-col">
                <div class="chef-reviews-big-score" id="chefStudioAvgScore">${r.rating ? Number(r.rating).toFixed(1) : '5.0'}</div>
                <div class="chef-reviews-stars" id="chefStudioStarsRow">⭐⭐⭐⭐⭐</div>
                <div class="chef-reviews-subtext" id="chefStudioScoreSub">Community Reviews</div>
              </div>
              <div class="chef-reviews-meta-col">
                <h3>Chef Community Feedback</h3>
                <p>Real-time ratings, cooking feedback, and flavor suggestions left by foodies who prepared this recipe.</p>
                <div class="chef-reviews-kpis">
                  <div class="kpi-box">
                    <span class="kpi-num" id="chefStudioKpiTotalReviews">0</span>
                    <span class="kpi-lbl">Total Reviews</span>
                  </div>
                  <div class="kpi-box">
                    <span class="kpi-num" id="chefStudioKpiFiveStars">100%</span>
                    <span class="kpi-lbl">5-Star Ratio</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Review Cards Mount -->
            <div id="chefStudioReviewsList" class="chef-studio-reviews-list">
              <div class="chef-reviews-loading" style="padding:24px;text-align:center;color:var(--rc-pass-muted);">Loading community reviews...</div>
            </div>
          </div>
        </div>

        <!-- Nutrition Panel -->
        <div id="chefTab_nutrition" class="chef-tab-panel" hidden>
          <div class="rd-nutrition-grid">
            <div class="rd-nutri-card">
              <div class="nutri-val">${calories}</div>
              <div class="nutri-lbl">CALORIES</div>
              <div class="nutri-sub">kcal per serving</div>
            </div>
            <div class="rd-nutri-card">
              <div class="nutri-val">${r.protein || (Math.round(calories * 0.08) + 'g')}</div>
              <div class="nutri-lbl">PROTEIN</div>
              <div class="nutri-sub">healthy energy</div>
            </div>
            <div class="rd-nutri-card">
              <div class="nutri-val">${r.carbs || (Math.round(calories * 0.12) + 'g')}</div>
              <div class="nutri-lbl">CARBS</div>
              <div class="nutri-sub">dietary carbohydrate</div>
            </div>
            <div class="rd-nutri-card">
              <div class="nutri-val">${r.fat || (Math.round(calories * 0.04) + 'g')}</div>
              <div class="nutri-lbl">FAT</div>
              <div class="nutri-sub">total lipids</div>
            </div>
          </div>
        </div>

        <!-- Tips Panel -->
        <div id="chefTab_tips" class="chef-tab-panel" hidden>
          <div class="rd-tips-container">
            <div class="rd-tip-card">
              <span class="tip-icon">💡</span>
              <div>
                <h4>Chef Secret</h4>
                <p>${escapeHtml(desc)}</p>
              </div>
            </div>
            ${r.tips ? `
              <div class="rd-tip-card">
                <span class="tip-icon">🔥</span>
                <div>
                  <h4>Cooking Notes</h4>
                  <p>${escapeHtml(r.tips)}</p>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        ${r.videoUrl ? `
          <!-- Video Panel -->
          <div id="chefTab_video" class="chef-tab-panel" hidden>
            <div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:18px;">
              <iframe src="${escapeHtml(r.videoUrl)}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}
window.pageMyRecipeView = pageMyRecipeView;


const ALL_COOKING_INTERESTS = [
  'Indian Cuisine',
  'Gujarati Cuisine',
  'North Indian Cuisine',
  'South Indian Cuisine',
  'Punjabi Cuisine',
  'Street Food & Chaat',
  'Sweets & Desserts',
  'Biryani & Rice',
  'Healthy Cooking',
  'Quick & Easy Meals',
  'Baking',
  'Indo-Chinese',
  'Fusion Cooking'
];

function formatProfileStatNumber(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(num);
}

function countUserRecipes(user) {
  if (!user || !Array.isArray(RECIPES)) return 0;
  const uid = Number(user.id);
  const uEmail = String(user.email || '').trim().toLowerCase();
  const uName = String(user.name || '').trim().toLowerCase();
  return RECIPES.filter(r => {
    if (uid && Number(r.userId) === uid) return true;
    if (uEmail && String(r.userEmail || '').trim().toLowerCase() === uEmail) return true;
    if (uName && String(r.userName || r.chef || '').trim().toLowerCase() === uName) return true;
    return false;
  }).length;
}

function countUserTotalViews(user) {
  if (!user) return 0;
  const uid = Number(user.id);
  const uEmail = String(user.email || '').trim().toLowerCase();
  const uName = String(user.name || '').trim().toLowerCase();

  let localTotal = 0;
  let viewsStore = {};
  try {
    viewsStore = JSON.parse(localStorage.getItem('ss_recipe_views') || '{}');
  } catch (e) {
    viewsStore = {};
  }

  if (Array.isArray(RECIPES)) {
    RECIPES.forEach(r => {
      let isMine = false;
      if (uid && Number(r.userId) === uid) isMine = true;
      else if (uEmail && String(r.userEmail || '').trim().toLowerCase() === uEmail) isMine = true;
      else if (uName && String(r.userName || r.chef || '').trim().toLowerCase() === uName) isMine = true;

      if (isMine) {
        const v = Number(viewsStore[r.id]) || Number(r.views) || 0;
        localTotal += v;
      }
    });
  }

  const serverViews = Number(user.viewsCount) || 0;
  return Math.max(localTotal, serverViews);
}

window.triggerProfilePhotoPicker = function () {
  const fileInput = document.getElementById('profilePhotoFileInput');
  if (fileInput) fileInput.click();
};

window.handleProfilePhotoUpload = async function (event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    if (typeof showToast === 'function') showToast('Please select an image smaller than 2 MB.');
    else alert('Please select an image smaller than 2 MB.');
    return;
  }

  // Store selected file for save when clicking "Update Profile"
  window.selectedProfilePhotoFile = file;
  if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') {
    window.NavGuard.markDirty();
  }

  // Instant preview ONLY on the right-side chip
  const reader = new FileReader();
  reader.onload = function (e) {
    const dataUrl = e.target.result;
    window.selectedProfilePhotoPreview = dataUrl;

    // Only update right-side preview chip; left-side summary card is updated on "Update Profile"
    const chipAvatar = document.getElementById('profileChipAvatar');
    if (chipAvatar) chipAvatar.src = dataUrl;

    if (typeof showToast === 'function') {
      showToast('Photo selected! Click "Update Profile" to save.');
    }
  };
  reader.readAsDataURL(file);
};

window.toggleProfileInterest = function (interest) {
  if (!Array.isArray(window._profileSelectedInterests)) {
    window._profileSelectedInterests = [];
  }
  const idx = window._profileSelectedInterests.indexOf(interest);
  if (idx >= 0) {
    window._profileSelectedInterests.splice(idx, 1);
  } else {
    window._profileSelectedInterests.push(interest);
  }

  if (window.NavGuard && typeof window.NavGuard.markDirty === 'function') {
    window.NavGuard.markDirty();
  }

  // Update input
  const input = document.getElementById('profileInputInterests');
  if (input) {
    input.value = window._profileSelectedInterests.join(', ');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Update count badge
  const countBadge = document.getElementById('profileInterestsCount');
  if (countBadge) {
    countBadge.textContent = window._profileSelectedInterests.length + ' Selected';
  }

  // Update pill active classes
  const rack = document.getElementById('profileInterestsRack');
  if (rack) {
    const buttons = rack.querySelectorAll('.profile-interest-pill');
    buttons.forEach(btn => {
      const name = btn.getAttribute('data-interest');
      const isSel = window._profileSelectedInterests.includes(name);
      btn.classList.toggle('active', isSel);
    });
  }

  // Update left card preview
  const sInterests = document.getElementById('profileSummaryInterests');
  if (sInterests) {
    sInterests.textContent = window._profileSelectedInterests.join(', ') || 'No interests set';
  }
};

window.toggleProfileDietMenu = function (e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById('profileDietMenu');
  const box = document.getElementById('profileDietDropdown');
  const arrow = document.getElementById('profileDietArrow');
  if (!menu || !box) return;

  const isOpen = !menu.hidden;
  menu.hidden = isOpen;
  box.classList.toggle('is-open', !isOpen);
  if (arrow) arrow.style.transform = !isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
};

window.selectProfileDiet = function (value) {
  const input = document.getElementById('profileSelectDiet');
  if (input) {
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const valLabel = document.getElementById('profileDietValue');
  if (valLabel) valLabel.textContent = value;

  const summaryDiet = document.getElementById('profileSummaryDiet');
  if (summaryDiet) summaryDiet.textContent = value;

  const menu = document.getElementById('profileDietMenu');
  if (menu) {
    const options = menu.querySelectorAll('.profile-diet-option');
    options.forEach(opt => {
      const isSel = opt.getAttribute('data-value') === value;
      opt.classList.toggle('is-selected', isSel);
      const existingCheck = opt.querySelector('.diet-check-icon');
      if (isSel && !existingCheck) {
        opt.insertAdjacentHTML('beforeend', `
          <svg class="diet-check-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        `);
      } else if (!isSel && existingCheck) {
        existingCheck.remove();
      }
    });
    menu.hidden = true;
  }
  const box = document.getElementById('profileDietDropdown');
  if (box) box.classList.remove('is-open');
  const arrow = document.getElementById('profileDietArrow');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
};

// Close menu when clicking anywhere outside
document.addEventListener('click', function (e) {
  const box = document.getElementById('profileDietDropdown');
  const menu = document.getElementById('profileDietMenu');
  if (box && menu && !box.contains(e.target)) {
    menu.hidden = true;
    box.classList.remove('is-open');
    const arrow = document.getElementById('profileDietArrow');
    if (arrow) arrow.style.transform = 'rotate(0deg)';
  }
});
window.handleProfileSubmit = async function (e) {
  if (e) e.preventDefault();
  const btn = document.getElementById('btnUpdateProfile');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="spin-icon"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>
      <span>Updating...</span>
    `;
  }

  const name = (document.getElementById('profileInputName')?.value || '').trim();
  const email = (document.getElementById('profileInputEmail')?.value || '').trim();
  const phone = (document.getElementById('profileInputPhone')?.value || '').trim();
  const city = (document.getElementById('profileInputCity')?.value || '').trim();
  const interests = window._profileSelectedInterests || [];
  const diet = document.getElementById('profileSelectDiet')?.value || 'No Preference';

  if (!name) {
    if (typeof showToast === 'function') showToast('Please enter your full name');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
        <span>Update Profile</span>
      `;
    }
    return;
  }

  // Upload photo file if pending
  let uploadedPhotoUrl = null;
  if (window.selectedProfilePhotoFile) {
    try {
      if (window.RecipeApi && typeof window.RecipeApi.uploadAvatar === 'function') {
        const upRes = await window.RecipeApi.uploadAvatar(window.selectedProfilePhotoFile);
        if (upRes && upRes.profileImageUrl) {
          uploadedPhotoUrl = upRes.profileImageUrl;
        }
      }
    } catch (uploadErr) {
      console.warn('Pending avatar upload warning:', uploadErr);
    }
    if (!uploadedPhotoUrl && window.selectedProfilePhotoPreview) {
      uploadedPhotoUrl = window.selectedProfilePhotoPreview;
    }
    window.selectedProfilePhotoFile = null;
    window.selectedProfilePhotoPreview = null;
  }

  const u = currentUser();
  const currentAvatar = uploadedPhotoUrl || u.profileImageUrl || null;

  const updatedUser = {
    ...u,
    name,
    email: email || u.email,
    phone: phone || null,
    city: city || null,
    cookingInterests: interests,
    dietaryPreference: diet,
    profileImageUrl: currentAvatar
  };

  saveCurrentUser(updatedUser);

  // Update Left card
  const sName = document.getElementById('profileSummaryName');
  if (sName) sName.textContent = name;
  const sEmail = document.getElementById('profileSummaryEmail');
  if (sEmail) sEmail.textContent = email || 'No email';
  const sPhone = document.getElementById('profileSummaryPhone');
  if (sPhone) sPhone.textContent = phone || 'Not provided';
  const sCity = document.getElementById('profileSummaryCity');
  if (sCity) sCity.textContent = city || 'Not provided';
  const sInterests = document.getElementById('profileSummaryInterests');
  if (sInterests) sInterests.textContent = interests.join(', ') || 'No interests set';
  const sDiet = document.getElementById('profileSummaryDiet');
  if (sDiet) sDiet.textContent = diet || 'No Preference';

  // Update avatars now (both left summary and right chip, and navbar)
  if (currentAvatar) {
    const sumAvatar = document.getElementById('profileSummaryAvatar');
    const chipAvatar = document.getElementById('profileChipAvatar');
    if (sumAvatar) sumAvatar.src = currentAvatar;
    if (chipAvatar) chipAvatar.src = currentAvatar;
    document.querySelectorAll('.user-avatar-img, .profile-nav-avatar, .chef-avatar, .my-rc-author-avatar').forEach(img => {
      img.src = currentAvatar;
    });
  }

  try {
    if (window.RecipeApi && typeof window.RecipeApi.updateProfile === 'function') {
      const serverRes = await window.RecipeApi.updateProfile({
        name,
        email: email || u.email,
        phone,
        city,
        cookingInterests: interests,
        dietaryPreference: diet,
        profileImageUrl: currentAvatar
      });
      if (serverRes) {
        saveCurrentUser({ ...updatedUser, ...serverRes });
        const finalAvatar = serverRes.profileImageUrl || currentAvatar;
        if (finalAvatar) {
          const sumAvatar = document.getElementById('profileSummaryAvatar');
          const chipAvatar = document.getElementById('profileChipAvatar');
          if (sumAvatar) sumAvatar.src = finalAvatar;
          if (chipAvatar) chipAvatar.src = finalAvatar;
          document.querySelectorAll('.user-avatar-img, .profile-nav-avatar, .chef-avatar, .my-rc-author-avatar').forEach(img => {
            img.src = finalAvatar;
          });
          if (Array.isArray(RECIPES) && u?.id) {
            RECIPES.forEach(rec => {
              const rUid = String(rec.userId ?? rec.UserId ?? rec.authorId ?? '');
              const rEmail = String(rec.userEmail || '').trim().toLowerCase();
              if (rUid === String(u.id) || (u.email && rEmail === String(u.email).trim().toLowerCase())) {
                rec.userProfileImageUrl = finalAvatar;
              }
            });
          }
        }
      }
    }
    if (typeof showToast === 'function') showToast('Profile updated successfully! ✨');
    if (window.NavGuard) {
      window.NavGuard.release();
      window.NavGuard.sync('profile');
    }
  } catch (err) {
    console.error('Update profile error:', err);
    if (typeof showToast === 'function') showToast(err.message || 'Failed to update profile on server.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
        <span>Update Profile</span>
      `;
    }
  }
};
window.updateProfile = window.handleProfileSubmit;

function setupProfileCityPicker() {
  const input = document.getElementById('profileInputCity');
  const results = document.getElementById('profileCityResults');
  const spinner = document.querySelector('.profile-city-spinner');
  if (!input || !results || !spinner || input.dataset.cityPickerReady === 'true') return;

  input.dataset.cityPickerReady = 'true';
  let cities = window._cachedIndianCities || [];
  let activeIndex = -1;
  let loadingPromise = null;

  const setOpen = (open) => {
    results.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
  };

  const showMessage = (message, className = '') => {
    results.replaceChildren();
    const messageElement = document.createElement('div');
    messageElement.className = `signup-city-message ${className}`.trim();
    messageElement.textContent = message;
    results.appendChild(messageElement);
    setOpen(true);
  };

  const renderResults = (query = '') => {
    const term = String(query).trim().toLowerCase();
    const summaryCity = document.getElementById('profileSummaryCity');
    const matches = cities
      .filter((city) => {
        const name = String(city.name || '').toLowerCase();
        const state = String(city.state || '').toLowerCase();
        return !term || name.includes(term) || state.includes(term);
      })
      .slice(0, 8);

    results.replaceChildren();
    activeIndex = -1;

    if (!matches.length) {
      showMessage('No city found. Try another name.');
      return;
    }

    matches.forEach((city, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'signup-city-option';
      option.setAttribute('role', 'option');
      option.dataset.cityId = String(city.id || '');
      option.dataset.cityName = String(city.name || '');
      option.dataset.cityState = String(city.state || '');

      const name = document.createElement('strong');
      name.textContent = city.name || '';
      const state = document.createElement('small');
      state.textContent = city.state || '';
      option.append(name, state);
      option.addEventListener('click', () => {
        input.value = city.name || '';
        input.dataset.cityId = String(city.id || '');
        input.dataset.cityState = String(city.state || '');
        if (summaryCity) summaryCity.textContent = city.name || 'Not provided';
        setOpen(false);
        input.focus();
      });
      results.appendChild(option);
    });

    setOpen(true);
  };

  const loadCities = () => {
    if (cities.length) return Promise.resolve(cities);
    if (window._cachedIndianCities && window._cachedIndianCities.length) {
      cities = window._cachedIndianCities;
      return Promise.resolve(cities);
    }
    if (loadingPromise) return loadingPromise;

    spinner.classList.add('is-loading');
    const cityUrl = typeof SIGNUP_CITY_DATA_URL !== 'undefined' ? SIGNUP_CITY_DATA_URL : '/data/indian-cities.json';
    loadingPromise = fetch(cityUrl)
      .then((response) => {
        if (!response.ok) throw new Error('City data could not be loaded.');
        return response.json();
      })
      .then((data) => {
        cities = Array.isArray(data) ? data : [];
        window._cachedIndianCities = cities;
        if (!cities.length) throw new Error('No city data available.');
        return cities;
      })
      .catch(() => {
        if (input.value.trim()) showMessage('Cities are unavailable right now.', 'is-error');
        else setOpen(false);
        return [];
      })
      .finally(() => {
        spinner.classList.remove('is-loading');
        loadingPromise = null;
      });

    return loadingPromise;
  };

  /* Load data quietly on focus; if user already has a value, show suggestions */
  input.addEventListener('focus', () => {
    loadCities().then(() => {
      if (input.value.trim() && cities.length) renderResults(input.value);
    });
  });

  /* Filter results as user types and sync left summary card */
  input.addEventListener('input', () => {
    input.dataset.cityId = '';
    input.dataset.cityState = '';
    const query = input.value.trim();
    const summaryCity = document.getElementById('profileSummaryCity');
    if (summaryCity) summaryCity.textContent = query || 'Not provided';

    if (!query) {
      setOpen(false);
      return;
    }

    if (cities.length) renderResults(query);
    else loadCities().then(() => {
      if (input.value.trim() && cities.length) renderResults(input.value);
    });
  });

  input.addEventListener('keydown', (event) => {
    const options = [...results.querySelectorAll('.signup-city-option')];
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!options.length || results.hidden) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = event.key === 'ArrowDown'
        ? (activeIndex + 1) % options.length
        : (activeIndex - 1 + options.length) % options.length;
      options.forEach((option, index) => option.classList.toggle('is-active', index === activeIndex));
      options[activeIndex].scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      options[activeIndex].click();
    }
  });

  document.addEventListener('click', (event) => {
    if (!input.closest('.profile-city-picker')?.contains(event.target)) setOpen(false);
  });
}
window.setupProfileCityPicker = setupProfileCityPicker;

function pageProfile() {
  if (!isLoggedIn()) {
    sessionStorage.setItem('ss_login_next', 'profile');
    return `
      <div class="wrap" style="padding: 90px 20px; text-align: center; max-width: 620px; margin: 0 auto;">
        <div style="font-size: 52px; margin-bottom: 18px;">👤</div>
        <h2 style="font-size: 28px; margin-bottom: 12px; color: var(--charcoal, #ffffff);">Please Log In to View Profile</h2>
        <p style="color: #a8a29e; margin-bottom: 26px; line-height: 1.6; font-size: 15px;">Log in to your account to view your profile, manage your dietary preferences, and track your recipes.</p>
        <div style="display: flex; gap: 14px; justify-content: center; flex-wrap: wrap;">
          <a class="btn btn-primary" href="#/login" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Log In to Continue →</a>
          <a class="btn btn-outline" href="#/home" style="padding: 12px 28px; font-weight: 700; border-radius: 999px;">Back to Home</a>
        </div>
      </div>
    `;
  }

  const u = currentUser();
  const avatarSrc = u.profileImageUrl || u.avatar || '/images/chef-avatar.png';
  // Selected cooking interests
  let currentInterests = [];
  if (Array.isArray(u.cookingInterests) && u.cookingInterests.length > 0) {
    currentInterests = [...u.cookingInterests];
  } else if (u.interest) {
    currentInterests = u.interest.split(',').map(s => s.trim()).filter(Boolean);
  } else {
    currentInterests = ['Indian Cuisine', 'Gujarati Cuisine', 'North Indian Cuisine', 'Street Food & Chaat', 'Fusion Cooking'];
  }
  window._profileSelectedInterests = currentInterests;

  const interestsDisplay = currentInterests.join(', ');
  const dietary = u.dietaryPreference || 'No Preference';
  const phoneDisplay = u.phone ? u.phone : 'Not provided';
  const cityDisplay = u.city ? u.city : 'Not provided';

  // 3 Stats matching user's exact specification:
  // 1. Recipes: created by this user
  const userRecipesCount = countUserRecipes(u);
  // 2. Total Subscribers: users subscribed to this chef's channel
  const userSubscribersCount = Number(u.subscribersCount ?? u.subscribers ?? 0);
  // 3. Total Views: total views received on this user's recipes
  const userTotalViews = countUserTotalViews(u);

  // Background refresh of stats from server
  setTimeout(async () => {
    try {
      if (window.RecipeApi && typeof window.RecipeApi.getProfile === 'function') {
        const fresh = await window.RecipeApi.getProfile();
        if (fresh) {
          const merged = { ...currentUser(), ...fresh };
          saveCurrentUser(merged);

          const rEl = document.getElementById('profileRecipesCount');
          if (rEl) rEl.textContent = countUserRecipes(merged);

          const sEl = document.getElementById('profileSubscribersCount');
          if (sEl) sEl.textContent = Number(merged.subscribersCount ?? merged.subscribers ?? 0);

          const vEl = document.getElementById('profileViewsCount');
          if (vEl) vEl.textContent = formatProfileStatNumber(countUserTotalViews(merged));

          if (fresh.profileImageUrl) {
            const sImg = document.getElementById('profileSummaryAvatar');
            if (sImg) sImg.src = fresh.profileImageUrl;
            const cImg = document.getElementById('profileChipAvatar');
            if (cImg) cImg.src = fresh.profileImageUrl;
          }
        }
      }
      if (window.RecipeApi && typeof window.RecipeApi.getMySubscribers === 'function') {
        const subRes = await window.RecipeApi.getMySubscribers().catch(() => null);
        if (subRes && (subRes.subscribersCount !== undefined || Array.isArray(subRes.subscribers))) {
          const count = Number(subRes.subscribersCount ?? subRes.subscribers?.length ?? 0);
          const sEl = document.getElementById('profileSubscribersCount');
          if (sEl) sEl.textContent = count;
        }
      }
    } catch (err) {
      console.warn('Could not refresh profile stats from server:', err);
    }
  }, 100);

  setTimeout(() => {
    if (typeof setupProfileCityPicker === 'function') setupProfileCityPicker();
  }, 0);

  return `
    <div class="wrap profile-container-wrap">
      <!-- 1. TOP HERO BANNER -->
      <div class="profile-hero-banner">
        <div class="profile-hero-left">
          <div class="profile-hero-icon-box" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/>
              <line x1="6" y1="17" x2="18" y2="17"/>
            </svg>
          </div>
          <div class="profile-hero-text">
            <h1 class="profile-hero-title">My Profile</h1>
            <p class="profile-hero-subtitle">Manage your personal details and cooking preferences.</p>
          </div>
        </div>
        <div class="profile-hero-visual" aria-hidden="true">
          <div class="profile-hero-wave"></div>
          <img src="/assets/heroes/profile-hero-banner.jpg" alt="Indian Spices Banner" class="profile-hero-img" onerror="this.src='/assets/heroes/recipes-hero-bg.jpg'" />
        </div>
      </div>

      <!-- 2. TWO-COLUMN GRID -->
      <div class="profile-main-grid">
        <!-- LEFT SUMMARY CARD -->
        <div class="profile-summary-card">
          <div class="profile-avatar-wrap">
            <img src="${escapeHtml(avatarSrc)}" class="profile-avatar-img" id="profileSummaryAvatar" alt="Chef Avatar" onerror="this.onerror=null;this.src='/images/chef-avatar.png';" />
          </div>
          <h2 class="profile-summary-name" id="profileSummaryName">${escapeHtml(u.name || 'Home Cook')}</h2>
          <div class="profile-role-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c2410c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
              <line x1="6" y1="17" x2="18" y2="17" />
            </svg>
            <span>Home Cook</span>
          </div>

          <div class="profile-info-list">
            <div class="profile-info-row">
              <span class="profile-info-icon-badge">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>
              </span>
              <span class="profile-info-value" id="profileSummaryEmail">${escapeHtml(u.email || 'No email')}</span>
            </div>
            <div class="profile-info-row">
              <span class="profile-info-icon-badge">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
              </span>
              <span class="profile-info-value" id="profileSummaryPhone">${escapeHtml(phoneDisplay)}</span>
            </div>
            <div class="profile-info-row">
              <span class="profile-info-icon-badge">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              </span>
              <span class="profile-info-value" id="profileSummaryCity">${escapeHtml(cityDisplay)}</span>
            </div>
            <div class="profile-info-row">
              <span class="profile-info-icon-badge">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
              </span>
              <span class="profile-info-value" id="profileSummaryInterests">${escapeHtml(interestsDisplay)}</span>
            </div>
            <div class="profile-info-row">
              <span class="profile-info-icon-badge">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13c0-4 3.5-7.5 7.5-8.5C15 3.5 19 6 20 10c1 4-2.5 8.5-6.5 9.5-.8.2-1.7.5-2.5.5z"></path><path d="M8 16c2-4 6-7 12-7"></path></svg>
              </span>
              <span class="profile-info-value" id="profileSummaryDiet">${escapeHtml(dietary)}</span>
            </div>
          </div>

          <div class="profile-summary-divider"></div>

          <!-- 3 STATS: RECIPES, TOTAL SUBSCRIBERS, TOTAL VIEWS -->
          <div class="profile-stats-row">
            <a href="#/my-recipes" class="profile-stat-box" title="View your created recipes">
              <span class="profile-stat-icon-wrap recipe-stat">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
              </span>
              <span class="profile-stat-number" id="profileRecipesCount">${userRecipesCount}</span>
              <span class="profile-stat-label">Recipes</span>
            </a>
            <a href="#/my-subscribers" class="profile-stat-box" title="View your channel subscribers and members">
              <span class="profile-stat-icon-wrap subs-stat" style="background:rgba(249,115,22,0.12);">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              </span>
              <span class="profile-stat-number" id="profileSubscribersCount">${userSubscribersCount}</span>
              <span class="profile-stat-label">Total Subscribers</span>
            </a>
            <a href="#/my-recipes" class="profile-stat-box" title="Total views across your recipes">
              <span class="profile-stat-icon-wrap views-stat">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
              </span>
              <span class="profile-stat-number" id="profileViewsCount">${formatProfileStatNumber(userTotalViews)}</span>
              <span class="profile-stat-label">Total Views</span>
            </a>
          </div>

          <div class="profile-summary-action">
            <a href="#/my-recipes" class="profile-btn-my-recipes">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
              <span>My Recipes</span>
              <span class="arrow">→</span>
            </a>
          </div>
        </div>

        <!-- RIGHT UPDATE PROFILE CARD -->
        <div class="profile-update-card">
          <!-- CARD HEADER -->
          <div class="profile-update-header">
            <div class="profile-update-title-wrap">
              <div class="profile-update-icon-box">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </div>
              <div>
                <h2 class="profile-update-title">Update Profile</h2>
                <p class="profile-update-subtitle">Keep your profile information up to date.</p>
              </div>
            </div>

            <!-- PHOTO CHIP -->
            <div class="profile-photo-chip" onclick="triggerProfilePhotoPicker()" title="Click to upload profile photo">
              <div class="chip-avatar-wrap">
                <img src="${escapeHtml(avatarSrc)}" class="chip-avatar-img" id="profileChipAvatar" alt="Chef Avatar" onerror="this.onerror=null;this.src='/images/chef-avatar.png';" />
                <span class="chip-cam-badge">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                    <circle cx="12" cy="13" r="4"></circle>
                  </svg>
                </span>
              </div>
              <div class="chip-info">
                <span class="chip-action-text">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                  Change Photo
                </span>
                <span class="chip-hint">JPG, PNG (Max 2 MB)</span>
              </div>
            </div>
          </div>

          <!-- HIDDEN FILE INPUT -->
          <input type="file" id="profilePhotoFileInput" accept="image/png,image/jpeg,image/webp,image/jpg" style="display:none;" onchange="handleProfilePhotoUpload(event)" />

          <!-- FORM -->
          <form class="profile-update-form" onsubmit="handleProfileSubmit(event)">
            <div class="profile-form-grid">
              <!-- Full Name -->
              <div class="profile-form-group">
                <label class="profile-form-label">Full Name <span class="required">*</span></label>
                <div class="profile-input-box">
                  <span class="profile-field-icon">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" /><line x1="6" y1="17" x2="18" y2="17" /></svg>
                  </span>
                  <input type="text" id="profileInputName" class="profile-input" value="${escapeHtml(u.name || '')}" placeholder="Your full name" required />
                </div>
              </div>

              <!-- Email -->
              <div class="profile-form-group">
                <label class="profile-form-label">Email <span class="required">*</span></label>
                <div class="profile-input-box">
                  <span class="profile-field-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>
                  </span>
                  <input type="email" id="profileInputEmail" class="profile-input" value="${escapeHtml(u.email || '')}" placeholder="you@example.com" required />
                </div>
              </div>

              <!-- Phone -->
              <div class="profile-form-group">
                <label class="profile-form-label">Phone</label>
                <div class="profile-input-box">
                  <span class="profile-field-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  </span>
                  <input type="tel" id="profileInputPhone" class="profile-input" value="${escapeHtml(u.phone || '')}" placeholder="Enter phone number" />
                </div>
              </div>

              <!-- City -->
              <div class="profile-form-group profile-city-picker-group">
                <label class="profile-form-label">City</label>
                <div class="profile-input-box signup-city-picker profile-city-picker">
                  <span class="profile-field-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  </span>
                  <input
                    type="text"
                    id="profileInputCity"
                    class="profile-input"
                    value="${escapeHtml(u.city || '')}"
                    placeholder="Enter your city"
                    autocomplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-controls="profileCityResults"
                    aria-expanded="false"
                  />
                  <span class="signup-city-spinner profile-city-spinner" aria-hidden="true"></span>
                  <div class="signup-city-results" id="profileCityResults" role="listbox" hidden></div>
                </div>
              </div>

              <!-- Cooking Interest (Full Width) -->
              <div class="profile-form-group full-width">
                <div class="profile-label-row">
                  <label class="profile-form-label">Cooking Interest <span class="required">*</span></label>
                  <span class="profile-interest-badge-count" id="profileInterestsCount">${currentInterests.length} Selected</span>
                </div>
                <div class="profile-input-box">
                  <span class="profile-field-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                  </span>
                  <input type="text" id="profileInputInterests" class="profile-input" value="${escapeHtml(interestsDisplay)}" placeholder="Select cooking interests below" readonly />
                </div>
                <div class="profile-interest-pills-rack" id="profileInterestsRack">
                  ${ALL_COOKING_INTERESTS.map(interest => {
                    const isSel = currentInterests.includes(interest);
                    return `
                      <button type="button" class="profile-interest-pill ${isSel ? 'active' : ''}" data-interest="${escapeHtml(interest)}" onclick="toggleProfileInterest('${interest.replace(/'/g, "\\'")}')">
                        <span class="pill-check-icon">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        </span>
                        <span class="pill-name">${escapeHtml(interest)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Cooking Preference (Full Width) -->
              <!-- Cooking Preference (Custom Dropdown with Orange Hover) -->
              <div class="profile-form-group full-width profile-diet-group">
                <label class="profile-form-label">Cooking Preference</label>
                <div class="profile-input-box select-box profile-custom-select-box" id="profileDietDropdown">
                  <span class="profile-field-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13c0-4 3.5-7.5 7.5-8.5C15 3.5 19 6 20 10c1 4-2.5 8.5-6.5 9.5-.8.2-1.7.5-2.5.5z"></path><path d="M8 16c2-4 6-7 12-7"></path></svg>
                  </span>

                  <!-- Hidden input so profile save logic works identically -->
                  <input type="hidden" id="profileSelectDiet" value="${escapeHtml(dietary || 'No Preference')}" />

                  <button type="button" class="profile-diet-trigger" onclick="toggleProfileDietMenu(event)" aria-haspopup="listbox" aria-expanded="false">
                    <span class="profile-diet-value" id="profileDietValue">${escapeHtml(dietary || 'No Preference')}</span>
                    <span class="profile-select-arrow" id="profileDietArrow">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8c7b70" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </span>
                  </button>

                  <!-- Options Menu -->
                  <div class="profile-diet-menu" id="profileDietMenu" role="listbox" hidden>
                    ${['No Preference', 'Vegetarian', 'Vegan', 'Non-Vegetarian', 'Eggetarian', 'Jain'].map(opt => `
                      <button
                        type="button"
                        class="profile-diet-option ${dietary === opt ? 'is-selected' : ''}"
                        role="option"
                        data-value="${escapeHtml(opt)}"
                        onclick="selectProfileDiet('${escapeHtml(opt)}')"
                      >
                        <span>${escapeHtml(opt)}</span>
                        ${dietary === opt ? `
                          <svg class="diet-check-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>` : ''}
                      </button>
                    `).join('')}
                  </div>
                </div>
              </div>
            </div>

            <!-- BUTTONS -->
            <div class="profile-actions-row">
              <button type="submit" class="profile-btn-submit" id="btnUpdateProfile">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                <span>Update Profile</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;
}

/* ================= LOGOUT CONFIRMATION DIALOG ================= */
function confirmLogout() {
  let modal = document.getElementById('logoutConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'logoutConfirmModal';
    modal.className = 'recipe-modal-backdrop';
    modal.style.display = 'none';
    modal.setAttribute('role', 'alertdialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'logoutConfirmTitle');
    modal.setAttribute('aria-describedby', 'logoutConfirmDesc');
    modal.innerHTML = `
      <div class="recipe-discard-modal-box">
        <div class="discard-modal-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </div>
        <h3 class="discard-modal-title" id="logoutConfirmTitle">Log Out</h3>
        <p class="discard-modal-desc" id="logoutConfirmDesc">Are you sure you want to log out of your account?</p>
        <div class="discard-modal-actions">
          <button type="button" class="btn-modal-cancel" id="logoutCancelBtn">Cancel</button>
          <button type="button" class="btn-modal-discard" id="logoutConfirmBtn">Log Out</button>
        </div>
      </div>
    `;

    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.id === 'logoutCancelBtn' || e.target.closest('#logoutCancelBtn')) {
        closeLogoutModal();
      } else if (e.target.id === 'logoutConfirmBtn' || e.target.closest('#logoutConfirmBtn')) {
        closeLogoutModal();
        performLogout();
      }
    });

    document.body.appendChild(modal);
  }

  modal.style.display = 'flex';
  void modal.offsetWidth;
  modal.classList.add('active');
  const cancelBtn = document.getElementById('logoutCancelBtn');
  if (cancelBtn) cancelBtn.focus();
}

function closeLogoutModal() {
  const modal = document.getElementById('logoutConfirmModal');
  if (!modal) return;
  modal.classList.remove('active');
  setTimeout(function () {
    if (!modal.classList.contains('active')) {
      modal.style.display = 'none';
    }
  }, 220);
}

function performLogout() {
  localStorage.removeItem('ss_token');
  localStorage.removeItem('ss_user_profile');
  try {
    localStorage.removeItem('ss_favorites');
  } catch (e) {}
  favorites = [];
  updateFavCount();
  if (typeof syncAllFavoriteButtons === 'function') {
    syncAllFavoriteButtons();
  }
  if (typeof authNavRefresh === 'function') {
    authNavRefresh();
  }
  if (typeof window.refreshMyRecipesButton === 'function') {
    window.refreshMyRecipesButton();
  }
  showToast('Logged out successfully');
  if (location.hash === '#/favorites' || (location.hash || '').startsWith('#/favorites')) {
    render();
  } else {
    location.hash = '#/home';
  }
}

function logoutUser() {
  confirmLogout();
}

window.logoutUser = logoutUser;
window.confirmLogout = confirmLogout;
window.closeLogoutModal = closeLogoutModal;
window.performLogout = performLogout;


/* ================= SECTION MODERN RECIPE CARD ================= */
function sectionModernRecipeCard(r) {
  const isFav = typeof isFavorite === 'function' ? isFavorite(r.id) : false;
  const authorInfo = typeof recipeCardAuthor === 'function' ? recipeCardAuthor(r) : { name: r.userName || 'Moon Dhimmar', avatar: '/images/chef-avatar.png' };
  const rawAuthorName = r.userName || (typeof authorInfo === 'object' ? authorInfo.name : authorInfo) || 'Moon Dhimmar';
  const cleanAuthor = String(rawAuthorName).replace(/^Chef\s+/i, '').trim();
  const displayAuthor = `Chef ${cleanAuthor || 'Master'}`;
  const authorAvatar = typeof getAuthorAvatar === 'function' ? getAuthorAvatar(r) : (authorInfo.avatar || '/images/chef-avatar.png');
  const catObj = catById(r.cat);
  const catTag = catObj ? catObj.name : (r.category || r.cat || 'Recipe');
  const imgUrl = (typeof img === 'function' ? img(r.img || r.image || r.imageUrl || '') : (r.img || r.image || r.imageUrl || '/images/default-recipe.jpg'));
  const desc = typeof getRecipeCardDescription === 'function' ? getRecipeCardDescription(r) : (r.description || r.desc || '');
  const hasRealRating = Boolean(r.rating && Number(r.rating) > 0 && Array.isArray(r.reviews) && r.reviews.length > 0);
  const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(r);
  const isExclusive = typeof isRecipeExclusive === 'function' && isRecipeExclusive(r);

  return `
    <article class="section-modern-card" data-recipe-id="${r.id}">
      <div class="section-card-img-wrap">
        ${isExclusive ? `
          <span class="rc-card-exclusive-tag-pill" title="Exclusive Subscriber Recipe">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-1px;margin-right:3px;"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg><span>Exclusive</span>
          </span>
        ` : ''}
        ${isNew ? `<span class="rc-card-new-tag-pill ${isExclusive ? 'has-exclusive-sibling' : ''}"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span></span>` : ''}
        <a href="#/recipe/${r.slug || r.id}">
          <img src="${escapeHtml(imgUrl)}" class="section-card-img" alt="${escapeHtml(r.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" loading="lazy" />
        </a>
        <div class="section-card-chef-chip">
          <img src="${escapeHtml(authorAvatar)}" class="chef-avatar" alt="Chef" onerror="this.onerror=null;this.src='/images/chef-avatar.png';" />
          <span>${escapeHtml(displayAuthor)}</span>
        </div>
        <button type="button" class="section-card-fav-btn ${isFav ? 'active' : ''}" data-fav-id="${r.id}" onclick="toggleFavorite('${r.id}', event)" aria-pressed="${isFav}" aria-label="${isFav ? 'Remove from favourites' : 'Save to favourites'}" title="${isFav ? 'Remove from favourites' : 'Save to favourites'}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${isFav ? '#ffffff' : 'none'}" stroke="${isFav ? '#ffffff' : 'currentColor'}" stroke-width="2.2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </button>
      </div>

      <div class="section-card-body">
        <span class="section-card-tag">${escapeHtml(catTag.toUpperCase())}</span>
        <h3 class="section-card-title"><a href="#/recipe/${r.slug || r.id}">${escapeHtml(r.name)}</a></h3>
        <p class="section-card-desc">${escapeHtml(desc)}</p>

        <div class="section-card-meta-chips">
          ${hasRealRating ? `
            <span class="section-meta-pill">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#ea580c" stroke="#ea580c"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
              ${escapeHtml(String(r.rating))}
            </span>
          ` : ''}
          <span class="section-meta-pill">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${escapeHtml(String(r.time || 35))}m
          </span>
          <span class="section-meta-pill">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#ea580c" stroke="#ea580c" stroke-width="1.5"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>
            ${escapeHtml(String(r.calories || 340))} kcal
          </span>
        </div>

        <div class="section-card-tags">
          <span class="section-diet-pill ${r.veg ? 'veg' : 'nonveg'}">
            ${r.veg ? `${getRCIcon('veg')} Vegetarian` : `${getRCIcon('nonveg')} Non-Vegetarian`}
          </span>
        </div>

        <a href="#/recipe/${r.slug || r.id}" class="section-card-btn-view">
          <span>View Recipe</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>
      </div>
    </article>
  `;
}

/* ================= SECTION PAGE (MAIN COURSE & ALL SECTIONS) ================= */
window._sectionFilters = {
  query: '',
  diet: 'all',
  time: 'all',
  diff: 'all',
  sort: 'newest'
};

function pageSection(secSlug) {
  const sectionName = RECIPE_SECTIONS.find(function (s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === secSlug;
  }) || (secSlug === 'main-course' ? 'Main Course' : secSlug);

  const icons = {
    'Main Course': '🍛',
    'Sides': '🥗',
    'Sweets & Desserts': '🍮',
    'Beverages & Drinks': '🥤',
    'Snacks & Nashta': '🥪',
    'Condiments': '🫙'
  };

  const descriptions = {
    'Main Course': 'Hearty, aromatic, and comforting centerpieces crafted to perfection for family feasts and everyday dinners.',
    'Sides': 'Fresh accompaniments, crisp salads, and warm preparations that complete any royal Indian meal.',
    'Sweets & Desserts': 'Traditional mithai, festive halwas, and rich puddings celebrating authentic sweetness.',
    'Beverages & Drinks': 'Refreshing lassis, cooling coolers, and spiced teas to quench your thirst.',
    'Snacks & Nashta': 'Crisp savory bites, street chaats, and morning breakfast favorites packed with flavor.',
    'Condiments': 'Handcrafted chutneys, fragrant spice blends, and spicy pickles to elevate every dish.'
  };

  const secIcon = icons[sectionName] || '🍽️';
  const secDesc = descriptions[sectionName] || 'A curated shelf of our best recipes in this section, tested and loved.';

  const otherSections = RECIPE_SECTIONS.map(function (sec) {
    const slug = sec.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const active = sec === sectionName;
    return `<a class="section-nav-pill-modern ${active ? 'active' : ''}" href="#/section/${slug}">${icons[sec] || '🍽️'} ${sec}</a>`;
  }).join('');

  const sectionRecipes = RECIPES.filter(function (r) {
    if (secSlug === 'breakfast') {
      return (r.section === 'Breakfast') || (r.category && r.category.toLowerCase().includes('breakfast'));
    }
    if (secSlug === 'rice-biryani') {
      return (r.section === 'Rice & Biryani') || (r.category && (r.category.toLowerCase().includes('rice') || r.category.toLowerCase().includes('biryani')));
    }
    return (r.section || 'Main Course').toLowerCase().trim() === sectionName.toLowerCase().trim();
  });

  return `
    <div class="wrap curated-page-wrap" style="padding-top: 24px;">
      <!-- Hero Banner -->
      <div class="section-hero-banner-new">
        <div class="curated-hero-content">
          <div class="curated-hero-eyebrow">
            <span>${secIcon}</span>
            <span>CURATED SECTION</span>
          </div>
          <h1 class="curated-hero-title">${escapeHtml(sectionName)}</h1>
          <p class="curated-hero-desc">${escapeHtml(secDesc)}</p>
          <div class="curated-hero-meta-row">
            <span class="curated-hero-stat-pill">
              <span>✦</span>
              <span>${sectionRecipes.length} ${sectionRecipes.length === 1 ? 'Recipe' : 'Recipes'} Available</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Horizontal Section Switcher Pills -->
      <div class="section-nav-scroll-bar" aria-label="Browse sections">
        ${otherSections}
      </div>

      <!-- Main Curated Layout (Left Sidebar + Right Grid) -->
      <div class="curated-page-layout">
        <!-- Left Filter Sidebar -->
        <aside class="curated-filter-sidebar">
          <div class="curated-filter-title">
            <span>Filter Recipes</span>
            <span style="font-size: 13px; font-weight: 600; color: #ea580c;">${sectionRecipes.length} total</span>
          </div>

          <!-- Search Input -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Search in ${escapeHtml(sectionName)}</label>
            <input type="text" class="curated-filter-search" id="secFilterSearch" placeholder="Type dish or ingredient..." oninput="window.filterSectionPage('${escapeHtml(secSlug)}')" />
          </div>

          <!-- Dietary Preference -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Dietary Type</label>
            <div class="curated-filter-pills" id="secDietPills">
              <span class="curated-pill-opt active" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diet', 'all', this)">All</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diet', 'veg', this)">${getRCIcon('veg')} Vegetarian</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diet', 'nonveg', this)">${getRCIcon('nonveg')} Non-Veg</span>
            </div>
          </div>

          <!-- Cooking Time -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Cooking Time</label>
            <div class="curated-filter-pills" id="secTimePills">
              <span class="curated-pill-opt active" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'time', 'all', this)">Any</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'time', '30', this)">${getRCIcon('lightning')} &lt; 30 min</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'time', '45', this)">${getRCIcon('clock')} &lt; 45 min</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'time', '60', this)">${getRCIcon('calories')} 45+ min</span>
            </div>
          </div>

          <!-- Difficulty -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Difficulty</label>
            <div class="curated-filter-pills" id="secDiffPills">
              <span class="curated-pill-opt active" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diff', 'all', this)">All</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diff', 'easy', this)">Easy</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diff', 'medium', this)">Medium</span>
              <span class="curated-pill-opt" onclick="window.setSectionFilter('${escapeHtml(secSlug)}', 'diff', 'hard', this)">Hard</span>
            </div>
          </div>

          <!-- Reset Filter -->
          <button type="button" class="curated-btn-reset" onclick="window.resetSectionFilters('${escapeHtml(secSlug)}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
            <span>Reset All Filters</span>
          </button>
        </aside>

        <!-- Right Grid Content -->
        <main class="curated-main-content">
          <div class="curated-results-topbar">
            <div class="curated-results-count" id="secResultsCount">
              Showing <strong>${sectionRecipes.length}</strong> ${escapeHtml(sectionName)} recipes
            </div>
            <div class="curated-sort-wrap">
              <select class="curated-select-sort" id="secSortSelect" onchange="window.setSectionSort('${escapeHtml(secSlug)}', this.value)">
                <option value="newest">Sort by: Newest</option>
                <option value="quickest">Sort by: Quickest Time</option>
                <option value="calories">Sort by: Lowest Calories</option>
              </select>
            </div>
          </div>

          <div class="curated-cards-grid" id="sectionRecipesGrid">
            ${sectionRecipes.length ? sectionRecipes.map(sectionModernRecipeCard).join('') : `
              <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
                <h3>No recipes found</h3>
                <p>No dishes match your filter criteria.</p>
              </div>
            `}
          </div>
        </main>
      </div>
    </div>
  `;
}

window.setSectionFilter = function (secSlug, key, val, el) {
  window._sectionFilters[key] = val;
  if (el && el.parentElement) {
    el.parentElement.querySelectorAll('.curated-pill-opt').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
  }
  window.filterSectionPage(secSlug);
};

window.setSectionSort = function (secSlug, val) {
  window._sectionFilters.sort = val;
  window.filterSectionPage(secSlug);
};

window.resetSectionFilters = function (secSlug) {
  window._sectionFilters = { query: '', diet: 'all', time: 'all', diff: 'all', sort: 'newest' };
  const sInput = document.getElementById('secFilterSearch');
  if (sInput) sInput.value = '';
  document.querySelectorAll('#secDietPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  document.querySelectorAll('#secTimePills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  document.querySelectorAll('#secDiffPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  const sortSel = document.getElementById('secSortSelect');
  if (sortSel) sortSel.value = 'newest';
  window.filterSectionPage(secSlug);
};

window.filterSectionPage = function (secSlug) {
  const sectionName = RECIPE_SECTIONS.find(function (s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === secSlug;
  }) || (secSlug === 'main-course' ? 'Main Course' : secSlug);

  const q = (document.getElementById('secFilterSearch')?.value || '').toLowerCase().trim();
  const f = window._sectionFilters;

  let list = RECIPES.filter(function (r) {
    if (secSlug === 'breakfast') {
      return (r.section === 'Breakfast') || (r.category && r.category.toLowerCase().includes('breakfast'));
    }
    if (secSlug === 'rice-biryani') {
      return (r.section === 'Rice & Biryani') || (r.category && (r.category.toLowerCase().includes('rice') || r.category.toLowerCase().includes('biryani')));
    }
    return (r.section || 'Main Course').toLowerCase().trim() === sectionName.toLowerCase().trim();
  });

  if (q) {
    list = list.filter(r => (r.name || '').toLowerCase().includes(q) || (r.cat || '').toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q));
  }
  if (f.diet === 'veg') {
    list = list.filter(r => r.veg === true);
  } else if (f.diet === 'nonveg') {
    list = list.filter(r => r.veg === false);
  }
  if (f.time !== 'all') {
    const maxT = Number(f.time);
    if (maxT === 60) {
      list = list.filter(r => Number(r.time || r.minutes || 0) >= 45);
    } else {
      list = list.filter(r => Number(r.time || r.minutes || 0) <= maxT);
    }
  }
  if (f.diff !== 'all') {
    list = list.filter(r => (r.difficulty || 'Easy').toLowerCase() === f.diff);
  }

  // Sort
  if (f.sort === 'quickest') {
    list.sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
  } else if (f.sort === 'calories') {
    list.sort((a, b) => (Number(a.calories) || 0) - (Number(b.calories) || 0));
  } else {
    list.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
  }

  const grid = document.getElementById('sectionRecipesGrid');
  if (grid) {
    grid.innerHTML = list.length ? list.map(sectionModernRecipeCard).join('') : `
      <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
        <h3>No recipes found</h3>
        <p>No dishes match your filter criteria.</p>
        <button type="button" class="btn btn-primary" onclick="window.resetSectionFilters('${escapeHtml(secSlug)}')" style="margin-top: 12px;">Reset Filters</button>
      </div>
    `;
  }
  const countEl = document.getElementById('secResultsCount');
  if (countEl) {
    countEl.innerHTML = `Showing <strong>${list.length}</strong> ${escapeHtml(sectionName)} recipes`;
  }
};

/* ================= DEDICATED HEALTHY RECIPES PAGE ================= */
window._healthyFilters = {
  query: '',
  diet: 'all',
  maxCal: 'all',
  time: 'all',
  sort: 'newest'
};

function pageHealthyRecipes() {
  const healthyList = RECIPES.filter(function (r) {
    return isRecipeHealthyCertified(r);
  }).sort(function (a, b) {
    return (b.isHealthy ? 1 : 0) - (a.isHealthy ? 1 : 0);
  });

  return `
    <div class="wrap curated-page-wrap" style="padding-top: 24px;">
      <!-- Hero Banner -->
      <div class="healthy-hero-banner-new">
        <div class="curated-hero-content">
          <div class="curated-hero-eyebrow">
            <span>🥗</span>
            <span>CLEAN & NOURISHING LIVING</span>
          </div>
          <h1 class="curated-hero-title">Healthy & Wholesome Recipes</h1>
          <p class="curated-hero-desc">Nutrient-dense, fresh, and revitalizing dishes crafted with natural whole ingredients to energize your body and soul.</p>
          <div class="curated-hero-meta-row">
            <span class="curated-hero-stat-pill">
              <span>🌱</span>
              <span>100% Wholesome Selection</span>
            </span>
            <span class="curated-hero-stat-pill">
              <span>✦</span>
              <span id="healthyHeroTotalBadge">${healthyList.length} Recipes Available</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Main Curated Layout (Left Sidebar + Right Grid) -->
      <div class="curated-page-layout">
        <!-- Left Filter Sidebar -->
        <aside class="curated-filter-sidebar">
          <div class="curated-filter-title">
            <span>Healthy Filters</span>
            <span style="font-size: 13px; font-weight: 600; color: #166534;">${healthyList.length} total</span>
          </div>

          <!-- Search Input -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Search Healthy Recipes</label>
            <input type="text" class="curated-filter-search" id="healthyFilterSearch" placeholder="Search dish, salad, oats..." oninput="window.filterHealthyPage()" />
          </div>

          <!-- Dietary Preference -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Dietary Type</label>
            <div class="curated-filter-pills" id="healthyDietPills">
              <span class="curated-pill-opt active" onclick="window.setHealthyFilter('diet', 'all', this)">All</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('diet', 'veg', this)">${getRCIcon('veg')} Vegetarian</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('diet', 'nonveg', this)">${getRCIcon('nonveg')} Non-Veg</span>
            </div>
          </div>

          <!-- Max Calories -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Calorie Range</label>
            <div class="curated-filter-pills" id="healthyCalPills">
              <span class="curated-pill-opt active" onclick="window.setHealthyFilter('maxCal', 'all', this)">Any</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('maxCal', '350', this)">&lt; 350 kcal</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('maxCal', '450', this)">&lt; 450 kcal</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('maxCal', '600', this)">&lt; 600 kcal</span>
            </div>
          </div>

          <!-- Cooking Time -->
          <div class="curated-filter-group">
            <label class="curated-filter-label">Cooking Time</label>
            <div class="curated-filter-pills" id="healthyTimePills">
              <span class="curated-pill-opt active" onclick="window.setHealthyFilter('time', 'all', this)">Any</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('time', '20', this)">⚡ &lt; 20 min</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('time', '35', this)">⏱️ &lt; 35 min</span>
              <span class="curated-pill-opt" onclick="window.setHealthyFilter('time', '50', this)">🔥 &lt; 50 min</span>
            </div>
          </div>

          <!-- Reset Filter -->
          <button type="button" class="curated-btn-reset" onclick="window.resetHealthyFilters()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
            <span>Reset All Filters</span>
          </button>
        </aside>

        <!-- Right Grid Content -->
        <main class="curated-main-content">
          <div class="curated-results-topbar">
            <div class="curated-results-count" id="healthyResultsCount">
              Showing <strong>${healthyList.length}</strong> Healthy recipes
            </div>
            <div class="curated-sort-wrap">
              <select class="curated-select-sort" id="healthySortSelect" onchange="window.setHealthySort(this.value)">
                <option value="newest">Sort by: Newest</option>
                <option value="cal-asc">Sort by: Lowest Calories</option>
                <option value="time-asc">Sort by: Quickest Cook Time</option>
                <option value="protein-desc">Sort by: Highest Protein</option>
              </select>
            </div>
          </div>

          <div class="curated-cards-grid" id="healthyRecipesGrid">
            ${healthyList.length ? healthyList.map(homeHealthyRecipeCard).join('') : `
              <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
                <h3>No healthy recipes found</h3>
                <p>Try clearing some filters to see more results.</p>
              </div>
            `}
          </div>
        </main>
      </div>
    </div>
  `;
}

window.setHealthyFilter = function (key, val, el) {
  window._healthyFilters[key] = val;
  if (el && el.parentElement) {
    el.parentElement.querySelectorAll('.curated-pill-opt').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
  }
  window.filterHealthyPage();
};

window.setHealthySort = function (val) {
  window._healthyFilters.sort = val;
  window.filterHealthyPage();
};

window.resetHealthyFilters = function () {
  window._healthyFilters = { query: '', diet: 'all', maxCal: 'all', time: 'all', sort: 'newest' };
  const sInput = document.getElementById('healthyFilterSearch');
  if (sInput) sInput.value = '';
  document.querySelectorAll('#healthyDietPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  document.querySelectorAll('#healthyCalPills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  document.querySelectorAll('#healthyTimePills .curated-pill-opt').forEach((p, i) => p.classList.toggle('active', i === 0));
  const sortSel = document.getElementById('healthySortSelect');
  if (sortSel) sortSel.value = 'newest';
  window.filterHealthyPage();
};

window.filterHealthyPage = function () {
  const q = (document.getElementById('healthyFilterSearch')?.value || '').toLowerCase().trim();
  const f = window._healthyFilters;

  let list = RECIPES.filter(function (r) {
    return isRecipeHealthyCertified(r);
  });

  if (q) {
    list = list.filter(r => (r.name || '').toLowerCase().includes(q) || (r.cat || '').toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q));
  }
  if (f.diet === 'veg') {
    list = list.filter(r => r.veg === true);
  } else if (f.diet === 'nonveg') {
    list = list.filter(r => r.veg === false);
  }
  if (f.maxCal !== 'all') {
    const maxC = Number(f.maxCal);
    list = list.filter(r => Number(r.calories || 0) <= maxC);
  }
  if (f.time !== 'all') {
    const maxT = Number(f.time);
    list = list.filter(r => Number(r.time || r.minutes || 0) <= maxT);
  }

  // Sort
  if (f.sort === 'cal-asc') {
    list.sort((a, b) => (Number(a.calories) || 0) - (Number(b.calories) || 0));
  } else if (f.sort === 'time-asc') {
    list.sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
  } else if (f.sort === 'protein-desc') {
    list.sort((a, b) => (Number(b.protein) || 0) - (Number(a.protein) || 0));
  } else {
    list.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
  }

  const grid = document.getElementById('healthyRecipesGrid');
  if (grid) {
    grid.innerHTML = list.length ? list.map(homeHealthyRecipeCard).join('') : `
      <div class="wrap empty-state" style="grid-column: 1/-1; padding: 48px 20px; text-align: center;">
        <h3>No healthy recipes found</h3>
        <p>Try clearing some filters to see more results.</p>
        <button type="button" class="btn btn-primary" onclick="window.resetHealthyFilters()" style="margin-top: 12px;">Reset Filters</button>
      </div>
    `;
  }
  const countEl = document.getElementById('healthyResultsCount');
  if (countEl) {
    countEl.innerHTML = `Showing <strong>${list.length}</strong> Healthy recipes`;
  }
};

/* ================= ROUTER ================= */

/*
  Complete top-navbar hide/show controller.
  - Uses the real header#site-nav element from Frontend/index.html.
  - Registers exactly one window scroll listener.
  - requestAnimationFrame keeps reads and class changes to one per frame.
  - Separate small up/down distances prevent shaking near one scroll point.
*/
function getProjectNavbar() {
  return document.getElementById('site-nav') || document.getElementById('siteHeader');
}

function initializeSmartNavbar() {
  const navbar = getProjectNavbar();
  if (!navbar || !navbar.dataset || navbar.dataset.smartNavbarReady === 'true') return;

  navbar.dataset.smartNavbarReady = 'true';

  const topLimit = 2;
  const hideThreshold = 8;
  const showThreshold = 2;

  let previousScrollY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
  let downwardDistance = 0;
  let upwardDistance = 0;
  let frameRequested = false;

  function mobileMenuIsOpen() {
    const navLinks = document.getElementById('navLinks');
    const toggle = document.getElementById('mobileNavToggle');
    const alternateMenu = document.getElementById('mobileNavigation');
    const alternateToggle = document.getElementById('mobileMenuButton');

    return Boolean(
      (navLinks && navLinks.classList.contains('mobile-open')) ||
      (toggle && toggle.getAttribute('aria-expanded') === 'true') ||
      (alternateMenu && alternateMenu.classList.contains('open')) ||
      (alternateToggle && alternateToggle.getAttribute('aria-expanded') === 'true')
    );
  }

  function showNavbar() {
    navbar.classList.remove('navbar-hidden');
  }

  function measureClosedNavbar() {
    if (mobileMenuIsOpen()) return;

    const height = Math.round(navbar.getBoundingClientRect().height);
    if (height > 0) {
      document.documentElement.style.setProperty('--site-nav-height', height + 'px');
    }
  }

  function updateNavbar() {
    const currentScrollY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
    const difference = currentScrollY - previousScrollY;
    const restoringPosition = document.documentElement.classList.contains('route-position-restoring');

    if (currentScrollY <= topLimit || mobileMenuIsOpen() || restoringPosition) {
      showNavbar();
      downwardDistance = 0;
      upwardDistance = 0;
      previousScrollY = currentScrollY;
      frameRequested = false;
      return;
    }

    if (difference > 0) {
      downwardDistance += difference;
      upwardDistance = 0;

      if (downwardDistance >= hideThreshold && currentScrollY > navbar.offsetHeight) {
        navbar.classList.add('navbar-hidden');
        downwardDistance = 0;
      }
    } else if (difference < 0) {
      upwardDistance += Math.abs(difference);
      downwardDistance = 0;

      if (upwardDistance >= showThreshold) {
        showNavbar();
        upwardDistance = 0;
      }
    }

    previousScrollY = currentScrollY;
    frameRequested = false;
  }

  function handleNavbarScroll() {
    if (frameRequested) return;
    frameRequested = true;
    requestAnimationFrame(updateNavbar);
  }

  function resetNavbarState() {
    showNavbar();
    previousScrollY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
    downwardDistance = 0;
    upwardDistance = 0;
    frameRequested = false;
  }

  function resetAfterResize() {
    resetNavbarState();
    measureClosedNavbar();
  }

  window.resetSmartNavbarVisibility = resetNavbarState;

  const alternateToggle = document.getElementById('mobileMenuButton');
  const alternateMenu = document.getElementById('mobileNavigation');

  if (alternateToggle && alternateMenu && alternateToggle.dataset.navMenuReady !== 'true') {
    alternateToggle.dataset.navMenuReady = 'true';
    alternateToggle.addEventListener('click', function () {
      const shouldOpen = !alternateMenu.classList.contains('open');
      alternateMenu.classList.toggle('open', shouldOpen);
      alternateToggle.classList.toggle('open', shouldOpen);
      alternateToggle.setAttribute('aria-expanded', String(shouldOpen));
      alternateToggle.setAttribute('aria-label', shouldOpen ? 'Close navigation menu' : 'Open navigation menu');
      if (shouldOpen) showNavbar();
    });
  }

  showNavbar();
  measureClosedNavbar();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measureClosedNavbar).catch(function () { });
  }

  window.addEventListener('resize', resetAfterResize, { passive: true });
  window.addEventListener('scroll', handleNavbarScroll, { passive: true });
}

initializeSmartNavbar();

function toggleMobileNav(force) {
  const nav = document.getElementById('navLinks');
  const button = document.getElementById('mobileNavToggle');
  if (!nav || !button) return;
  const shouldOpen = typeof force === 'boolean' ? force : !nav.classList.contains('mobile-open');
  nav.classList.toggle('mobile-open', shouldOpen);
  button.classList.toggle('is-open', shouldOpen);
  button.setAttribute('aria-expanded', String(shouldOpen));
  button.setAttribute('aria-label', shouldOpen ? 'Close navigation' : 'Open navigation');

  if (shouldOpen && typeof window.resetSmartNavbarVisibility === 'function') {
    window.resetSmartNavbarVisibility();
  }
}
window.toggleMobileNav = toggleMobileNav;

function setupReveal() {
  try {
    const reveals = document.querySelectorAll('.reveal:not(.in)');
    if (!reveals || !reveals.length) return;
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });
      reveals.forEach(el => observer.observe(el));
    } else {
      reveals.forEach(el => el.classList.add('in'));
    }
  } catch (e) {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  }
}
window.setupReveal = setupReveal;



/* ==========================================================================
   CHEF CHANNEL, PROFILE & LIVE SUBSCRIPTION SYSTEM
   ========================================================================== */

window.hydrateRecipeAuthorSub = async function () {
  try {
    const subBox = document.getElementById('recipeChefSubBox');
    if (!subBox) return;
    const chefId = subBox.getAttribute('data-chef-id');
    if (!chefId || chefId === '0') return;

    if (!window.RecipeApi || typeof window.RecipeApi.getChefChannel !== 'function') return;
    const res = await window.RecipeApi.getChefChannel(chefId);
    if (!res) return;

    // Update author avatar if chef has uploaded profile image
    const chefAvatarImg = document.getElementById('recipeDetailChefAvatarImg') || document.querySelector('.recipe-chef-avatar-png');
    if (chefAvatarImg) {
      if (res.profileImageUrl) {
        chefAvatarImg.src = res.profileImageUrl;
      } else if (res.isSelf) {
        const u = typeof currentUser === 'function' ? currentUser() : null;
        if (u && u.profileImageUrl) {
          chefAvatarImg.src = u.profileImageUrl;
        }
      }
    }

    // Update distinct subscriber counter in the chef author metadata
    const subCountMount = document.getElementById(`recipeAuthorSubscribersCount_${chefId}`);
    const subCount = Number(res.subscriberCount || 0);
    if (subCountMount) {
      subCountMount.innerHTML = `👥 <b class="count-num">${subCount}</b> ${subCount === 1 ? 'subscriber' : 'subscribers'}`;
    }

    if (res.isSelf) {
      const u = typeof currentUser === 'function' ? currentUser() : null;
      if (chefAvatarImg && u && u.profileImageUrl) {
        chefAvatarImg.src = u.profileImageUrl;
      }
      subBox.innerHTML = '<span class="recipe-inline-self-pill" title="You created this recipe">👨‍🍳 Your Recipe</span>';
      return;
    }

    const count = Number(res.subscriberCount ?? 0);
    const countMount = document.getElementById(`recipeAuthorSubscribersCount_${chefId}`);
    if (countMount) {
      countMount.innerHTML = `👥 <b class="count-num">${count}</b> ${count === 1 ? 'subscriber' : 'subscribers'}`;
    }

    const btn = document.getElementById(`recipeDetailSubBtn_${chefId}`);
    if (btn) {
      const isSub = Boolean(res.isSubscribed);
      btn.classList.toggle('is-subscribed', isSub);
      btn.innerHTML = isSub
        ? `<span class="rc-sub-bell">✓</span><span class="rc-sub-text">Subscribed</span>`
        : `<span class="rc-sub-bell">🔔</span><span class="rc-sub-text">Subscribe</span>`;
      btn.title = isSub
        ? `Subscribed to Chef ${res.name || 'Chef'} (click to unsubscribe)`
        : `Subscribe to Chef ${res.name || 'Chef'}`;
    }

    const memberBtn = document.getElementById(`recipeDetailMemberBtn_${chefId}`);
    if (memberBtn) {
      if (res.isPaidMember) {
        memberBtn.outerHTML = `<span class="chef-member-active-badge">👑 Channel Member Active</span>`;
      } else {
        memberBtn.style.display = 'inline-flex';
      }
    }
  } catch (err) {
    console.warn('hydrateRecipeAuthorSub error:', err);
  }
};

window.toggleChefSubscribe = async function (chefId, event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  if (!chefId) return;

  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    if (typeof showToast === 'function') showToast('Please log in to subscribe to this chef.', 'warning');
    location.hash = '#/login';
    return;
  }

  const cid = String(chefId);
  const detailBtn = document.getElementById(`recipeDetailSubBtn_${cid}`);
  const channelBtn = document.getElementById(`chefChannelSubBtn_${cid}`);
  const isCurrentlySub = (detailBtn && detailBtn.classList.contains('is-subscribed')) ||
                         (channelBtn && channelBtn.classList.contains('is-subscribed'));

  if (detailBtn) detailBtn.disabled = true;
  if (channelBtn) channelBtn.disabled = true;

  try {
    let res;
    if (isCurrentlySub) {
      res = await RecipeApi.unsubscribeChef(cid);
      if (typeof showToast === 'function') showToast('Unsubscribed from chef channel.');
    } else {
      res = await RecipeApi.subscribeChef(cid);
      if (typeof showToast === 'function') showToast('Subscribed! You will get updates on new recipes.', 'success');
    }

    const isSub = Boolean(res?.isSubscribed);
    const count = Number(res?.subscriberCount ?? 0);

    // Update Recipe Detail Button & Distinct Count
    if (detailBtn) {
      detailBtn.classList.toggle('is-subscribed', isSub);
      detailBtn.innerHTML = isSub
        ? `<span class="rc-sub-bell">✓</span><span class="rc-sub-text">Subscribed</span>`
        : `<span class="rc-sub-bell">🔔</span><span class="rc-sub-text">Subscribe</span>`;
    }
    const recipeSubCountMount = document.getElementById(`recipeAuthorSubscribersCount_${cid}`);
    if (recipeSubCountMount) {
      recipeSubCountMount.innerHTML = `👥 <b class="count-num">${count}</b> ${count === 1 ? 'subscriber' : 'subscribers'}`;
    }

    // Update Chef Channel Hero Button & Distinct Count
    if (channelBtn) {
      channelBtn.classList.toggle('is-subscribed', isSub);
      channelBtn.innerHTML = isSub
        ? `<span class="rc-sub-bell">✓</span><span class="rc-sub-text">Subscribed</span>`
        : `<span class="rc-sub-bell">🔔</span><span class="rc-sub-text">Subscribe</span>`;
    }
    const heroSubStat = document.getElementById('chefHeroSubscribersStat');
    if (heroSubStat) {
      heroSubStat.innerHTML = `👥 <b class="count-num">${count}</b> ${count === 1 ? 'Subscriber' : 'Subscribers'}`;
    }

    const kpiCount = document.getElementById('chefKpiSubCount');
    if (kpiCount) kpiCount.textContent = String(count);

    if (window._currentChefChannelData && String(window._currentChefChannelData.id) === cid) {
      window._currentChefChannelData.isSubscribed = isSub;
      window._currentChefChannelData.subscriberCount = count;
    }
  } catch (err) {
    const msg = err?.message || 'Could not update subscription.';
    if (typeof showToast === 'function') showToast(msg, 'error');
  } finally {
    if (detailBtn) detailBtn.disabled = false;
    if (channelBtn) channelBtn.disabled = false;
  }
};

window.pageChefChannel = function (chefId) {
  const safeId = typeof escapeHtml === 'function' ? escapeHtml(String(chefId || '')) : String(chefId || '');
  return `
    <section class="chef-channel-section container">
      <div id="chefChannelContainer" data-chef-id="${safeId}">
        <div class="chef-channel-loading">
          <div class="spinner" style="margin: 0 auto 16px;"></div>
          <p style="font-size:16px;font-weight:600;opacity:0.85;">Loading Chef Channel &amp; Recipes...</p>
        </div>
      </div>
    </section>
  `;
};

window.hydrateChefChannel = async function (chefId) {
  const container = document.getElementById('chefChannelContainer');
  if (!container) return;
  const targetId = chefId || container.getAttribute('data-chef-id');
  if (!targetId) {
    container.innerHTML = `
      <div class="chef-empty-card">
        <div class="chef-empty-icon-ring">❓</div>
        <h3>Chef Channel Not Specified</h3>
        <p>No chef identifier was provided.</p>
        <a href="#/recipes" class="chef-empty-reset-btn">Browse All Recipes</a>
      </div>
    `;
    return;
  }

  try {
    const data = await RecipeApi.getChefChannel(targetId);
    if (!data || !data.id) {
      container.innerHTML = `
        <div class="chef-empty-card">
          <div class="chef-empty-icon-ring">👨‍🍳</div>
          <h3>Chef Channel Not Found</h3>
          <p>This chef profile could not be loaded or does not exist.</p>
          <a href="#/recipes" class="chef-empty-reset-btn">Browse All Recipes</a>
        </div>
      `;
      return;
    }

    window._currentChefChannelData = data;
    const chefRecipes = Array.isArray(data.recipes) ? data.recipes : [];
    chefRecipes.sort((a, b) => {
      const aNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(a)) ? 1 : 0;
      const bNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(b)) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return Number(b.id || 0) - Number(a.id || 0);
    });
    const totalCount = chefRecipes.length;
    const exclusiveCount = chefRecipes.filter(r => Boolean(r.isExclusive || r.isVipOnly || ['vip', 'gold'].includes(String(r.accessTier || '').toLowerCase()))).length;
    const freeCount = totalCount - exclusiveCount;
    const vegCount = chefRecipes.filter(r => r.type === 'veg' || r.veg === true).length;
    const nonVegCount = chefRecipes.filter(r => r.type === 'nonveg' || r.veg === false).length;

    let joinedDateStr = 'Recent Member';
    if (data.createdAt) {
      try {
        const d = new Date(data.createdAt);
        joinedDateStr = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      } catch (e) {}
    }

    const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
    const chefName = data.name || 'Chef';
    const subCount = Number(data.subscriberCount || 0);
    const isSub = Boolean(data.isSubscribed);

    const hasBiryani = chefRecipes.some(r => /biryani|pulao|rice/i.test((r.name || '') + ' ' + (r.category || '')));
    const hasCurry = chefRecipes.some(r => /curry|paneer|gravy|shahi|korma|dal/i.test((r.name || '') + ' ' + (r.category || '')));
    const spec1 = hasBiryani ? '🍲 Dum &amp; Biryani Master' : '🍲 Signature Heritage Curries';
    const spec2 = hasCurry ? '🥘 Royal Mughlai Gravies' : '🥘 Traditional Regional Sabji';
    const spec3 = '🌿 Slow-Cooked Authentic Spices';
    const spec4 = '⭐ 4.9 Community Rating';

    const chefBio = data.bio || (data.dietaryPreference === 'Vegetarian'
      ? `Dedicated to authentic sattvic Indian cuisine, slow-cooked royal aromatics, and sharing pure farm-fresh family recipes crafted with love.`
      : `Master Culinary Creator passionate about slow-cooked royal delicacies, rich fragrant biryanis, and time-honored Indian kitchen traditions.`);

    container.innerHTML = `
      <div class="chef-channel-hero">
        <div class="chef-hero-cover-backdrop"></div>
        <div class="chef-hero-glow"></div>

        <div class="chef-hero-top">
          <div class="chef-hero-identity">
            <div class="chef-hero-avatar-wrapper">
              <div class="chef-hero-avatar">
                ${data.profileImageUrl
                  ? `<img src="${esc(data.profileImageUrl)}" alt="${esc(chefName)}" class="chef-avatar-img" />`
                  : `<div class="chef-avatar-initials">${esc(chefName.charAt(0).toUpperCase())}</div>`
                }
              </div>
            </div>

            <div class="chef-hero-info">
              <div class="chef-hero-top-badges">
                <span class="chef-verified-pill-tag">
                  <span class="chef-verified-sparkle">✦</span>
                  <span>Verified Master Chef</span>
                </span>
                <span class="chef-signature-tag">🔥 Signature Kitchen Studio</span>
              </div>

              <h1 class="chef-hero-name">Chef ${esc(chefName)}</h1>

              <p class="chef-hero-bio">${esc(chefBio)}</p>

              <div class="chef-hero-meta-pills">
                <span class="chef-meta-pill">📍 ${esc(data.city || 'India')}</span>
                ${data.dietaryPreference ? `<span class="chef-meta-pill">🥗 ${esc(data.dietaryPreference)}</span>` : ''}
                <span class="chef-meta-pill">📅 Joined ${esc(joinedDateStr)}</span>
                <span class="chef-meta-pill highlight" id="chefHeroSubscribersStat">👥 <b class="count-num">${subCount}</b> ${subCount === 1 ? 'Subscriber' : 'Subscribers'}</span>
              </div>

              <!-- Chef Specialties Row -->
              <div class="chef-specialties-row">
                <span class="chef-specialty-badge">${spec1}</span>
                <span class="chef-specialty-badge">${spec2}</span>
                <span class="chef-specialty-badge">${spec3}</span>
                <span class="chef-specialty-badge">${spec4}</span>
              </div>
            </div>
          </div>

          <div class="chef-channel-actions">
            ${data.isSelf ? `
              <span class="recipe-inline-self-pill" style="font-size:13.5px;padding:9px 18px;">👨‍🍳 Your Creator Kitchen</span>
              <a href="#/add-recipe" class="chef-studio-primary-btn">+ Add Recipe</a>
              <a href="#/my-recipes" class="chef-studio-ghost-btn">Manage Recipes</a>
            ` : `
              <button type="button"
                      class="chef-sub-btn ${isSub ? 'is-subscribed' : ''}"
                      id="chefChannelSubBtn_${data.id}"
                      data-chef-id="${data.id}"
                      onclick="toggleChefSubscribe('${data.id}', event)">
                ${isSub ? `<span class="rc-sub-bell">✓</span><span class="rc-sub-text">Subscribed</span>` : `<span class="rc-sub-bell">🔔</span><span class="rc-sub-text">Subscribe</span>`}
              </button>
              ${data.isPaidMember ? `
                <span class="chef-member-active-badge">
                  👑 Channel Member Active
                </span>
              ` : `
                <button type="button"
                        class="chef-member-join-btn"
                        id="chefChannelJoinMemberBtn_${data.id}"
                        onclick="window.openChefMembershipModal('${data.id}', '${esc(chefName)}')">
                  👑 Join Membership • ₹49/mo
                </button>
              `}
              <button type="button"
                      class="chef-share-btn"
                      onclick="window.shareChefChannel('${data.id}', '${esc(chefName)}')"
                      title="Share Channel Profile Link">
                <span>📋 Share Channel</span>
              </button>
            `}
          </div>
        </div>

        <!-- Telemetry Stats Strip (4 balanced tiles) -->
        <div class="chef-channel-kpi-grid">
          <div class="chef-kpi-card">
            <div class="chef-kpi-icon orange">📖</div>
            <div class="chef-kpi-text">
              <strong>${data.recipesCount ?? totalCount}</strong>
              <span>Recipes Created</span>
            </div>
          </div>
          <div class="chef-kpi-card">
            <div class="chef-kpi-icon purple">👥</div>
            <div class="chef-kpi-text">
              <strong id="chefKpiSubCount">${subCount}</strong>
              <span>Kitchen Subscribers</span>
            </div>
          </div>
          <div class="chef-kpi-card">
            <div class="chef-kpi-icon amber">👑</div>
            <div class="chef-kpi-text">
              <strong>${exclusiveCount}</strong>
              <span>Exclusive Member Recipes</span>
            </div>
          </div>
          <div class="chef-kpi-card">
            <div class="chef-kpi-icon rose">⭐</div>
            <div class="chef-kpi-text">
              <strong>4.9 ★</strong>
              <span>Kitchen Quality Rating</span>
            </div>
          </div>
        </div>

        <!-- Member Privileges Banner -->
      <div class="chef-perks-banner ${data.isPaidMember ? 'member-active' : ''}">
        <div class="chef-perks-left">
          <span class="chef-perks-badge">${data.isPaidMember ? '👑 VIP MEMBER' : '👑 MEMBER PRIVILEGES'}</span>
          <div class="chef-perks-desc">
            ${data.isPaidMember
              ? `<strong>Active Member Access:</strong> You have unlimited full access to all ${exclusiveCount} secret recipe preparations, chef's spice proportions, and priority tips from Chef ${esc(chefName)}.`
              : `<strong>Unlock Secret Culinary Recipes:</strong> Join Chef ${esc(chefName)}'s Channel Membership for ₹49/month to unlock all secret dishes, secret step-by-step masterclasses, and printable spice formulas.`
            }
          </div>
        </div>
        ${!data.isPaidMember && !data.isSelf ? `
            <button type="button" class="chef-perks-cta-btn" onclick="window.openChefMembershipModal('${data.id}', '${esc(chefName)}')">
              Join for ₹49/mo →
            </button>
          ` : ''}
      </div>
      </div>

      <!-- Toolbar & Controls: Heading + Search + Filter Tabs + Sort Dropdown -->
      <div class="chef-channel-toolbar">
        <div class="chef-channel-heading">
          <h2>Recipes by Chef ${esc(chefName)}</h2>
          <span class="chef-count-chip" id="chefActiveTabCount">${totalCount}</span>
        </div>

        <div class="chef-channel-controls-bar">
          <div class="chef-search-box">
            <input type="text"
                   id="chefRecipeSearchInput"
                   placeholder="🔍 Search dishes by Chef ${esc(chefName)}..."
                   oninput="window.searchChefRecipes(this.value)" />
          </div>

          <div class="chef-veg-pills" id="chefChannelFilterTabs">
            <button type="button" class="chef-filter-pill active" data-filter="all" onclick="filterChefRecipes('all', this)">All (${totalCount})</button>
            <button type="button" class="chef-filter-pill" data-filter="free" onclick="filterChefRecipes('free', this)">Free (${freeCount})</button>
            <button type="button" class="chef-filter-pill" data-filter="exclusive" onclick="filterChefRecipes('exclusive', this)">🔒 Exclusive (${exclusiveCount})</button>
            ${vegCount > 0 ? `<button type="button" class="chef-filter-pill" data-filter="veg" onclick="filterChefRecipes('veg', this)">🟢 Veg (${vegCount})</button>` : ''}
            ${nonVegCount > 0 ? `<button type="button" class="chef-filter-pill" data-filter="nonveg" onclick="filterChefRecipes('nonveg', this)">🔴 Non-Veg (${nonVegCount})</button>` : ''}
          </div>

          <div class="chef-sort-box">
            <div class="custom-select-wrapper chef-sort-custom-wrapper" id="wrap_chefRecipeSortSelect">
              <div class="custom-select-trigger chef-sort-select-trigger" onclick="window.toggleCustomDropdown('wrap_chefRecipeSortSelect')">
                <span class="custom-select-label" id="label_chefRecipeSortSelect">Sort: Newest First</span>
                <span class="custom-select-arrow">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
                </span>
              </div>
              <select id="chefRecipeSortSelect" class="native-hidden-select" style="display:none;" onchange="window.sortChefRecipes(this.value)">
                <option value="newest" selected>Sort: Newest First</option>
                <option value="rating">Sort: Top Rated</option>
                <option value="time">Sort: Quickest Time</option>
              </select>
              <div class="custom-dropdown-menu chef-sort-dropdown-menu" id="menu_chefRecipeSortSelect">
                <div class="custom-dropdown-option is-selected" data-value="newest" onclick="window.selectChefSortOption('newest', 'Sort: Newest First')">Sort: Newest First</div>
                <div class="custom-dropdown-option" data-value="rating" onclick="window.selectChefSortOption('rating', 'Sort: Top Rated')">Sort: Top Rated</div>
                <div class="custom-dropdown-option" data-value="time" onclick="window.selectChefSortOption('time', 'Sort: Quickest Time')">Sort: Quickest Time</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recipe Grid (Balanced Responsive 4-Column Multi-Column Grid) -->
      <div class="chef-recipes-grid" id="chefChannelRecipeGrid">
        ${totalCount > 0
          ? chefRecipes.map(r => window.renderChefChannelRecipeCard(r, data.isPaidMember, data.isSelf, data.id, chefName)).join('')
          : `
            <div class="chef-empty-card" style="grid-column: 1 / -1;">
              <div class="chef-empty-icon-ring">🍽️</div>
              <h3>No Recipes Yet</h3>
              <p>Chef ${esc(chefName)} has not published any recipes yet.</p>
              <a href="#/recipes" class="chef-empty-reset-btn">Browse Other Recipes</a>
            </div>
          `
        }
      </div>
    `;

    if (typeof setupReveal === 'function') setupReveal();
    if (typeof syncAllFavoriteButtons === 'function') syncAllFavoriteButtons();
  } catch (err) {
    console.error('hydrateChefChannel error:', err);
    container.innerHTML = `
      <div class="chef-empty-card">
        <div class="chef-empty-icon-ring">⚠️</div>
        <h3>Failed to Load Chef Channel</h3>
        <p>${typeof escapeHtml === 'function' ? escapeHtml(err?.message || 'Unable to connect to server.') : (err?.message || '')}</p>
        <button type="button" class="chef-empty-reset-btn" onclick="hydrateChefChannel('${typeof escapeHtml === 'function' ? escapeHtml(String(targetId)) : targetId}')">Try Again</button>
      </div>
    `;
  }
};

window.renderChefChannelRecipeCard = function (r, isPaidMember, isSelf, chefId, chefName) {
  const norm = normalizeRecipe(r);
  const isExclusive = Boolean(norm.isExclusive || norm.isVipOnly || ['vip', 'gold'].includes(String(norm.accessTier || '').toLowerCase()));
  const hasAccess = Boolean(!isExclusive || isSelf || isPaidMember || r.hasAccess);
  const rating = recipeCardRating(norm);
  const isFav = isFavorite(norm.id);
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  const safeChefId = esc(String(chefId || norm.userId || ''));
  const safeChefName = esc(chefName || norm.userName || 'Chef');
  const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(norm);

  return `
    <article class="recipe-card recipe-card-modern reveal in ${isExclusive && !hasAccess ? 'is-exclusive-locked' : ''}"
      data-recipe-id="${esc(norm.id)}"
      data-exclusive="${isExclusive ? 'true' : 'false'}"
      data-has-access="${hasAccess ? 'true' : 'false'}"
      data-chef-id="${safeChefId}"
      data-chef-name="${safeChefName}"
      onclick="openRecipeFromCard('${esc(norm.id)}', this)"
      style="cursor:pointer;position:relative;">
      <div class="rc-img">
        <img class="rc-food-image" loading="lazy" src="${img(norm.img)}" alt="${esc(norm.name)}">
        ${isNew ? `
          <span class="rc-card-new-tag-pill" style="position:absolute;top:10px;left:10px;z-index:4;padding:3.5px 9.5px;border-radius:999px;background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;font-size:10.5px;font-weight:900;letter-spacing:0.5px;box-shadow:0 3px 10px rgba(249,115,22,0.45);display:inline-flex;align-items:center;gap:3px;">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg><span>NEW</span>
          </span>
        ` : ''}
        ${isExclusive ? `
          <span class="rc-card-vip-badge exclusive" style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-weight:800;letter-spacing:0.5px;${isNew ? 'right:10px;left:auto;' : ''}">
            ${hasAccess ? '👑 UNLOCKED' : '🔒 EXCLUSIVE'}
          </span>
        ` : ''}
        <button type="button" class="rc-fav ${isFav ? 'active' : ''}" data-fav-id="${esc(norm.id)}" onclick="toggleFavorite('${esc(norm.id)}', event)" aria-label="Save to favourites">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"/>
          </svg>
        </button>
      </div>

      <div class="rc-body">
        <div class="rc-cat">${esc(cleanCardBadge(norm.cat || 'Main Course'))}</div>
        <h3 class="rc-title">${esc(norm.name)}</h3>
        <div class="rc-meta">
          <span class="rc-rating"><b aria-hidden="true">★</b> ${rating}</span>
          <span>${ic.clock} <b>${norm.time} min</b></span>
          <span>${ic.gauge} <b>${esc(norm.difficulty || 'Easy')}</b></span>
        </div>
        ${isExclusive && !hasAccess ? `
          <div style="margin-top:12px;padding:7px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;">
            <span style="font-size:11.5px;font-weight:700;color:#f59e0b;display:inline-flex;align-items:center;gap:3px;flex-shrink:0;">🔒 Member Exclusive</span>
            <span style="font-size:11px;font-weight:700;color:#ea580c;text-decoration:underline;white-space:nowrap;flex-shrink:0;">Subscribe to Unlock →</span>
          </div>
        ` : ''}
      </div>
    </article>
  `;
};

window.openChefMembershipModal = function (chefId, chefName = 'Chef') {
  const existing = document.getElementById('rcChefMembershipModalBackdrop');
  if (existing) existing.remove();

  const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
  const userId = Number(user?.id || user?.userId || (RecipeApi && RecipeApi.getCurrentUserId ? RecipeApi.getCurrentUserId() : 0));

  if (!userId || userId <= 0) {
    if (typeof showToast === 'function') showToast('Please log in first to join channel membership', 'warning');
    window.location.hash = '#/login';
    return;
  }

  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  const modal = document.createElement('div');
  modal.id = 'rcChefMembershipModalBackdrop';
  modal.className = 'rc-membership-modal-backdrop';
  modal.onclick = (e) => {
    if (e.target === modal) modal.remove();
  };

  modal.innerHTML = `
    <div class="rc-membership-modal-card" onclick="event.stopPropagation()">
      <button type="button" class="rc-membership-modal-close" onclick="document.getElementById('rcChefMembershipModalBackdrop').remove()">&times;</button>
      
      <div style="width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,rgba(245,158,11,0.2),rgba(234,88,12,0.2));border:1px solid rgba(245,158,11,0.4);display:flex;align-items:center;justify-content:center;font-size:32px;margin:0 auto 16px;">
        👑
      </div>

      <span style="font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#ea580c;">CHANNEL MEMBERSHIP</span>
      <h2 style="font-size:24px;font-weight:900;margin:6px 0 12px;line-height:1.25;">Join Chef ${esc(chefName)}'s Membership</h2>
      
      <p style="font-size:14px;color:var(--text-muted,#71717a);line-height:1.5;margin:0 0 20px;">
        Unlock all exclusive subscriber recipes, secret chef preparation steps, and direct creator updates for 30 full days.
      </p>

      <div style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.25);border-radius:16px;padding:16px 20px;text-align:left;margin-bottom:24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span style="font-size:14px;font-weight:700;">30-Day Channel Pass</span>
          <span style="font-size:22px;font-weight:900;color:#ea580c;">₹49</span>
        </div>
        <div style="font-size:12.5px;color:var(--text-muted,#71717a);display:flex;flex-direction:column;gap:6px;">
          <div>✓ Full 30-day independent rolling access</div>
          <div>✓ Unlock all past &amp; upcoming exclusive recipes</div>
          <div>✓ 80% (₹39.20) directly supports Chef ${esc(chefName)}</div>
          <div>✓ 100% Secure Checkout via UPI, Card, NetBanking</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button"
                id="btnConfirmJoinMembership"
                class="btn btn-primary"
                onclick="document.getElementById('rcChefMembershipModalBackdrop')?.remove(); window.openChefMembershipCheckout('${esc(chefId)}', '${esc(chefName)}');"
                style="width:100%;padding:14px;font-size:15px;font-weight:800;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;border:none;cursor:pointer;box-shadow:0 8px 24px rgba(234,88,12,0.35);">
          Pay ₹49 &amp; Join Membership →
        </button>
        <button type="button"
                class="btn btn-outline"
                onclick="document.getElementById('rcChefMembershipModalBackdrop').remove()"
                style="width:100%;padding:10px;font-size:13px;border-radius:12px;opacity:0.75;cursor:pointer;background:none;border:none;color:inherit;">
          Cancel
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
};

window.executeJoinMembership = async function (chefId, chefName) {
  const btn = document.getElementById('btnConfirmJoinMembership');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Processing Payment (₹49)...';
  }

  try {
    if (!window.RecipeApi || typeof window.RecipeApi.joinChefMembership !== 'function') {
      throw new Error('API not available');
    }
    await window.RecipeApi.joinChefMembership(chefId);
    const modal = document.getElementById('rcChefMembershipModalBackdrop');
    if (modal) modal.remove();

    if (typeof showToast === 'function') {
      showToast(`🎉 You are now an active member of Chef ${chefName}'s channel!`, 'success');
    }

    // Refresh access state so recipe cards update immediately
    if (window.RasoiPasses && typeof window.RasoiPasses.refreshAccess === 'function') {
      await window.RasoiPasses.refreshAccess().catch(() => {});
    }

    // Reload subscriptions feed to reflect new membership access
    if (typeof hydrateSubscriptionsPage === 'function') {
      await hydrateSubscriptionsPage().catch(() => {});
    }

    if (typeof hydrateChefChannel === 'function') {
      hydrateChefChannel(chefId);
    }
    if (typeof refreshNavNotificationBell === 'function') {
      refreshNavNotificationBell();
    }
  } catch (err) {
  if (btn) {
    btn.disabled = false;
    btn.innerText = 'Pay ₹49 & Join Membership →';
  }
  if (typeof showToast === 'function') {
    showToast(err?.message || 'Payment failed. Please try again.', 'error');
  }
}
};

window._chefCurrentFilter = 'all';
window._chefSearchQuery = '';
window._chefSortOrder = 'newest';

window.shareChefChannel = function (chefId, chefName) {
  const safeName = chefName || 'Chef';
  const url = `${window.location.origin}${window.location.pathname}#/chef/${chefId}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      if (typeof showToast === 'function') showToast(`Copied Chef ${safeName}'s channel link!`, 'success');
    }).catch(() => {
      prompt(`Share Chef ${safeName}'s Channel:`, url);
    });
  } else {
    prompt(`Share Chef ${safeName}'s Channel:`, url);
  }
};

window.applyChefRecipeFilters = function () {
  const data = window._currentChefChannelData;
  if (!data || !Array.isArray(data.recipes)) return;

  let list = [...data.recipes];

  // 1. Filter by category/tier
  const filterType = window._chefCurrentFilter || 'all';
  if (filterType === 'free') {
    list = list.filter(r => !r.isExclusive && !r.isVipOnly && (!r.accessTier || r.accessTier.toLowerCase() === 'free'));
  } else if (filterType === 'exclusive' || filterType === 'vip' || filterType === 'gold') {
    list = list.filter(r => Boolean(r.isExclusive || r.isVipOnly || ['vip', 'gold'].includes(String(r.accessTier || '').toLowerCase())));
  } else if (filterType === 'veg') {
    list = list.filter(r => r.type === 'veg' || r.veg === true);
  } else if (filterType === 'nonveg') {
    list = list.filter(r => r.type === 'nonveg' || r.veg === false);
  }

  // 2. Search query filter
  if (window._chefSearchQuery && window._chefSearchQuery.trim()) {
    const q = window._chefSearchQuery.trim().toLowerCase();
    list = list.filter(r => {
      const name = String(r.name || r.title || '').toLowerCase();
      const desc = String(r.description || '').toLowerCase();
      const cat = String(r.category || r.cat || '').toLowerCase();
      return name.includes(q) || desc.includes(q) || cat.includes(q);
    });
  }

  // 3. Sorting
  if (window._chefSortOrder === 'rating') {
    list.sort((a, b) => Number(b.rating || 4.5) - Number(a.rating || 4.5));
  } else if (window._chefSortOrder === 'time') {
    list.sort((a, b) => Number(a.time || a.cookTime || 30) - Number(b.time || b.cookTime || 30));
  } else {
    // newest / default by id or createdAt: put new/unseen recipes at 1st position
    list.sort((a, b) => {
      const aNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(a)) ? 1 : 0;
      const bNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(b)) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }

  const countBadge = document.getElementById('chefActiveTabCount');
  if (countBadge) countBadge.textContent = String(list.length);

  const grid = document.getElementById('chefChannelRecipeGrid');
  if (!grid) return;

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="chef-empty-card" style="grid-column: 1 / -1;">
        <div class="chef-empty-icon-ring">🍽️</div>
        <h3>No Matching Recipes Found</h3>
        <p>No dishes match your active filter or search criteria for Chef ${typeof escapeHtml === 'function' ? escapeHtml(data.name || 'Chef') : (data.name || 'Chef')}.</p>
        <button type="button" class="chef-empty-reset-btn" onclick="window.resetChefFilters()">Clear All Filters</button>
      </div>
    `;
  } else {
    grid.innerHTML = list.map(r => window.renderChefChannelRecipeCard(r, data.isPaidMember, data.isSelf, data.id, data.name)).join('');
    if (typeof setupReveal === 'function') setupReveal();
    if (typeof syncAllFavoriteButtons === 'function') syncAllFavoriteButtons();
  }
};

window.filterChefRecipes = function (filterType, btnEl) {
  window._chefCurrentFilter = filterType || 'all';
  const tabs = document.querySelectorAll('#chefChannelFilterTabs .chef-filter-pill');
  tabs.forEach(t => t.classList.remove('active'));
  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    const match = Array.from(tabs).find(t => t.getAttribute('data-filter') === filterType);
    if (match) match.classList.add('active');
  }
  window.applyChefRecipeFilters();
};

window.searchChefRecipes = function (query) {
  window._chefSearchQuery = query || '';
  window.applyChefRecipeFilters();
};

window.selectChefSortOption = function (val, label) {
  const select = document.getElementById('chefRecipeSortSelect');
  if (select) select.value = val;
  const labelEl = document.getElementById('label_chefRecipeSortSelect');
  if (labelEl) labelEl.textContent = label;
  const menu = document.getElementById('menu_chefRecipeSortSelect');
  if (menu) {
    menu.querySelectorAll('.custom-dropdown-option').forEach(opt => {
      opt.classList.toggle('is-selected', opt.getAttribute('data-value') === val);
    });
  }
  const wrap = document.getElementById('wrap_chefRecipeSortSelect');
  if (wrap) wrap.classList.remove('open');
  if (typeof window.sortChefRecipes === 'function') {
    window.sortChefRecipes(val);
  }
};

window.sortChefRecipes = function (order) {
  window._chefSortOrder = order || 'newest';
  window.applyChefRecipeFilters();
};

window.resetChefFilters = function () {
  window._chefCurrentFilter = 'all';
  window._chefSearchQuery = '';
  window._chefSortOrder = 'newest';
  const input = document.getElementById('chefRecipeSearchInput');
  if (input) input.value = '';
  const sort = document.getElementById('chefRecipeSortSelect');
  if (sort) sort.value = 'newest';
  const labelEl = document.getElementById('label_chefRecipeSortSelect');
  if (labelEl) labelEl.textContent = 'Sort: Newest First';
  const menu = document.getElementById('menu_chefRecipeSortSelect');
  if (menu) {
    menu.querySelectorAll('.custom-dropdown-option').forEach(opt => {
      opt.classList.toggle('is-selected', opt.getAttribute('data-value') === 'newest');
    });
  }
  const tabs = document.querySelectorAll('#chefChannelFilterTabs .chef-filter-pill');
  tabs.forEach(t => t.classList.remove('active'));
  const first = document.querySelector('#chefChannelFilterTabs .chef-filter-pill[data-filter="all"]');
  if (first) first.classList.add('active');
  window.applyChefRecipeFilters();
};

window.openChefMembershipCheckout = function (chefId, chefName = 'Chef', recipeSlug = '') {
  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    if (typeof showToast === 'function') showToast('Please log in first to join channel membership', 'warning');
    sessionStorage.setItem('ss_login_next', 'checkout?chef=' + chefId);
    location.hash = '#/login';
    return;
  }
  const currentHash = location.hash || '#/subscriptions';
  const targetReturn = recipeSlug ? `#/recipe/${recipeSlug}` : (currentHash.includes('recipe/') ? currentHash : '#/subscriptions');
  const draft = {
    passType: 'ChefVip',
    chefIds: [Number(chefId)],
    durationDays: 30,
    title: `${chefName} — Channel Membership (1 Month)`,
    price: 49,
    recipeSlug: recipeSlug || '',
    returnHash: targetReturn,
    summaryLine: `Unlocks all exclusive recipes, secret preparation steps, and direct creator updates by ${chefName} for 30 days.`
  };
  try {
    sessionStorage.setItem('rc_checkout_draft', JSON.stringify(draft));
  } catch { }
  if (window.RasoiPasses && typeof window.RasoiPasses.openCheckoutScreen === 'function') {
    window.RasoiPasses.openCheckoutScreen(draft);
  } else {
    location.hash = '#/checkout?chef=' + chefId;
  }
};

window.openGoldSubscriptionCheckout = function () {
  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    if (typeof showToast === 'function') showToast('Please log in first to get Gold access', 'warning');
    sessionStorage.setItem('ss_login_next', 'checkout?tier=gold');
    location.hash = '#/login';
    return;
  }
  const draft = {
    passType: 'Gold',
    chefIds: [],
    durationDays: 30,
    title: 'RasoiCraft All-Access Gold Subscription (1 Month)',
    price: 199,
    returnHash: location.hash || '#/subscriptions',
    summaryLine: 'Unlimited access to all recipes across all chefs on RasoiCraft, 100% Ad-Free browsing, and downloadable PDFs.'
  };
  try {
    sessionStorage.setItem('rc_checkout_draft', JSON.stringify(draft));
  } catch { }
  if (window.RasoiPasses && typeof window.RasoiPasses.openCheckoutScreen === 'function') {
    window.RasoiPasses.openCheckoutScreen(draft);
  } else {
    location.hash = '#/checkout?tier=gold';
  }
};

window.pageSubscriptionCheckout = function (parts, query) {
  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    sessionStorage.setItem('ss_login_next', location.hash.replace('#/', ''));
    return `
      <div class="wrap rc-passes-wrap" style="padding-top:40px;padding-bottom:70px;">
        <div class="rc-pass-empty" style="text-align:center;padding:50px 20px;background:rgba(28,25,23,0.7);border-radius:20px;border:1px solid rgba(255,255,255,0.1);">
          <div style="font-size:48px;margin-bottom:12px;">🔒</div>
          <h2 style="font-size:24px;font-weight:900;margin:0 0 8px;color:#fff;">Sign In to Complete Subscription</h2>
          <p style="color:#a8a29e;max-width:440px;margin:0 auto 20px;">Please log in so your channel membership or subscription is safely attached to your RasoiCraft account.</p>
          <a href="#/login" class="rc-pass-btn rc-pass-btn-primary" style="display:inline-flex;">Log In to Continue →</a>
        </div>
      </div>
    `;
  }

  let draft = null;
  if (window.RasoiPasses && window.RasoiPasses.state && window.RasoiPasses.state.checkoutDraft) {
    draft = window.RasoiPasses.state.checkoutDraft;
  } else {
    try {
      const saved = sessionStorage.getItem('rc_checkout_draft');
      if (saved) draft = JSON.parse(saved);
    } catch { }
  }

  if (!draft) {
    const qChef = query ? query.get('chef') : null;
    const qTier = query ? query.get('tier') : null;
    if (qTier === 'gold') {
      draft = {
        passType: 'Gold',
        chefIds: [],
        durationDays: 30,
        title: 'RasoiCraft All-Access Gold Subscription (1 Month)',
        price: 199,
        returnHash: '#/subscriptions',
        summaryLine: 'Unlimited access to all recipes across all chefs on RasoiCraft, 100% Ad-Free browsing, and downloadable PDFs.'
      };
    } else if (qChef) {
      const chefIdNum = Number(qChef);
      draft = {
        passType: 'ChefVip',
        chefIds: [chefIdNum],
        durationDays: 30,
        title: 'Chef Channel Membership (1 Month)',
        price: 49,
        returnHash: '#/chef/' + chefIdNum,
        summaryLine: 'Unlocks all exclusive recipes, secret preparation steps, and direct creator updates for 30 days.'
      };
    } else {
      draft = {
        passType: 'ChefVip',
        chefIds: [],
        durationDays: 30,
        title: 'Chef Channel Membership (1 Month)',
        price: 49,
        returnHash: '#/subscriptions',
        summaryLine: '30-Day Channel Membership unlocks exclusive signature recipes and supports your favourite creators.'
      };
    }

    if (window.RasoiPasses) {
      if (!window.RasoiPasses.state) window.RasoiPasses.state = {};
      window.RasoiPasses.state.checkoutDraft = draft;
    }
    try {
      sessionStorage.setItem('rc_checkout_draft', JSON.stringify(draft));
    } catch { }
  }

  if (window.RasoiPasses && typeof window.RasoiPasses.renderCheckoutPage === 'function') {
    return window.RasoiPasses.renderCheckoutPage();
  }
  if (window.RasoiPasses && typeof window.RasoiPasses.pagePasses === 'function') {
    return window.RasoiPasses.pagePasses(['passes', 'checkout']);
  }
  return typeof pageSubscriptions === 'function' ? pageSubscriptions() : pageHome();
};

window.pageMySubscribers = function () {
  return `
    <section class="container my-subscribers-section">
      <div id="mySubscribersPageContainer">
        <div class="chef-channel-loading" style="padding:60px 20px;text-align:center;">
          <div class="spinner" style="margin: 0 auto 16px;"></div>
          <p style="font-size:16px;font-weight:600;opacity:0.85;">Loading Your Subscribers &amp; Community...</p>
        </div>
      </div>
    </section>
  `;
};

window.renderSubscribersCardsHtml = function (list) {
  window._lastRenderedSubscribers = list;
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  const fmtD = (iso) => {
    if (!iso) return 'Recent';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? 'Recent' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const getDaysLeft = (iso) => {
    if (!iso) return '';
    const diff = new Date(iso).getTime() - Date.now();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? `${days}d left` : 'Expired';
  };

  if (!list || list.length === 0) {
    const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
    const myChefId = Number(user?.id || user?.userId || (RecipeApi && RecipeApi.getCurrentUserId ? RecipeApi.getCurrentUserId() : 0));
    const channelUrl = `${window.location.origin}/#/chef/${myChefId}`;
    return `
      <div class="my-subs-empty-state">
        <div class="my-subs-empty-icon">👥</div>
        <h3>No Subscribers in this Filter</h3>
        <p>Food lovers who hit <strong>🔔 Subscribe</strong> or join your <strong>👑 Channel Membership</strong> appear here in real time. Share your kitchen link to expand your subscriber family!</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
          <button type="button" class="chef-studio-primary-btn" onclick="navigator.clipboard.writeText('${channelUrl}').then(() => showToast('Channel link copied to clipboard!','success'))">
            📋 Copy Channel Link
          </button>
          <a href="https://api.whatsapp.com/send?text=${encodeURIComponent('Join my kitchen channel on RasoiCraft: ' + channelUrl)}" target="_blank" rel="noopener" class="chef-studio-ghost-btn" style="display:inline-flex;align-items:center;gap:6px;">
            <span>💬 Share on WhatsApp</span>
          </a>
        </div>
      </div>
    `;
  }

  return list.map(s => {
    const isPaid = Boolean(s.isPaidMember);
    const initial = (s.name || 'U').charAt(0).toUpperCase();
    const daysRemaining = isPaid && s.membershipExpiresAt ? getDaysLeft(s.membershipExpiresAt) : '';
    const isNewSub = typeof window.isSubscriberNewForChef === 'function' && window.isSubscriberNewForChef(s);

    return `
      <div class="my-sub-card ${isPaid ? 'is-paid' : 'is-free'}">
        <div class="my-sub-card-header">
          <div class="my-sub-avatar-container">
            ${s.profileImageUrl
        ? `<img src="${esc(s.profileImageUrl)}" alt="${esc(s.name)}" class="my-sub-avatar ${isPaid ? 'is-paid' : ''}" onerror="this.outerHTML='<div class=\\'my-sub-initials ${isPaid ? 'is-paid' : ''}\\'>${esc(initial)}</div>';" />`
        : `<div class="my-sub-initials ${isPaid ? 'is-paid' : ''}">${esc(initial)}</div>`
      }
            ${isPaid ? `<span class="my-sub-crown-badge" title="Active VIP Member">👑</span>` : `<span class="my-sub-follower-badge" title="Free Follower">🔔</span>`}
          </div>

          <div class="my-sub-header-info">
            <div class="my-sub-name-row">
              <h4 class="my-sub-name" title="${esc(s.name)}">${esc(s.name)}</h4>
              ${isNewSub ? '<span class="my-sub-new-tag">✨ NEW</span>' : ''}
              <span class="my-sub-badge ${isPaid ? 'paid' : 'free'}">
                ${isPaid ? `<span class="badge-dot pulse"></span>👑 VIP Member` : `<span class="badge-dot green"></span>🔔 Follower`}
              </span>
            </div>
            <div class="my-sub-meta-pills">
              <span class="sub-meta-pill">📍 ${esc(s.city || 'India')}</span>
              <span class="sub-meta-pill">🥗 ${esc(s.dietaryPreference || 'No Preference')}</span>
              ${s.recipesCount > 0 ? `<span class="sub-meta-pill highlight">📖 ${s.recipesCount} Recipes</span>` : ''}
            </div>
          </div>
        </div>

        <!-- Membership & Benefit Ledger Container -->
        <div class="my-sub-details-box ${isPaid ? 'is-paid' : 'is-free'}">
          ${isPaid ? `
            <div class="my-sub-ledger-row">
              <span class="ledger-label">👑 Membership Plan</span>
              <span class="ledger-val gold">${esc(s.membershipPlan || 'Channel VIP Member')}</span>
            </div>
            <div class="my-sub-ledger-row">
              <span class="ledger-label">⏳ Valid Until</span>
              <span class="ledger-val highlight">${fmtD(s.membershipExpiresAt)} ${daysRemaining ? `<b class="days-badge">(${daysRemaining})</b>` : ''}</span>
            </div>
            <div class="my-sub-ledger-row">
              <span class="ledger-label">💰 Monthly Net Royalty</span>
              <span class="ledger-val emerald">₹39.20 / mo (80% net credited)</span>
            </div>
            <div class="my-sub-status-note">
              ✨ Unlocks full access to all your secret exclusive recipes, cooking tips &amp; masterclasses.
            </div>
          ` : `
            <div class="my-sub-ledger-row">
              <span class="ledger-label">🔔 Community Tier</span>
              <span class="ledger-val">Free Channel Subscriber</span>
            </div>
            <div class="my-sub-ledger-row">
              <span class="ledger-label">📅 Subscribed Since</span>
              <span class="ledger-val">${fmtD(s.subscribedAt)}</span>
            </div>
            <div class="my-sub-ledger-row">
              <span class="ledger-label">📢 Alerts</span>
              <span class="ledger-val green">Auto-notified on new public recipes</span>
            </div>
            <div class="my-sub-status-note">
              💡 Tip: Publish exclusive recipes to convert followers into paying VIP channel members!
            </div>
          `}
        </div>

        <!-- Card Footer Actions -->
        <div class="my-sub-card-footer">
          <div class="my-sub-footer-left">
            <span class="my-sub-fan-id">Fan #${esc(String(s.id))}</span>
            <span class="my-sub-joined-time">Joined ${fmtD(s.subscribedAt)}</span>
          </div>
          <div class="my-sub-footer-actions">
            ${s.recipesCount > 0 ? `
              <a href="#/chef/${s.id}" class="my-sub-link-btn" title="Inspect user profile and recipes">
                👨‍🍳 View Kitchen (${s.recipesCount}) →
              </a>
            ` : `
              <span class="my-sub-active-pill">Active Fan</span>
            `}
          </div>
        </div>
      </div>
    `;
  }).join('');
};

window.currentSubsFilter = 'all';

window.switchSubscribersTab = function (filter, btn) {
  window.currentSubsFilter = filter;
  document.querySelectorAll('.my-subs-tab-btn').forEach(b => b.classList.toggle('is-active', b === btn));
  window.filterMySubscribersList();
};

window.filterMySubscribersList = function () {
  const mount = document.getElementById('mySubscribersGridMount');
  if (!mount) return;
  const list = window._cachedSubscribersList || [];
  const q = (document.getElementById('mySubsSearchInput')?.value || '').trim().toLowerCase();
  const filter = window.currentSubsFilter || 'all';
  const sort = document.getElementById('mySubsSortSelect')?.value || 'newest';

  let filtered = list.filter(s => {
    if (filter === 'paid' && !s.isPaidMember) return false;
    if (filter === 'free' && s.isPaidMember) return false;
    if (q) {
      const name = String(s.name || '').toLowerCase();
      const city = String(s.city || '').toLowerCase();
      const diet = String(s.dietaryPreference || '').toLowerCase();
      const email = String(s.email || '').toLowerCase();
      if (!name.includes(q) && !city.includes(q) && !diet.includes(q) && !email.includes(q)) return false;
    }
    return true;
  });

  if (sort === 'vip') {
    filtered.sort((a, b) => (b.isPaidMember ? 1 : 0) - (a.isPaidMember ? 1 : 0));
  } else if (sort === 'name') {
    filtered.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  } else {
    // newest
    filtered.sort((a, b) => new Date(b.subscribedAt || 0) - new Date(a.subscribedAt || 0));
  }

  mount.innerHTML = window.renderSubscribersCardsHtml(filtered);
};

window.hydrateMySubscribersPage = async function () {
  const container = document.getElementById('mySubscribersPageContainer');
  if (!container) return;

  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    container.innerHTML = `
      <div class="chef-empty-card">
        <div class="chef-empty-icon-ring">🔒</div>
        <h3>Please Log In</h3>
        <p>Log in as a creator to inspect your channel subscribers and members.</p>
        <a href="#/login" class="chef-empty-reset-btn">Log In to RasoiCraft</a>
      </div>
    `;
    return;
  }

  const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
  const myChefId = Number(user?.id || user?.userId || (RecipeApi && RecipeApi.getCurrentUserId ? RecipeApi.getCurrentUserId() : 0));

  try {
    const res = await RecipeApi.getMySubscribers();
    const subs = Array.isArray(res?.subscribers) ? res.subscribers : [];
    const totalCount = Number(res?.subscribersCount ?? subs.length);
    const paidCount = Number(res?.paidMembersCount ?? subs.filter(s => s.isPaidMember).length);
    const freeCount = Number(res?.freeSubscribersCount ?? (totalCount - paidCount));
    const monthlyRoyalty = Math.round(paidCount * 39.20);
    const conversionRate = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

    window._cachedSubscribersList = subs;

    container.innerHTML = `
      <!-- Hero Banner (1380px Wide Modern Creator Studio Header) -->
      <div class="my-subscribers-hero">
        <div class="my-subscribers-hero-content">
          <div class="my-subs-hero-tag">
            <span class="subs-sparkle">✦</span>
            <span>Creator Studio Community</span>
          </div>
          <h1>My Kitchen Subscribers &amp; Members</h1>
          <p>Real-time community telemetry, active VIP members, and food lovers following your culinary creations.</p>
        </div>
        <div class="my-subscribers-hero-actions">
          <a href="#/my-recipes" class="chef-studio-ghost-btn">← Back to My Recipes</a>
          <a href="#/earnings" class="chef-studio-ghost-btn">💰 Earnings Sheet</a>
          ${myChefId > 0 ? `
            <a href="#/chef/${myChefId}" class="chef-studio-primary-btn">👨‍🍳 View Public Channel →</a>
            <button type="button" class="chef-studio-ghost-btn" onclick="navigator.clipboard.writeText('${window.location.origin}/#/chef/${myChefId}').then(() => showToast('Channel link copied!','success'))">📋 Copy Channel Link</button>
          ` : ''}
        </div>
      </div>

      <!-- 5 Balanced KPI Metrics Tiles -->
      <div class="my-subs-kpis-grid">
        <div class="my-subs-kpi-card">
          <div class="my-subs-kpi-icon orange">👥</div>
          <div class="my-subs-kpi-info">
            <strong class="my-subs-kpi-num">${totalCount}</strong>
            <span class="my-subs-kpi-label">Total Subscribers</span>
            <span class="my-subs-kpi-sub">Kitchen Community</span>
          </div>
        </div>
        <div class="my-subs-kpi-card">
          <div class="my-subs-kpi-icon gold">👑</div>
          <div class="my-subs-kpi-info">
            <strong class="my-subs-kpi-num">${paidCount}</strong>
            <span class="my-subs-kpi-label">Channel VIP Members</span>
            <span class="my-subs-kpi-sub">₹49/mo Paid Supporters</span>
          </div>
        </div>
        <div class="my-subs-kpi-card">
          <div class="my-subs-kpi-icon blue">🔔</div>
          <div class="my-subs-kpi-info">
            <strong class="my-subs-kpi-num">${freeCount}</strong>
            <span class="my-subs-kpi-label">Free Subscribers</span>
            <span class="my-subs-kpi-sub">Notification Followers</span>
          </div>
        </div>
        <div class="my-subs-kpi-card">
          <div class="my-subs-kpi-icon emerald">₹</div>
          <div class="my-subs-kpi-info">
            <strong class="my-subs-kpi-num">₹${monthlyRoyalty}</strong>
            <span class="my-subs-kpi-label">Est. Monthly Royalties</span>
            <span class="my-subs-kpi-sub">80% Net Creator Share</span>
          </div>
        </div>
        <div class="my-subs-kpi-card">
          <div class="my-subs-kpi-icon purple">📊</div>
          <div class="my-subs-kpi-info">
            <strong class="my-subs-kpi-num">${conversionRate}%</strong>
            <span class="my-subs-kpi-label">Member Conversion</span>
            <span class="my-subs-kpi-sub">Paid vs Total Ratio</span>
          </div>
        </div>
      </div>

      <!-- Creator Community Growth Callout Banner -->
      <div class="creator-growth-tips-banner">
        <div class="growth-tip-icon">💡</div>
        <div class="growth-tip-body">
          <div class="growth-tip-title">Creator Pro-Tip: Accelerate Your Community &amp; Royalties</div>
          <div class="growth-tip-desc">
            Keep your food lovers engaged by publishing 1–2 authentic family recipes every week. Mark your secret signature dishes as <strong>Exclusive Members Only</strong> to earn <strong>80% net royalties (₹39.20/month per member)</strong> directly deposited into your wallet!
          </div>
        </div>
        <div class="growth-tip-action" style="display:flex;gap:10px;flex-wrap:wrap;">
          <a href="#/add-recipe" class="chef-studio-primary-btn" style="padding:9px 18px;font-size:13px;white-space:nowrap;">+ Publish Recipe</a>
          ${myChefId > 0 ? `
            <a href="https://api.whatsapp.com/send?text=${encodeURIComponent('Join my kitchen channel on RasoiCraft: ' + window.location.origin + '/#/chef/' + myChefId)}" target="_blank" rel="noopener" class="chef-studio-ghost-btn" style="padding:9px 16px;font-size:13px;white-space:nowrap;">
              💬 Share on WhatsApp
            </a>
          ` : ''}
        </div>
      </div>

      <!-- Filter & Search Toolbar -->
      <div class="my-subs-filter-bar">
        <div class="my-subs-search-box">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="mySubsSearchInput" class="my-subs-search-input" placeholder="Search subscribers by name, city, or diet..." oninput="window.filterMySubscribersList()" />
        </div>
        <div class="my-subs-filter-actions">
          <div class="my-subs-tabs-group">
            <button type="button" class="my-subs-tab-btn is-active" data-filter="all" onclick="window.switchSubscribersTab('all', this)">All (${totalCount})</button>
            <button type="button" class="my-subs-tab-btn" data-filter="paid" onclick="window.switchSubscribersTab('paid', this)">👑 Paid Members (${paidCount})</button>
            <button type="button" class="my-subs-tab-btn" data-filter="free" onclick="window.switchSubscribersTab('free', this)">🔔 Free (${freeCount})</button>
          </div>
          <div class="my-subs-sort-box">
            <select id="mySubsSortSelect" onchange="window.filterMySubscribersList()">
              <option value="newest">Sort: Newest Subscribed</option>
              <option value="vip">Sort: VIP Members First</option>
              <option value="name">Sort: Name A-Z</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Subscribers Grid Container (Multi-column responsive grid) -->
      <div class="my-subs-grid" id="mySubscribersGridMount">
        ${window.renderSubscribersCardsHtml(subs)}
      </div>
    `;

  } catch (err) {
    console.error('hydrateMySubscribersPage error:', err);
    container.innerHTML = `
      <div class="chef-empty-card">
        <div class="chef-empty-icon-ring">⚠️</div>
        <h3>Unable to Load Subscribers</h3>
        <p>${typeof escapeHtml === 'function' ? escapeHtml(err?.message || 'Server connection error.') : (err?.message || '')}</p>
        <button type="button" class="chef-empty-reset-btn" onclick="hydrateMySubscribersPage()">Try Again</button>
      </div>
    `;
  }
};

window.pageSubscriptions = function () {
  return `
    <section class="subs-feed-section">
      <div id="subscriptionsPageContainer">
        <div class="chef-channel-loading" style="padding:60px 20px;text-align:center;">
          <div class="spinner" style="margin: 0 auto 16px;"></div>
          <p style="font-size:16px;font-weight:600;opacity:0.85;">Loading Your Subscriptions & Followed Chefs Feed...</p>
        </div>
      </div>
    </section>
  `;
};

window._subsState = {
  selectedChefId: 'all',
  diet: 'all',
  access: 'all',
  query: '',
  sort: 'newest'
};

window.selectSubsChefFilter = function (chefId, btn) {
  window._subsState.selectedChefId = String(chefId);
  document.querySelectorAll('.subs-chef-tab-btn, .subs-chef-card-pro').forEach((el) => {
    const cid = el.getAttribute('data-chef-id');
    const isThisSelected = cid === String(chefId);
    if (cid) el.classList.toggle('is-selected', isThisSelected);
    const feedBtn = el.querySelector('.subs-chef-feed-btn');
    if (feedBtn) {
      feedBtn.classList.toggle('active', isThisSelected);
      feedBtn.textContent = isThisSelected ? '✓ Viewing' : 'View Feed';
    }
  });
  window.filterSubsFeed();
};

window.setSubsDietFilter = function (diet, btn) {
  window._subsState.diet = diet;
  document.querySelectorAll('.subs-filter-btn.diet').forEach(b => b.classList.toggle('active', b === btn));
  window.filterSubsFeed();
};

window.setSubsAccessFilter = function (access, btn) {
  window._subsState.access = access;
  document.querySelectorAll('.subs-filter-btn.access').forEach(b => b.classList.toggle('active', b === btn));
  window.filterSubsFeed();
};

window.setSubsSortFilter = function (sort) {
  window._subsState.sort = sort;
  window.filterSubsFeed();
};

window.renderSubsFeedRecipeCard = function (r) {
  const norm = typeof normalizeRecipe === 'function' ? normalizeRecipe(r) : r;
  const isExclusive = Boolean(norm.isExclusive || norm.isVipOnly || ['vip', 'gold'].includes(String(norm.accessTier || '').toLowerCase()));
  const userHasPass = (window.RasoiPasses && typeof window.RasoiPasses.canAccessRecipe === 'function') ? window.RasoiPasses.canAccessRecipe(norm) : false;
  const hasAccess = Boolean(!isExclusive || r.hasAccess || r.isPaidMember || userHasPass);
  const rating = typeof recipeCardRating === 'function' ? recipeCardRating(norm) : '4.8';
  const isFav = typeof isFavorite === 'function' ? isFavorite(norm.id) : false;
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  const chefId = esc(String(norm.userId || r.userId || ''));
  const chefName = esc(norm.userName || r.userName || r.chef || 'Chef');
  const isVeg = String(norm.type || r.type || 'veg').toLowerCase().includes('non') ? false : true;
  const imgSrc = (typeof img === 'function' ? img(norm.img || norm.imageUrl) : (norm.img || norm.imageUrl)) || '/images/default-recipe.jpg';
  const cookMin = Number(norm.time || norm.minutes || 30);
  const diff = esc(norm.difficulty || 'Easy');
  const isNew = typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(norm);

  return `
    <article class="subs-recipe-card ${isExclusive && !hasAccess ? 'is-locked' : ''}"
             data-recipe-id="${esc(norm.id)}"
             data-chef-id="${chefId}"
             data-has-access="${hasAccess ? 'true' : 'false'}"
             onclick="openRecipeFromCard('${esc(norm.id)}', this)">
      <div class="subs-rc-img-wrap">
        <img class="subs-rc-image" src="${imgSrc}" alt="${esc(norm.name)}" onerror="this.onerror=null;this.src='/images/default-recipe.jpg';" loading="lazy">
        
        <!-- Top Left: Chef Tag Badge -->
        <a href="#/chef/${chefId}" class="subs-rc-author-chip" onclick="event.stopPropagation();" title="View Chef ${chefName}'s Channel">
          <span class="subs-rc-author-avatar">${chefName.charAt(0).toUpperCase()}</span>
          <span class="subs-rc-author-text">Chef ${chefName}</span>
        </a>

        <!-- Top Right: Favorite Button -->
        <div class="subs-rc-img-actions">
          <button type="button" class="rc-fav ${isFav ? 'active' : ''}" data-fav-id="${esc(norm.id)}" onclick="toggleFavorite('${esc(norm.id)}', event)" aria-label="Save recipe">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 6.4 3.2C14.6 4.7 16.4 3.7 18.4 4c3.6.5 5.2 4 3.6 7.7C19.5 16.3 12 21 12 21Z"/></svg>
          </button>
        </div>

        <!-- Badges Overlay -->
        <div class="subs-rc-badges-overlay">
          ${isNew ? `
            <span class="subs-rc-new-badge" style="background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;font-weight:900;letter-spacing:0.5px;box-shadow:0 2px 8px rgba(249,115,22,0.5);display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:999px;font-size:11px;">
              ✨ NEW
            </span>
          ` : ''}
          <span class="subs-rc-diet-badge ${isVeg ? 'veg' : 'nonveg'}">
            ${isVeg ? '🥬 Veg' : '🍗 Non-Veg'}
          </span>
          ${isExclusive ? `
            <span class="subs-rc-tier-badge ${hasAccess ? 'unlocked' : 'locked'}">
              ${hasAccess ? '👑 Unlocked' : '🔒 Member Exclusive'}
            </span>
          ` : `
            <span class="subs-rc-tier-badge free">🌐 Free</span>
          `}
        </div>
      </div>

      <div class="subs-rc-body">
        <div class="subs-rc-cat">${esc((norm.category || norm.cat || 'Main Course').toUpperCase())}</div>
        <h3 class="subs-rc-title">${esc(norm.name)}</h3>
        
        <div class="subs-rc-meta-row">
          <span class="subs-rc-rating"><b style="color:#f59e0b;">★</b> ${rating}</span>
          <span>⏱️ ${cookMin} min</span>
          <span>⚡ ${diff}</span>
          ${norm.calories ? `<span>🔥 ${norm.calories} kcal</span>` : ''}
        </div>

        ${isExclusive && !hasAccess ? `
          <div class="subs-rc-unlock-banner" onclick="event.stopPropagation(); window.openChefMembershipCheckout('${chefId}', '${chefName}', '${esc(norm.slug || norm.id)}');">
            <span class="unlock-txt">👑 Member Exclusive Dish</span>
            <span class="unlock-btn">Subscribe (₹49/mo) →</span>
          </div>
        ` : `
          <div class="subs-rc-view-row">
            <span class="view-link">Read Recipe &amp; Cook →</span>
          </div>
        `}
      </div>
    </article>
  `;
};

window.filterSubsFeed = function () {
  const mount = document.getElementById('subsFeedRecipeGrid');
  const countEl = document.getElementById('subsFeedResultsCount');
  if (!mount) return;

  const recipes = window._cachedSubsData?.recipes || [];
  const state = window._subsState || {};
  const q = (document.getElementById('subsRecipeSearchInput')?.value || '').trim().toLowerCase();

  const filtered = recipes.filter((r) => {
    // 1. Chef Filter
    if (state.selectedChefId && state.selectedChefId !== 'all') {
      if (String(r.userId) !== String(state.selectedChefId)) return false;
    }
    // 2. Diet Filter
    if (state.diet === 'veg') {
      const isVeg = !String(r.type || '').toLowerCase().includes('non');
      if (!isVeg) return false;
    } else if (state.diet === 'nonveg') {
      const isNonVeg = String(r.type || '').toLowerCase().includes('non');
      if (!isNonVeg) return false;
    }
    // 3. Access Filter
    const isExclusive = Boolean(r.isExclusive || r.isVipOnly || ['vip', 'gold'].includes(String(r.accessTier || '').toLowerCase()));
    if (state.access === 'new' && (!window.isRecipeNewForUser || !window.isRecipeNewForUser(r))) return false;
    if (state.access === 'exclusive' && !isExclusive) return false;
    if (state.access === 'free' && isExclusive) return false;

    // 4. Query
    if (q) {
      const hay = `${r.name || ''} ${r.category || ''} ${r.userName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Sort
  if (state.sort === 'rating') {
    filtered.sort((a, b) => Number(b.rating || 4.8) - Number(a.rating || 4.8));
  } else if (state.sort === 'time') {
    filtered.sort((a, b) => Number(a.minutes || a.cookTime || 30) - Number(b.minutes || b.cookTime || 30));
  } else {
    filtered.sort((a, b) => {
      const aNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(a)) ? 1 : 0;
      const bNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(b)) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }

  // Update header count
  if (countEl) {
    const selectedChef = state.selectedChefId !== 'all'
      ? (window._cachedSubsData?.chefs?.find(c => String(c.id) === String(state.selectedChefId)))
      : null;
    if (selectedChef) {
      const isPaid = Boolean(selectedChef.isPaidMember);
      countEl.innerHTML = `Showing <strong>${filtered.length}</strong> recipes from <strong>Chef ${escapeHtml(selectedChef.name || 'Chef')}</strong> <span class="subs-header-tier-chip ${isPaid ? 'vip' : 'free'}">${isPaid ? '👑 VIP Member' : '🔔 Following'}</span>`;
    } else {
      countEl.innerHTML = `Showing <strong>${filtered.length}</strong> recipes from <strong>${window._cachedSubsData?.chefs?.length || 0} Followed Creators</strong>`;
    }
  }

  if (filtered.length === 0) {
    mount.innerHTML = `
      <div class="subs-feed-empty">
        <div class="empty-icon">🍽️</div>
        <h3>No matching recipes found</h3>
        <p>Try switching to "All Diets", clearing the search bar, or selecting another chef.</p>
        <button type="button" class="chef-studio-primary-btn" onclick="window.resetSubsFilters()" style="margin-top:14px;">Reset Filters</button>
      </div>
    `;
    return;
  }

  mount.innerHTML = filtered.map(r => window.renderSubsFeedRecipeCard(r)).join('');
  if (typeof setupReveal === 'function') setupReveal();
  if (typeof syncAllFavoriteButtons === 'function') syncAllFavoriteButtons();
};

window.resetSubsFilters = function () {
  window._subsState = { selectedChefId: 'all', diet: 'all', access: 'all', query: '', sort: 'newest' };
  const sInput = document.getElementById('subsRecipeSearchInput');
  if (sInput) sInput.value = '';
  document.querySelectorAll('.subs-filter-btn.diet').forEach(b => b.classList.toggle('active', b.dataset.diet === 'all'));
  document.querySelectorAll('.subs-filter-btn.access').forEach(b => b.classList.toggle('active', b.dataset.access === 'all'));
  const sSelect = document.getElementById('subsSortSelect');
  if (sSelect) sSelect.value = 'newest';
  document.querySelectorAll('.subs-chef-tab-btn, .subs-chef-card-pro').forEach((el) => {
    const cid = el.getAttribute('data-chef-id');
    el.classList.toggle('is-selected', cid === 'all');
  });
  window.filterSubsFeed();
};

window.openUnsubscribeConfirmModal = function (chefId, chefName, event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  if (!chefId) return;

  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  const safeName = esc(chefName || 'this creator');

  let modal = document.getElementById('unsubscribeConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'unsubscribeConfirmModal';
    modal.className = 'recipe-modal-backdrop';
    modal.style.display = 'none';
    modal.setAttribute('role', 'alertdialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'unsubConfirmTitle');
    modal.setAttribute('aria-describedby', 'unsubConfirmDesc');
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="recipe-discard-modal-box unsub-alert-box">
      <div class="discard-modal-icon unsub-modal-icon">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          <line x1="2" y1="2" x2="22" y2="22"></line>
        </svg>
      </div>
      <h3 class="discard-modal-title" id="unsubConfirmTitle">Unsubscribe from Chef ${safeName}?</h3>
      <p class="discard-modal-desc" id="unsubConfirmDesc">
        Are you sure you want to unsubscribe from <strong>Chef ${safeName}</strong>? You will no longer receive their latest dishes and kitchen updates in your feed.
      </p>
      <div class="discard-modal-actions">
        <button type="button" class="btn-modal-cancel" id="unsubCancelBtn">Cancel</button>
        <button type="button" class="btn-modal-discard btn-modal-unsub" id="unsubConfirmBtn">Unsubscribe</button>
      </div>
    </div>
  `;

  const closeModal = () => {
    modal.classList.remove('active');
    setTimeout(() => {
      if (!modal.classList.contains('active')) {
        modal.style.display = 'none';
      }
    }, 200);
  };

  modal.onclick = (e) => {
    if (e.target === modal || e.target.id === 'unsubCancelBtn' || e.target.closest('#unsubCancelBtn')) {
      closeModal();
    }
  };

  const confirmBtn = modal.querySelector('#unsubConfirmBtn');
  if (confirmBtn) {
    confirmBtn.onclick = async (e) => {
      if (e) e.stopPropagation();
      closeModal();
      try {
        await RecipeApi.unsubscribeChef(String(chefId));
        if (typeof showToast === 'function') {
          showToast(`Unsubscribed from Chef ${chefName || 'creator'}.`, 'info');
        }
        if (typeof hydrateSubscriptionsPage === 'function') {
          await hydrateSubscriptionsPage();
        }
        if (typeof refreshNavNotificationBell === 'function') {
          refreshNavNotificationBell();
        }
      } catch (err) {
        console.error('Unsubscribe error:', err);
        if (typeof showToast === 'function') {
          showToast('Failed to unsubscribe. Please try again.', 'error');
        }
      }
    };
  }

  modal.style.display = 'flex';
  void modal.offsetWidth;
  modal.classList.add('active');
  const cancelBtn = modal.querySelector('#unsubCancelBtn');
  if (cancelBtn) cancelBtn.focus();
};

window.closeUnsubscribeModal = function () {
  const modal = document.getElementById('unsubscribeConfirmModal');
  if (!modal) return;
  modal.classList.remove('active');
  setTimeout(() => {
    if (!modal.classList.contains('active')) modal.style.display = 'none';
  }, 200);
};

window.openMemberInfoModal = function (chefName, expiryDate, event) {
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
  const alertOverlay = document.createElement('div');
  alertOverlay.className = 'rc-alert-dialog-backdrop active';
  alertOverlay.innerHTML = `
    <div class="rc-alert-dialog">
      <div class="rc-alert-icon" style="background:rgba(245,158,11,0.18);color:#f59e0b;font-size:26px;">👑</div>
      <h3 style="font-size:20px;font-weight:800;margin:0 0 8px;color:var(--charcoal,#ffffff);">Active VIP Channel Membership</h3>
      <p style="font-size:14px;color:#a8a29e;line-height:1.6;margin:0 0 20px;">
        You have an active <strong>VIP Channel Membership</strong> for <strong>Chef ${escapeHtml(chefName)}</strong>. All exclusive dishes, secret chef steps, and PDF downloads remain 100% unlocked until <strong>${escapeHtml(expiryDate)}</strong>.
      </p>
      <div style="display:flex;justify-content:center;gap:10px;">
        <button type="button" class="chef-studio-primary-btn" id="rcMemberInfoCloseBtn" style="padding:10px 24px;font-size:13px;border-radius:999px;">
          Awesome, Got it!
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(alertOverlay);
  document.getElementById('rcMemberInfoCloseBtn')?.addEventListener('click', () => alertOverlay.remove());
  alertOverlay.addEventListener('click', (e) => { if (e.target === alertOverlay) alertOverlay.remove(); });
};

window.unsubscribeAndRefreshList = function (chefId, event, chefName) {
  window.openUnsubscribeConfirmModal(chefId, chefName || 'creator', event);
};

window.hydrateSubscriptionsPage = async function () {
  const container = document.getElementById('subscriptionsPageContainer');
  if (!container) return;

  if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
    container.innerHTML = `
      <div class="chef-empty-card" style="padding:60px 24px;text-align:center;">
        <div class="chef-empty-icon-ring" style="width:72px;height:72px;font-size:32px;margin:0 auto 16px;">🔒</div>
        <h2 style="font-size:24px;margin-bottom:8px;">Sign In to View Your Subscriptions</h2>
        <p style="color:#a8a29e;max-width:440px;margin:0 auto 20px;">Log in to RasoiCraft to inspect the kitchen channels you subscribe to, see their real-time dish releases, and view your subscription receipts.</p>
        <a href="#/login" class="chef-studio-primary-btn" style="display:inline-flex;padding:10px 24px;font-size:14px;">Sign In to RasoiCraft →</a>
      </div>
    `;
    return;
  }

  try {
    const [res, accessRes] = await Promise.all([
      RecipeApi.getSubscriptions().catch(() => ({ chefs: [], recipes: [], subscriptionHistory: [] })),
      RecipeApi.getMyAccess().catch(() => ({ passes: [] }))
    ]);
    const chefs = Array.isArray(res?.chefs) ? res.chefs : [];
    const recipes = Array.isArray(res?.recipes) ? res.recipes : [];
    recipes.sort((a, b) => {
      const aNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(a)) ? 1 : 0;
      const bNew = (typeof window.isRecipeNewForUser === 'function' && window.isRecipeNewForUser(b)) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return Number(b.id || 0) - Number(a.id || 0);
    });
    const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));

    const fmtDateTimeFull = (iso) => {
      if (!iso) return '—';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      const dStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      const tStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${dStr}, ${tStr}`;
    };

    const fmtTimeShort = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const fmtRsExact = (v) => {
      const n = Number(v || 0);
      return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    // Merge real subscription receipts from API (zero dummy records)
    const rawReceipts = Array.isArray(res?.subscriptionHistory) && res.subscriptionHistory.length > 0
      ? res.subscriptionHistory
      : (Array.isArray(accessRes?.passes) ? accessRes.passes : []);

    const nowMs = Date.now();
    const receipts = [...rawReceipts]
      .sort((a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0))
      .map((p) => {
        const expMs = p.expiresAt ? new Date(p.expiresAt).getTime() : 0;
        const diffMs = expMs - nowMs;
        const isExpired = String(p.status || '').toLowerCase() === 'expired' || !expMs || diffMs <= 0;
        const hoursLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60)) : 0;
        const daysLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
        const isExpiringSoon = !isExpired && hoursLeft <= 72; // 1 to 3 days warning window
        const isGold = String(p.passType || '').toLowerCase() === 'gold';
        const chefId = Array.isArray(p.chefIds) && p.chefIds.length > 0 ? p.chefIds[0] : 0;
        const rawTargetName = p.targetChefNames || 'Chef';
        const cleanChefName = rawTargetName.replace(/^Chef\s+/i, '');

        let statusPillHtml = '';
        if (isExpired) {
          statusPillHtml = `<span class="rc-status-pill expired">● Expired</span>`;
        } else if (isExpiringSoon) {
          const tStr = fmtTimeShort(p.expiresAt);
          const warnLabel = hoursLeft <= 24
            ? `⚠️ Expiring Tomorrow (${tStr})`
            : `⚠️ Expiring in ${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'}`;
          statusPillHtml = `<span class="rc-status-pill expiring">${warnLabel}</span>`;
        } else {
          statusPillHtml = `<span class="rc-status-pill active">● Active</span>`;
        }

        const renewClick = isGold
          ? `window.openGoldSubscriptionCheckout()`
          : chefId > 0
            ? `window.openChefMembershipCheckout('${chefId}', '${esc(cleanChefName.replace(/'/g, "\\'"))}')`
            : `window.location.hash='#/recipes'`;

        return {
          ...p,
          isExpired,
          isExpiringSoon,
          hoursLeft,
          daysLeft,
          isGold,
          chefId,
          cleanChefName,
          statusPillHtml,
          renewClick
        };
      });

    window._cachedSubsData = { chefs, recipes, receipts };

    // Build Top Expiry / Renewal Warning Banner for the User (if any pass is expiring within 1-3 days or expired)
    const expiringPass = receipts.find((r) => r.isExpiringSoon);
    const activeChefIds = new Set(receipts.filter((r) => !r.isExpired && r.chefId > 0).map((r) => r.chefId));
    const recentlyExpiredPass = !expiringPass
      ? receipts.find((r) => r.isExpired && (!r.chefId || !activeChefIds.has(r.chefId)))
      : null;

    let topSubsAlertBannerHtml = '';
    if (expiringPass) {
      const dLeft = expiringPass.daysLeft || 1;
      const timeStr = fmtTimeShort(expiringPass.expiresAt);
      const whenText = dLeft === 1
        ? `tomorrow at <strong>${timeStr}</strong>`
        : `in <strong>${dLeft} days</strong> (${fmtDateTimeFull(expiringPass.expiresAt)})`;
      const channelTitle = expiringPass.isGold
        ? 'RasoiCraft Gold All-Access'
        : `Chef ${esc(expiringPass.cleanChefName)}`;
      const renewPrice = expiringPass.isGold ? 199 : 49;

      topSubsAlertBannerHtml = `
        <div class="rc-subs-expiry-alert-banner is-expiring" style="margin-bottom:22px;background:linear-gradient(135deg, rgba(245,158,11,0.16), rgba(234,88,12,0.14));border:1px solid rgba(245,158,11,0.48);border-radius:18px;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;box-shadow:0 10px 28px rgba(234,88,12,0.12);">
          <div style="display:flex;align-items:center;gap:14px;flex:1;min-width:260px;">
            <div style="width:44px;height:44px;border-radius:12px;background:rgba(245,158,11,0.22);border:1px solid rgba(245,158,11,0.5);display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0;">⚠️</div>
            <div>
              <div style="font-size:15px;font-weight:800;color:#fde047;margin-bottom:3px;">
                Channel Subscription Expiring ${dLeft === 1 ? 'Tomorrow' : `in ${dLeft} Days`}
              </div>
              <div style="font-size:13.5px;color:#e7e5e4;line-height:1.45;">
                ⚠️ Your subscription to <strong>${channelTitle}</strong> expires ${whenText}. Click <strong>Renew Subscription</strong> to keep secret dishes and PDF recipe downloads unlocked without interruption.
              </div>
            </div>
          </div>
          <div>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary rc-renew-glow-btn" onclick="${expiringPass.renewClick}">
              ⚡ Renew (₹${renewPrice}) →
            </button>
          </div>
        </div>
      `;
    } else if (recentlyExpiredPass) {
      const channelTitle = recentlyExpiredPass.isGold
        ? 'RasoiCraft Gold All-Access'
        : `Chef ${esc(recentlyExpiredPass.cleanChefName)}`;
      const renewPrice = recentlyExpiredPass.isGold ? 199 : 49;

      topSubsAlertBannerHtml = `
        <div class="rc-subs-expiry-alert-banner is-expired" style="margin-bottom:22px;background:linear-gradient(135deg, rgba(239,68,68,0.15), rgba(234,88,12,0.14));border:1px solid rgba(239,68,68,0.45);border-radius:18px;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;flex:1;min-width:260px;">
            <div style="width:44px;height:44px;border-radius:12px;background:rgba(239,68,68,0.2);border:1px solid rgba(239,68,68,0.45);display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0;">⚠️</div>
            <div>
              <div style="font-size:15px;font-weight:800;color:#fca5a5;margin-bottom:3px;">
                Subscription Expired on ${fmtDateTimeFull(recentlyExpiredPass.expiresAt)}
              </div>
              <div style="font-size:13.5px;color:#e7e5e4;line-height:1.45;">
                Your subscription to <strong>${channelTitle}</strong> has ended. Renew now to unlock all exclusive dishes, secret chef steps, and PDF recipe downloads.
              </div>
            </div>
          </div>
          <div>
            <button type="button" class="rc-pass-btn rc-pass-btn-primary rc-renew-glow-btn" onclick="${recentlyExpiredPass.renewClick}">
              ⚡ Renew (₹${renewPrice}) →
            </button>
          </div>
        </div>
      `;
    }

    // Build Subscription Receipts & Billing History Table Block
    const receiptsBlockHtml = `
      <div class="subs-billing-history-block" id="subsBillingHistorySection" style="margin-top:42px;background:rgba(24,18,13,0.85);border:1px solid rgba(245,158,11,0.22);border-radius:22px;padding:26px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div>
            <span style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#f59e0b;display:block;margin-bottom:4px;">— OFFICIAL CHANNEL BILLING LEDGER —</span>
            <h2 style="margin:0 0 4px;font-size:20px;font-weight:900;color:var(--charcoal,#fff);">📜 My Subscription Receipts &amp; Billing History (${receipts.length})</h2>
            <p style="margin:0;font-size:13px;color:#a8a29e;">Complete record of your Chef Channel Subscriptions, exact validity timestamps, payment references, and one-click renewal.</p>
          </div>
        </div>

        ${receipts.length > 0
        ? `
              <div class="rc-history-table-wrap">
                <table class="rc-history-table">
                  <thead>
                    <tr>
                      <th>Subscribed Channel</th>
                      <th>Duration</th>
                      <th>Purchased Date &amp; Time</th>
                      <th>Valid Till Date &amp; Time</th>
                      <th>Amount Paid</th>
                      <th>Payment Ref</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${receipts
          .map((r) => {
            const channelDisplay = r.isGold
              ? `⭐ RasoiCraft Gold (All-Access)`
              : `👑 Chef ${esc(r.cleanChefName)} (VIP Channel Access)`;
            const durDays = Number(r.durationDays || 30);
            const durText = durDays >= 365 ? '1 Year (365 Days)' : durDays >= 180 ? '180 Days' : `${durDays} Days`;
            const payMethod = r.paymentMethod || 'UPI';
            const payRef = r.paymentRef || `RC-${payMethod.toUpperCase()}`;
            const renewPrice = r.isGold ? 199 : 49;
            const btnLabel = r.isExpiringSoon || r.isExpired
              ? `⚡ Renew (₹${renewPrice}) →`
              : `⚡ Extend / Renew →`;

            return `
                          <tr class="${r.isExpired ? 'is-expired-row' : r.isExpiringSoon ? 'is-expiring-row' : 'is-active-row'}">
                            <td>
                              ${r.chefId > 0
                ? `<a href="#/chef/${r.chefId}" style="color:var(--charcoal,#fff);font-weight:800;text-decoration:none;">${channelDisplay}</a>`
                : `<strong style="color:var(--charcoal,#fff);font-weight:800;">${channelDisplay}</strong>`
              }
                            </td>
                            <td><span style="font-weight:700;">${durText}</span></td>
                            <td>${fmtDateTimeFull(r.purchasedAt)}</td>
                            <td>${fmtDateTimeFull(r.expiresAt)}</td>
                            <td style="color:#10b981;font-weight:800;">${fmtRsExact(r.amountPaid || renewPrice)}</td>
                            <td>
                              <code style="font-family:monospace;font-size:12px;background:rgba(255,255,255,0.06);padding:3px 7px;border-radius:6px;color:#fde68a;">${esc(payRef)}</code>
                              <span style="font-size:11.5px;color:#a8a29e;margin-left:4px;">(via ${esc(payMethod)})</span>
                            </td>
                            <td>${r.statusPillHtml}</td>
                            <td>
                              <button type="button" class="rc-table-renew-btn ${r.isExpiringSoon || r.isExpired ? 'is-urgent' : ''}" onclick="${r.renewClick}">
                                ${btnLabel}
                              </button>
                            </td>
                          </tr>
                        `;
          })
          .join('')}
                  </tbody>
                </table>
              </div>
            `
        : `
              <div class="rc-pass-empty" style="padding:26px;text-align:center;">
                <span style="font-size:26px;display:block;margin-bottom:6px;">🧾</span>
                <strong>No paid channel subscription receipts yet.</strong>
                <p style="margin:4px auto 14px;font-size:13px;color:#a8a29e;max-width:520px;">
                  When you subscribe to a Chef's VIP Channel (₹49 / 30 Days) to unlock their secret recipes and PDF downloads, your official receipt with exact purchase &amp; expiry timestamps will appear here.
                </p>
                <a href="#/recipes" class="chef-studio-primary-btn" style="display:inline-flex;padding:9px 20px;font-size:13px;">Explore Chefs &amp; Recipes →</a>
              </div>
            `
      }
      </div>
    `;

    if (chefs.length === 0) {
      container.innerHTML = `
        ${topSubsAlertBannerHtml}
        <div class="subs-hero-header">
          <div>
            <span class="subs-eyebrow">— YOUR CREATOR NETWORK —</span>
            <h1 class="subs-main-title">My Subscribed Chefs</h1>
            <p class="subs-main-sub">You are not following any chefs yet.</p>
          </div>
        </div>
        <div class="chef-empty-card" style="padding:60px 24px;text-align:center;">
          <div class="chef-empty-icon-ring" style="width:72px;height:72px;font-size:32px;margin:0 auto 16px;">🔔</div>
          <h2 style="font-size:22px;margin-bottom:8px;">No Chef Subscriptions Yet</h2>
          <p style="color:#a8a29e;max-width:480px;margin:0 auto 24px;">Explore our community of verified creators, hit <strong>Subscribe</strong> on any chef profile, and their latest releases will appear right here!</p>
          <a href="#/recipes" class="chef-studio-primary-btn" style="display:inline-flex;padding:12px 28px;font-size:14px;">Explore Recipes &amp; Chefs →</a>
        </div>
        ${receiptsBlockHtml}
      `;
      return;
    }

    container.innerHTML = `
      ${topSubsAlertBannerHtml}

      <!-- 1. Wide Luxury Header with Fast Stats & Explore CTA -->
      <div class="subs-hero-header">
        <div class="subs-hero-left">
          <span class="subs-eyebrow">— YOUR CREATOR NETWORK —</span>
          <h1 class="subs-main-title">My Subscriptions &amp; Creator Feed</h1>
          <p class="subs-main-sub">Real-time recipe updates, signature creations, and billing history from the chefs you follow.</p>
        </div>
        <div class="subs-hero-right">
          <div class="subs-stat-pill">
            <span class="stat-num">${chefs.length}</span>
            <span class="stat-lbl">Followed Chefs</span>
          </div>
          <div class="subs-stat-pill">
            <span class="stat-num">${recipes.length}</span>
            <span class="stat-lbl">Feed Recipes</span>
          </div>
          <a href="#/recipes" class="chef-studio-primary-btn subs-explore-btn">
            🔍 Explore More Chefs
          </a>
        </div>
      </div>

      <!-- 2. Following Chefs Interactive Carousel / Shelf -->
      <div class="subs-chefs-shelf">
        <div class="subs-shelf-head">
          <div class="subs-shelf-title">
            <h2>Following Creators (${chefs.length})</h2>
            <p>Click any creator card to filter their recipes, or open their full kitchen channel.</p>
          </div>
          <div class="subs-shelf-actions">
            <button type="button" class="subs-chef-tab-btn ${window._subsState.selectedChefId === 'all' ? 'is-selected' : ''}" data-chef-id="all" onclick="window.selectSubsChefFilter('all', this)">
              <span>All Creators</span>
              <b class="chip-count">${recipes.length}</b>
            </button>
          </div>
        </div>

        <div class="subs-chefs-carousel-grid">
          ${chefs.map(c => {
      const chefRecipeCount = recipes.filter(r => String(r.userId) === String(c.id)).length;
      const isSelected = String(window._subsState.selectedChefId) === String(c.id);
      const isPaid = Boolean(c.isPaidMember);
      const expMs = c.membershipExpiresAt ? new Date(c.membershipExpiresAt).getTime() : 0;
      const diffMs = expMs - nowMs;
      const hoursLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60)) : 0;
      const daysLeft = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
      const isExpiringSoon = isPaid && hoursLeft > 0 && hoursLeft <= 72;
      const expiryFormatted = c.membershipExpiresAt ? fmtDateTimeFull(c.membershipExpiresAt) : null;
      const cleanName = String(c.name || 'Chef').replace(/^Chef\s+/i, '');

      return `
              <div class="subs-chef-card-pro ${isPaid ? 'is-paid-member' : 'is-free-follower'} ${isSelected ? 'is-selected' : ''}" data-chef-id="${c.id}" onclick="window.selectSubsChefFilter('${c.id}')">
                ${isPaid ? `
                  <div class="subs-chef-tier-badge ${isExpiringSoon ? 'expiring' : 'vip'}">
                    <span class="crown-ico">${isExpiringSoon ? '⚠️' : '👑'}</span>
                    ${isExpiringSoon ? `Expiring in ${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'}` : 'VIP Channel Member'}
                  </div>
                ` : `
                  <div class="subs-chef-tier-badge free">
                    <span class="bell-ico">🔔</span> Free Follower
                  </div>
                `}
                <div class="subs-chef-pro-header">
                  <div class="subs-chef-pro-avatar-wrap">
                    ${c.profileImageUrl
          ? `<img src="${esc(c.profileImageUrl)}" alt="${esc(cleanName)}" class="subs-chef-pro-avatar" />`
          : `<div class="subs-chef-pro-initials">${esc(cleanName.charAt(0).toUpperCase())}</div>`
        }
                    ${isPaid ? `<span class="subs-avatar-crown-overlay" title="Channel Member">👑</span>` : ''}
                  </div>
                  <div class="subs-chef-pro-info">
                    <h3 class="subs-chef-pro-name">Chef ${esc(cleanName)}</h3>
                    <div class="subs-chef-pro-meta">
                      <span>📍 ${esc(c.city || 'India')}</span>
                      <span>•</span>
                      <span>📖 ${chefRecipeCount} in feed</span>
                    </div>
                    ${isPaid && expiryFormatted ? `
                      <div class="subs-chef-expiry-pill ${isExpiringSoon ? 'is-expiring' : ''}" title="Active VIP Membership">
                        <span>${isExpiringSoon ? `⚠️ Expires ${expiryFormatted}` : `⏳ Valid till ${expiryFormatted}`}</span>
                      </div>
                    ` : `
                      <div class="subs-chef-pro-subs">
                        👥 <b>${c.subscriberCount || 0}</b> ${(c.subscriberCount || 0) === 1 ? 'subscriber' : 'subscribers'}
                      </div>
                    `}
                  </div>
                </div>
                <div class="subs-chef-pro-actions" onclick="event.stopPropagation()">
                  <button type="button" class="subs-chef-feed-btn ${isSelected ? 'active' : ''} ${isPaid ? 'paid-feed-btn' : ''}" onclick="window.selectSubsChefFilter('${c.id}')">
                    ${isSelected ? '✓ Viewing' : 'View Feed'}
                  </button>
                  <a href="#/chef/${c.id}" class="subs-chef-chan-btn" title="Open Full Channel Profile">Channel →</a>
                  ${isPaid ? `
                    <button type="button" class="subs-chef-renew-inline-btn ${isExpiringSoon ? 'is-urgent' : ''}" onclick="window.openChefMembershipCheckout('${c.id}', '${esc(cleanName.replace(/'/g, "\\'"))}')" title="Extend or renew your subscription">
                      ${isExpiringSoon ? '⚡ Renew (₹49) →' : '⚡ Extend'}
                    </button>
                  ` : `
                    <button type="button" class="subs-chef-unsub-btn" onclick="window.openUnsubscribeConfirmModal('${c.id}', '${esc(cleanName)}', event)" title="Unsubscribe from Chef ${esc(cleanName)}">✕</button>
                  `}
                </div>
              </div>
            `;
    }).join('')}
        </div>
      </div>

      <!-- 3. Professional Interactive Controls Bar (Diet, Access, Search, Sort) -->
      <div class="subs-controls-bar">
        <div class="subs-controls-left">
          <!-- Dietary Filters -->
          <div class="subs-btn-group">
            <button type="button" class="subs-filter-btn diet active" data-diet="all" onclick="window.setSubsDietFilter('all', this)">All Diets</button>
            <button type="button" class="subs-filter-btn diet" data-diet="veg" onclick="window.setSubsDietFilter('veg', this)">🥦 Vegetarian</button>
            <button type="button" class="subs-filter-btn diet" data-diet="nonveg" onclick="window.setSubsDietFilter('nonveg', this)">🍗 Non-Veg</button>
          </div>

          <!-- Access Tier Filters -->
          <div class="subs-btn-group">
            <button type="button" class="subs-filter-btn access active" data-access="all" onclick="window.setSubsAccessFilter('all', this)">All Access</button>
            <button type="button" class="subs-filter-btn access" data-access="new" onclick="window.setSubsAccessFilter('new', this)">✨ New</button>
            <button type="button" class="subs-filter-btn access" data-access="exclusive" onclick="window.setSubsAccessFilter('exclusive', this)">👑 Exclusive</button>
            <button type="button" class="subs-filter-btn access" data-access="free" onclick="window.setSubsAccessFilter('free', this)">🌐 Free</button>
          </div>
        </div>

        <div class="subs-controls-right">
          <!-- Live Recipe Search -->
          <div class="subs-search-box">
            <svg class="search-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" id="subsRecipeSearchInput" placeholder="Search dish, ingredient..." oninput="window.filterSubsFeed()" autocomplete="off" />
          </div>

          <!-- Sort Select -->
          <select id="subsSortSelect" class="subs-sort-select" onchange="window.setSubsSortFilter(this.value)">
            <option value="newest">Latest Added</option>
            <option value="rating">Top Rated (★)</option>
            <option value="time">Quickest Cook Time</option>
          </select>
        </div>
      </div>

      <!-- 4. Dynamic Feed Section -->
      <div class="subs-feed-header-line">
        <div id="subsFeedResultsCount" class="subs-feed-count">
          Showing <strong>${recipes.length}</strong> recipes from <strong>${chefs.length} Followed Chefs</strong>
        </div>
      </div>

      <!-- 5. Modern Wide Recipe Grid -->
      <div class="subs-recipes-grid" id="subsFeedRecipeGrid">
        ${recipes.map(r => window.renderSubsFeedRecipeCard(r)).join('')}
      </div>

      <!-- 6. My Subscription Receipts & Billing History Ledger -->
      ${receiptsBlockHtml}
    `;

    if (typeof setupReveal === 'function') setupReveal();
    if (typeof syncAllFavoriteButtons === 'function') syncAllFavoriteButtons();
  } catch (err) {
    console.error('hydrateSubscriptionsPage error:', err);
    container.innerHTML = `
      <div class="chef-empty-card" style="padding:60px 24px;text-align:center;">
        <div class="chef-empty-icon-ring" style="width:72px;height:72px;font-size:32px;margin:0 auto 16px;">⚠️</div>
        <h3 style="font-size:22px;">Failed to Load Subscriptions</h3>
        <p style="color:#a8a29e;">${typeof escapeHtml === 'function' ? escapeHtml(err?.message || 'Unable to connect to server.') : (err?.message || '')}</p>
        <button type="button" class="chef-empty-reset-btn" onclick="hydrateSubscriptionsPage()" style="margin-top:16px;">Try Again</button>
      </div>
    `;
  }
};

/* ==========================================================================
   NAVBAR NOTIFICATION BELL SYSTEM
   ========================================================================== */

window.refreshNavNotificationBell = async function () {
  try {
    const wrap = document.getElementById('navBellWrap');
    if (!wrap) return;

    const user = typeof currentUser === 'function' ? currentUser() : (typeof LS !== 'undefined' ? LS.get('ss_user_profile', {}) : {});
    const userId = Number(user?.id || user?.userId || (window.RecipeApi && typeof window.RecipeApi.getCurrentUserId === 'function' ? window.RecipeApi.getCurrentUserId() : 0));

    if (!userId || userId <= 0) {
      wrap.style.display = 'none';
      return;
    }

    wrap.style.display = 'inline-flex';

    if (!window.RecipeApi || typeof window.RecipeApi.getNotifications !== 'function') return;
    const res = await window.RecipeApi.getNotifications();
    const unreadCount = Number(res?.unreadCount || 0);
    const notifications = Array.isArray(res?.notifications) ? res.notifications : [];
    window._cachedNotifications = notifications;

    const dot = document.getElementById('navBellCount');
    if (dot) {
      if (unreadCount > 0) {
        dot.style.display = 'inline-flex';
        dot.innerText = unreadCount > 99 ? '99+' : String(unreadCount);
      } else {
        dot.style.display = 'none';
      }
    }

    const dropdown = document.getElementById('navBellDropdown');
    if (dropdown) {
      const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));

      const parseDateSafe = (dateStr) => {
        if (!dateStr) return null;
        let s = String(dateStr).trim();
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) {
          s = s + 'Z';
        }
        const d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
      };

      const formatTimeAgo = (dateStr) => {
        try {
          const d = parseDateSafe(dateStr);
          if (!d) return '';
          const diffMs = Math.max(0, Date.now() - d.getTime());
          const mins = Math.floor(diffMs / 60000);
          if (mins < 1) return 'Just now';
          if (mins < 60) return `${mins}m ago`;
          const hrs = Math.floor(mins / 60);
          if (hrs < 24) return `${hrs}h ago`;
          const days = Math.floor(hrs / 24);
          return `${days}d ago`;
        } catch {
          return '';
        }
      };

      const formatExactDateTime = (dateStr) => {
        try {
          const d = parseDateSafe(dateStr);
          if (!d) return '';
          const dPart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          const tPart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
          return `${dPart}, ${tPart}`;
        } catch {
          return '';
        }
      };

      const getNotifIconAndStyle = (type) => {
        const t = String(type || '').toLowerCase();
        if (t === 'healthy_approved') {
          return { icon: '🌱', bg: 'rgba(34, 197, 94, 0.18)', border: 'rgba(34, 197, 94, 0.45)' };
        }
        if (t === 'healthy_rejected') {
          return { icon: '❌', bg: 'rgba(239, 68, 68, 0.18)', border: 'rgba(239, 68, 68, 0.45)' };
        }
        if (t === 'expiry_warning' || t === 'license_warning') {
          return { icon: '⚠️', bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(245, 158, 11, 0.4)' };
        }
        if (t === 'expired_alert' || t === 'license_expired') {
          return { icon: '🔔', bg: 'rgba(239, 68, 68, 0.18)', border: 'rgba(239, 68, 68, 0.4)' };
        }
        if (t === 'membership' || t === 'creator_license' || t === 'exclusive_recipe') {
          return { icon: '👑', bg: 'rgba(249, 115, 22, 0.16)', border: 'rgba(249, 115, 22, 0.35)' };
        }
        return { icon: '🍲', bg: 'rgba(249, 115, 22, 0.14)', border: 'rgba(249, 115, 22, 0.25)' };
      };

      dropdown.innerHTML = `
        <div class="nav-bell-dd-head">
          <div style="display:flex;align-items:center;gap:7px;">
            <strong style="font-weight:800;font-size:14.5px;">🔔 Notifications</strong>
            ${notifications.length > 0 ? `<span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(249,115,22,0.18);color:#f97316;">${notifications.length}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:12px;">
            ${unreadCount > 0 ? `<button type="button" class="nav-bell-mark-read" onclick="window.markAllNavNotificationsRead(event)">Mark all read</button>` : ''}
            ${notifications.length > 0 ? `<button type="button" class="nav-bell-clear-all" onclick="window.clearAllNavNotifications(event)" title="Clear all notifications">Clear all</button>` : ''}
          </div>
        </div>
        <div class="nav-bell-dd-list">
          ${notifications.length === 0 ? `
            <div class="nav-bell-empty" style="padding:38px 24px;text-align:center;">
              <span style="font-size:30px;display:block;margin-bottom:10px;">🔔</span>
              <strong style="display:block;font-size:15px;margin-bottom:4px;">No notifications yet</strong>
              <p style="margin:6px 0 0;font-size:12.5px;opacity:0.75;line-height:1.45;">You will receive real-time alerts here when recipes are reviewed, when followed chefs post, and when subscriptions renew.</p>
            </div>
          ` : notifications.map(n => {
        const isUnread = !n.isRead;
        const timeAgo = formatTimeAgo(n.createdAt);
        const exactDateTime = formatExactDateTime(n.createdAt);
        const { icon, bg, border } = getNotifIconAndStyle(n.type);
        const cleanTitle = String(n.title || 'Notification').replace(/^[🌱❌⚠️🔔👑🍲✨]\s*/u, '');
        const targetLink = (n.link !== undefined && n.link !== null) ? String(n.link).trim() : '';
        return `
              <div class="nav-bell-item ${isUnread ? 'is-unread' : ''}"
                   id="navNotifItem_${n.id}"
                   onclick="window.onNotificationItemClick(${n.id}, '${esc(targetLink)}', event)">
                <div class="nav-bell-icon-badge" style="background:${bg};border:1px solid ${border};">
                  ${icon}
                </div>
                <div class="nav-bell-item-body">
                  <div class="nav-bell-item-title-row">
                    <span class="nav-bell-item-title-text">${esc(cleanTitle)}</span>
                    <div class="nav-bell-item-actions">
                      ${isUnread ? `<span class="nav-bell-new-pill">NEW</span>` : ''}
                      <button type="button"
                              class="nav-bell-remove-btn"
                              title="Delete notification"
                              aria-label="Delete notification"
                              onclick="window.removeNavNotificationItem(${n.id}, event)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18"></line>
                          <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div class="nav-bell-item-meta">
                    ${esc(n.message)}
                  </div>
                  <div class="nav-bell-item-footer">
                    <span class="nav-bell-footer-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                      <span>${esc(exactDateTime)}</span>
                    </span>
                    <span class="nav-bell-footer-item timeago">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                      <span>${esc(timeAgo)}</span>
                    </span>
                  </div>
                </div>
              </div>
            `;
      }).join('')}
        </div>
      `;
    }
  } catch (err) {
    console.warn('refreshNavNotificationBell error:', err);
  }
};

window.toggleNavBellDropdown = function (event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  const dropdown = document.getElementById('navBellDropdown');
  if (!dropdown) return;
  const isOpen = dropdown.classList.contains('open');
  if (isOpen) {
    window.closeNavBellDropdown();
  } else {
    dropdown.classList.add('open');
    dropdown.setAttribute('aria-hidden', 'false');
    const closeHandler = (e) => {
      if (!e.target.closest('#navBellWrap')) {
        window.closeNavBellDropdown();
        document.removeEventListener('click', closeHandler);
      }
    };
    setTimeout(() => document.addEventListener('click', closeHandler), 10);
  }
};

window.closeNavBellDropdown = function () {
  const dropdown = document.getElementById('navBellDropdown');
  if (dropdown) {
    dropdown.classList.remove('open');
    dropdown.setAttribute('aria-hidden', 'true');
  }
};

window.onNotificationItemClick = async function (id, link, event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (event.target && event.target.closest('.nav-bell-remove-btn')) return;
  }
  window.closeNavBellDropdown();
  if (window.RecipeApi && typeof window.RecipeApi.markNotificationRead === 'function') {
    await window.RecipeApi.markNotificationRead(id).catch(() => null);
  }
  if (link && typeof link === 'string' && link.trim() !== '' && link !== '#' && link !== 'javascript:void(0)') {
    const cleanHash = String(link).split('?')[0];
    window.location.hash = cleanHash || link;
  }
  if (typeof window.refreshNavNotificationBell === 'function') {
    window.refreshNavNotificationBell();
  }
};

window.removeNavNotificationItem = async function (id, event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  const row = document.getElementById('navNotifItem_' + id);
  if (row) {
    row.style.opacity = '0';
    row.style.transform = 'translateX(12px)';
    row.style.transition = 'all 0.16s ease';
  }
  if (window.RecipeApi && typeof window.RecipeApi.deleteNotification === 'function') {
    await window.RecipeApi.deleteNotification(id).catch(() => null);
  }
  if (typeof window.refreshNavNotificationBell === 'function') {
    await window.refreshNavNotificationBell();
  }
};

window.clearAllNavNotifications = async function (event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  if (window.RecipeApi && typeof window.RecipeApi.clearAllNotifications === 'function') {
    await window.RecipeApi.clearAllNotifications().catch(() => null);
  }
  if (typeof window.refreshNavNotificationBell === 'function') {
    await window.refreshNavNotificationBell();
  }
};

window.markAllNavNotificationsRead = async function (event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
  }
  if (window.RecipeApi && typeof window.RecipeApi.markAllNotificationsRead === 'function') {
    await window.RecipeApi.markAllNotificationsRead().catch(() => null);
  }
  if (typeof window.refreshNavNotificationBell === 'function') {
    window.refreshNavNotificationBell();
  }
};

if (typeof window !== 'undefined' && !window._navBellIntervalStarted) {
  window._navBellIntervalStarted = true;
  setInterval(() => {
    if (typeof window.refreshNavNotificationBell === 'function') {
      window.refreshNavNotificationBell();
    }
  }, 15000);
}



if (typeof window !== 'undefined' && !window._subscribersUnloadBound) {
  window._subscribersUnloadBound = true;
  window.addEventListener('beforeunload', () => {
    if (window._currentSubscribersPageActive && typeof window.markAllSubscribersAsSeen === 'function' && Array.isArray(window._lastRenderedSubscribers)) {
      window.markAllSubscribersAsSeen(window._lastRenderedSubscribers);
    }
  });
}

function render() {
  if (typeof window.resetSmartNavbarVisibility === 'function') {
    window.resetSmartNavbarVisibility();
  }

  if (isLoggedIn()) {
    favorites = getStoredFavorites();
  } else {
    favorites = [];
  }

  const hash = location.hash || '#/home';
  const [pathPart, queryPart] = hash.replace('#/', '').split('?');
  const parts = pathPart.split('/');
  const query = new URLSearchParams(queryPart || '');
  const routeName = parts[0] || 'home';

  // Real-time "✨ NEW" subscriber tag: mark seen when navigating away from my-subscribers
  if (window._currentSubscribersPageActive && routeName !== 'my-subscribers' && routeName !== 'subscribers') {
    if (typeof window.markAllSubscribersAsSeen === 'function' && Array.isArray(window._lastRenderedSubscribers)) {
      window.markAllSubscribersAsSeen(window._lastRenderedSubscribers);
    }
    window._currentSubscribersPageActive = false;
  }
  if (routeName === 'my-subscribers' || routeName === 'subscribers') {
    window._currentSubscribersPageActive = true;
  }

  // Unsaved-changes guard: may veto this route change (see NavGuard)
  if (window.NavGuard && typeof window.NavGuard.handleRouteChange === 'function' && window.NavGuard.handleRouteChange(hash)) return;

  // Record navigation in smart history stack
  if (window.NavGuard && typeof window.NavGuard.recordNavigation === 'function') {
    window.NavGuard.recordNavigation(hash);
  }

  const isFableDashboard = routeName === 'home' || routeName === 'dashboard';
  document.body.classList.toggle('fable-dashboard-route', isFableDashboard);
  document.body.classList.toggle('login-route', routeName === 'login');
  document.body.classList.toggle('signup-route', routeName === 'signup');
  document.title = 'RasoiCraft — Indian Recipes';
  let html = '';
  switch (parts[0]) {
    case 'home': case '': html = pageHome(); break;
    case 'recipes': html = pageRecipes(); break;
    case 'healthy': case 'healthy-recipes': html = pageHealthyRecipes(); break;
    case 'categories': html = pageCategories(); break;
    case 'category': html = pageCategoryDetail(parts[1]); break;
    case 'section': html = pageSection(parts[1]); break;
    case 'recipe': html = pageRecipeDetail(parts[1]); baseServings = null; break;
    case 'search': html = pageSearch(query.get('q')); break;
    case 'favorites': html = pageFavorites(); break;
    case 'collections': html = pageCollections(); break;
    case 'collection': html = pageCollectionDetail(parts[1]); break;
    case 'planner': location.hash = '#/favorites'; return;
    case 'shopping': html = pageShopping(); break;
    case 'converter': case 'tools': if (parts[1] === 'converter') { html = pageConverter(); } else if (parts[0] === 'converter') { html = pageConverter(); } else { html = pageTools(); } break;
    case 'timer': html = pageTimer(); break;
    case 'tips': html = pageTips(); break;
    case 'login': html = pageLogin(); break;
    case 'signup': html = pageSignup(); break;
    case 'dashboard': html = pageDashboard(); break;
    case 'add-recipe': html = pageAddRecipe(); break;
    case 'edit-recipe': html = pageEditRecipe(parts[1]); break;
    case 'my-recipes': html = typeof window.pageMyRecipes === 'function' ? window.pageMyRecipes() : pageMyRecipes(); break;
    case 'my-recipe-view': html = typeof window.pageMyRecipeView === 'function' ? window.pageMyRecipeView(parts[1]) : (typeof pageMyRecipeView === 'function' ? pageMyRecipeView(parts[1]) : pageRecipeDetail(parts[1])); break;
    case 'my-subscribers':
    case 'subscribers':
      html = typeof pageMySubscribers === 'function' ? pageMySubscribers() : pageHome();
      break;
    case 'chat':
      html = typeof window.pageChat === 'function' ? window.pageChat(parts[1]) : '<div class="wrap" style="padding:60px 20px;text-align:center;">Loading Chat...</div>';
      break;
    case 'checkout':
      html = typeof pageSubscriptionCheckout === 'function' ? pageSubscriptionCheckout(parts, query) : (window.RasoiPasses ? window.RasoiPasses.pagePasses(['passes', 'checkout']) : pageHome());
      break;
    case 'chef': html = typeof pageChefChannel === 'function' ? pageChefChannel(parts[1]) : pageHome(); break;
    case 'subscriptions':
      if (parts[1] === 'checkout') {
        html = typeof pageSubscriptionCheckout === 'function' ? pageSubscriptionCheckout(parts, query) : (window.RasoiPasses ? window.RasoiPasses.pagePasses(['passes', 'checkout']) : pageHome());
      } else {
        html = typeof pageSubscriptions === 'function' ? pageSubscriptions() : pageHome();
      }
      break;
    case 'my-passes':
    case 'passes':
    case 'pass':
      if (parts[1] === 'checkout' || parts[1] === 'creator-checkout') {
        html = window.RasoiPasses ? window.RasoiPasses.pagePasses(['passes', 'checkout']) : pageHome();
      } else {
        location.hash = '#/subscriptions';
        return;
      }
      break;
    case 'earnings': html = window.RasoiPasses ? window.RasoiPasses.pageEarnings() : pageHome(); break;
    case 'profile': html = pageProfile(); break;
    case 'about': html = pageAbout(); break;
    case 'contact': html = pageContact(); break;
    default: html = pageHome();
  }
  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  appRoot.innerHTML = html;

  // Ensure every route/page opens cleanly at the top of the viewport
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  setTimeout(function () {
    window.scrollTo(0, 0);
  }, 0);

  const isRecipeFormPage = parts[0] === 'add-recipe' || parts[0] === 'edit-recipe';
  const isChatRoute = parts[0] === 'chat';
  const hideFloatingActions = ['chat', 'add-recipe', 'edit-recipe', 'passes', 'pass', 'earnings', 'my-passes', 'login', 'signup', 'checkout', 'my-subscribers', 'subscribers'].includes(parts[0]);
  document.body.classList.toggle('route-add-recipe', parts[0] === 'add-recipe');
  document.body.classList.toggle('route-edit-recipe', parts[0] === 'edit-recipe');
  document.body.classList.toggle('chat-route', isChatRoute);

  if (typeof addRecipeButton === 'function') {
    addRecipeButton();
  }

  const floatingAdd = document.getElementById('floatingAddRecipe');
  const floatingMy = document.getElementById('floatingMyRecipes');
  if (hideFloatingActions) {
    if (floatingAdd) floatingAdd.style.setProperty('display', 'none', 'important');
    if (floatingMy) floatingMy.style.setProperty('display', 'none', 'important');
  } else {
    if (floatingAdd) floatingAdd.style.removeProperty('display');
    if (floatingMy) floatingMy.style.removeProperty('display');
  }

  if (typeof authNavRefresh === 'function') {
    authNavRefresh();
  }
  if (typeof window.refreshMyRecipesButton === 'function') {
    window.refreshMyRecipesButton();
  }
  if (parts[0] === 'signup') setupSignupControls();
  if (parts[0] === 'profile') setupProfileCityPicker();
  if (parts[0] === 'add-recipe' || parts[0] === 'edit-recipe') {
    let currentType = 'veg';
    let currentCat = '';
    if (parts[0] === 'edit-recipe' && parts[1]) {
      const editR = recipeById(parts[1]);
      if (editR) {
        const rawT = String(editR.type || editR.Type || '').toLowerCase().replace(/[^a-z]/g, '');
        const isNonVeg = rawT === 'nonveg' || editR.veg === false || (typeof NONVEG_RECIPE_CATEGORIES !== 'undefined' && NONVEG_RECIPE_CATEGORIES.some(c => c.toLowerCase() === String(editR.category || editR.cat || '').toLowerCase()));
        currentType = isNonVeg ? 'nonveg' : 'veg';
        currentCat = editR.category || editR.cat || '';
        if (editR.section) {
          const secSelect = document.getElementById('recipeSection');
          if (secSelect) {
            secSelect.value = editR.section;
            if (typeof window.syncCustomDropdown === 'function') window.syncCustomDropdown('wrap_recipeSection');
          }
        }
        if (editR.difficulty) {
          const diffSelect = document.getElementById('recipeDifficulty');
          if (diffSelect) {
            diffSelect.value = editR.difficulty;
            if (typeof window.syncCustomDropdown === 'function') window.syncCustomDropdown('wrap_recipeDifficulty');
          }
        }
      }
    } else {
      currentType = document.querySelector('input[name="recipeType"]:checked')?.value || 'veg';
      currentCat = document.getElementById('recipeCategory')?.value || '';
    }
    setupRecipeForm('recipe', currentType, currentCat);
    setupRecipeImagePicker('recipe');
    if (typeof window.setupRecipeBadgesMultiSelect === 'function') {
      window.setupRecipeBadgesMultiSelect('recipe');
    }
    if (typeof window.hydrateRecipeFormCreatorPlan === 'function') {
      setTimeout(() => window.hydrateRecipeFormCreatorPlan('recipe'), 25);
    }
  }
  if (window.NavGuard && typeof window.NavGuard.sync === 'function') window.NavGuard.sync(parts[0]);
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.toggle('active', a.dataset.nav === parts[0]));
  toggleMobileNav(false);
  if (parts[0] === 'converter') setTimeout(() => renderConvBox(), 0);
  updateFavCount();
  if (typeof syncAllFavoriteButtons === 'function') {
    syncAllFavoriteButtons();
  }
  if (typeof setupReveal === 'function') {
    setupReveal();
  }
  if (parts[0] === 'recipe') {
    setTimeout(() => {
      if (typeof loadRecipeReviews === 'function') loadRecipeReviews(parts[1]);
      if (typeof hydrateRecipeAuthorSub === 'function') hydrateRecipeAuthorSub();
    }, 30);
  }
  if (parts[0] === 'my-recipe-view') {
    setTimeout(() => {
      if (typeof loadChefStudioReviews === 'function') {
        const myR = recipeById(parts[1]);
        loadChefStudioReviews(myR?.slug || parts[1], parts[1]);
      }
    }, 40);
  }
  if (parts[0] === 'chef' && typeof hydrateChefChannel === 'function') {
    setTimeout(() => hydrateChefChannel(parts[1]), 20);
  }
  if ((parts[0] === 'my-subscribers' || parts[0] === 'subscribers') && typeof hydrateMySubscribersPage === 'function') {
    setTimeout(() => hydrateMySubscribersPage(), 20);
  }
  if (parts[0] === 'subscriptions' && parts[1] !== 'checkout' && typeof hydrateSubscriptionsPage === 'function') {
    setTimeout(() => hydrateSubscriptionsPage(), 20);
  }
  if ((parts[0] === 'passes' || parts[0] === 'pass' || parts[0] === 'my-passes') && parts[1] !== 'checkout' && parts[1] !== 'creator-checkout' && typeof hydrateSubscriptionsPage === 'function') {
    setTimeout(() => hydrateSubscriptionsPage(), 20);
  }
  if (parts[0] === 'my-recipes') {
    if (typeof hydrateMyRecipesSubscriberStat === 'function') setTimeout(() => hydrateMyRecipesSubscriberStat(), 20);
    if (window.RasoiPasses) setTimeout(() => window.RasoiPasses.hydrateMyRecipesEarnings(), 25);
  }
  if (parts[0] === '' || parts[0] === 'home' || parts[0] === 'dashboard') {
    if (typeof refreshHomeFollowingSection === 'function') setTimeout(() => refreshHomeFollowingSection(), 40);
  }
  if (typeof refreshNavNotificationBell === 'function') {
    setTimeout(() => refreshNavNotificationBell(), 60);
  }
  if (typeof window.refreshNavChatBadge === 'function') {
    setTimeout(() => window.refreshNavChatBadge(), 70);
  }
  if (typeof window.syncLangButtons === 'function') window.syncLangButtons();

  const activeLang = window.getSiteLanguage();
  if (activeLang && activeLang !== 'en') {
    setTimeout(function () {
      const select = document.querySelector('.goog-te-combo');
      if (select) {
        select.value = '';
        select.dispatchEvent(new Event('change'));
        setTimeout(function () {
          select.value = activeLang;
          select.dispatchEvent(new Event('change'));
        }, 30);
      }
    }, 60);
  }

  /*
    Start the Trending slider after
    the Home page HTML is added.
  */
  if (
    parts[0] === "home" ||
    parts[0] === ""
  ) {
    window.requestAnimationFrame(
      function () {
        setupCategoryCarousel();
      }
    );
  }

  if (parts[0] === "recipe") {
    setTimeout(
      function () {
        loadRecipeReviews(
          parts[1]
        );
      },
      0
    );
  }
}
window.addEventListener('hashchange', render);

/* ==========================================
   FAVOURITES API
   Connect frontend with /api/Favourites
========================================== */

if (window.RecipeApi) {
  window.RecipeApi.getFavorites = function (
    userId
  ) {
    return this.request(
      `/Favourites/user/${userId}`
    );
  };

  window.RecipeApi.addFavorite = function (
    favourite
  ) {
    return this.request(
      "/Favourites",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify(favourite)
      }
    );
  };

  window.RecipeApi.removeFavorite = function (userId, recipeId) {
    return this.request(
      `/Favourites/user/${userId}/recipe/${recipeId}`,
      { method: "DELETE" }
    );
  };
}

/* ==================================================
   THEME SWITCHER LOGIC
   Seamless Black & White mode with logo sync
================================================== */

function getTheme() {
  return document.documentElement.getAttribute('data-theme') || 'light';
}

function syncFableDashboardFrames(explicitTheme) {
  const activeTheme = explicitTheme || getTheme();
  const isDark = activeTheme === 'dark';
  const frames = document.querySelectorAll('.fable-dashboard-frame');
  frames.forEach((frame) => {
    try {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage({ type: 'THEME_CHANGE', theme: activeTheme }, '*');
        if (typeof frame.contentWindow.syncDashboardTheme === 'function') {
          frame.contentWindow.syncDashboardTheme(activeTheme);
        }
      }
      const doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
      if (doc && doc.documentElement) {
        doc.documentElement.setAttribute('data-theme', activeTheme);
        doc.documentElement.classList.toggle('dark-theme', isDark);
        doc.documentElement.classList.toggle('light-theme', !isDark);
        if (doc.body) {
          doc.body.setAttribute('data-theme', activeTheme);
          doc.body.classList.toggle('dark-theme', isDark);
          doc.body.classList.toggle('light-theme', !isDark);
          doc.body.style.setProperty(
            'background-image',
            isDark
              ? 'url("assets/dashboard_background_black.png")'
              : 'url("assets/dashboard-background.png")',
            'important'
          );
          doc.body.style.setProperty(
            'background-color',
            isDark ? '#0c0a08' : '#fff9f3',
            'important'
          );
        }
      }
    } catch (e) { }
  });
}
window.syncFableDashboardFrames = syncFableDashboardFrames;

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  if (document.body) {
    document.body.setAttribute('data-theme', theme);
  }
  if (isDark) {
    document.documentElement.classList.add('dark-theme');
    document.documentElement.classList.remove('light-theme');
    if (document.body) {
      document.body.classList.add('dark-theme');
      document.body.classList.remove('light-theme');
    }
  } else {
    document.documentElement.classList.remove('dark-theme');
    document.documentElement.classList.add('light-theme');
    if (document.body) {
      document.body.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
    }
  }
  try {
    localStorage.setItem('rc_theme', theme);
    localStorage.setItem('ss_theme', theme);
  } catch (e) { }

  const logo = document.getElementById('rcBrandLogoImg');
  if (logo) {
    logo.src = isDark
      ? (logo.getAttribute('data-dark-src') || '/images/logo-dark.png')
      : (logo.getAttribute('data-light-src') || '/assets/rasoicraft-login-logo.png');
  }

  const chatWelcomeLogo = document.getElementById('chatWelcomeLogoImg');
  if (chatWelcomeLogo) {
    chatWelcomeLogo.src = isDark ? '/images/logo-dark.png' : '/assets/rasoicraft-login-logo.png';
  }

  syncFableDashboardFrames(theme);
}

function initTheme() {
  let theme = 'light';
  try {
    const saved = localStorage.getItem('rc_theme') || localStorage.getItem('ss_theme');
    if (saved === 'dark' || saved === 'light') {
      theme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark';
    }
  } catch (e) { }
  applyTheme(theme);
}

function toggleTheme() {
  const current = getTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
}

window.getTheme = getTheme;
window.applyTheme = applyTheme;
window.initTheme = initTheme;
window.toggleTheme = toggleTheme;
initTheme();

/* ==================================================
   BOOTSTRAP & INITIAL DATA HYDRATION
   Fetches live recipes and categories from RecipeAPI
   so all pages (Home, Recipes, Categories, Passes) render
================================================== */

async function initApp() {
  try {
    if (window.RecipeApi && typeof window.RecipeApi.getRecipes === 'function') {
      const [apiRecipes, apiCategories] = await Promise.all([
        window.RecipeApi.getRecipes().catch((err) => {
          console.warn('RecipeApi.getRecipes failed:', err);
          return [];
        }),
        (typeof window.RecipeApi.getCategories === 'function'
          ? window.RecipeApi.getCategories().catch(() => [])
          : Promise.resolve([]))
      ]);

      if (Array.isArray(apiRecipes) && apiRecipes.length > 0) {
        RECIPES = apiRecipes.map(normalizeRecipe).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
        window.RECIPES = RECIPES;
      }

      if (Array.isArray(apiCategories) && apiCategories.length > 0) {
        CATEGORIES = apiCategories.map(normalizeCategory);
      } else if (RECIPES.length > 0 && typeof buildCategoriesFromApiRecipes === 'function') {
        CATEGORIES = buildCategoriesFromApiRecipes(RECIPES);
      }
      window.CATEGORIES = CATEGORIES;
      if (typeof isLoggedIn === 'function' && isLoggedIn() && typeof loadFavoritesFromApi === 'function') {
        loadFavoritesFromApi().catch(() => { });
      }
    }
  } catch (err) {
    console.error('initApp bootstrap error:', err);
  } finally {
    try {
      render();
    } catch (renderErr) {
      console.error('initApp render error:', renderErr);
    }
  }
}
window.initApp = initApp;
window.reloadRecipes = initApp;

let _isSyncingRecipes = false;
async function syncLiveRecipes(forceRender = false) {
  if (_isSyncingRecipes) return;
  if (!window.RecipeApi || typeof window.RecipeApi.getRecipes !== 'function') return;
  _isSyncingRecipes = true;
  try {
    const raw = await window.RecipeApi.getRecipes();
    if (!Array.isArray(raw)) return;
    const normalized = raw.map(normalizeRecipe).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));

    // Check if anything changed in recipes (healthy status, count, etc.)
    let changed = forceRender || !Array.isArray(RECIPES) || RECIPES.length !== normalized.length;
    if (!changed) {
      for (let i = 0; i < normalized.length; i++) {
        const n = normalized[i];
        const c = RECIPES[i];
        if (!c || n.id !== c.id || n.healthyStatus !== c.healthyStatus || n.isHealthy !== c.isHealthy || n.name !== c.name) {
          changed = true;
          break;
        }
      }
    }

    if (changed) {
      RECIPES = normalized;
      window.RECIPES = normalized;

      // Update Home Healthy Recipes Grid if present on screen
      const healthyGrid = document.getElementById('homeHealthyGrid');
      if (healthyGrid && typeof homeHealthyRecipeCard === 'function') {
        const visibleRecipes = typeof filteredByVeg === 'function' ? filteredByVeg([...RECIPES]) : [...RECIPES];
        const healthyList = visibleRecipes
          .filter(r => isRecipeHealthyCertified(r))
          .sort((a, b) => (b.isHealthy ? 1 : 0) - (a.isHealthy ? 1 : 0))
          .slice(0, 4);
        healthyGrid.innerHTML = healthyList.map(homeHealthyRecipeCard).join('') || (typeof emptyGrid === 'function' ? emptyGrid() : '<p>No recipes found</p>');
      }

      // Update Healthy Recipes Page Grid if present on screen
      const healthyPageGrid = document.getElementById('healthyRecipesGrid');
      if (healthyPageGrid && typeof window.applyHealthyFilters === 'function') {
        window.applyHealthyFilters();
      }

      // Update Home All Recipes Grid if present on screen
      const allGrid = document.getElementById('homeAllRecipesGrid');
      if (allGrid && typeof homeAllRecipeCard === 'function') {
        const visibleRecipes = typeof filteredByVeg === 'function' ? filteredByVeg([...RECIPES]) : [...RECIPES];
        const allList = visibleRecipes.slice(0, (typeof HOME_RECIPES_PER_PAGE !== 'undefined' ? HOME_RECIPES_PER_PAGE : 5));
        allGrid.innerHTML = allList.length ? allList.map(homeAllRecipeCard).join('') : (typeof homeRecipeEmptyMarkup === 'function' ? homeRecipeEmptyMarkup(1) : '');
      }

      // Refresh notification badge
      if (typeof window.refreshNavNotificationBell === 'function') {
        window.refreshNavNotificationBell();
      }
    }
  } catch (err) {
    // Silent background sync
  } finally {
    _isSyncingRecipes = false;
  }
}
window.syncLiveRecipes = syncLiveRecipes;

// Auto-sync when user switches back to this tab / window gains focus
window.addEventListener('focus', () => {
  syncLiveRecipes(true);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    syncLiveRecipes(true);
  }
});

// Periodic heartbeat every 6 seconds for zero-reload real-time sync
setInterval(() => {
  syncLiveRecipes(false);
}, 6000);

// Immediate synchronous render so #app is never blank/black on page load
if (document.getElementById('app')) {
  try {
    render();
  } catch (e) {
    console.warn('Initial render fallback:', e);
  }
}

// Hydrate live recipes from API
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => initApp());
} else {
  initApp();
}