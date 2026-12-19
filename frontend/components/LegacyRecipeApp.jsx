import { useEffect } from "react";

const legacyShell = String.raw`
<!-- ============ NAV ============ -->
<header id="site-nav">
  <div class="nav-inner">
  <a href="#/home" class="rasoi-brand notranslate" aria-label="RasoiCraft home">

  <span class="rasoi-brand-icon notranslate">
    <img
      id="rcBrandLogoImg"
      src="/images/logo-dark.png"
      data-light-src="/assets/rasoicraft-login-logo.png"
      data-dark-src="/images/logo-dark.png"
      alt="RasoiCraft"
      aria-hidden="true"
    >
  </span>

  <span class="rasoi-brand-name notranslate">
    <strong>Rasoi</strong><em>Craft</em>
  </span>

</a>
    <button class="mobile-toggle" id="mobileNavToggle" type="button" aria-label="Open navigation" aria-expanded="false" onclick="toggleMobileNav()">
      <span></span><span></span><span></span>
    </button>

    <nav class="nav-links" id="navLinks" aria-label="Main navigation">
      <a href="#/home" data-nav="home">Home</a>
      <a href="#/recipes" data-nav="recipes">Recipes</a>
      <a href="#/categories" data-nav="categories">Categories</a>
      <a href="#/favorites" data-nav="favorites">Favourites</a>
      <a href="#/tips" data-nav="tips">Cooking Tips</a>
      <a href="#/tools" data-nav="tools">Kitchen Tools</a>
      <a href="#/subscriptions" data-nav="subscriptions">Subscriptions</a>
      <a href="#/login" data-nav="login">Login</a>
      <a href="#/signup" data-nav="signup">Signup</a>
      <a href="#/contact" data-nav="contact">Contact</a>
    </nav>

    <div class="nav-actions">

  <!-- Theme Toggle -->
  <button type="button"
          class="icon-btn nav-action-icon theme-toggle-btn notranslate"
          id="themeToggleBtn"
          onclick="window.toggleTheme()"
          aria-label="Switch Theme"
          title="Switch Dark / Light Mode">
    <!-- Sun icon: shown when in dark mode to switch to light -->
    <svg class="theme-icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
    <!-- Moon icon: shown when in light mode to switch to dark -->
    <svg class="theme-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
  </button>

  <!-- Language Switcher -->
  <div class="recipe-lang-selector-wrapper notranslate" id="recipeLangSelectorWrapper">
    <button type="button" class="lang-capsule-btn notranslate" id="langDropdownTrigger" onclick="toggleLangDropdown(event)" aria-haspopup="true" aria-expanded="false" title="Change Language">
      <svg class="lang-globe-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="2" y1="12" x2="22" y2="12"></line>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
      </svg>
      <span class="lang-current-label" id="currentLangLabel">English</span>
      <svg class="lang-caret-icon" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="m6 9 6 6 6-6"/>
      </svg>
    </button>

    <!-- Multi-Language Dropdown -->
    <div class="lang-dropdown-menu notranslate" id="langDropdownMenu" style="display:none;">
      <!-- Section 1: Indian Regional Languages -->
      <div class="lang-section-title">
        <span>🇮🇳 Indian Languages</span>
      </div>
      <div class="lang-dropdown-grid">
        <button type="button" class="lang-opt notranslate" data-lang="en" onclick="setSiteLanguage('en')">
          <span class="lang-native">English</span>
          <span class="lang-sub">English</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="hi" onclick="setSiteLanguage('hi')">
          <span class="lang-native">हिन्दी</span>
          <span class="lang-sub">Hindi</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="gu" onclick="setSiteLanguage('gu')">
          <span class="lang-native">ગુજરાતી</span>
          <span class="lang-sub">Gujarati</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="mr" onclick="setSiteLanguage('mr')">
          <span class="lang-native">मराठी</span>
          <span class="lang-sub">Marathi</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="pa" onclick="setSiteLanguage('pa')">
          <span class="lang-native">ਪੰਜਾਬੀ</span>
          <span class="lang-sub">Punjabi</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="bn" onclick="setSiteLanguage('bn')">
          <span class="lang-native">বাংলা</span>
          <span class="lang-sub">Bengali</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="ta" onclick="setSiteLanguage('ta')">
          <span class="lang-native">தமிழ்</span>
          <span class="lang-sub">Tamil</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="te" onclick="setSiteLanguage('te')">
          <span class="lang-native">తెలుగు</span>
          <span class="lang-sub">Telugu</span>
        </button>
      </div>

      <!-- Section 2: Popular International Languages -->
      <div class="lang-section-title" style="margin-top: 10px;">
        <span>🌍 International</span>
      </div>
      <div class="lang-dropdown-grid">
        <button type="button" class="lang-opt notranslate" data-lang="es" onclick="setSiteLanguage('es')">
          <span class="lang-native">Español</span>
          <span class="lang-sub">Spanish</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="fr" onclick="setSiteLanguage('fr')">
          <span class="lang-native">Français</span>
          <span class="lang-sub">French</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="de" onclick="setSiteLanguage('de')">
          <span class="lang-native">Deutsch</span>
          <span class="lang-sub">German</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="ar" onclick="setSiteLanguage('ar')">
          <span class="lang-native">العربية</span>
          <span class="lang-sub">Arabic</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="ja" onclick="setSiteLanguage('ja')">
          <span class="lang-native">日本語</span>
          <span class="lang-sub">Japanese</span>
        </button>
        <button type="button" class="lang-opt notranslate" data-lang="it" onclick="setSiteLanguage('it')">
          <span class="lang-native">Italiano</span>
          <span class="lang-sub">Italian</span>
        </button>
      </div>
    </div>
  </div>


  <!-- Chef Subscriptions Notification Bell -->
  <div class="nav-bell-wrap" id="navBellWrap" style="display:none;">
    <button
      type="button"
      class="icon-btn nav-action-icon nav-bell-btn"
      id="navBellBtn"
      aria-label="Chef Notifications"
      aria-expanded="false"
      onclick="if(window.toggleNavBellDropdown) window.toggleNavBellDropdown(event)"
    >
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
      <span class="count-dot nav-bell-dot" id="navBellCount" style="display:none;">0</span>
    </button>
    <div class="nav-bell-dropdown" id="navBellDropdown" aria-hidden="true"></div>
  </div>

  <!-- WhatsApp-Style Live Chat Icon -->
  <a href="#/chat"
     class="icon-btn nav-action-icon nav-chat-btn"
     id="navChatBtn"
     aria-label="Chef & Community Chat"
     onclick="if(window.handleNavChatClick) return window.handleNavChatClick(event)"
     title="Community Chat">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
    </svg>
    <span class="count-dot nav-chat-dot" id="navChatCount" style="display:none;">0</span>
  </a>

  <!-- Favourite -->
  <a href="#/favorites"
     class="icon-btn nav-action-icon"
     aria-label="Favourites">

    <svg viewBox="0 0 24 24" fill="none">
      <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.9-8.5a5.5 5.5 0 0 0-.1-7.8Z"></path>
    </svg>

    <span class="count-dot" id="favCount">1</span>
  </a>

  <!-- Profile -->
  <a href="#/profile"
     class="icon-btn nav-action-icon profile-icon"
     aria-label="Profile">

    <svg viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="4"></circle>
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0"></path>
    </svg>
  </a>

  <!-- Logout Button (Top Bar Right Side of Profile) -->
  <button type="button"
          class="icon-btn nav-action-icon nav-logout-btn notranslate"
          id="navLogoutBtn"
          style="display: none;"
          onclick="logoutUser()"
          aria-label="Logout"
          title="Logout">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
      <polyline points="16 17 21 12 16 7"></polyline>
      <line x1="21" y1="12" x2="9" y2="12"></line>
    </svg>
  </button>

</div>
  </div>
</header>
<div id="app"></div>

<!-- ============ FOOTER ============ -->
<footer>
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a href="#/home" class="logo notranslate" style="color:#fff;">🌿 Rasoi<span>Craft</span></a>
        <p>An original, hand-crafted recipe destination for people who cook with heart — real Indian food, editorial photography, zero clutter.</p>
        <div class="social-row">
          <a href="#" title="X" aria-label="X"><svg viewBox="0 0 24 24"><path d="M4 4l16 16M20 4L4 20"/></svg></a><a href="#" title="Instagram" aria-label="Instagram"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.2"/><circle cx="17" cy="7" r=".8"/></svg></a><a href="#" title="Music" aria-label="Music"><svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg></a><a href="#" title="YouTube" aria-label="YouTube"><svg viewBox="0 0 24 24"><path d="M4 8s.3-2 2.4-2h11.2C19.7 6 20 8 20 8v8s-.3 2-2.4 2H6.4C4.3 18 4 16 4 16V8z"/><path d="M10 9.5l5 2.5-5 2.5z"/></svg></a>
        </div>
      </div>
      <div>
        <h5>Quick Links</h5>
        <ul>
          <li><a href="#/about">About Us</a></li>
          <li><a href="#/contact">Contact</a></li>
          <li><a href="#/subscriptions">Chef Subscriptions</a></li>
          <li><a href="#/earnings">Creator Earnings</a></li>
          <li><a href="#/favorites">Favourites</a></li>
          <li><a href="#/tools">Kitchen Tools</a></li>
        </ul>
      </div>
      <div>
        <h5>Categories</h5>
        <ul>
          <li><a href="#/category/roti">Roti</a></li>
          <li><a href="#/category/curries">Curries</a></li>
          <li><a href="#/category/sweets">Sweets</a></li>
          <li><a href="#/category/biryani">Biryani</a></li>
          <li><a href="#/category/street-food">Street Food</a></li>
        </ul>
      </div>
      <div>
        <h5>Stay in the Loop</h5>
        <p style="margin-top:0;">Get one delicious recipe in your inbox every Sunday.</p>
        <div class="newsletter">
          <input type="email" placeholder="Your email address">
          <button onclick="showToast('Thanks! You are subscribed (demo only).')">Join</button>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 RasoiCraft. All rights reserved.</span>
      <span>Made with ♥ for home cooks everywhere.</span>
    </div>
  </div>
</footer>

<div id="toast"></div>

<!-- Floating Add & My Recipes Action Buttons -->
<a href="#/my-recipes" id="floatingMyRecipes" class="floating-my-recipes" aria-label="My Recipes" title="My Recipes">
  <span class="floating-my-recipes-icon">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
      <path d="M8 7h8"></path>
      <path d="M8 11h6"></path>
    </svg>
  </span>
  <small>My Recipes</small>
</a>

<a href="#/add-recipe" id="floatingAddRecipe" class="floating-add-recipe" aria-label="Add Recipe" title="Add Recipe">
  <span>+</span><small>Add Recipe</small>
</a>
`;

