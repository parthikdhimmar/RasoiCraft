/* ==========================================================================
   WHATSAPP-STYLE LIVE CHAT SYSTEM - RASOICRAFT
   Real-Time messaging, media attachments, presence, and chat management.
   ========================================================================== */

(function () {
  'use strict';

  // Global Chat State
  window._chatState = {
    ownerUserId: null,
    activeConversationId: null,
    activeOtherUser: null,
    conversations: [],
    contacts: [],
    messages: [],
    pollTimer: null,
    badgeTimer: null,
    filter: 'all', // 'all', 'unread', or 'blocked'
    activeNavTab: 'chats', // 'chats' or 'status'
    searchQuery: '',
    selectedAttachment: null,
    lastMessageCount: 0,
    // Status / Story State
    statusFeed: [],
    myStatusData: { isChef: false, recipesCount: 0, activeCount: 0, statuses: [] },
    myChefRecipes: [],
    activeStoryViewer: null,
    newStatusFile: null
  };

  /* -------------------------------------------------------------------------
     Web Audio API Soft WhatsApp Notification Chime
     ------------------------------------------------------------------------- */
  window.playChatChime = function () {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08); // E6

      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.22);
    } catch (e) {
      // AudioContext autoplay restriction handled silently
    }
  };

  /* -------------------------------------------------------------------------
     Top Bar Chat Icon Click & Badge Management
     ------------------------------------------------------------------------- */
  window.handleNavChatClick = function (event) {
    if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
      if (event) {
        if (typeof event.preventDefault === 'function') event.preventDefault();
        if (typeof event.stopPropagation === 'function') event.stopPropagation();
      }
      if (typeof showToast === 'function') {
        showToast('Please log in to chat with chefs and food lovers.', 'info');
      }
      sessionStorage.setItem('ss_login_next', 'chat');
      window.location.hash = '#/login';
      return false;
    }
    return true;
  };

  window.refreshNavChatBadge = async function () {
    const badge = document.getElementById('navChatCount');
    if (!badge) return;

    if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
      badge.style.display = 'none';
      return;
    }

    try {
      if (window.RecipeApi && typeof window.RecipeApi.chatHeartbeat === 'function') {
        const res = await window.RecipeApi.chatHeartbeat();
        const count = Number(res?.unreadCount || 0);
        if (count > 0) {
          badge.textContent = count > 99 ? '99+' : String(count);
          badge.style.display = 'inline-flex';
        } else {
          badge.style.display = 'none';
        }
      }
    } catch (e) {}
  };

  // Start periodic badge polling (every 6s)
  if (typeof window !== 'undefined' && !window._chatBadgeIntervalStarted) {
    window._chatBadgeIntervalStarted = true;
    setInterval(() => {
      window.refreshNavChatBadge();
    }, 6000);
    window.addEventListener('focus', () => window.refreshNavChatBadge());
  }

  /* -------------------------------------------------------------------------
     Helpers: Date Formatting, Initials, Escaping
     ------------------------------------------------------------------------- */
  function esc(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    if (!s) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitial(name) {
    const clean = String(name || 'U').replace(/^Chef\s+/i, '').trim();
    return clean ? clean.charAt(0).toUpperCase() : 'U';
  }

  function getAvatarColor(id) {
    const colors = ['#ea580c', '#16a34a', '#0284c7', '#7c3aed', '#db2777', '#ca8a04', '#0d9488'];
    const idx = Math.abs(Number(id || 1)) % colors.length;
    return colors[idx];
  }

  function parseChatDate(iso) {
    if (!iso) return null;
    if (iso instanceof Date) return isNaN(iso.getTime()) ? null : iso;
    let s = String(iso).trim();
    if (!s) return null;
    s = s.replace(' ', 'T');
    // If the server string doesn't end with Z and doesn't specify timezone offset (+HH:MM or -HH:MM),
    // append 'Z' so JavaScript correctly parses it as UTC time rather than local time.
    if (!s.endsWith('Z') && !/[+-]\d{2}(:?\d{2})?$/.test(s)) {
      s += 'Z';
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  window.parseChatDate = parseChatDate;

  function formatTime(iso) {
    const d = parseChatDate(iso);
    if (!d) return '';
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  }

  function formatChatDate(iso) {
    const d = parseChatDate(iso);
    if (!d) return 'Today';

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((today - target) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) {
      return d.toLocaleDateString('en-US', { weekday: 'long' });
    }
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatConversationTime(iso) {
    const d = parseChatDate(iso);
    if (!d) return '';

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((today - target) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    }
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) {
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    }
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  /* -------------------------------------------------------------------------
     Main Page Entry Point: pageChat(conversationId)
     ------------------------------------------------------------------------- */
  window.pageChat = function (paramConvId) {
    if (typeof isLoggedIn === 'function' && !isLoggedIn()) {
      sessionStorage.setItem('ss_login_next', paramConvId ? `chat/${paramConvId}` : 'chat');
      if (typeof showToast === 'function') {
        showToast('Please log in to chat with chefs and food lovers.', 'info');
      }
      location.hash = '#/login';
      return '';
    }

    ensureChatStateForCurrentUser();

    const initialId = paramConvId ? parseInt(paramConvId, 10) : null;
    if (initialId && !isNaN(initialId)) {
      window._chatState.activeConversationId = initialId;
    }

    setTimeout(() => {
      window.initChatApp();
    }, 50);

    return `
      <div class="whatsapp-chat-wrapper" id="whatsappChatRoot">
        <div class="chat-container">
          <!-- 1. LEFT SIDEBAR: CONVERSATIONS LIST -->
          <aside class="chat-sidebar" id="chatSidebar">
            <!-- Sidebar Header -->
            <div class="chat-sidebar-header">
              <div class="chat-my-profile">
                <img src="${esc(getMyAvatarUrl())}" class="chat-my-avatar" alt="Me" onerror="this.src='/images/chef-avatar.png';" />
                <div class="chat-my-info">
                  <span class="chat-my-name" title="${esc(getMyName())}">${esc(getMyName())}</span>
                  <span class="chat-my-status"><span class="chat-status-dot-inline"></span> Online</span>
                </div>
              </div>
              <div class="chat-sidebar-actions">
                <button type="button" class="chat-icon-btn" onclick="window.openNewChatModal()" title="New Chat (+)" aria-label="New Chat">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Main Navigation Tabs: Chats vs Status -->
            <div class="chat-main-nav-tabs">
              <button type="button" class="chat-nav-tab active" id="chatNavTabChats" onclick="window.switchChatNavTab('chats')">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>Chats</span>
              </button>
              <button type="button" class="chat-nav-tab" id="chatNavTabStatus" onclick="window.switchChatNavTab('status')">
                <div class="chat-status-tab-icon-wrap">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10"></path>
                  </svg>
                  <span class="chat-status-nav-dot" id="chatStatusNavDot" style="display:none;"></span>
                </div>
                <span>Status</span>
              </button>
            </div>

            <!-- Search & Filter Bar (Chats Tab) -->
            <div class="chat-search-bar" id="chatSearchBarWrap">
              <div class="chat-search-input-wrap">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="chat-search-icon">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input type="text" id="chatSearchInput" class="chat-search-input" placeholder="Search or start new chat" oninput="window.onChatSearch(this.value)" />
                <button type="button" id="chatClearSearchBtn" class="chat-clear-search-btn" style="display:none;" onclick="window.clearChatSearch()">✕</button>
              </div>
              <div class="chat-filter-tabs">
                <button type="button" class="chat-tab-btn active" id="chatTabAll" onclick="window.setChatFilter('all')">All</button>
                <button type="button" class="chat-tab-btn" id="chatTabUnread" onclick="window.setChatFilter('unread')">Unread</button>
                <button type="button" class="chat-tab-btn" id="chatTabBlocked" onclick="window.setChatFilter('blocked')" title="View Blocked Users">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:3px;vertical-align:-1px;">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
                  </svg>
                  <span>Blocked</span>
                  <span class="chat-tab-badge is-hidden" id="chatBlockedCountBadge" style="display:none;" hidden>0</span>
                </button>
              </div>
            </div>

            <!-- Conversations List Scrollable Container (Chats Tab) -->
            <div class="chat-conversations-list" id="chatConversationsList">
              <div class="chat-loading-placeholder">
                <div class="chat-spinner"></div>
                <span>Loading conversations...</span>
              </div>
            </div>

            <!-- Status Panel Scrollable Container (Status Tab) -->
            <div class="chat-status-panel" id="chatStatusPanel" style="display:none;">
              <!-- Rendered dynamically by window.renderStatusPanel() -->
            </div>

            <!-- Floating New Chat (+) Button -->
            <button type="button" class="chat-floating-new-btn" id="chatFloatingNewBtn" onclick="window.openNewChatModal()" title="Start New Chat" aria-label="Start New Chat">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                <line x1="12" y1="8" x2="12" y2="14"></line>
                <line x1="9" y1="11" x2="15" y2="11"></line>
              </svg>
            </button>
          </aside>

          <!-- 2. RIGHT MAIN PANEL: ACTIVE CONVERSATION ROOM -->
          <main class="chat-main" id="chatMainRoom">
            <!-- Rendered by window.renderActiveChatRoom() -->
          </main>
        </div>

        <!-- 3. NEW CHAT CONTACT PICKER MODAL -->
        <div class="chat-modal-overlay" id="newChatModal" style="display:none;" onclick="if(event.target===this) window.closeNewChatModal()">
          <div class="chat-modal-card">
            <div class="chat-modal-header">
              <div class="chat-modal-title-wrap">
                <span class="chat-modal-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                  </svg>
                </span>
                <h3>Start New Chat</h3>
              </div>
              <button type="button" class="chat-modal-close" onclick="window.closeNewChatModal()">✕</button>
            </div>
            <div class="chat-modal-search">
              <div class="chat-search-input-wrap">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="chat-search-icon">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input type="text" id="contactSearchInput" class="chat-search-input" placeholder="Search subscribed chefs by name..." oninput="window.onContactSearch(this.value)" />
              </div>
            </div>
            <div class="chat-modal-contacts-list" id="contactsListContainer">
              <!-- Loaded dynamically -->
            </div>
          </div>
        </div>

        <!-- 4. MEDIA LIGHTBOX PREVIEW MODAL -->
        <div class="chat-lightbox-overlay" id="chatLightbox" style="display:none;" onclick="if(event.target===this) window.closeChatLightbox()">
          <div class="chat-lightbox-content">
            <button type="button" class="chat-lightbox-close" onclick="window.closeChatLightbox()">✕</button>
            <div id="chatLightboxMedia"></div>
          </div>
        </div>

        <!-- 5. SIDEBAR 3-DOTS CONTEXT MENU POPOVER -->
        <div class="chat-sidebar-popover" id="chatSidebarPopover" style="display:none;">
          <button type="button" class="chat-menu-item" onclick="window.handleSidebarMenuPin()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;" aria-hidden="true">
              <path d="M16.95 2.46a1.5 1.5 0 0 0-2.12 0l-1.06 1.06a1.5 1.5 0 0 0-.29 1.66l-4.2 4.2a4.5 4.5 0 0 0-4.96.95 1.25 1.25 0 0 0 0 1.77l3.18 3.18-5.13 5.13a.85.85 0 0 0 1.2 1.2l5.13-5.13 3.18 3.18a1.25 1.25 0 0 0 1.77 0 4.5 4.5 0 0 0 .95-4.96l4.2-4.2a1.5 1.5 0 0 0 1.66-.29l1.06-1.06a1.5 1.5 0 0 0 0-2.12l-4.57-4.57z"/>
            </svg>
            <span id="sidebarPopPinText">Pin to Top</span>
          </button>
          <button type="button" class="chat-menu-item" onclick="window.handleSidebarMenuMute()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true">
              <path d="M10.268 21a2 2 0 0 0 3.464 0"/>
              <path d="M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742"/>
              <path d="M9.6 4.4A6 6 0 0 1 18 8c0 2.02.31 3.55.86 4.7"/>
              <path d="M12 2v1"/>
              <path d="m2 2 20 20"/>
            </svg>
            <span id="sidebarPopMuteText">Mute Notifications</span>
          </button>
          <div class="chat-menu-divider"></div>
          <button type="button" class="chat-menu-item danger" onclick="window.handleSidebarMenuDelete()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
            <span>Delete Conversation</span>
          </button>
        </div>

        <!-- 6. THEMED CONFIRMATION ALERT DIALOG (BLACK & WHITE THEMES) -->
        <div class="chat-dialog-overlay" id="chatConfirmDialogOverlay" style="display:none;" onclick="if(event.target===this) window.closeChatConfirmDialog()">
          <div class="chat-dialog-card" role="dialog" aria-modal="true">
            <div class="chat-dialog-icon-wrap" id="chatDialogIconWrap">
              <div class="chat-dialog-icon danger">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              </div>
            </div>
            <h3 class="chat-dialog-title" id="chatDialogTitle">Confirm Action</h3>
            <p class="chat-dialog-desc" id="chatDialogDesc">Are you sure you want to proceed?</p>
            <div class="chat-dialog-actions">
              <button type="button" class="chat-dialog-cancel-btn" onclick="window.closeChatConfirmDialog()">Cancel</button>
              <button type="button" class="chat-dialog-confirm-btn danger" id="chatDialogConfirmBtn">Confirm</button>
            </div>
          </div>
        </div>

        <!-- 7. FULLSCREEN STORY / STATUS VIEWER OVERLAY (SCREENSHOT 3 & 4) -->
        <div class="chat-story-viewer-overlay" id="chatStoryViewerOverlay" style="display:none;" onclick="if(event.target===this) window.closeStoryViewer()">
          <div class="chat-story-container" id="chatStoryContainer">
            <!-- Segmented Top Progress Bars -->
            <div class="chat-story-progress-bar-row" id="chatStoryProgressBarRow"></div>

            <!-- Story Header -->
            <div class="chat-story-header" id="chatStoryHeader"></div>

            <!-- Media Viewport -->
            <div class="chat-story-media-viewport" id="chatStoryMediaViewport"
                 onmousedown="window.pauseStoryViewer()" onmouseup="window.resumeStoryViewer()"
                 ontouchstart="window.pauseStoryViewer()" ontouchend="window.resumeStoryViewer()">
              <div class="chat-story-tap-zone left" onclick="window.advanceStoryViewer(-1)" title="Previous"></div>
              <div class="chat-story-tap-zone right" onclick="window.advanceStoryViewer(1)" title="Next"></div>
              <div id="chatStoryMediaSlot" style="width:100%;height:100%;"></div>
            </div>

            <!-- Frosted Glass Caption Pill -->
            <div class="chat-story-caption-wrap" id="chatStoryCaptionWrap" style="display:none;">
              <div class="chat-story-caption-pill" id="chatStoryCaptionPill"></div>
            </div>

            <!-- Bottom Interaction Bar -->
            <div class="chat-story-bottom-bar" id="chatStoryBottomBar"></div>

            <!-- "Viewed by" Slide-up Drawer for Story Owner -->
            <div class="chat-story-viewers-drawer" id="chatStoryViewersDrawer">
              <div class="chat-story-viewers-header">
                <h4 class="chat-story-viewers-title" id="chatStoryViewersTitle">Viewed by</h4>
                <button type="button" class="chat-story-viewers-close" onclick="window.toggleStoryViewersDrawer()">✕</button>
              </div>
              <div class="chat-story-viewers-list" id="chatStoryViewersList"></div>
            </div>
          </div>
        </div>

        <!-- 8. CHEF "+ ADD KITCHEN STORY" MODAL -->
        <div class="chat-modal-overlay" id="addStatusModal" style="display:none;" onclick="if(event.target===this) window.closeAddStatusModal()">
          <div class="chat-modal-card chat-add-status-modal-card">
            <div class="chat-modal-header">
              <div class="chat-modal-title-wrap">
                <span class="chat-modal-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10"></path>
                  </svg>
                </span>
                <h3>Share Kitchen Story (24h)</h3>
              </div>
              <button type="button" class="chat-modal-close" onclick="window.closeAddStatusModal()">✕</button>
            </div>

            <div style="padding:16px 20px;">
              <!-- Dropzone -->
              <div class="chat-status-dropzone" id="statusDropzone" onclick="document.getElementById('statusFileInput').click()">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px;">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <h4 style="margin:0 0 4px 0;font-size:14.5px;font-weight:750;">Attach Photo or Short Video</h4>
                <p style="margin:0;font-size:12px;color:#a8a29e;">JPG, PNG, WEBP images or MP4, MOV videos up to 25 MB</p>
              </div>
              <input type="file" id="statusFileInput" accept="image/*,video/*" style="display:none;" onchange="window.handleStatusFileSelected(event)" />

              <!-- Media Preview (hidden until selected) -->
              <div class="chat-status-preview-wrap" id="statusPreviewWrap" style="display:none;">
                <div id="statusPreviewMedia"></div>
                <button type="button" class="chat-status-preview-remove" onclick="window.clearSelectedStatusFile()" title="Remove file">✕</button>
              </div>

              <!-- Caption -->
              <label style="display:block;font-size:12px;font-weight:750;color:#a8a29e;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;">Caption</label>
              <textarea id="statusCaptionInput" class="chat-status-caption-input" rows="3" placeholder="What's cooking today? Share highlights or secret tips..." maxlength="300"></textarea>

              <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
                <button type="button" class="chat-dialog-cancel-btn" onclick="window.closeAddStatusModal()">Cancel</button>
                <button type="button" class="chat-dialog-confirm-btn" id="statusPublishBtn" style="background:#ea580c;color:#fff;" onclick="window.publishNewChefStatus()">Publish Story (24h)</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  function getMyAvatarUrl() {
    const u = (typeof currentUser === 'function' ? currentUser() : null) || {};
    return u.profileImageUrl || u.avatar || '/images/chef-avatar.png';
  }

  function getMyName() {
    const u = (typeof currentUser === 'function' ? currentUser() : null) || {};
    return u.name || 'My Kitchen';
  }

  function getMyUserId() {
    if (window.RecipeApi && typeof window.RecipeApi.getCurrentUserId === 'function') {
      return Number(window.RecipeApi.getCurrentUserId());
    }
    const u = (typeof currentUser === 'function' ? currentUser() : null) || {};
    return Number(u.id || u.userId || 0);
  }

  function updateBlockedCountBadge(count) {
    const blockedBadge = document.getElementById('chatBlockedCountBadge');
    if (!blockedBadge) return;
    const safeCount = Math.max(0, Number(count) || 0);
    blockedBadge.textContent = String(safeCount);
    if (safeCount > 0) {
      blockedBadge.hidden = false;
      blockedBadge.classList.remove('is-hidden');
      blockedBadge.style.setProperty('display', 'inline-flex', 'important');
    } else {
      blockedBadge.hidden = true;
      blockedBadge.classList.add('is-hidden');
      blockedBadge.style.setProperty('display', 'none', 'important');
    }
  }

  function ensureChatStateForCurrentUser() {
    const uid = getMyUserId();
    if (window._chatState.ownerUserId !== uid) {
      if (typeof window.stopChatPolling === 'function') window.stopChatPolling();
      const s = window._chatState;
      s.ownerUserId = uid;
      s.activeConversationId = null;
      s.activeOtherUser = null;
      s.conversations = [];
      s.contacts = [];
      s.messages = [];
      s.filter = 'all';
      s.activeNavTab = 'chats';
      s.searchQuery = '';
      s.selectedAttachment = null;
      s.lastMessageCount = 0;
      s.lastMsgReadMap = {};
      s.statusFeed = [];
      s.myStatusData = { isChef: false, recipesCount: 0, activeCount: 0, statuses: [] };
      s.myChefRecipes = [];
      s.activeStoryViewer = null;
      s.newStatusFile = null;
      updateBlockedCountBadge(0);
      return true;
    }
    return false;
  }

  /* -------------------------------------------------------------------------
     Themed Confirmation Alert Dialog (Replaces native browser confirm/alert)
     ------------------------------------------------------------------------- */
  window._chatConfirmCallback = null;

  window.showChatConfirmDialog = function ({
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    type = 'danger', // 'danger' | 'warning' | 'primary'
    onConfirm
  }) {
    window._chatConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    const overlay = document.getElementById('chatConfirmDialogOverlay');
    if (!overlay) return;

    const titleEl = document.getElementById('chatDialogTitle');
    const descEl = document.getElementById('chatDialogDesc');
    const confirmBtn = document.getElementById('chatDialogConfirmBtn');
    const iconWrap = document.getElementById('chatDialogIconWrap');

    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = message;

    if (confirmBtn) {
      confirmBtn.textContent = confirmText;
      confirmBtn.className = `chat-dialog-confirm-btn ${type}`;
      confirmBtn.onclick = async () => {
        const cb = window._chatConfirmCallback;
        window.closeChatConfirmDialog();
        if (cb) await cb();
      };
    }

    if (iconWrap) {
      if (type === 'danger') {
        iconWrap.innerHTML = `
          <div class="chat-dialog-icon danger">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="15" y1="9" x2="9" y2="15"></line>
              <line x1="9" y1="9" x2="15" y2="15"></line>
            </svg>
          </div>
        `;
      } else if (type === 'warning') {
        iconWrap.innerHTML = `
          <div class="chat-dialog-icon warning">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </div>
        `;
      } else {
        iconWrap.innerHTML = `
          <div class="chat-dialog-icon primary">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
        `;
      }
    }

    overlay.classList.add('open');
    overlay.style.display = 'flex';
  };

  window.closeChatConfirmDialog = function () {
    const overlay = document.getElementById('chatConfirmDialogOverlay');
    if (overlay) {
      overlay.classList.remove('open');
      overlay.style.display = 'none';
    }
    window._chatConfirmCallback = null;
  };

  /* -------------------------------------------------------------------------
     Chat Engine Initialization & Real-Time Sync
     ------------------------------------------------------------------------- */
  window.initChatApp = async function () {
    ensureChatStateForCurrentUser();
    await Promise.all([
      window.loadConversations(),
      window.loadChefStatuses(),
      window.loadChefRecipesForStatus()
    ]);

    // Check if URL has ?user=ID or #/chat/ID
    const hash = window.location.hash || '';
    if (hash.includes('?')) {
      const q = new URLSearchParams(hash.split('?')[1]);
      const targetUid = q.get('user');
      if (targetUid) {
        window.startChatWithUser(parseInt(targetUid, 10));
        return;
      }
    }

    // Auto-select conversation only if explicitly requested in URL
    if (window._chatState.activeConversationId) {
      window.selectConversation(window._chatState.activeConversationId);
    } else {
      window.renderChatWelcome();
    }

    // Start Real-Time polling timer
    window.startChatPolling();
  };

  window.startChatPolling = function () {
    if (window._chatState.pollTimer) clearInterval(window._chatState.pollTimer);
    let tick = 0;
    window._chatState.pollTimer = setInterval(async () => {
      tick++;
      // 1. If chat room is active, poll messages
      if (window._chatState.activeConversationId) {
        await window.pollActiveMessages();
      }
      // 2. Refresh conversations list
      await window.loadConversations(true);
      // 3. Refresh chef status feed every other tick
      if (tick % 2 === 0) {
        await window.loadChefStatuses(true);
      }
    }, 2500);
  };

  window.stopChatPolling = function () {
    if (window._chatState.pollTimer) {
      clearInterval(window._chatState.pollTimer);
      window._chatState.pollTimer = null;
    }
  };

  // Route departure cleanup
  window.addEventListener('hashchange', () => {
    if (!window.location.hash.startsWith('#/chat')) {
      window.stopChatPolling();
    }
  });

  /* -------------------------------------------------------------------------
     Load & Render Conversations
     ------------------------------------------------------------------------- */
  window.loadConversations = async function (isBackground = false) {
    if (!window.RecipeApi || typeof window.RecipeApi.getChatConversations !== 'function') return;

    ensureChatStateForCurrentUser();
    const requestUserId = getMyUserId();

    try {
      const convs = await window.RecipeApi.getChatConversations();
      if (getMyUserId() !== requestUserId) return;
      window._chatState.conversations = Array.isArray(convs) ? convs : [];
      window.renderConversationsList();

      // Update active other user info if already selected
      if (window._chatState.activeConversationId) {
        const current = window._chatState.conversations.find(c => Number(c.id) === Number(window._chatState.activeConversationId));
        if (current) {
          window._chatState.activeOtherUser = current;
          window.updateChatHeaderInfo(current);
        }
      }
    } catch (e) {
      if (!isBackground) {
        const mount = document.getElementById('chatConversationsList');
        if (mount) {
          mount.innerHTML = `
            <div class="chat-empty-conversations">
              <p>Unable to load chats. Please try again.</p>
              <button type="button" class="btn btn-secondary" onclick="window.loadConversations()">Retry</button>
            </div>
          `;
        }
      }
    }
  };

  window.renderConversationsList = function () {
    const mount = document.getElementById('chatConversationsList');
    if (!mount) return;

    // Update blocked count badge (only users blocked by the currently logged-in user)
    const blockedCount = window._chatState.conversations.filter(c => Boolean(c && c.isBlockedByMe)).length;
    updateBlockedCountBadge(blockedCount);

    let list = window._chatState.conversations.slice();

    // Filter by Tab
    if (window._chatState.filter === 'unread') {
      list = list.filter(c => c.unreadCount > 0);
    } else if (window._chatState.filter === 'blocked') {
      list = list.filter(c => c.isBlockedByMe);
    }

    // Filter by Search Query
    if (window._chatState.searchQuery.trim()) {
      const q = window._chatState.searchQuery.trim().toLowerCase();
      list = list.filter(c => (c.otherUserName || '').toLowerCase().includes(q) || (c.lastMessage || '').toLowerCase().includes(q));
    }

    if (list.length === 0) {
      let emptyTitle = 'No conversations yet';
      let emptyDesc = 'Connect with your favorite chefs, subscribers, and community food lovers.';
      if (window._chatState.filter === 'unread') {
        emptyTitle = 'No unread messages';
        emptyDesc = 'All caught up! Check the All tab to review your message history.';
      } else if (window._chatState.filter === 'blocked') {
        emptyTitle = 'No blocked users';
        emptyDesc = 'You have not blocked anyone. Keep culinary discussions respectful and polite.';
      }
      mount.innerHTML = `
        <div class="chat-empty-conversations">
          <div class="chat-empty-icon">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h4>${emptyTitle}</h4>
          <p>${emptyDesc}</p>
          ${window._chatState.filter !== 'blocked' ? '<button type="button" class="chat-start-btn" onclick="window.openNewChatModal()">+ Start a New Chat</button>' : ''}
        </div>
      `;
      return;
    }

    const myUid = getMyUserId();

    mount.innerHTML = list.map(c => {
      const isActive = Number(c.id) === Number(window._chatState.activeConversationId);
      const initial = getInitial(c.otherUserName);
      const avatarColor = getAvatarColor(c.otherUserId);
      const isMeLastSender = c.lastMessageSenderId === myUid;
      const readCache = (window._chatState.lastMsgReadMap && window._chatState.lastMsgReadMap[c.id]) || null;
      let isLastMsgRead = false;
      if (isMeLastSender) {
        if (typeof c.lastMessageIsRead === 'boolean') {
          isLastMsgRead = c.lastMessageIsRead;
        } else if (readCache && (!c.lastMessageAt || !readCache.at || String(readCache.at) === String(c.lastMessageAt))) {
          isLastMsgRead = Boolean(readCache.isRead);
        }
        if (isActive && Array.isArray(window._chatState.messages) && window._chatState.messages.length > 0) {
          const lastMsg = window._chatState.messages[window._chatState.messages.length - 1];
          if (lastMsg && lastMsg.isMe) {
            isLastMsgRead = Boolean(lastMsg.isRead);
          }
        }
      }
      const isOnline = Boolean(c.isOnline);
      const timeStr = formatConversationTime(c.lastMessageAt);
      const chefStory = (window._chatState.statusFeed || []).find(f => Number(f.chefId) === Number(c.otherUserId));

      // Clean last message snippet for story reply tags: [[STORY_REPLY...]]
      let displaySnippet = c.lastMessage || 'Say hello';
      const storySnippetMatch = displaySnippet.match(/^\[\[STORY_REPLY\|([^|]*)\|([^|]*)\|[^\]]*\]\]([\s\S]*)$/);
      if (storySnippetMatch) {
        const replyText = storySnippetMatch[3] ? storySnippetMatch[3].trim() : '';
        displaySnippet = `📷 Story: ${replyText || storySnippetMatch[2] || 'Reply'}`;
      }

      return `
        <div class="chat-conv-item ${isActive ? 'active' : ''} ${c.isPinned ? 'is-pinned' : ''} ${c.isBlockedByMe ? 'is-blocked' : ''}"
             id="convItem_${c.id}"
             onclick="window.selectConversation(${Number(c.id)})">

          <!-- Avatar with Online Dot & Saffron Story Ring -->
          <div class="chat-conv-avatar-wrap ${chefStory ? 'has-story ' + (chefStory.hasUnseen ? 'story-unseen' : 'story-viewed') : ''}"
               ${chefStory ? `onclick="event.stopPropagation(); window.openStoryViewerByChefId(${Number(c.otherUserId)});" title="View ${esc(c.otherUserName)}'s Story"` : ''}>
            ${c.otherUserAvatar
              ? `<img src="${esc(c.otherUserAvatar)}" alt="${esc(c.otherUserName)}" class="chat-conv-avatar" onerror="this.outerHTML='<div class=\\'chat-conv-initials\\' style=\\'background:${avatarColor};\\'>${esc(initial)}</div>';" />`
              : `<div class="chat-conv-initials" style="background:${avatarColor};">${esc(initial)}</div>`
            }
            <span class="chat-presence-dot ${isOnline ? 'online' : 'offline'}" title="${isOnline ? 'Online' : 'Offline'}"></span>
          </div>

          <!-- Main Info -->
          <div class="chat-conv-body">
            <div class="chat-conv-header-row">
              <span class="chat-conv-name" title="${esc(c.otherUserName)}">
                ${c.otherUserRole === 'Chef' ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-1px;margin-right:3px;"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path><line x1="6" y1="17" x2="18" y2="17"></line></svg>' : ''}${esc(c.otherUserName)}
              </span>
              <span class="chat-conv-time ${c.unreadCount > 0 ? 'unread' : ''}">${esc(timeStr)}</span>
            </div>

            <div class="chat-conv-snippet-row">
              <div class="chat-conv-snippet">
                ${c.isBlockedByMe ? `
                  <span class="chat-blocked-indicator-pill">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
                    </svg>
                    Blocked
                  </span>
                ` : isMeLastSender ? `
                  <span class="chat-tick-icon ${isLastMsgRead ? 'read' : 'delivered'}" title="${isLastMsgRead ? 'Seen' : 'Delivered'}">
                    <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                      <path d="M11.05.75l-4.9 6.2-2.35-2.2a.75.75 0 0 0-1.02 1.1l2.9 2.72c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="currentColor"/>
                      <path d="M14.55.75l-4.9 6.2-.7-.66a.75.75 0 0 0-1.02 1.1l1.25 1.17c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="currentColor"/>
                    </svg>
                  </span>
                  <span class="chat-snippet-text">${esc(displaySnippet)}</span>
                ` : `
                  <span class="chat-snippet-text">${esc(displaySnippet)}</span>
                `}
              </div>

              <!-- Indicators: Pin, Mute, Unread Badge, Unblock button -->
              <div class="chat-conv-badges">
                ${c.isBlockedByMe ? `
                  <button type="button" class="chat-unblock-pill-btn-sm" onclick="event.stopPropagation(); window.confirmUnblockUser(${c.otherUserId}, '${esc(c.otherUserName)}')" title="Unblock user">
                    Unblock
                  </button>
                ` : ''}
                ${c.isMuted ? `
                  <span class="chat-badge-icon" title="Muted">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M10.268 21a2 2 0 0 0 3.464 0"/>
                      <path d="M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742"/>
                      <path d="M9.6 4.4A6 6 0 0 1 18 8c0 2.02.31 3.55.86 4.7"/>
                      <path d="M12 2v1"/>
                      <path d="m2 2 20 20"/>
                    </svg>
                  </span>
                ` : ''}
                ${c.isPinned ? `
                  <span class="chat-badge-icon" title="Pinned to top">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M16.95 2.46a1.5 1.5 0 0 0-2.12 0l-1.06 1.06a1.5 1.5 0 0 0-.29 1.66l-4.2 4.2a4.5 4.5 0 0 0-4.96.95 1.25 1.25 0 0 0 0 1.77l3.18 3.18-5.13 5.13a.85.85 0 0 0 1.2 1.2l5.13-5.13 3.18 3.18a1.25 1.25 0 0 0 1.77 0 4.5 4.5 0 0 0 .95-4.96l4.2-4.2a1.5 1.5 0 0 0 1.66-.29l1.06-1.06a1.5 1.5 0 0 0 0-2.12l-4.57-4.57z"/>
                    </svg>
                  </span>
                ` : ''}
                ${c.unreadCount > 0 ? `<span class="chat-unread-badge">${c.unreadCount > 99 ? '99+' : c.unreadCount}</span>` : ''}

                <!-- Row 3-Dots Action Button -->
                <button type="button" class="chat-item-menu-btn" onclick="window.openConversationMenu(event, ${c.id})" title="Chat options" aria-label="Chat options">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <circle cx="12" cy="5" r="1.5"></circle>
                    <circle cx="12" cy="12" r="1.5"></circle>
                    <circle cx="12" cy="19" r="1.5"></circle>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  };

  /* -------------------------------------------------------------------------
     Select Conversation & Open Room
     ------------------------------------------------------------------------- */
  window.selectConversation = async function (convId, fallbackMeta = null) {
    if (!convId) return;
    const targetId = Number(convId);
    window.cancelSelectedAttachment();
    window._chatState.activeConversationId = targetId;

    // Mobile slide class
    const root = document.getElementById('whatsappChatRoot');
    if (root) root.classList.add('mobile-chat-open');

    // Update active highlight in sidebar
    document.querySelectorAll('.chat-conv-item').forEach(el => el.classList.remove('active'));
    const targetItem = document.getElementById(`convItem_${targetId}`);
    if (targetItem) targetItem.classList.add('active');

    // 1. Find conversation meta in cached list
    let conv = window._chatState.conversations.find(c => Number(c.id) === targetId);

    // 2. If not in conversations, check fallbackMeta
    if (!conv && fallbackMeta) {
      conv = fallbackMeta;
    }

    // 3. If still not found, check contacts list
    if (!conv && Array.isArray(window._chatState.contacts)) {
      const contact = window._chatState.contacts.find(c => Number(c.id) === targetId || Number(c.userId) === targetId);
      if (contact) {
        conv = {
          id: targetId,
          otherUserId: contact.id,
          otherUserName: contact.name,
          otherUserAvatar: contact.profileImageUrl,
          otherUserRole: contact.isChef ? 'Chef' : 'Food Lover',
          isChef: Boolean(contact.isChef),
          isOnline: Boolean(contact.isOnline)
        };
      }
    }

    // 4. If still not found, reload conversations once in background
    if (!conv) {
      await window.loadConversations(true);
      conv = window._chatState.conversations.find(c => Number(c.id) === targetId);
    }

    // 5. Render Room Shell immediately
    window._chatState.activeOtherUser = conv || null;
    window.renderChatRoomShell(conv);
    if (conv) {
      window.updateChatHeaderInfo(conv);
    }

    // 6. Fetch verified fresh conversation metadata from backend
    if (window.RecipeApi && typeof window.RecipeApi.getChatConversation === 'function') {
      window.RecipeApi.getChatConversation(targetId).then(freshConv => {
        if (freshConv && freshConv.id && Number(window._chatState.activeConversationId) === targetId) {
          window._chatState.activeOtherUser = freshConv;
          const idx = window._chatState.conversations.findIndex(c => Number(c.id) === targetId);
          if (idx >= 0) {
            window._chatState.conversations[idx] = { ...window._chatState.conversations[idx], ...freshConv };
          } else {
            window._chatState.conversations.unshift(freshConv);
          }
          window.updateChatHeaderInfo(freshConv);
          window.renderConversationsList();
        }
      }).catch(() => {});
    }

    // 7. Fetch Messages
    await window.loadActiveMessages(targetId);

    // Refresh unread count in navbar
    window.refreshNavChatBadge();
  };

  /* -------------------------------------------------------------------------
     Dynamic Header Info Updater (Instantly updates Name, Profile Avatar, Role & Status)
     ------------------------------------------------------------------------- */
  window.updateChatHeaderInfo = function (conv) {
    if (!conv) return;
    const otherName = conv.otherUserName || 'Chef';
    const otherId = Number(conv.otherUserId || 0);
    const otherRole = conv.otherUserRole || (conv.isChef ? 'Chef' : 'Food Lover');
    const isChef = otherRole === 'Chef' || Boolean(conv.isChef);
    const isOnline = Boolean(conv.isOnline);
    const initial = getInitial(otherName);
    const avatarColor = getAvatarColor(otherId || 1);
    const avatarUrl = conv.otherUserAvatar || '';

    // 1. Update Header Name with Chef Hat badge if Chef
    const nameEl = document.getElementById('chatHeaderName');
    if (nameEl) {
      const chefBadge = isChef
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;margin-right:4px;"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path><line x1="6" y1="17" x2="18" y2="17"></line></svg>'
        : '';
      nameEl.innerHTML = `${chefBadge}${esc(otherName)}`;
    }

    // 2. Update Header Avatar & Click Handler
    const avatarWrap = document.getElementById('chatHeaderAvatarWrap');
    if (avatarWrap) {
      if (isChef && otherId > 0) {
        avatarWrap.setAttribute('onclick', `location.hash='#/chef/${otherId}'`);
        avatarWrap.style.cursor = 'pointer';
        avatarWrap.title = `View Chef ${otherName}'s Kitchen`;
      } else {
        avatarWrap.removeAttribute('onclick');
        avatarWrap.style.cursor = 'default';
        avatarWrap.title = otherName;
      }

      if (avatarUrl) {
        avatarWrap.innerHTML = `
          <img src="${esc(avatarUrl)}" alt="${esc(otherName)}" class="chat-room-header-avatar" id="chatHeaderAvatarImg" onerror="this.outerHTML='<div class=\\'chat-conv-initials\\' style=\\'background:${avatarColor};width:42px;height:42px;font-size:16px;\\'>${esc(initial)}</div>';" />
          <span class="chat-presence-dot ${isOnline ? 'online' : 'offline'}" id="chatHeaderDot"></span>
        `;
      } else {
        avatarWrap.innerHTML = `
          <div class="chat-conv-initials" style="background:${avatarColor};width:42px;height:42px;font-size:16px;">${esc(initial)}</div>
          <span class="chat-presence-dot ${isOnline ? 'online' : 'offline'}" id="chatHeaderDot"></span>
        `;
      }
    }

    // 3. Update Header Presence Dot & Text
    window.updateChatHeaderPresence(conv);

    // 4. Update "View Kitchen" profile link in header actions
    const kitchenLink = document.getElementById('chatHeaderKitchenLink');
    const actionsWrap = document.querySelector('.chat-room-header-actions');
    if (isChef && otherId > 0) {
      if (kitchenLink) {
        kitchenLink.href = `#/chef/${otherId}`;
        kitchenLink.style.display = 'inline-flex';
      } else if (actionsWrap) {
        const linkHtml = `<a href="#/chef/${otherId}" id="chatHeaderKitchenLink" class="chat-header-profile-link" title="Open Chef Channel"><span>View Kitchen</span> →</a>`;
        actionsWrap.insertAdjacentHTML('afterbegin', linkHtml);
      }
    } else if (kitchenLink) {
      kitchenLink.style.display = 'none';
    }
  };

  window.renderChatWelcome = function () {
    const main = document.getElementById('chatMainRoom');
    if (!main) return;

    const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body?.classList.contains('light-theme');
    const logoSrc = isLight ? '/assets/rasoicraft-login-logo.png' : '/images/logo-dark.png';

    main.innerHTML = `
      <div class="chat-welcome-shell">
        <div class="chat-welcome-content">
          <div class="chat-welcome-logo-wrap">
            <img id="chatWelcomeLogoImg"
                 src="${logoSrc}"
                 alt="RasoiCraft"
                 class="chat-welcome-logo-img" />
          </div>
          <h2 class="chat-welcome-title">RasoiCraft Web Chat</h2>
          <p class="chat-welcome-desc">
            Direct real-time culinary messaging. Chat with verified chefs, exchange family secrets, clarify recipe cooking steps, and share finished food pictures instantly.
          </p>
          <div class="chat-welcome-features">
            <div class="feature-chip">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
              <span>Instant Sync</span>
            </div>
            <div class="feature-chip">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
              <span>Photo Sharing</span>
            </div>
            <div class="feature-chip">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.89A4 4 0 0 1 14 9V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v3a4 4 0 0 1-2.11 3.56l-1.78.89A2 2 0 0 0 5 15.24V17z"></path></svg>
              <span>Pin &amp; Mute</span>
            </div>
          </div>
          <button type="button" class="chat-start-btn" onclick="window.openNewChatModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="margin-right:6px;vertical-align:-2px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            Start a Conversation
          </button>
          <div class="chat-welcome-encryption">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="margin-right:4px;vertical-align:-1px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            Private, verified, and authenticated kitchen community
          </div>
        </div>
      </div>
    `;
  };

  window.renderChatRoomShell = function (conv) {
    const main = document.getElementById('chatMainRoom');
    if (!main) return;

    const otherName = conv?.otherUserName || 'Chef';
    const otherId = Number(conv?.otherUserId || 0);
    const otherRole = conv?.otherUserRole || (conv?.isChef ? 'Chef' : 'Food Lover');
    const isChef = otherRole === 'Chef' || Boolean(conv?.isChef);
    const isOnline = Boolean(conv?.isOnline);
    const initial = getInitial(otherName);
    const avatarColor = getAvatarColor(otherId || 1);
    const isPinned = Boolean(conv?.isPinned);
    const isMuted = Boolean(conv?.isMuted);

    main.innerHTML = `
      <div class="chat-room-layout">
        <!-- 1. CHAT ROOM HEADER -->
        <header class="chat-room-header">
          <!-- Back button on mobile -->
          <button type="button" class="chat-back-btn" onclick="window.closeMobileChat()" title="Back to conversations">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>

          <!-- Avatar & Presence -->
          <div class="chat-room-header-avatar-wrap" id="chatHeaderAvatarWrap" ${isChef && otherId > 0 ? `onclick="location.hash='#/chef/${otherId}'" style="cursor:pointer;" title="View Chef ${esc(otherName)}'s Kitchen"` : `style="cursor:default;" title="${esc(otherName)}"`}>
            ${conv?.otherUserAvatar
              ? `<img src="${esc(conv.otherUserAvatar)}" alt="${esc(otherName)}" class="chat-room-header-avatar" id="chatHeaderAvatarImg" onerror="this.outerHTML='<div class=\\'chat-conv-initials\\' style=\\'background:${avatarColor};width:42px;height:42px;font-size:16px;\\'>${esc(initial)}</div>';" />`
              : `<div class="chat-conv-initials" style="background:${avatarColor};width:42px;height:42px;font-size:16px;">${esc(initial)}</div>`
            }
            <span class="chat-presence-dot ${isOnline ? 'online' : 'offline'}" id="chatHeaderDot"></span>
          </div>

          <div class="chat-room-header-info">
            <h3 class="chat-room-header-name" id="chatHeaderName">
              ${isChef ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;margin-right:4px;"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path><line x1="6" y1="17" x2="18" y2="17"></line></svg>' : ''}${esc(otherName)}
            </h3>
            <span class="chat-room-header-presence ${isOnline ? 'online' : ''}" id="chatHeaderPresenceText">
              ${isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <!-- Header Right Actions: 3-Dots Menu -->
          <div class="chat-room-header-actions">
            ${isChef && otherId > 0 ? `
              <a href="#/chef/${otherId}" id="chatHeaderKitchenLink" class="chat-header-profile-link" title="Open Chef Channel">
                <span>View Kitchen</span> →
              </a>
            ` : ''}

            <div class="chat-header-menu-wrap">
              <button type="button" class="chat-icon-btn" onclick="window.toggleChatRoomMenu(event)" title="Menu options" aria-label="Menu options">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                  <circle cx="12" cy="5" r="1.5"></circle>
                  <circle cx="12" cy="12" r="1.5"></circle>
                  <circle cx="12" cy="19" r="1.5"></circle>
                </svg>
              </button>

              <!-- Header 3-Dots Dropdown Menu -->
              <div class="chat-dropdown-menu" id="chatRoomDropdownMenu" hidden>
                <button type="button" class="chat-menu-item" onclick="window.toggleActivePin()">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;" aria-hidden="true">
                    <path d="M16.95 2.46a1.5 1.5 0 0 0-2.12 0l-1.06 1.06a1.5 1.5 0 0 0-.29 1.66l-4.2 4.2a4.5 4.5 0 0 0-4.96.95 1.25 1.25 0 0 0 0 1.77l3.18 3.18-5.13 5.13a.85.85 0 0 0 1.2 1.2l5.13-5.13 3.18 3.18a1.25 1.25 0 0 0 1.77 0 4.5 4.5 0 0 0 .95-4.96l4.2-4.2a1.5 1.5 0 0 0 1.66-.29l1.06-1.06a1.5 1.5 0 0 0 0-2.12l-4.57-4.57z"/>
                  </svg>
                  <span>${isPinned ? 'Unpin Chat' : 'Pin Chat to Top'}</span>
                </button>
                <button type="button" class="chat-menu-item" onclick="window.toggleActiveMute()">
                  ${isMuted ? `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                      <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                    </svg>
                    <span>Unmute Notifications</span>
                  ` : `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true">
                      <path d="M10.268 21a2 2 0 0 0 3.464 0"/>
                      <path d="M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742"/>
                      <path d="M9.6 4.4A6 6 0 0 1 18 8c0 2.02.31 3.55.86 4.7"/>
                      <path d="M12 2v1"/>
                      <path d="m2 2 20 20"/>
                    </svg>
                    <span>Mute Notifications</span>
                  `}
                </button>
                <div class="chat-menu-divider"></div>
                ${conv?.isBlockedByMe ? `
                  <button type="button" class="chat-menu-item" onclick="window.confirmUnblockUser(${conv.otherUserId}, '${esc(otherName)}')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="10"></circle>
                      <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <span>Unblock User</span>
                  </button>
                ` : `
                  <button type="button" class="chat-menu-item danger" onclick="window.confirmBlockUser(${conv?.otherUserId || 0}, '${esc(otherName)}')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
                    </svg>
                    <span>Block User</span>
                  </button>
                `}
                <button type="button" class="chat-menu-item danger" onclick="window.confirmClearChat()">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 20H7L3 16C2 15 2 13 3 12L13 2L22 11L20 20Z"></path>
                    <line x1="6" y1="13" x2="15" y2="4"></line>
                  </svg>
                  <span>Clear Messages</span>
                </button>
                <button type="button" class="chat-menu-item danger" onclick="window.confirmDeleteConversation()">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                  </svg>
                  <span>Delete Conversation</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        <!-- 2. SCROLLABLE MESSAGES CONTAINER -->
        <div class="chat-messages-container" id="chatMessagesContainer">
          <div class="chat-loading-placeholder">
            <div class="chat-spinner"></div>
            <span>Loading messages...</span>
          </div>
        </div>

        <!-- Attachment Preview Bar (hidden until file selected) -->
        <div class="chat-attachment-preview-bar" id="chatAttachmentPreviewBar" style="display:none;">
          <div class="attachment-preview-chip">
            <img id="attachmentPreviewThumb" src="" alt="preview" style="display:none;width:34px;height:34px;border-radius:6px;object-fit:cover;border:1px solid rgba(234,88,12,0.4);" />
            <span id="attachmentPreviewIcon" class="attachment-preview-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
              </svg>
            </span>
            <span id="attachmentPreviewName" class="attachment-name"></span>
            <button type="button" class="attachment-remove-btn" onclick="window.cancelSelectedAttachment()" title="Remove file">✕</button>
          </div>
        </div>

        <!-- 3. BOTTOM BAR (INPUT OR BLOCKED BANNER OR MESSAGE REQUEST BANNER) -->
        ${conv?.isPendingRequest ? `
          <div class="chat-request-banner" id="chatRequestBanner">
            <div class="chat-request-header">
              <div class="chat-request-badge">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
                <span>Message Request</span>
              </div>
              <h4 class="chat-request-title">Do you want to chat with ${esc(otherName)}?</h4>
              <p class="chat-request-subtitle">
                Accept this request to unlock messaging and allow ${esc(otherName)} to chat with you. Senders cannot see whether you have viewed their request until you accept.
              </p>
            </div>
            <div class="chat-request-actions">
              <button type="button" class="chat-request-btn accept" onclick="window.acceptChatRequest(${conv.id})">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>Accept &amp; Chat</span>
              </button>
              <button type="button" class="chat-request-btn decline" onclick="window.declineChatRequest(${conv.id})">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                <span>Decline</span>
              </button>
              <button type="button" class="chat-request-btn block" onclick="window.confirmBlockUser(${conv.otherUserId}, '${esc(otherName)}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
                <span>Block</span>
              </button>
            </div>
          </div>
        ` : conv?.isBlockedByMe ? `
          <div class="chat-blocked-banner">
            <div class="chat-blocked-info">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
              </svg>
              <span>You have blocked <strong>${esc(otherName)}</strong>. You cannot send or receive messages.</span>
            </div>
            <button type="button" class="chat-unblock-pill-btn" onclick="window.confirmUnblockUser(${conv.otherUserId}, '${esc(otherName)}')">
              Unblock
            </button>
          </div>
        ` : conv?.hasBlockedMe ? `
          <div class="chat-blocked-banner blocked-by-other">
            <div class="chat-blocked-info">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <span>You cannot reply to this conversation.</span>
            </div>
          </div>
        ` : `
          <div class="chat-input-bar" id="chatInputBar">
            <!-- Emoji Button -->
            <div class="chat-emoji-btn-wrap">
              <button type="button" class="chat-input-action-btn" onclick="window.toggleEmojiPicker(event)" title="Insert emoji" aria-label="Insert emoji">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M8 14s1.5 2 4 2 4-2 4-2"></path>
                  <line x1="9" y1="9" x2="9.01" y2="9"></line>
                  <line x1="15" y1="9" x2="15.01" y2="9"></line>
                </svg>
              </button>
              <div class="chat-quick-emojis-popover" id="chatEmojiPopover" hidden>
                ${['👨‍🍳', '🍲', '🥗', '🥘', '🌶️', '✨', '❤️', '😋', '🔥', '👏', '🙏', '💯', '👌', '🍛', '🫓'].map(em => `
                  <span class="chat-quick-emoji" onclick="window.insertEmoji('${em}')">${em}</span>
                `).join('')}
              </div>
            </div>

            <!-- Attachment Button -->
            <button type="button" class="chat-input-action-btn" onclick="document.getElementById('chatFileInput').click()" title="Attach Photo or Video" aria-label="Attach Photo or Video">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
              </svg>
            </button>
            <input type="file" id="chatFileInput" accept="image/*,video/*" style="display:none;" onchange="window.handleChatFileSelected(event)" />

            <!-- Message Textarea Input -->
            <div class="chat-input-field-wrap">
              <textarea id="chatTextInput"
                        class="chat-text-input"
                        placeholder="Type a message..."
                        rows="1"
                        onkeydown="window.handleChatInputKeydown(event)"
                        oninput="window.autoGrowChatInput(this)"></textarea>
            </div>

            <!-- Send Button -->
            <button type="button" class="chat-send-btn" id="chatSendBtn" onclick="window.sendCurrentChatMessage()" title="Send (Enter)" aria-label="Send message">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
              </svg>
            </button>
          </div>
        `}
      </div>
    `;
  };

  window.closeMobileChat = function () {
    const root = document.getElementById('whatsappChatRoot');
    if (root) root.classList.remove('mobile-chat-open');
    window._chatState.activeConversationId = null;
    document.querySelectorAll('.chat-conv-item').forEach(el => el.classList.remove('active'));
  };

  /* -------------------------------------------------------------------------
     Messages Loading, Rendering, and Polling
     ------------------------------------------------------------------------- */
  function syncConvLastRead(convId, msgs) {
    if (!convId || !Array.isArray(msgs) || msgs.length === 0) return;
    const lastMsg = msgs[msgs.length - 1];
    if (!lastMsg || !lastMsg.isMe) return;
    window._chatState.lastMsgReadMap = window._chatState.lastMsgReadMap || {};
    const isRead = Boolean(lastMsg.isRead);
    const conv = (window._chatState.conversations || []).find(x => Number(x.id) === Number(convId));
    window._chatState.lastMsgReadMap[convId] = { at: (conv && conv.lastMessageAt) || lastMsg.createdAt || null, isRead };
    if (conv && conv.lastMessageIsRead !== isRead) {
      conv.lastMessageIsRead = isRead;
      if (typeof window.renderConversationsList === 'function') {
        window.renderConversationsList();
      }
    }
  }

  window.loadActiveMessages = async function (convId) {
    if (!window.RecipeApi || typeof window.RecipeApi.getChatMessages !== 'function') return;

    try {
      const msgs = await window.RecipeApi.getChatMessages(convId);
      window._chatState.messages = Array.isArray(msgs) ? msgs : [];
      window.renderMessagesList();
      syncConvLastRead(convId, window._chatState.messages);
      window.scrollChatToBottom();
      window._chatState.lastMessageCount = window._chatState.messages.length;
    } catch (e) {
      const container = document.getElementById('chatMessagesContainer');
      if (container) {
        container.innerHTML = `<div class="chat-empty-messages"><p>Unable to load messages.</p></div>`;
      }
    }
  };

  window.pollActiveMessages = async function () {
    const convId = window._chatState.activeConversationId;
    if (!convId || !window.RecipeApi) return;

    try {
      const msgs = await window.RecipeApi.getChatMessages(convId);
      const newMsgs = Array.isArray(msgs) ? msgs : [];

      // Check if new incoming message arrived from peer
      if (newMsgs.length > window._chatState.lastMessageCount) {
        const last = newMsgs[newMsgs.length - 1];
        if (last && !last.isMe) {
          window.playChatChime();
        }
        window._chatState.messages = newMsgs;
        window._chatState.lastMessageCount = newMsgs.length;
        window.renderMessagesList();
        syncConvLastRead(convId, window._chatState.messages);
        window.scrollChatToBottom();
      } else if (JSON.stringify(newMsgs) !== JSON.stringify(window._chatState.messages)) {
        // Read status or ticks updated
        window._chatState.messages = newMsgs;
        window.renderMessagesList();
        syncConvLastRead(convId, window._chatState.messages);
      }
    } catch (e) {}
  };

  window.renderMessagesList = function () {
    const container = document.getElementById('chatMessagesContainer');
    if (!container) return;

    const msgs = window._chatState.messages;
    if (msgs.length === 0) {
      container.innerHTML = `
        <div class="chat-empty-messages">
          <div class="chat-lock-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;vertical-align:-1px;">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>End-to-end authenticated culinary messaging. Zero spam.</span>
          </div>
          <div class="chat-empty-conv-icon-circle">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h4 class="chat-empty-conv-title">Conversation with ${esc(window._chatState.activeOtherUser?.otherUserName || 'Chef')}</h4>
          <p class="chat-empty-conv-subtitle">Say hello! Ask about ingredients, recipes, tips, or share your finished culinary creations.</p>
        </div>
      `;
      return;
    }

    let lastDateStr = '';
    let html = '';

    msgs.forEach(m => {
      const dateStr = formatChatDate(m.createdAt);
      if (dateStr !== lastDateStr) {
        html += `
          <div class="chat-date-separator">
            <span class="chat-date-pill">${esc(dateStr)}</span>
          </div>
        `;
        lastDateStr = dateStr;
      }

      const isMe = Boolean(m.isMe);
      const timeStr = formatTime(m.createdAt);

      // Parse rich WhatsApp-style story reply metadata if present:
      // Pattern: [[STORY_REPLY|chefName|caption|mediaUrl|mediaType]]replyText
      let storyReplyPreviewHtml = '';
      let displayMessageText = m.messageText || '';
      const storyReplyMatch = displayMessageText.match(/^\[\[STORY_REPLY\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\]\]([\s\S]*)$/);
      if (storyReplyMatch) {
        const replyChef = storyReplyMatch[1] || 'Chef';
        const replyCaption = storyReplyMatch[2] || 'Kitchen Story';
        let replyMedia = storyReplyMatch[3] || '';
        let replyMediaType = storyReplyMatch[4] || 'image';
        displayMessageText = storyReplyMatch[5] || '';

        // If replyMedia was empty, attempt lookup from active chef status feed or my status data
        if (!replyMedia) {
          const peerId = Number(m.receiverId || m.senderId || window._chatState.activeConversation?.otherUserId);
          // If message is incoming (!isMe), they are replying to MY story! Look in myStatusData first
          if (!isMe) {
            const myStory = window._chatState.myStatusData?.statuses?.[0];
            if (myStory) {
              replyMedia = myStory.mediaUrl || myStory.MediaUrl || myStory.imageUrl || myStory.ImageUrl || '';
              replyMediaType = (myStory.mediaType === 'video' || myStory.MediaType === 'video' || (replyMedia && /\.(mp4|webm|mov)(\?.*)?$/i.test(replyMedia))) ? 'video' : 'image';
            }
          }
          if (!replyMedia) {
            const peerFeed = (window._chatState.statusFeed || []).find(f => Number(f.chefId) === peerId);
            const peerStory = peerFeed?.statuses?.[0] || peerFeed?.stories?.[0];
            if (peerStory) {
              replyMedia = peerStory.mediaUrl || peerStory.MediaUrl || peerStory.imageUrl || peerStory.ImageUrl || '';
              replyMediaType = (peerStory.mediaType === 'video' || peerStory.MediaType === 'video' || (replyMedia && /\.(mp4|webm|mov)(\?.*)?$/i.test(replyMedia))) ? 'video' : 'image';
            }
          }
        }

        const resolvedMediaUrl = replyMedia ? resolveChatMediaUrl(replyMedia) : '';
        const isVid = replyMediaType === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(replyMedia);

        storyReplyPreviewHtml = `
          <div class="chat-story-reply-quote-card">
            <div class="quote-card-stripe"></div>
            <div class="quote-card-content">
              <div class="quote-card-sender">${esc(replyChef)} • Story:</div>
              <div class="quote-card-snippet">
                <span class="quote-card-media-icon">
                  <img src="/images/story-image-icon.png" class="quote-card-custom-icon" alt="Story" />
                </span>
                <span class="quote-card-caption">${esc(replyCaption)}</span>
              </div>
            </div>
            ${resolvedMediaUrl ? `
              <div class="quote-card-thumb-wrap">
                ${isVid ? `
                  <video src="${esc(resolvedMediaUrl)}" class="quote-card-thumb" preload="metadata" muted playsinline></video>
                ` : `
                  <img src="${esc(resolvedMediaUrl)}" class="quote-card-thumb" alt="Story preview" onerror="this.style.display='none';" />
                `}
              </div>
            ` : `
              <div class="quote-card-thumb-wrap">
                <img src="/images/story-image-icon.png" class="quote-card-thumb" style="padding:6px;object-fit:contain;background:rgba(255,255,255,0.06);" alt="Story" />
              </div>
            `}
          </div>
        `;
      } else if (displayMessageText.startsWith('Replying to your story: "')) {
        // Fallback for older existing plain text replies
        const mSub = displayMessageText.match(/^Replying to your story:\s*"([^"]*)"$/);
        if (mSub) {
          displayMessageText = mSub[1] || displayMessageText;

          // Lookup story from myStatusData (if incoming reply to my story) or peer's statusFeed so the thumbnail displays real photo/video frame!
          const peerId = Number(m.receiverId || m.senderId || window._chatState.activeConversation?.otherUserId);
          let candidateStory = null;
          let candidateChefName = '';

          if (!isMe) {
            // Incoming message saying "Replying to your story" -> User replied to MY story!
            candidateStory = window._chatState.myStatusData?.statuses?.[0];
            candidateChefName = 'My Story';
          }

          if (!candidateStory) {
            const peerFeed = (window._chatState.statusFeed || []).find(f => Number(f.chefId) === peerId);
            candidateStory = peerFeed?.statuses?.[0] || peerFeed?.stories?.[0];
            candidateChefName = peerFeed?.chefName ? (peerFeed.chefName + ' • Story') : 'Kitchen Story';
          }

          let fallbackMediaUrl = '';
          let fallbackIsVid = false;
          let fallbackCaption = 'Story Reply';
          if (candidateStory) {
            const rawUrl = candidateStory.mediaUrl || candidateStory.MediaUrl || candidateStory.imageUrl || candidateStory.ImageUrl || '';
            fallbackMediaUrl = rawUrl ? resolveChatMediaUrl(rawUrl) : '';
            fallbackIsVid = candidateStory.mediaType === 'video' || candidateStory.MediaType === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(rawUrl);
            fallbackCaption = candidateStory.caption || candidateStory.Caption || candidateStory.recipeTitle || 'Story Reply';
          }

          storyReplyPreviewHtml = `
            <div class="chat-story-reply-quote-card">
              <div class="quote-card-stripe"></div>
              <div class="quote-card-content">
                <div class="quote-card-sender">${esc(candidateChefName || 'Kitchen Story')}:</div>
                <div class="quote-card-snippet">
                  <span class="quote-card-media-icon">
                    <img src="/images/story-image-icon.png" class="quote-card-custom-icon" alt="Story" />
                  </span>
                  <span class="quote-card-caption">${esc(fallbackCaption)}</span>
                </div>
              </div>
              <div class="quote-card-thumb-wrap">
                ${fallbackMediaUrl ? (
                  fallbackIsVid ? `
                    <video src="${esc(fallbackMediaUrl)}" class="quote-card-thumb" preload="metadata" muted playsinline></video>
                  ` : `
                    <img src="${esc(fallbackMediaUrl)}" class="quote-card-thumb" alt="Story preview" onerror="this.style.display='none';" />
                  `
                ) : `
                  <img src="/images/story-image-icon.png" class="quote-card-thumb" style="padding:6px;object-fit:contain;background:rgba(255,255,255,0.06);" alt="Story" />
                `}
              </div>
            </div>
          `;
        }
      }

      html += `
        <div class="chat-bubble-row ${isMe ? 'outgoing' : 'incoming'}" id="msgRow_${m.id}">
          <div class="chat-bubble ${isMe ? 'outgoing' : 'incoming'} ${storyReplyPreviewHtml ? 'has-story-quote' : ''}">
            <!-- Story Reply Quote Card (WhatsApp style) -->
            ${storyReplyPreviewHtml}

            <!-- Media Attachment if present -->
            ${m.mediaUrl ? renderMessageMedia(m) : ''}

            <!-- Message Text -->
            ${displayMessageText ? `<div class="chat-bubble-text">${esc(displayMessageText)}</div>` : ''}

            <!-- Metadata: Timestamp + Ticks -->
            <div class="chat-bubble-meta">
              <span class="chat-bubble-time">${esc(timeStr)}</span>
              ${isMe ? `
                <span class="chat-bubble-ticks ${m.isRead ? 'read' : 'delivered'}" title="${m.isRead ? 'Read' : 'Delivered'}">
                  ${m.isRead ? `
                    <!-- Blue Double Tick -->
                    <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                      <path d="M11.05.75l-4.9 6.2-2.35-2.2a.75.75 0 0 0-1.02 1.1l2.9 2.72c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="#53bdeb"/>
                      <path d="M14.55.75l-4.9 6.2-.7-.66a.75.75 0 0 0-1.02 1.1l1.25 1.17c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="#53bdeb"/>
                    </svg>
                  ` : `
                    <!-- Grey Double Tick -->
                    <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                      <path d="M11.05.75l-4.9 6.2-2.35-2.2a.75.75 0 0 0-1.02 1.1l2.9 2.72c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="currentColor"/>
                      <path d="M14.55.75l-4.9 6.2-.7-.66a.75.75 0 0 0-1.02 1.1l1.25 1.17c.3.28.76.26 1.04-.04l5.44-6.88a.75.75 0 0 0-1.11-.9z" fill="currentColor"/>
                    </svg>
                  `}
                </span>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  };

  function resolveChatMediaUrl(url) {
    if (!url) return '';
    const clean = String(url).trim();
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
      return clean;
    }
    if (clean.startsWith('/')) {
      return clean;
    }
    return '/' + clean;
  }

  function renderMessageMedia(m) {
    const src = resolveChatMediaUrl(m.mediaUrl);
    if (m.mediaType === 'video') {
      return `
        <div class="chat-media-wrap">
          <video src="${esc(src)}" controls preload="metadata" class="chat-video-player" playsinline></video>
        </div>
      `;
    }
    return `
      <div class="chat-media-wrap" onclick="window.openChatLightbox('${esc(src)}', 'image')">
        <img src="${esc(src)}" alt="Photo attachment" class="chat-image-preview" loading="lazy" onerror="if(!this._hasRetried){this._hasRetried=true;this.src='http://localhost:5001${esc(src.startsWith('/') ? src : '/' + src)}';}" />
      </div>
    `;
  }

  window.scrollChatToBottom = function (smooth = false) {
    const container = document.getElementById('chatMessagesContainer');
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      });
    }
  };

  /* -------------------------------------------------------------------------
     Sending Messages & Attachments
     ------------------------------------------------------------------------- */
  window.handleChatInputKeydown = function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      window.sendCurrentChatMessage();
    }
  };

  window.autoGrowChatInput = function (textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  };

  window.handleChatFileSelected = function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      if (typeof showToast === 'function') {
        showToast('File size must be 25 MB or smaller.', 'warning');
      }
      e.target.value = '';
      return;
    }

    window._chatState.selectedAttachment = file;
    const bar = document.getElementById('chatAttachmentPreviewBar');
    const nameSpan = document.getElementById('attachmentPreviewName');
    const iconSpan = document.getElementById('attachmentPreviewIcon');
    const thumbImg = document.getElementById('attachmentPreviewThumb');

    if (bar && nameSpan) {
      const sizeStr = file.size > 1048576 ? (file.size / 1048576).toFixed(1) + ' MB' : Math.round(file.size / 1024) + ' KB';
      nameSpan.textContent = `${file.name} (${sizeStr})`;
      if (thumbImg) {
        if (file.type.startsWith('image/')) {
          thumbImg.src = URL.createObjectURL(file);
          thumbImg.style.display = 'inline-block';
          if (iconSpan) iconSpan.style.display = 'none';
        } else {
          thumbImg.style.display = 'none';
          if (iconSpan) {
            iconSpan.style.display = 'inline-block';
            iconSpan.textContent = '🎥';
          }
        }
      }
      bar.classList.add('active');
      bar.style.display = 'flex';
    }

    const input = document.getElementById('chatTextInput');
    if (input) input.focus();
  };

  window.cancelSelectedAttachment = function () {
    window._chatState.selectedAttachment = null;
    const bar = document.getElementById('chatAttachmentPreviewBar');
    if (bar) {
      bar.classList.remove('active');
      bar.style.display = 'none';
    }
    const nameSpan = document.getElementById('attachmentPreviewName');
    if (nameSpan) nameSpan.textContent = '';
    const thumbImg = document.getElementById('attachmentPreviewThumb');
    if (thumbImg) {
      thumbImg.src = '';
      thumbImg.style.display = 'none';
    }
    const iconSpan = document.getElementById('attachmentPreviewIcon');
    if (iconSpan) iconSpan.style.display = 'inline-block';
    const fileInput = document.getElementById('chatFileInput');
    if (fileInput) fileInput.value = '';
  };

  window.sendCurrentChatMessage = async function () {
    const convId = window._chatState.activeConversationId;
    if (!convId) return;

    const input = document.getElementById('chatTextInput');
    const text = (input?.value || '').trim();
    const file = window._chatState.selectedAttachment;

    if (!text && !file) return;

    // Reset input immediately for crisp snappy feeling
    if (input) {
      input.value = '';
      input.style.height = 'auto';
    }
    window.cancelSelectedAttachment();

    try {
      let res;
      if (file) {
        const fd = new FormData();
        fd.append('File', file);
        if (text) fd.append('MessageText', text);
        res = await window.RecipeApi.sendChatMessage(convId, fd);
      } else {
        const fd = new FormData();
        fd.append('MessageText', text);
        res = await window.RecipeApi.sendChatMessage(convId, fd);
      }

      if (res) {
        window._chatState.messages.push(res);
        window._chatState.lastMessageCount = window._chatState.messages.length;
        window.renderMessagesList();
        syncConvLastRead(convId, window._chatState.messages);
        window.scrollChatToBottom(true);
        // Refresh conversations in sidebar to update last message snippet
        window.loadConversations(true);
      }
    } catch (err) {
      const errMsg = err?.message || 'Network error';
      if (typeof showToast === 'function') {
        if (errMsg.includes('Community Guidelines') || errMsg.includes('PROFANITY') || errMsg.includes('violates')) {
          showToast('⚠️ Your message violates RasoiCraft Community Guidelines. Please keep culinary discussions polite and respectful.', 'warning', 6500);
        } else if (errMsg.includes('blocked') || errMsg.includes('BLOCKED')) {
          showToast('🚫 ' + errMsg, 'error', 5500);
        } else {
          showToast('Message not sent: ' + errMsg, 'error');
        }
      } else {
        alert('Message not sent: ' + errMsg);
      }
    }
  };

  /* -------------------------------------------------------------------------
     Emoji Insertion
     ------------------------------------------------------------------------- */
  window.toggleEmojiPicker = function (e) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const pop = document.getElementById('chatEmojiPopover');
    if (!pop) return;
    const isOpen = pop.classList.contains('open');
    if (isOpen) {
      pop.classList.remove('open');
      pop.style.display = 'none';
      pop.hidden = true;
    } else {
      pop.classList.add('open');
      pop.style.display = 'grid';
      pop.hidden = false;
      const close = (evt) => {
        if (!evt.target.closest('.chat-emoji-btn-wrap')) {
          pop.classList.remove('open');
          pop.style.display = 'none';
          pop.hidden = true;
          document.removeEventListener('click', close);
        }
      };
      setTimeout(() => document.addEventListener('click', close), 10);
    }
  };

  window.insertEmoji = function (emoji) {
    const input = document.getElementById('chatTextInput');
    if (!input) return;
    input.value = (input.value || '') + emoji;
    input.focus();
    const pop = document.getElementById('chatEmojiPopover');
    if (pop) {
      pop.classList.remove('open');
      pop.style.display = 'none';
      pop.hidden = true;
    }
  };

  /* -------------------------------------------------------------------------
     Conversation 3-Dots Dropdown Actions (Pin, Mute, Clear, Delete)
     ------------------------------------------------------------------------- */
  window.toggleChatRoomMenu = function (e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (!menu) return;
    const isClosed = menu.hidden;
    menu.hidden = !isClosed;

    if (isClosed) {
      const closeHandler = (evt) => {
        if (!evt.target.closest('.chat-header-menu-wrap')) {
          menu.hidden = true;
          document.removeEventListener('click', closeHandler);
        }
      };
      setTimeout(() => document.addEventListener('click', closeHandler), 10);
    }
  };

  window.openConversationMenu = function (e, convId) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const conv = window._chatState.conversations.find(c => Number(c.id) === Number(convId));
    if (!conv) return;

    window._chatSidebarTargetConvId = convId;
    const pop = document.getElementById('chatSidebarPopover');
    if (!pop) return;

    const btn = e.currentTarget;
    const rect = btn.getBoundingClientRect();

    const pinText = document.getElementById('sidebarPopPinText');
    if (pinText) pinText.textContent = conv.isPinned ? 'Unpin Chat' : 'Pin to Top';

    const muteText = document.getElementById('sidebarPopMuteText');
    if (muteText) muteText.textContent = conv.isMuted ? 'Unmute Notifications' : 'Mute Notifications';

    pop.style.position = 'fixed';
    pop.style.top = Math.min(window.innerHeight - 150, rect.bottom + 4) + 'px';
    pop.style.left = Math.max(12, rect.right - 185) + 'px';
    pop.style.display = 'block';

    const closeHandler = (evt) => {
      if (!evt.target.closest('#chatSidebarPopover') && !evt.target.closest('.chat-item-menu-btn')) {
        pop.style.display = 'none';
        document.removeEventListener('click', closeHandler);
      }
    };
    setTimeout(() => document.addEventListener('click', closeHandler), 10);
  };

  window.handleSidebarMenuPin = async function () {
    const convId = window._chatSidebarTargetConvId;
    const pop = document.getElementById('chatSidebarPopover');
    if (pop) pop.style.display = 'none';
    if (convId) await window.toggleChatPin(convId);
  };

  window.handleSidebarMenuMute = async function () {
    const convId = window._chatSidebarTargetConvId;
    const pop = document.getElementById('chatSidebarPopover');
    if (pop) pop.style.display = 'none';
    if (!convId) return;
    try {
      const res = await window.RecipeApi.toggleChatMute(convId);
      const isMuted = Boolean(res?.isMuted);
      if (typeof showToast === 'function') {
        showToast(isMuted ? 'Notifications muted.' : 'Notifications unmuted.', 'info');
      }
      await window.loadConversations(true);
    } catch (e) {}
  };

  window.handleSidebarMenuDelete = function () {
    const convId = window._chatSidebarTargetConvId;
    const pop = document.getElementById('chatSidebarPopover');
    if (pop) pop.style.display = 'none';
    if (!convId) return;

    const conv = window._chatState.conversations.find(c => Number(c.id) === Number(convId));
    const targetName = conv?.otherUserName || 'this conversation';

    window.showChatConfirmDialog({
      title: 'Delete Conversation?',
      message: `Delete your chat with ${targetName}? This will remove the conversation from your active list.`,
      confirmText: 'Delete Chat',
      type: 'danger',
      onConfirm: async () => {
        try {
          await window.RecipeApi.deleteChatConversation(convId);
          if (Number(window._chatState.activeConversationId) === Number(convId)) {
            window._chatState.activeConversationId = null;
            window.renderChatWelcome();
            window.closeMobileChat();
          }
          if (typeof showToast === 'function') showToast('Conversation deleted.', 'info');
          await window.loadConversations();
        } catch (e) {
          if (typeof showToast === 'function') showToast('Failed to delete: ' + (e.message || 'Error'), 'error');
        }
      }
    });
  };

  window.toggleActivePin = async function () {
    const convId = window._chatState.activeConversationId;
    if (!convId) return;
    await window.toggleChatPin(convId);
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (menu) menu.hidden = true;
  };

  window.toggleChatPin = async function (convId) {
    try {
      const res = await window.RecipeApi.toggleChatPin(convId);
      const isPinned = Boolean(res?.isPinned);
      if (typeof showToast === 'function') {
        showToast(isPinned ? 'Conversation pinned to top!' : 'Conversation unpinned.', 'success');
      }
      await window.loadConversations(true);
    } catch (e) {}
  };

  window.toggleActiveMute = async function () {
    const convId = window._chatState.activeConversationId;
    if (!convId) return;
    try {
      const res = await window.RecipeApi.toggleChatMute(convId);
      const isMuted = Boolean(res?.isMuted);
      if (typeof showToast === 'function') {
        showToast(isMuted ? 'Conversation notifications muted.' : 'Notifications unmuted.', 'info');
      }
      await window.loadConversations(true);
      const menu = document.getElementById('chatRoomDropdownMenu');
      if (menu) menu.hidden = true;
    } catch (e) {}
  };

  window.confirmClearChat = function () {
    const convId = window._chatState.activeConversationId;
    if (!convId) return;
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (menu) menu.hidden = true;

    window.showChatConfirmDialog({
      title: 'Clear Chat Messages?',
      message: 'This will clear all messages in this chat on your device, but keep this contact in your chat list.',
      confirmText: 'Clear Messages',
      type: 'danger',
      onConfirm: async () => {
        try {
          await window.RecipeApi.clearChatMessages(convId);
          window._chatState.messages = [];
          window.renderMessagesList();
          if (typeof showToast === 'function') showToast('Chat messages cleared.', 'info');
          await window.loadConversations(true);
        } catch (e) {
          if (typeof showToast === 'function') showToast('Failed to clear chat: ' + (e.message || 'Error'), 'error');
        }
      }
    });
  };

  window.confirmDeleteConversation = function () {
    const convId = window._chatState.activeConversationId;
    if (!convId) return;
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (menu) menu.hidden = true;

    const conv = window._chatState.conversations.find(c => Number(c.id) === Number(convId));
    const targetName = conv?.otherUserName || 'this conversation';

    window.showChatConfirmDialog({
      title: 'Delete Conversation?',
      message: `Delete your conversation with ${targetName}? This removes the chat from your list. You can restart anytime with the + button.`,
      confirmText: 'Delete Chat',
      type: 'danger',
      onConfirm: async () => {
        try {
          await window.RecipeApi.deleteChatConversation(convId);
          window._chatState.activeConversationId = null;
          if (typeof showToast === 'function') showToast('Conversation deleted.', 'info');
          await window.loadConversations();
          window.renderChatWelcome();
          window.closeMobileChat();
        } catch (e) {
          if (typeof showToast === 'function') showToast('Failed to delete: ' + (e.message || 'Error'), 'error');
        }
      }
    });
  };

  window.confirmBlockUser = function (targetUserId, targetName) {
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (menu) menu.hidden = true;

    window.showChatConfirmDialog({
      title: `Block ${targetName || 'User'}?`,
      message: `They will no longer be able to send you messages or view your direct chat. You can unblock them at any time from the Blocked tab.`,
      confirmText: 'Block User',
      type: 'danger',
      onConfirm: async () => {
        try {
          await window.RecipeApi.blockChatUser(targetUserId, 'Blocked by user');
          if (typeof showToast === 'function') {
            showToast(`You have blocked ${targetName || 'User'}.`, 'info');
          }
          await window.loadConversations();
          if (window._chatState.activeConversationId) {
            const current = window._chatState.conversations.find(c => Number(c.id) === Number(window._chatState.activeConversationId));
            if (current) {
              current.isBlockedByMe = true;
              window._chatState.activeOtherUser = current;
              window.renderChatRoomShell(current);
              window.updateChatHeaderInfo(current);
              await window.loadActiveMessages(current.id);
            }
          }
        } catch (e) {
          if (typeof showToast === 'function') {
            showToast('Failed to block user: ' + (e.message || 'Error'), 'error');
          }
        }
      }
    });
  };

  window.confirmUnblockUser = function (targetUserId, targetName) {
    const menu = document.getElementById('chatRoomDropdownMenu');
    if (menu) menu.hidden = true;

    window.showChatConfirmDialog({
      title: `Unblock ${targetName || 'User'}?`,
      message: `They will be able to send you messages and chat with you again.`,
      confirmText: 'Unblock User',
      type: 'primary',
      onConfirm: async () => {
        try {
          await window.RecipeApi.unblockChatUser(targetUserId);
          if (typeof showToast === 'function') {
            showToast(`You unblocked ${targetName || 'User'}.`, 'success');
          }
          await window.loadConversations();
          if (window._chatState.activeConversationId) {
            const current = window._chatState.conversations.find(c => Number(c.id) === Number(window._chatState.activeConversationId));
            if (current) {
              current.isBlockedByMe = false;
              window._chatState.activeOtherUser = current;
              window.renderChatRoomShell(current);
              window.updateChatHeaderInfo(current);
              await window.loadActiveMessages(current.id);
            }
          }
        } catch (e) {
          if (typeof showToast === 'function') {
            showToast('Failed to unblock: ' + (e.message || 'Error'), 'error');
          }
        }
      }
    });
  };

  /* -------------------------------------------------------------------------
     Message Request Handlers (Accept / Decline / Block)
     ------------------------------------------------------------------------- */
  window.acceptChatRequest = async function (convId) {
    if (!convId) return;
    try {
      const res = await window.RecipeApi.acceptChatRequest(convId);
      if (res && res.success) {
        if (typeof showToast === 'function') {
          showToast('Chat request accepted! You can now send messages.', 'success');
        }
        const current = window._chatState.conversations.find(c => Number(c.id) === Number(convId));
        if (current) {
          current.isPendingRequest = false;
        }
        if (Number(window._chatState.activeConversationId) === Number(convId)) {
          window.renderChatRoomShell(current || { id: convId, isPendingRequest: false });
          if (current) window.updateChatHeaderInfo(current);
          await window.loadActiveMessages(convId);
        }
        await window.loadConversations(true);
      }
    } catch (e) {
      if (typeof showToast === 'function') {
        showToast('Unable to accept chat request: ' + (e.message || 'Error'), 'error');
      }
    }
  };

  window.declineChatRequest = async function (convId) {
    if (!convId) return;
    try {
      const res = await window.RecipeApi.declineChatRequest(convId);
      if (res && res.success) {
        if (typeof showToast === 'function') {
          showToast('Chat request declined.', 'info');
        }
        window._chatState.conversations = window._chatState.conversations.filter(c => Number(c.id) !== Number(convId));
        if (Number(window._chatState.activeConversationId) === Number(convId)) {
          window._chatState.activeConversationId = null;
          window._chatState.activeOtherUser = null;
          window.renderChatWelcome();
        }
        await window.loadConversations(false);
      }
    } catch (e) {
      if (typeof showToast === 'function') {
        showToast('Unable to decline request: ' + (e.message || 'Error'), 'error');
      }
    }
  };

  /* -------------------------------------------------------------------------
     Contact Picker Modal (+ Button)
     ------------------------------------------------------------------------- */
  window.openNewChatModal = async function () {
    window.cancelSelectedAttachment();
    const modal = document.getElementById('newChatModal');
    if (!modal) return;
    modal.classList.add('open');
    modal.style.display = 'flex';

    const searchInput = document.getElementById('contactSearchInput');
    if (searchInput) searchInput.value = '';

    const container = document.getElementById('contactsListContainer');
    if (container) {
      container.innerHTML = `
        <div class="chat-loading-placeholder">
          <div class="chat-spinner"></div>
          <span>Loading subscribed chefs...</span>
        </div>
      `;
    }

    try {
      const contacts = await window.RecipeApi.getChatContacts();
      window._chatState.contacts = Array.isArray(contacts) ? contacts : [];
      window.renderContactsList(window._chatState.contacts);
    } catch (e) {
      if (container) {
        container.innerHTML = `<p style="padding:20px;text-align:center;">Unable to load contacts.</p>`;
      }
    }
  };

  window.closeNewChatModal = function () {
    const modal = document.getElementById('newChatModal');
    if (modal) {
      modal.classList.remove('open');
      modal.style.display = 'none';
    }
  };

  window.onContactSearch = function (q) {
    const term = (q || '').trim().toLowerCase();
    if (!term) {
      window.renderContactsList(window._chatState.contacts);
      return;
    }
    const filtered = window._chatState.contacts.filter(c =>
      (c.name || '').toLowerCase().includes(term) ||
      (c.email || '').toLowerCase().includes(term) ||
      (c.city || '').toLowerCase().includes(term)
    );
    window.renderContactsList(filtered);
  };

  window.renderContactsList = function (list) {
    const container = document.getElementById('contactsListContainer');
    if (!container) return;

    if (!list || list.length === 0) {
      const searchInput = document.getElementById('contactSearchInput');
      const query = (searchInput?.value || '').trim();
      if (query) {
        container.innerHTML = `
          <div style="padding:34px 20px;text-align:center;color:#a8a29e;">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px;">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <p style="margin:0;font-size:14px;">No chefs found matching "${esc(query)}".</p>
          </div>
        `;
      } else {
        container.innerHTML = `
          <div class="chat-no-sub-card">
            <div class="chat-no-sub-icon-wrap">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
              </svg>
            </div>
            <h4 class="chat-no-sub-title">No Subscribed Chefs Yet</h4>
            <p class="chat-no-sub-desc">
              Subscribe to at least 1 chef to see them in your chat list and unlock direct culinary messaging with them!
            </p>
            <button type="button" class="chat-no-sub-cta-btn" onclick="window.closeNewChatModal(); location.hash='#/recipes';">
              Explore Chefs &amp; Recipes →
            </button>
          </div>
        `;
      }
      return;
    }

    container.innerHTML = list.map(c => {
      const initial = getInitial(c.name);
      const color = getAvatarColor(c.id);
      const isOnline = Boolean(c.isOnline);

      return `
        <div class="chat-contact-item" onclick="window.startChatWithUser(${c.id})">
          <div class="chat-conv-avatar-wrap">
            ${c.profileImageUrl
              ? `<img src="${esc(c.profileImageUrl)}" alt="${esc(c.name)}" class="chat-conv-avatar" onerror="this.outerHTML='<div class=\\'chat-conv-initials\\' style=\\'background:${color};\\'>${esc(initial)}</div>';" />`
              : `<div class="chat-conv-initials" style="background:${color};">${esc(initial)}</div>`
            }
            <span class="chat-presence-dot ${isOnline ? 'online' : 'offline'}" title="${isOnline ? 'Online' : 'Offline'}"></span>
          </div>

          <div class="chat-contact-info">
            <div class="chat-contact-name-row">
              <strong class="chat-contact-name">${esc(c.name)}</strong>
              <span class="chat-role-badge ${c.isChef ? 'chef' : 'user'}">
                ${c.isChef ? `
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;">
                    <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"></path>
                    <line x1="6" y1="17" x2="18" y2="17"></line>
                  </svg>
                  <span>Chef</span>
                ` : `
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;">
                    <path d="M18 2v6a3 3 0 0 1-3 3 3 3 0 0 1-3-3V2"></path>
                    <path d="M15 2v18"></path>
                    <path d="M5 2c0 3 1.5 5 3.5 5.5L8 20"></path>
                    <path d="M8.5 2v6"></path>
                  </svg>
                  <span>Food Lover</span>
                `}
              </span>
            </div>
            <div class="chat-contact-meta">
              <span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                ${esc(c.city || 'India')}
              </span>
              <span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;">
                  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path>
                  <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path>
                </svg>
                ${esc(c.dietaryPreference || 'No Preference')}
              </span>
              ${c.recipesCount > 0 ? `<span class="chat-recipes-count">✦ ${c.recipesCount} Recipes</span>` : ''}
            </div>
          </div>

          <button type="button" class="chat-contact-start-btn" title="Start Chat" aria-label="Start Chat">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </button>
        </div>
      `;
    }).join('');
  };

  window.startChatWithUser = async function (targetUserId) {
    window.closeNewChatModal();

    try {
      const res = await window.RecipeApi.startChat(targetUserId);
      if (res && res.conversationId) {
        const targetNum = Number(targetUserId);
        const contact = (window._chatState.contacts || []).find(c => Number(c.id) === targetNum || Number(c.userId) === targetNum);
        const meta = {
          id: Number(res.conversationId),
          otherUserId: targetNum,
          otherUserName: contact?.name || res.targetUserName || 'Chef',
          otherUserAvatar: contact?.profileImageUrl || res.targetUserAvatar || '',
          otherUserRole: (contact?.isChef || res.isChef) ? 'Chef' : 'Food Lover',
          isChef: Boolean(contact?.isChef || res.isChef),
          isOnline: Boolean(contact?.isOnline || res.isOnline)
        };

        window.selectConversation(res.conversationId, meta);
        await window.loadConversations(true);
      }
    } catch (e) {
      if (typeof showToast === 'function') {
        showToast('Unable to start chat: ' + (e.message || 'Error'), 'error');
      }
    }
  };

  /* -------------------------------------------------------------------------
     Search & Tab Filters
     ------------------------------------------------------------------------- */
  window.onChatSearch = function (val) {
    window._chatState.searchQuery = val || '';
    const clearBtn = document.getElementById('chatClearSearchBtn');
    if (clearBtn) clearBtn.style.display = val ? 'block' : 'none';
    window.renderConversationsList();
  };

  window.clearChatSearch = function () {
    const input = document.getElementById('chatSearchInput');
    if (input) input.value = '';
    window.onChatSearch('');
  };

  window.setChatFilter = function (filter) {
    window._chatState.filter = filter;
    document.querySelectorAll('.chat-tab-btn').forEach(b => b.classList.remove('active'));
    if (filter === 'all') {
      document.getElementById('chatTabAll')?.classList.add('active');
    } else if (filter === 'unread') {
      document.getElementById('chatTabUnread')?.classList.add('active');
    } else if (filter === 'blocked') {
      document.getElementById('chatTabBlocked')?.classList.add('active');
    }
    window.renderConversationsList();
  };

  /* -------------------------------------------------------------------------
     Lightbox Image Modal
     ------------------------------------------------------------------------- */
  window.openChatLightbox = function (url, type) {
    const lb = document.getElementById('chatLightbox');
    const mediaContainer = document.getElementById('chatLightboxMedia');
    if (!lb || !mediaContainer) return;

    if (type === 'video') {
      mediaContainer.innerHTML = `<video src="${esc(url)}" controls autoplay class="lightbox-video"></video>`;
    } else {
      mediaContainer.innerHTML = `<img src="${esc(url)}" alt="Enlarged photo" class="lightbox-img" />`;
    }
    lb.classList.add('open');
    lb.style.display = 'flex';
  };

  window.closeChatLightbox = function () {
    const lb = document.getElementById('chatLightbox');
    if (lb) {
      lb.classList.remove('open');
      lb.style.display = 'none';
    }
  };

  window.updateChatHeaderPresence = function (conv) {
    const dot = document.getElementById('chatHeaderDot');
    const text = document.getElementById('chatHeaderPresenceText');
    if (!conv) return;

    const isOnline = Boolean(conv.isOnline);
    if (dot) {
      dot.className = `chat-presence-dot ${isOnline ? 'online' : 'offline'}`;
    }
    if (text) {
      text.textContent = isOnline ? 'Online' : 'Offline';
      text.className = `chat-room-header-presence ${isOnline ? 'online' : ''}`;
    }
  };

  /* -------------------------------------------------------------------------
     Theme Sync for Welcome Logo
     ------------------------------------------------------------------------- */
  window.updateChatWelcomeLogo = function () {
    const img = document.getElementById('chatWelcomeLogoImg');
    if (!img) return;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body?.classList.contains('light-theme');
    img.src = isLight ? '/assets/rasoicraft-login-logo.png' : '/images/logo-dark.png';
  };

  if (typeof MutationObserver !== 'undefined' && !window._chatThemeObserver) {
    window._chatThemeObserver = new MutationObserver(() => {
      window.updateChatWelcomeLogo();
    });
    window._chatThemeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class']
    });
  }

  /* =========================================================================
     CHEF STATUS / 24-HOUR KITCHEN STORY MANAGEMENT & FULLSCREEN VIEWER
     ========================================================================= */

  function formatStoryRelativeTime(isoString) {
    if (!isoString) return '';
    try {
      const d = parseChatDate(isoString);
      if (!d) return '';
      const now = Date.now();
      const date = d.getTime();
      const diffSec = Math.max(0, Math.floor((now - date) / 1000));
      if (diffSec < 60) return 'Just now';
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return 'Yesterday';
    } catch {
      return '';
    }
  }

  window.switchChatNavTab = function (tab) {
    window._chatState.activeNavTab = tab;
    const tabChats = document.getElementById('chatNavTabChats');
    const tabStatus = document.getElementById('chatNavTabStatus');
    const searchWrap = document.getElementById('chatSearchBarWrap');
    const convList = document.getElementById('chatConversationsList');
    const statusPanel = document.getElementById('chatStatusPanel');
    const floatingBtn = document.getElementById('chatFloatingNewBtn');

    if (tab === 'status') {
      tabChats?.classList.remove('active');
      tabStatus?.classList.add('active');
      if (searchWrap) {
        searchWrap.classList.add('hidden');
        searchWrap.style.setProperty('display', 'none', 'important');
      }
      if (convList) {
        convList.style.setProperty('display', 'none', 'important');
      }
      if (statusPanel) {
        statusPanel.classList.add('active');
        statusPanel.classList.add('open');
        statusPanel.style.setProperty('display', 'flex', 'important');
        window.renderStatusPanel();
      }
      if (floatingBtn) {
        floatingBtn.title = 'Add Kitchen Story';
        floatingBtn.onclick = () => window.openAddStatusModal();
      }
    } else {
      tabStatus?.classList.remove('active');
      tabChats?.classList.add('active');
      if (searchWrap) {
        searchWrap.classList.remove('hidden');
        searchWrap.style.removeProperty('display');
      }
      if (convList) {
        convList.style.removeProperty('display');
      }
      if (statusPanel) {
        statusPanel.classList.remove('active');
        statusPanel.classList.remove('open');
        statusPanel.style.setProperty('display', 'none', 'important');
      }
      if (floatingBtn) {
        floatingBtn.title = 'Start New Chat';
        floatingBtn.onclick = () => window.openNewChatModal();
      }
    }
  };

  window.loadChefStatuses = async function (isBackground = false) {
    const requestUserId = getMyUserId();
    try {
      const [feed, myData] = await Promise.all([
        window.RecipeApi.getChefStatusFeed(),
        window.RecipeApi.getMyChefStatuses()
      ]);

      if (getMyUserId() !== requestUserId) return;

      window._chatState.statusFeed = Array.isArray(feed) ? feed : [];
      window._chatState.myStatusData = myData || { isChef: false, statuses: [] };

      // Update unseen dot on Status tab
      const hasAnyUnseen = (window._chatState.statusFeed || []).some(c => Boolean(c.hasUnseen));
      const navDot = document.getElementById('chatStatusNavDot');
      if (navDot) {
        navDot.style.display = hasAnyUnseen ? 'block' : 'none';
      }

      if (window._chatState.activeNavTab === 'status') {
        window.renderStatusPanel();
      }

      // If in chats tab and not background tick, update conversation list rings
      if (!isBackground && window._chatState.activeNavTab === 'chats' && window._chatState.conversations.length > 0) {
        window.renderConversationsList();
      }
    } catch (err) {
      console.warn('[Status] loadChefStatuses error:', err);
    }
  };

  window.loadChefRecipesForStatus = async function () {
    try {
      const recipes = await window.RecipeApi.getRecipes();
      const uid = window.RecipeApi.getCurrentUserId() || window._chatState.currentUser?.id;
      const cName = window._chatState.currentUser?.name ? window._chatState.currentUser.name.toLowerCase() : '';
      const myRecipes = Array.isArray(recipes)
        ? recipes.filter(r => (uid && r.userId && String(r.userId) === String(uid)) || (cName && r.userName && r.userName.toLowerCase() === cName))
        : [];
      window._chatState.myChefRecipes = myRecipes;

      const select = document.getElementById('statusRecipeSelect');
      if (select) {
        select.innerHTML = '<option value="">-- No recipe link (General Story) --</option>' +
          myRecipes.map(r => `<option value="${r.id}">${esc(r.name || r.title || 'Recipe #' + r.id)}</option>`).join('');
      }
    } catch (e) {
      console.warn('[Status] loadChefRecipes error:', e);
    }
  };

  window.renderStatusPanel = function () {
    const panel = document.getElementById('chatStatusPanel');
    if (!panel) return;

    const myData = window._chatState.myStatusData || { isChef: false, statuses: [] };
    const isChef = Boolean(myData.isChef);
    const myStatuses = Array.isArray(myData.statuses) ? myData.statuses : [];
    const feed = Array.isArray(window._chatState.statusFeed) ? window._chatState.statusFeed : [];
    const myUser = window._chatState.currentUser || {};
    const myUid = (typeof currentUser === 'function' ? currentUser()?.id : null) || window.RecipeApi.getCurrentUserId() || myUser.id;
    const myAvatar = getMyAvatarUrl();
    const myInitial = (myUser.name || 'Me').charAt(0).toUpperCase();

    // Filter out own stories from Recent Updates so chef never sees their own story twice
    const otherChefsFeed = feed.filter(c => !c.isMySelf && String(c.chefId) !== String(myUid));

    let myStatusHtml = '';
    if (isChef) {
      if (myStatuses.length > 0) {
        const sortedStatuses = [...myStatuses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        const latest = sortedStatuses[0];
        const relTime = formatStoryRelativeTime(latest.createdAt);
        const totalViews = myStatuses.reduce((acc, s) => acc + (s.viewsCount || 0), 0);
        const isVideo = latest.mediaType === 'video' || (latest.mediaUrl && /\.(mp4|webm|mov)(\?.*)?$/i.test(latest.mediaUrl));

        const thumbMedia = isVideo
          ? `<video src="${esc(latest.mediaUrl)}#t=0.5" class="chat-my-status-story-thumb" muted playsinline preload="metadata"></video>`
          : `<img src="${esc(latest.mediaUrl)}" class="chat-my-status-story-thumb" alt="Active Story" onerror="this.outerHTML='<img src=\\'${esc(myAvatar)}\\' class=\\'chat-my-status-story-thumb\\' />';" />`;

        myStatusHtml = `
          <div class="chat-my-status-card">
            <div class="chat-my-status-avatar-wrap" onclick="window.openMyStoryViewer(event)" title="View your active story">
              <div class="chat-my-status-story-ring">
                ${thumbMedia}
              </div>
              <span class="chat-my-status-badge" style="background:#ea580c;color:#fff;" title="Active Story">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>
              </span>
            </div>
            <div class="chat-my-status-info" onclick="window.openMyStoryViewer(event)">
              <div class="chat-my-status-title-row">
                <h4 class="chat-my-status-title">My Kitchen Story</h4>
                <span class="chat-my-status-badge-count">👁️ ${totalViews} ${totalViews === 1 ? 'view' : 'views'}</span>
              </div>
              <p class="chat-my-status-sub">${relTime} • ${myStatuses.length} ${myStatuses.length === 1 ? 'story' : 'stories'} active</p>
            </div>
            <button type="button" class="chat-my-status-add-btn" onclick="event.stopPropagation(); window.openAddStatusModal();" title="Add another story">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>
          </div>
        `;
      } else {
        myStatusHtml = `
          <div class="chat-my-status-card" onclick="window.openAddStatusModal()">
            <div class="chat-my-status-avatar-wrap">
              ${myAvatar 
                ? `<img src="${esc(myAvatar)}" class="chat-my-status-avatar" alt="My Status" onerror="this.outerHTML='<div class=\\'chat-status-avatar-ring-initials\\' style=\\'background:#ea580c;width:48px;height:48px;border-radius:50%;\\'>${esc(myInitial)}</div>';" />`
                : `<div class="chat-status-avatar-ring-initials" style="background:#ea580c;width:48px;height:48px;border-radius:50%;">${esc(myInitial)}</div>`
              }
              <span class="chat-my-status-badge">+</span>
            </div>
            <div class="chat-my-status-info">
              <h4 class="chat-my-status-title">My Status</h4>
              <p class="chat-my-status-sub">Tap to share a 24h kitchen story</p>
            </div>
          </div>
        `;
      }
    } else {
      myStatusHtml = `
        <div style="background:rgba(234,88,12,0.06);border:1px dashed rgba(234,88,12,0.3);border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:12px;">
          <span style="font-size:24px;">👨‍🍳</span>
          <div>
            <div style="font-size:13px;font-weight:750;color:#ea580c;">Chef Kitchen Stories</div>
            <div style="font-size:11.5px;color:#a8a29e;margin-top:2px;line-height:1.35;">Subscribe to verified chefs to catch their behind-the-scenes prep, daily kitchen experiments, and secret cooking tips!</div>
          </div>
        </div>
      `;
    }

    let feedHtml = '';
    if (otherChefsFeed.length === 0) {
      feedHtml = `
        <div style="text-align:center;padding:36px 16px;color:#78716c;">
          <div style="font-size:32px;margin-bottom:8px;">⭕</div>
          <div style="font-size:13.5px;font-weight:700;color:#a8a29e;margin-bottom:4px;">No Recent Stories</div>
          <div style="font-size:12px;line-height:1.4;">When verified chefs you follow share 24h kitchen stories, they will appear here!</div>
        </div>
      `;
    } else {
      feedHtml = otherChefsFeed.map((c, idx) => {
        const isUnseen = Boolean(c.hasUnseen);
        const relTime = formatStoryRelativeTime(c.latestStatusAt || c.latestCreatedAt);
        const cInitial = (c.chefName || 'Chef').charAt(0).toUpperCase();
        const avatarColor = getAvatarColor(c.chefId || 1);
        const origIdx = feed.indexOf(c);
        const clickIdx = origIdx !== -1 ? origIdx : idx;
        return `
          <div class="chat-status-item" onclick="window.openStoryViewer(${clickIdx}, 0)" title="View ${esc(c.chefName)}'s story">
            <div class="chat-status-avatar-ring ${isUnseen ? 'unseen' : 'viewed'}">
              ${c.chefAvatar
                ? `<img src="${esc(c.chefAvatar)}" class="chat-status-avatar-ring-img" alt="${esc(c.chefName)}" onerror="this.outerHTML='<div class=\\'chat-status-avatar-ring-initials\\' style=\\'background:${avatarColor};\\'>${esc(c.chefInitial || cInitial)}</div>';" />`
                : `<div class="chat-status-avatar-ring-initials" style="background:${avatarColor};">${esc(c.chefInitial || cInitial)}</div>`
              }
            </div>
            <div class="chat-status-item-info">
              <div class="chat-status-item-name-row">
                <span class="chat-status-item-name">
                  ${esc(c.chefName)}
                  <span style="display:inline-flex;align-items:center;padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:750;background:rgba(234,88,12,0.18);color:#ea580c;border:1px solid rgba(234,88,12,0.35);">Chef</span>
                </span>
              </div>
              <div class="chat-status-item-time ${isUnseen ? 'unseen' : ''}">
                ${relTime} • ${c.statuses?.length || 1} ${(c.statuses?.length || 1) === 1 ? 'update' : 'updates'}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    panel.innerHTML = `
      ${myStatusHtml}
      <div class="chat-status-section-header">
        <span>Recent Updates</span>
        ${otherChefsFeed.length > 0 ? `<span style="font-size:11px;font-weight:600;color:#ea580c;">${otherChefsFeed.length} Active</span>` : ''}
      </div>
      <div id="chatStatusFeedList" style="display:flex;flex-direction:column;gap:4px;">
        ${feedHtml}
      </div>
    `;
  };

  /* Modal Controls */
  window.openAddStatusModal = function () {
    const modal = document.getElementById('addStatusModal');
    if (!modal) return;
    window._chatState.newStatusFile = null;
    const fileInput = document.getElementById('statusFileInput');
    if (fileInput) fileInput.value = '';
    const caption = document.getElementById('statusCaptionInput');
    if (caption) caption.value = '';
    const previewWrap = document.getElementById('statusPreviewWrap');
    if (previewWrap) previewWrap.style.display = 'none';
    const dropzone = document.getElementById('statusDropzone');
    if (dropzone) dropzone.style.display = 'block';

    if (dropzone && !dropzone._dragAttached) {
      dropzone._dragAttached = true;
      ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.style.borderColor = '#ea580c';
          dropzone.style.background = 'rgba(234,88,12,0.12)';
        }, false);
      });
      ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.style.borderColor = '';
          dropzone.style.background = '';
        }, false);
      });
      dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt?.files;
        if (files && files.length > 0) {
          window.handleStatusFileSelected({ target: { files } });
        }
      }, false);
    }

    modal.classList.add('open');
    modal.style.display = 'flex';
  };

  window.closeAddStatusModal = function () {
    const modal = document.getElementById('addStatusModal');
    if (modal) {
      modal.classList.remove('open');
      modal.style.display = 'none';
    }
    window.clearSelectedStatusFile();
  };

  window.handleStatusFileSelected = function (e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 25 * 1024 * 1024) {
      if (typeof showToast === 'function') showToast('File too large. Max 25 MB allowed.', 'error');
      return;
    }
    window._chatState.newStatusFile = file;

    const dropzone = document.getElementById('statusDropzone');
    const previewWrap = document.getElementById('statusPreviewWrap');
    const previewMedia = document.getElementById('statusPreviewMedia');

    if (dropzone) dropzone.style.display = 'none';
    if (previewWrap && previewMedia) {
      previewWrap.style.display = 'flex';
      const isVideo = file.type.startsWith('video');
      const objectUrl = URL.createObjectURL(file);
      if (isVideo) {
        previewMedia.innerHTML = `<video src="${objectUrl}" class="chat-status-preview-media" controls autoplay muted></video>`;
      } else {
        previewMedia.innerHTML = `<img src="${objectUrl}" class="chat-status-preview-media" alt="Story preview" />`;
      }
    }
  };

  window.clearSelectedStatusFile = function () {
    window._chatState.newStatusFile = null;
    const fileInput = document.getElementById('statusFileInput');
    if (fileInput) fileInput.value = '';
    const previewWrap = document.getElementById('statusPreviewWrap');
    const dropzone = document.getElementById('statusDropzone');
    if (previewWrap) previewWrap.style.display = 'none';
    if (dropzone) dropzone.style.display = 'block';
  };

  window.publishNewChefStatus = async function () {
    if (!window._chatState.newStatusFile) {
      if (typeof showToast === 'function') showToast('Please select a photo or short video for your story.', 'warning');
      return;
    }

    const publishBtn = document.getElementById('statusPublishBtn');
    if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = 'Publishing...';
    }

    try {
      const formData = new FormData();
      formData.append('file', window._chatState.newStatusFile);
      const captionInput = document.getElementById('statusCaptionInput');
      if (captionInput && captionInput.value.trim()) {
        formData.append('caption', captionInput.value.trim());
      }
      const recipeSelect = document.getElementById('statusRecipeSelect');
      if (recipeSelect && recipeSelect.value) {
        formData.append('recipeId', recipeSelect.value);
      }

      const res = await window.RecipeApi.postChefStatus(formData);
      if (res && (res.id || res.statusId || res.ok || res.success || res.status)) {
        if (typeof showToast === 'function') showToast('Story published successfully! Active for 24 hours.', 'success');
        window.closeAddStatusModal();
        await window.loadChefStatuses(false);
      } else {
        const errMsg = res?.error || res?.message || 'Failed to publish story';
        if (typeof showToast === 'function') showToast(errMsg, 'error');
      }
    } catch (err) {
      console.warn('[Status] publish error:', err);
      if (typeof showToast === 'function') showToast('Could not publish story: ' + (err.message || 'Error'), 'error');
    } finally {
      if (publishBtn) {
        publishBtn.disabled = false;
        publishBtn.textContent = 'Publish Story (24h)';
      }
    }
  };

  /* ================= Fullscreen Story Viewer Controls ================= */
  window.openStoryViewer = function (chefIndex, storyIndex = 0) {
    const feed = window._chatState.statusFeed || [];
    if (!feed[chefIndex]) return;

    window._chatState.activeStoryViewer = {
      chefIndex,
      storyIndex,
      isMyStory: false,
      paused: false,
      timer: null,
      duration: 5000,
      elapsedTime: 0
    };

    const overlay = document.getElementById('chatStoryViewerOverlay');
    if (overlay) {
      overlay.classList.add('open');
      overlay.style.display = 'flex';
    }

    window.renderStoryCurrentSlide(storyIndex);
  };

  window.openMyStoryViewer = function (event) {
    if (event) event.stopPropagation();
    const myData = window._chatState.myStatusData || { statuses: [] };
    if (!myData.statuses || myData.statuses.length === 0) return;

    window._chatState.activeStoryViewer = {
      chefIndex: -1,
      storyIndex: 0,
      isMyStory: true,
      paused: false,
      timer: null,
      duration: 5000,
      elapsedTime: 0
    };

    const overlay = document.getElementById('chatStoryViewerOverlay');
    if (overlay) {
      overlay.classList.add('open');
      overlay.style.display = 'flex';
    }

    window.renderStoryCurrentSlide(0);
  };

  window.openStoryViewerByChefId = function (chefId, event) {
    if (event) event.stopPropagation();
    const currentUid = (typeof currentUser === 'function' ? currentUser()?.id : null) || window.RecipeApi.getCurrentUserId() || window._chatState.currentUser?.id;
    if (currentUid && String(chefId) === String(currentUid)) {
      return window.openMyStoryViewer(event);
    }

    const feed = window._chatState.statusFeed || [];
    const idx = feed.findIndex(c => String(c.chefId) === String(chefId));
    if (idx !== -1) {
      window.openStoryViewer(idx, 0);
    } else {
      if (typeof showToast === 'function') {
        showToast('No active kitchen stories from this chef right now.', 'info');
      }
    }
  };

  window.renderStoryCurrentSlide = function (storyIndex) {
    const vs = window._chatState.activeStoryViewer;
    if (!vs) return;

    if (vs.timer) {
      clearInterval(vs.timer);
      vs.timer = null;
    }

    let stories = [];
    let chefName = '';
    let chefAvatar = '';
    let chefId = null;

    if (vs.isMyStory) {
      stories = window._chatState.myStatusData?.statuses || [];
      chefName = 'My Kitchen Story';
      chefAvatar = getMyAvatarUrl();
      chefId = (typeof currentUser === 'function' ? currentUser()?.id : null) || window.RecipeApi.getCurrentUserId();
    } else {
      const feed = window._chatState.statusFeed || [];
      const chef = feed[vs.chefIndex];
      stories = chef?.statuses || [];
      chefName = chef?.chefName || 'Chef';
      chefAvatar = chef?.chefAvatar || '';
      chefId = chef?.chefId;
    }

    // Boundary check
    if (storyIndex >= stories.length) {
      if (vs.isMyStory) {
        return window.closeStoryViewer();
      } else {
        const feed = window._chatState.statusFeed || [];
        if (vs.chefIndex < feed.length - 1) {
          vs.chefIndex++;
          return window.renderStoryCurrentSlide(0);
        } else {
          return window.closeStoryViewer();
        }
      }
    }

    if (storyIndex < 0) {
      if (!vs.isMyStory && vs.chefIndex > 0) {
        vs.chefIndex--;
        const feed = window._chatState.statusFeed || [];
        const prevChef = feed[vs.chefIndex];
        const prevStories = prevChef?.statuses || [];
        return window.renderStoryCurrentSlide(Math.max(0, prevStories.length - 1));
      } else {
        storyIndex = 0;
      }
    }

    vs.storyIndex = storyIndex;
    const story = stories[storyIndex];
    if (!story) return window.closeStoryViewer();

    // 1. Progress Bar Segments
    const progressRow = document.getElementById('chatStoryProgressBarRow');
    if (progressRow) {
      progressRow.innerHTML = stories.map((s, i) => {
        let fillClass = '';
        let fillWidth = '0%';
        if (i < storyIndex) {
          fillClass = 'completed';
          fillWidth = '100%';
        }
        return `
          <div class="chat-story-segment">
            <div class="chat-story-segment-fill ${fillClass}" id="storySegmentFill_${i}" style="width:${fillWidth};"></div>
          </div>
        `;
      }).join('');
    }

    // 2. Header
    const header = document.getElementById('chatStoryHeader');
    if (header) {
      const relTime = formatStoryRelativeTime(story.createdAt);
      const initial = chefName.charAt(0).toUpperCase();
      const avatarColor = getAvatarColor(chefId || 1);

      header.innerHTML = `
        <div class="chat-story-chef-info">
          ${chefAvatar
            ? `<img src="${esc(chefAvatar)}" class="chat-story-chef-avatar" alt="${esc(chefName)}" onerror="this.outerHTML='<div class=\\'chat-story-chef-avatar-initials\\' style=\\'background:${avatarColor};\\'>${esc(initial)}</div>';" />`
            : `<div class="chat-story-chef-avatar-initials" style="background:${avatarColor};">${esc(initial)}</div>`
          }
          <div class="chat-story-chef-meta">
            <div class="chat-story-chef-name-row">
              <span class="chat-story-chef-name">${esc(chefName)}</span>
              <span style="font-size:10px;font-weight:750;background:rgba(234,88,12,0.3);color:#ffffff;border:1px solid rgba(255,255,255,0.3);border-radius:9999px;padding:1px 6px;flex-shrink:0;white-space:nowrap;">Chef</span>
            </div>
            <span class="chat-story-time">${relTime}</span>
          </div>
        </div>
        <div class="chat-story-header-actions">
          ${vs.isMyStory ? `
            <button type="button" class="chat-story-ctrl-btn" onclick="window.confirmDeleteStory(${story.id || story.statusId})" title="Delete this story" style="color:#ef4444;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          ` : ''}
          <button type="button" class="chat-story-ctrl-btn" onclick="window.closeStoryViewer()" title="Close viewer">
            ✕
          </button>
        </div>
      `;
    }

    // 3. Media Viewport
    const mediaSlot = document.getElementById('chatStoryMediaSlot');
    const isVideo = story.mediaType === 'video' || (story.mediaUrl && /\.(mp4|webm|mov)(\?.*)?$/i.test(story.mediaUrl));
    vs.duration = 5000;
    vs.elapsedTime = 0;
    vs.paused = false;

    if (mediaSlot) {
      if (isVideo) {
        mediaSlot.innerHTML = `
          <div class="chat-story-media-backdrop video-blur" style="background:#000;"></div>
          <video id="chatStoryActiveVideo" src="${esc(story.mediaUrl)}" class="chat-story-video" autoplay playsinline preload="auto"></video>
        `;
        const videoEl = document.getElementById('chatStoryActiveVideo');
        if (videoEl) {
          videoEl.onloadedmetadata = () => {
            if (videoEl.duration && !isNaN(videoEl.duration) && videoEl.duration > 0) {
              vs.duration = Math.max(3000, Math.floor(videoEl.duration * 1000));
            }
          };
          videoEl.onended = () => {
            window.advanceStoryViewer(1);
          };
          videoEl.play().catch(e => console.log('Autoplay deferred:', e));
        }
      } else {
        mediaSlot.innerHTML = `
          <div class="chat-story-media-backdrop" style="background-image: url('${esc(story.mediaUrl)}');"></div>
          <img src="${esc(story.mediaUrl)}" class="chat-story-img" alt="Kitchen story" />
        `;
      }
    }

    // 4. Caption Pill
    const captionWrap = document.getElementById('chatStoryCaptionWrap');
    const captionPill = document.getElementById('chatStoryCaptionPill');
    if (captionWrap && captionPill) {
      let captionHtml = '';
      if (story.caption) {
        captionHtml += `<div>${esc(story.caption)}</div>`;
      }
      if (story.recipeId && story.recipeTitle) {
        captionHtml += `
          <div style="margin-top:6px;">
            <a href="#/recipes/${story.recipeId}" class="chat-story-recipe-chip" onclick="window.closeStoryViewer()" title="View full recipe">
              🍳 <span>${esc(story.recipeTitle)}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"></path>
                <path d="M12 5l7 7-7 7"></path>
              </svg>
            </a>
          </div>
        `;
      }
      if (captionHtml) {
        captionPill.innerHTML = captionHtml;
        captionWrap.style.display = 'flex';
      } else {
        captionWrap.style.display = 'none';
      }
    }

    // 5. Bottom Bar
    const bottomBar = document.getElementById('chatStoryBottomBar');
    if (bottomBar) {
      if (vs.isMyStory) {
        const views = story.viewsCount || 0;
        bottomBar.innerHTML = `
          <div class="chat-story-owner-bar">
            <button type="button" class="chat-story-views-trigger" onclick="window.toggleStoryViewersDrawer()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              <span>Viewed by ${views}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="18 15 12 9 6 15"></polyline>
              </svg>
            </button>
          </div>
        `;
      } else {
        bottomBar.innerHTML = `
          <form class="chat-story-reply-form" onsubmit="window.sendStoryReply(event)">
            <input type="text" id="storyReplyInput" class="chat-story-reply-input" placeholder="Reply to ${esc(chefName)}..." maxlength="250" autocomplete="off" />
            <button type="submit" class="chat-story-send-btn" title="Send Reply">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        `;
      }
    }

    // 6. Record view if non-owner
    const currentStoryId = story.id || story.statusId;
    if (!vs.isMyStory && currentStoryId) {
      window.RecipeApi.markStatusViewed(currentStoryId).then(res => {
        if (res && res.viewsCount !== undefined) {
          story.viewsCount = res.viewsCount;
        }
        story.isViewed = true;
        const feed = window._chatState.statusFeed || [];
        const chef = feed[vs.chefIndex];
        if (chef && Array.isArray(chef.statuses) && chef.statuses.every(s => s.isViewed)) {
          chef.hasUnseen = false;
        }
        const hasAnyUnseen = feed.some(c => Boolean(c.hasUnseen));
        const navDot = document.getElementById('chatStatusNavDot');
        if (navDot) navDot.style.display = hasAnyUnseen ? 'block' : 'none';
      }).catch(e => console.warn('markStatusViewed error:', e));
    }

    window.startStoryProgressTimer();
  };

  window.startStoryProgressTimer = function () {
    const vs = window._chatState.activeStoryViewer;
    if (!vs) return;
    if (vs.timer) clearInterval(vs.timer);

    const stepMs = 50;
    vs.timer = setInterval(() => {
      if (!window._chatState.activeStoryViewer) {
        clearInterval(vs.timer);
        return;
      }
      if (vs.paused) return;

      vs.elapsedTime += stepMs;
      const pct = Math.min(100, (vs.elapsedTime / vs.duration) * 100);
      const fillEl = document.getElementById(`storySegmentFill_${vs.storyIndex}`);
      if (fillEl) {
        fillEl.style.width = pct + '%';
      }

      if (vs.elapsedTime >= vs.duration) {
        clearInterval(vs.timer);
        vs.timer = null;
        window.advanceStoryViewer(1);
      }
    }, stepMs);
  };

  window.advanceStoryViewer = function (direction) {
    const vs = window._chatState.activeStoryViewer;
    if (!vs) return;
    if (vs.timer) {
      clearInterval(vs.timer);
      vs.timer = null;
    }
    const nextIdx = vs.storyIndex + direction;
    window.renderStoryCurrentSlide(nextIdx);
  };

  window.pauseStoryViewer = function () {
    const vs = window._chatState.activeStoryViewer;
    if (!vs) return;
    vs.paused = true;
    const videoEl = document.getElementById('chatStoryActiveVideo');
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
  };

  window.resumeStoryViewer = function () {
    const vs = window._chatState.activeStoryViewer;
    if (!vs) return;
    vs.paused = false;
    const videoEl = document.getElementById('chatStoryActiveVideo');
    if (videoEl && videoEl.paused) {
      videoEl.play().catch(() => {});
    }
  };

  window.closeStoryViewer = function () {
    const overlay = document.getElementById('chatStoryViewerOverlay');
    if (overlay) {
      overlay.classList.remove('open');
      overlay.style.display = 'none';
    }

    const drawer = document.getElementById('chatStoryViewersDrawer');
    if (drawer) drawer.classList.remove('open');

    const videoEl = document.getElementById('chatStoryActiveVideo');
    if (videoEl) {
      videoEl.pause();
      videoEl.src = '';
    }

    const vs = window._chatState.activeStoryViewer;
    if (vs && vs.timer) {
      clearInterval(vs.timer);
    }
    window._chatState.activeStoryViewer = null;

    if (window._chatState.activeNavTab === 'status') {
      window.renderStatusPanel();
    } else {
      window.renderConversationsList();
    }
  };

  window.toggleStoryViewersDrawer = async function () {
    const drawer = document.getElementById('chatStoryViewersDrawer');
    if (!drawer) return;

    const isOpen = drawer.classList.contains('open');
    if (isOpen) {
      drawer.classList.remove('open');
      window.resumeStoryViewer();
      return;
    }

    window.pauseStoryViewer();
    drawer.classList.add('open');

    const listEl = document.getElementById('chatStoryViewersList');
    const titleEl = document.getElementById('chatStoryViewersTitle');
    if (listEl) {
      listEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;padding:24px;color:#a8a29e;gap:8px;">
          <div class="chat-spinner" style="width:18px;height:18px;"></div>
          <span style="font-size:12.5px;">Loading viewers...</span>
        </div>
      `;
    }

    const vs = window._chatState.activeStoryViewer;
    if (!vs || !vs.isMyStory) return;
    const myStatuses = window._chatState.myStatusData?.statuses || [];
    const story = myStatuses[vs.storyIndex];
    if (!story) return;

    try {
      const storyIdToFetch = story.id || story.statusId;
      const data = await window.RecipeApi.getStatusViewers(storyIdToFetch);
      const viewers = Array.isArray(data?.viewers) ? data.viewers : [];
      if (titleEl) {
        titleEl.textContent = `Viewed by ${viewers.length}`;
      }

      if (viewers.length === 0) {
        if (listEl) {
          listEl.innerHTML = `
            <div style="text-align:center;padding:28px 12px;color:#78716c;font-size:13px;">
              <div style="font-size:24px;margin-bottom:6px;">👁️</div>
              No one has viewed this story yet.
            </div>
          `;
        }
        return;
      }

      if (listEl) {
        listEl.innerHTML = viewers.map(v => {
          const vUsername = v.userName || v.username || 'User';
          const vAvatar = v.userAvatar || v.avatar || '';
          const vInitial = vUsername.charAt(0).toUpperCase();
          const vColor = getAvatarColor(v.userId || 1);
          const vTime = formatStoryRelativeTime(v.viewedAt);
          return `
            <div class="chat-story-viewer-row">
              <div class="chat-story-viewer-user">
                ${vAvatar
                  ? `<img src="${esc(vAvatar)}" class="chat-story-viewer-avatar" alt="${esc(vUsername)}" onerror="this.outerHTML='<div class=\\'chat-story-viewer-avatar-initials\\' style=\\'background:${vColor};\\'>${esc(vInitial)}</div>';" />`
                  : `<div class="chat-story-viewer-avatar-initials" style="background:${vColor};">${esc(vInitial)}</div>`
                }
                <div class="chat-story-viewer-meta">
                  <div class="chat-story-viewer-name">${esc(vUsername)}</div>
                  <div class="chat-story-viewer-time">${vTime}</div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = `<div style="text-align:center;padding:20px;color:#ef4444;font-size:12.5px;">Could not load viewers.</div>`;
      }
    }
  };

  window.confirmDeleteStory = function (statusId) {
    window.pauseStoryViewer();
    window.showChatConfirmDialog({
      title: 'Delete Kitchen Story?',
      message: 'Are you sure you want to delete this story? It will be permanently removed for all viewers.',
      confirmText: 'Delete Story',
      type: 'danger',
      onConfirm: async () => {
        try {
          const res = await window.RecipeApi.deleteChefStatus(statusId);
          if (res && (res.ok || res.success)) {
            if (typeof showToast === 'function') showToast('Story deleted', 'info');
            await window.loadChefStatuses(false);
            const vs = window._chatState.activeStoryViewer;
            if (vs && vs.isMyStory) {
              const myStatuses = window._chatState.myStatusData?.statuses || [];
              if (myStatuses.length === 0) {
                window.closeStoryViewer();
              } else {
                const nextIdx = Math.min(vs.storyIndex, myStatuses.length - 1);
                window.renderStoryCurrentSlide(nextIdx);
              }
            }
          } else {
            if (typeof showToast === 'function') showToast('Could not delete story: ' + (res?.message || 'Error'), 'error');
            window.resumeStoryViewer();
          }
        } catch (e) {
          if (typeof showToast === 'function') showToast('Could not delete story: ' + (e.message || 'Error'), 'error');
          window.resumeStoryViewer();
        }
      }
    });
  };

  window.sendStoryReply = async function (e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const input = document.getElementById('storyReplyInput');
    if (!input || !input.value.trim()) return;

    const text = input.value.trim();
    const vs = window._chatState.activeStoryViewer;
    if (!vs || vs.isMyStory) return;

    const feed = window._chatState.statusFeed || [];
    const chef = feed[vs.chefIndex];
    if (!chef || !chef.chefId) return;

    const chefId = chef.chefId;
    const stories = Array.isArray(chef.statuses) ? chef.statuses : (Array.isArray(chef.stories) ? chef.stories : []);
    const currentStory = stories[vs.storyIndex] || stories[0] || {};
    const storyMediaUrl = currentStory.mediaUrl || currentStory.MediaUrl || currentStory.imageUrl || currentStory.ImageUrl || '';
    const storyMediaType = (currentStory.mediaType === 'video' || currentStory.MediaType === 'video' || (storyMediaUrl && /\.(mp4|webm|mov)(\?.*)?$/i.test(storyMediaUrl))) ? 'video' : 'image';
    const storyCaption = currentStory.caption || currentStory.Caption || currentStory.recipeTitle || 'Kitchen Story';
    const chefDisplayName = chef.chefName || chef.ChefName || 'Chef';

    // Embed rich metadata into the reply format: [[STORY_REPLY|chefName|caption|mediaUrl|mediaType]]replyText
    const replyPayload = `[[STORY_REPLY|${chefDisplayName}|${storyCaption}|${storyMediaUrl}|${storyMediaType}]]${text}`;

    try {
      input.disabled = true;
      const res = await window.RecipeApi.startChat(chefId);
      if (res && res.conversationId) {
        const fd = new FormData();
        fd.append('MessageText', replyPayload);
        await window.RecipeApi.sendChatMessage(res.conversationId, fd);
        if (typeof showToast === 'function') {
          showToast('Reply sent to ' + chefDisplayName + '!', 'success');
        }
        window.closeStoryViewer();
        window.switchChatNavTab('chats');
        const meta = {
          id: Number(res.conversationId),
          otherUserId: Number(chefId),
          otherUserName: chef.chefName || 'Chef',
          otherUserAvatar: chef.chefAvatar || '',
          otherUserRole: 'Chef',
          isChef: true,
          isOnline: Boolean(chef.isOnline)
        };
        window.selectConversation(res.conversationId, meta);
        await window.loadConversations(true);
      } else {
        throw new Error(res?.error || res?.message || 'Failed to send reply');
      }
    } catch (err) {
      console.error('[Story] Reply error:', err);
      if (typeof showToast === 'function') {
        showToast('Could not send reply: ' + (err.message || 'Error'), 'error');
      }
      if (input) input.disabled = false;
    }
  };

  // Keyboard Navigation for Story Viewer
  if (typeof window !== 'undefined' && !window._chatStoryKeyHandlerAttached) {
    window._chatStoryKeyHandlerAttached = true;
    window.addEventListener('keydown', (e) => {
      const overlay = document.getElementById('chatStoryViewerOverlay');
      if (!overlay || overlay.style.display === 'none') return;

      if (e.key === 'Escape') {
        window.closeStoryViewer();
      } else if (e.key === 'ArrowRight') {
        window.advanceStoryViewer(1);
      } else if (e.key === 'ArrowLeft') {
        window.advanceStoryViewer(-1);
      } else if (e.key === ' ') {
        const vs = window._chatState.activeStoryViewer;
        if (vs) {
          if (vs.paused) window.resumeStoryViewer();
          else window.pauseStoryViewer();
        }
      }
    });
  }

})();