function loadScript(src, marker) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-recipe-script="${marker}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") resolve();
      else existing.addEventListener("load", resolve, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.dataset.recipeScript = marker;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    }, { once: true });
    script.addEventListener("error", () => reject(new Error(`Unable to load ${src}`)), { once: true });
    document.body.appendChild(script);
  });
}

export default function LegacyRecipeApp() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.applyTheme = function(theme) {
        var isDark = theme === 'dark';
        document.documentElement.setAttribute('data-theme', theme);
        document.body.setAttribute('data-theme', theme);
        if (isDark) {
          document.documentElement.classList.add('dark-theme');
          document.documentElement.classList.remove('light-theme');
          document.body.classList.add('dark-theme');
          document.body.classList.remove('light-theme');
        } else {
          document.documentElement.classList.remove('dark-theme');
          document.documentElement.classList.add('light-theme');
          document.body.classList.remove('dark-theme');
          document.body.classList.add('light-theme');
        }
        try {
          localStorage.setItem('rc_theme', theme);
          localStorage.setItem('ss_theme', theme);
        } catch(e) {}
        var logo = document.getElementById('rcBrandLogoImg');
        if (logo) {
          logo.src = isDark
            ? (logo.getAttribute('data-dark-src') || '/images/logo-dark.png')
            : (logo.getAttribute('data-light-src') || '/assets/rasoicraft-login-logo.png');
        }
        if (typeof window.syncFableDashboardFrames === 'function') {
          window.syncFableDashboardFrames(theme);
        } else {
          var frames = document.querySelectorAll('.fable-dashboard-frame');
          frames.forEach(function(frame) {
            try {
              if (frame.contentWindow) {
                frame.contentWindow.postMessage({ type: 'THEME_CHANGE', theme: theme }, '*');
                if (typeof frame.contentWindow.syncDashboardTheme === 'function') {
                  frame.contentWindow.syncDashboardTheme(theme);
                }
              }
              var doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
              if (doc && doc.documentElement) {
                doc.documentElement.setAttribute('data-theme', theme);
                doc.documentElement.classList.toggle('dark-theme', isDark);
                doc.documentElement.classList.toggle('light-theme', !isDark);
                if (doc.body) {
                  doc.body.setAttribute('data-theme', theme);
                  doc.body.classList.toggle('dark-theme', isDark);
                  doc.body.classList.toggle('light-theme', !isDark);
                  doc.body.style.setProperty(
                    'background-image',
                    isDark ? 'url("assets/dashboard_background_black.png")' : 'url("assets/dashboard-background.png")',
                    'important'
                  );
                  doc.body.style.setProperty('background-color', isDark ? '#0c0a08' : '#fff9f3', 'important');
                }
              }
            } catch (err) {}
          });
        }
      };

      window.initTheme = function() {
        var theme = 'light';
        try {
          var saved = localStorage.getItem('rc_theme') || localStorage.getItem('ss_theme');
          if (saved === 'dark' || saved === 'light') {
            theme = saved;
          } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            theme = 'dark';
          }
        } catch(e) {}
        window.applyTheme(theme);
      };

      window.toggleTheme = function() {
        var current = document.documentElement.getAttribute('data-theme') || 'light';
        var next = current === 'dark' ? 'light' : 'dark';
        window.applyTheme(next);
      };

      window.initTheme();
    }
    const route = (window.location.hash || "#/home")
      .replace("#/", "")
      .split(/[/?]/)[0];

    document.body.classList.toggle(
      "fable-dashboard-route",
      route === "" || route === "home" || route === "dashboard"
    );
  }, []);

  useEffect(() => {
    if (window.__rasoiCraftNextLoaded) {
      if (typeof window.initApp === "function") {
        window.initApp();
      }
      return;
    }
    window.__rasoiCraftNextLoaded = true;

    loadScript("/js/rc-vector-icons.js?v=20261120_v346", "rc-icons")
      .then(() => loadScript("/js/api.js?v=20261120_v346", "api"))
      .then(() => loadScript("/js/passes-ui.js?v=20261120_v346", "passes-ui"))
      .then(() => loadScript("/js/chat.js?v=20261120_v346", "chat"))
      .then(() => loadScript("/js/script.js?v=20261120_v346", "app"))
      .catch((error) => {
        window.__rasoiCraftNextLoaded = false;
        console.error(error);
      });
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: legacyShell }} />;
}
