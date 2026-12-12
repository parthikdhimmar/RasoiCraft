import { useMemo, useState, useRef } from "react";
import { formatDateTime, formatRupee, resolveImg } from "../../lib/api";
import NavIcon from "../NavIcon";
import SelectDropdown from "../SelectDropdown";

const PLACEMENT_OPTIONS = [
  { value: "HomeBanner", label: "Home Page Banner (₹999/7d • ₹2,999/30d)" },
  { value: "OpenRecipe", label: "Open Recipe Inline Strip (₹699/7d • ₹1,999/30d)" },
  { value: "RecipesSidebar", label: "All Recipes Sidebar (₹599/7d • ₹1,499/30d)" },
];

const DURATION_OPTIONS = [
  { value: "7", label: "7 Days" },
  { value: "30", label: "30 Days" },
  { value: "90", label: "90 Days" },
];

const BRAND_PRESETS = [
  {
    title: "Everest Royal Garam Masala",
    description: "Stone-ground authentic spices with rich aroma — Special 15% discount for RasoiCraft chefs.",
    targetUrl: "https://www.everestspices.com",
    ctaText: "Shop Spices",
    placement: "HomeBanner",
    durationDays: "30",
    chargeAmount: "2999",
    imageUrl: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=800&auto=format&fit=crop&q=80",
  },
  {
    title: "Amul Pure Cow Ghee & Butter",
    description: "Taste the golden goodness in your curries, parathas & sweets with 100% pure dairy.",
    targetUrl: "https://amul.com",
    ctaText: "Order Amul",
    placement: "OpenRecipe",
    durationDays: "30",
    chargeAmount: "1999",
    imageUrl: "https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=800&auto=format&fit=crop&q=80",
  },
  {
    title: "Prestige Svachh Tri-Ply Cooker",
    description: "Spill-proof deep lid engineered for modern Indian home cooking. 5 Year warranty.",
    targetUrl: "https://prestigesmartkitchen.com",
    ctaText: "Explore Cookware",
    placement: "RecipesSidebar",
    durationDays: "30",
    chargeAmount: "1499",
    imageUrl: "https://images.unsplash.com/photo-1584990347449-3995874c9354?w=800&auto=format&fit=crop&q=80",
  },
  {
    title: "Tata Sampann Unpolished Dals",
    description: "Rich in natural protein, sourced directly from certified farms with no artificial polish.",
    targetUrl: "https://www.tatasampann.com",
    ctaText: "Discover Sampann",
    placement: "HomeBanner",
    durationDays: "30",
    chargeAmount: "2999",
    imageUrl: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&auto=format&fit=crop&q=80",
  },
];

export default function AdsManagerView({ ads = [], onCreateAd, onTogglePublish, onDeleteAd }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [ctaText, setCtaText] = useState("Visit Sponsor");
  const [placement, setPlacement] = useState("HomeBanner");
  const [durationDays, setDurationDays] = useState("30");
  const [chargeAmount, setChargeAmount] = useState("2999");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [isPublished, setIsPublished] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);

  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const handlePlacementChange = (val) => {
    setPlacement(val);
    const days = Number(durationDays);
    if (val === "HomeBanner") setChargeAmount(days <= 7 ? "999" : days <= 30 ? "2999" : "7999");
    else if (val === "OpenRecipe") setChargeAmount(days <= 7 ? "699" : days <= 30 ? "1999" : "5499");
    else setChargeAmount(days <= 7 ? "599" : days <= 30 ? "1499" : "3999");
  };

  const handleDurationChange = (val) => {
    setDurationDays(val);
    const days = Number(val);
    if (placement === "HomeBanner") setChargeAmount(days <= 7 ? "999" : days <= 30 ? "2999" : "7999");
    else if (placement === "OpenRecipe") setChargeAmount(days <= 7 ? "699" : days <= 30 ? "1999" : "5499");
    else setChargeAmount(days <= 7 ? "599" : days <= 30 ? "1499" : "3999");
  };

  const applyPreset = (preset) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setTargetUrl(preset.targetUrl);
    setCtaText(preset.ctaText);
    setPlacement(preset.placement);
    setDurationDays(preset.durationDays);
    setChargeAmount(preset.chargeAmount);
    setImageUrl(preset.imageUrl);
    setImageFile(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("Title", title.trim());
      fd.append("Description", description.trim());
      fd.append("TargetUrl", targetUrl.trim());
      fd.append("CtaText", ctaText.trim() || "Visit Sponsor");
      fd.append("Placement", placement);
      fd.append("ChargeAmount", String(Number(chargeAmount || 0)));
      fd.append("DurationDays", String(Number(durationDays || 30)));
      fd.append("IsPublished", isPublished ? "true" : "false");
      if (imageFile) fd.append("ImageFile", imageFile);
      else if (imageUrl.trim()) fd.append("ImageUrl", imageUrl.trim());

      await onCreateAd(fd);
      setTitle("");
      setDescription("");
      setTargetUrl("");
      setImageUrl("");
      setImageFile(null);
    } finally {
      setSaving(false);
    }
  };

  // Performance telemetry
  const stats = useMemo(() => {
    const total = ads.length;
    const now = new Date();
    const active = ads.filter((a) => a.isPublished && new Date(a.endsAt) >= now).length;
    const totalRevenue = ads.reduce((sum, a) => sum + Number(a.chargeAmount || 0), 0);
    const totalImpressions = ads.reduce((sum, a) => sum + Number(a.impressionsCount || 0), 0);
    const totalClicks = ads.reduce((sum, a) => sum + Number(a.clicksCount || 0), 0);
    const avgCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : "0.00";
    return { total, active, totalRevenue, totalImpressions, totalClicks, avgCtr };
  }, [ads]);

  const filteredAds = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    return ads.filter((a) => {
      const isLive = a.isPublished && new Date(a.endsAt) >= now;
      if (filter === "active" && !isLive) return false;
      if (filter === "paused" && a.isPublished) return false;
      if (filter === "home" && a.placement !== "HomeBanner") return false;
      if (filter === "recipe" && a.placement !== "OpenRecipe") return false;
      if (filter === "sidebar" && a.placement !== "RecipesSidebar") return false;
      if (!q) return true;
      return `${a.title} ${a.description} ${a.targetUrl} ${a.placement}`.toLowerCase().includes(q);
    });
  }, [ads, filter, query]);

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Sponsored Ads Management &amp; Revenue Hub ({ads.length})</h2>
          <p className="rc-section-sub">
            100% company-retained ad inventory. Monetize non-Gold traffic on Home Page, Recipe Sidebar, and Open Recipe inline slots while Gold members enjoy a 100% ad-free experience.
          </p>
        </div>
      </div>

      {/* Network KPI Cards */}
      <div className="rc-kpi-grid">
        <div className="rc-kpi-card tone-emerald">
          <span>Total Ad Revenue</span>
          <strong>{formatRupee(stats.totalRevenue)}</strong>
          <small>100% Company Retained Profit</small>
        </div>
        <div className="rc-kpi-card tone-orange">
          <span>Active Ad Campaigns</span>
          <strong>{stats.active}</strong>
          <small>{stats.total} total booked ads</small>
        </div>
        <div className="rc-kpi-card tone-blue">
          <span>Total Impressions</span>
          <strong>{stats.totalImpressions.toLocaleString("en-IN")}</strong>
          <small>Verified banner views</small>
        </div>
        <div className="rc-kpi-card tone-purple">
          <span>Total Sponsor Clicks</span>
          <strong>{stats.totalClicks.toLocaleString("en-IN")}</strong>
          <small>Outbound brand visits</small>
        </div>
        <div className="rc-kpi-card tone-amber">
          <span>Average CTR</span>
          <strong>{stats.avgCtr}%</strong>
          <small>Click-through conversion</small>
        </div>
      </div>

      {/* 1-Click Brand Preset Quick Launchers */}
      <div className="rc-panel" style={{ marginTop: 20, marginBottom: 20 }}>
        <div className="rc-panel-head" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="rc-panel-title" style={{ fontSize: "1rem" }}>⚡ Quick-Fill Brand Presets (1-Click Fill)</h3>
            <p className="rc-panel-sub">Select an Indian culinary brand to instantly auto-fill creative copy, pricing &amp; banner URL:</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {BRAND_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              className="rc-btn rc-btn-ghost rc-btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", border: "1px solid rgba(255,255,255,0.12)" }}
              onClick={() => applyPreset(p)}
            >
              <span>{p.title.split(" ")[0] === "Everest" ? "🌶️" : p.title.split(" ")[0] === "Amul" ? "🧈" : p.title.split(" ")[0] === "Prestige" ? "🍳" : "🌾"}</span>
              <strong>{p.title.split(" ").slice(0, 2).join(" ")}</strong>
              <span className="rc-muted-xs">({p.placement === "HomeBanner" ? "Home" : p.placement === "OpenRecipe" ? "Recipe" : "Sidebar"} • ₹{p.chargeAmount})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Create / Edit Form Grid */}
      <form onSubmit={handleSubmit} className="rc-panel" style={{ marginBottom: 24 }}>
        <div className="rc-panel-head">
          <div>
            <h3 className="rc-panel-title">Publish New Sponsored Campaign</h3>
            <p className="rc-panel-sub">Specify brand details, placement slot, duration and billing amount</p>
          </div>
        </div>

        <div className="rc-ad-form-grid">
          <div className="rc-field">
            <label>Ad Title *</label>
            <input
              type="text"
              className="rc-input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Everest Royal Garam Masala"
            />
          </div>
          <div className="rc-field">
            <label>Destination Brand URL *</label>
            <input
              type="url"
              className="rc-input"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://sponsor-brand.com/offer"
            />
          </div>
          <div className="rc-field">
            <label>Placement Slot</label>
            <SelectDropdown value={placement} onChange={handlePlacementChange} options={PLACEMENT_OPTIONS} />
          </div>
          <div className="rc-field">
            <label>Campaign Duration</label>
            <SelectDropdown value={durationDays} onChange={handleDurationChange} options={DURATION_OPTIONS} />
          </div>
          <div className="rc-field">
            <label>Sponsor Fee Charged (₹ to Company Profit)</label>
            <input
              type="number"
              min="0"
              className="rc-input"
              value={chargeAmount}
              onChange={(e) => setChargeAmount(e.target.value)}
            />
          </div>
          <div className="rc-field">
            <label>CTA Button Text</label>
            <input
              type="text"
              className="rc-input"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              placeholder="Shop Now / Visit Sponsor"
            />
          </div>
          <div className="rc-field" style={{ gridColumn: "1 / -1" }}>
            <label>Ad Description / Offer Details</label>
            <input
              type="text"
              className="rc-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Freshly stone-ground spices — 15% off for RasoiCraft cooks"
            />
          </div>
          {/* Enhanced Attach Banner Creative Layout / Dropzone */}
          <div className="rc-field" style={{ gridColumn: "1 / -1" }}>
            <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: "0.92rem", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span>🖼️</span> Ad Banner Creative *
              </span>
              <span className="rc-muted-xs">Supported: PNG, JPG, WEBP • Recommended: 1200×400 (Home), 800×240 (Strip)</span>
            </label>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setImageFile(file);
                  setImageUrl("");
                }
              }}
            />

            {(imageFile || imageUrl) ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  padding: "16px 18px",
                  borderRadius: 12,
                  background: "rgba(234, 88, 12, 0.04)",
                  border: "1.5px solid rgba(234, 88, 12, 0.35)",
                  flexWrap: "wrap"
                }}
              >
                <div
                  style={{
                    width: 140,
                    height: 80,
                    borderRadius: 8,
                    overflow: "hidden",
                    background: "#18181b",
                    flexShrink: 0,
                    boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
                    border: "1px solid rgba(255,255,255,0.1)"
                  }}
                >
                  <img
                    src={imageFile ? URL.createObjectURL(imageFile) : resolveImg(imageUrl)}
                    alt="Attached Banner"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&auto=format&fit=crop&q=80";
                    }}
                  />
                </div>

                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span className="rc-badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "#10b981", fontWeight: 700 }}>
                      ✓ Creative Attached
                    </span>
                    <span className="rc-badge" style={{ fontSize: 11 }}>
                      {imageFile ? "Device Upload" : "Web Asset"}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text)", wordBreak: "break-all" }}>
                    {imageFile ? imageFile.name : imageUrl}
                  </div>
                  <div className="rc-muted-xs" style={{ marginTop: 3 }}>
                    {imageFile
                      ? `${(imageFile.size / 1024).toFixed(1)} KB • Ready for instant upload`
                      : "Referenced via URL"}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Change Image
                  </button>
                  <button
                    type="button"
                    className="rc-btn rc-btn-ghost rc-btn-sm"
                    style={{ color: "#f87171", border: "1px solid rgba(239, 68, 68, 0.3)" }}
                    onClick={() => {
                      setImageFile(null);
                      setImageUrl("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                  >
                    ✕ Remove
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) {
                    setImageFile(file);
                    setImageUrl("");
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: isDragging ? "2px dashed #ea580c" : "2px dashed var(--border)",
                  background: isDragging ? "rgba(234, 88, 12, 0.08)" : "var(--bg-elev-2)",
                  borderRadius: 12,
                  padding: "28px 20px",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.2s ease"
                }}
              >
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(234, 88, 12, 0.12)", color: "#ea580c", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text)", marginBottom: 4 }}>
                  Attach Ad Banner Creative
                </div>
                <p className="rc-muted-xs" style={{ maxWidth: 380, margin: "0 auto 12px" }}>
                  Drag &amp; drop banner image file here, or click to browse from your device
                </p>
                <span className="rc-btn rc-btn-sm" style={{ background: "#ea580c", color: "#fff", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span>Browse Image File</span>
                </span>
              </div>
            )}

            {/* Clean Paste URL option */}
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10 }}>
              <span className="rc-muted-xs" style={{ whiteSpace: "nowrap" }}>Or paste image URL / path:</span>
              <input
                type="text"
                className="rc-input"
                style={{ flex: 1, height: 36, fontSize: "0.85rem" }}
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (e.target.value) setImageFile(null);
                }}
                placeholder="https://... or /images/paneer-butter-masala.jpg"
              />
            </div>
          </div>
        </div>

        {/* Live Preview Card */}
        {(title || imageUrl || imageFile) && (
          <div style={{ marginTop: 18, padding: "14px 18px", borderRadius: 12, background: "var(--bg-elev-2)", border: "1px dashed rgba(234,88,12,0.35)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span className="rc-badge" style={{ background: "rgba(234,88,12,0.15)", color: "#ea580c", fontWeight: 700 }}>
                Live Front-End Preview ({placement})
              </span>
              <span className="rc-muted-xs">Displayed on public website</span>
            </div>
            <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              {(imageFile || imageUrl) ? (
                <img
                  src={imageFile ? URL.createObjectURL(imageFile) : resolveImg(imageUrl)}
                  alt="Preview"
                  style={{ width: 130, height: 75, objectFit: "cover", borderRadius: 8, boxShadow: "0 2px 10px rgba(0,0,0,0.35)" }}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&auto=format&fit=crop&q=80";
                  }}
                />
              ) : null}
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text)" }}>{title || "Brand Title Here"}</div>
                <div className="rc-muted-xs" style={{ margin: "3px 0 8px" }}>{description || "Promotional description will be shown here..."}</div>
                <span className="rc-badge accent" style={{ fontSize: "0.78rem" }}>{ctaText || "Visit Sponsor"} &rarr;</span>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18, flexWrap: "wrap", gap: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <span>Publish immediately on public website</span>
          </label>
          <button type="submit" className="rc-btn rc-btn-primary" disabled={saving}>
            <NavIcon name="plus" size={15} />
            <span>{saving ? "Publishing Ad..." : "Publish Sponsored Ad"}</span>
          </button>
        </div>
      </form>

      {/* Campaigns Registry */}
      <div className="rc-panel">
        <div className="rc-panel-head" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {[
              { id: "all", label: `All Ads (${ads.length})` },
              { id: "active", label: `Active (${stats.active})` },
              { id: "paused", label: `Paused (${stats.total - stats.active})` },
              { id: "home", label: "Home Banner" },
              { id: "recipe", label: "Recipe Strip" },
              { id: "sidebar", label: "Sidebar" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                className={`rc-btn rc-btn-sm ${filter === btn.id ? "rc-btn-primary" : "rc-btn-ghost"}`}
                onClick={() => setFilter(btn.id)}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div style={{ minWidth: 260 }}>
            <input
              type="text"
              className="rc-input rc-input-sm"
              placeholder="Search by title, url, placement..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredAds.length === 0 ? (
          <div className="rc-empty">
            {ads.length === 0
              ? "No sponsored ads created yet. Use the quick-fill brand presets above to publish your first campaign in 1 click."
              : "No campaigns match the selected filter."}
          </div>
        ) : (
          <div className="rc-cards-grid" style={{ marginTop: 14 }}>
            {filteredAds.map((ad) => {
              const now = new Date();
              const isLive = ad.isPublished && new Date(ad.endsAt) >= now;
              const ctr = (ad.impressionsCount ?? 0) > 0 ? (((ad.clicksCount ?? 0) / ad.impressionsCount) * 100).toFixed(1) : "0.0";
              return (
                <article key={ad.id} className={`rc-record-card ${!isLive ? "rc-card-expired" : ""}`}>
                  <div className="rc-record-head">
                    <div className="rc-record-thumb" style={{ width: 80, height: 60, borderRadius: 8, overflow: "hidden" }}>
                      <img src={resolveImg(ad.imageUrl)} alt={ad.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                    <div className="rc-record-main">
                      <div className="rc-id-strip">
                        <span className="rc-id-pill">Ad #{ad.id}</span>
                        <span className={`rc-badge ${isLive ? "veg" : "nonveg"}`}>
                          {isLive ? "● Active Campaign" : ad.isPublished ? "● Expired" : "● Paused"}
                        </span>
                        <span className="rc-slug-pill">{ad.placement}</span>
                      </div>
                      <h3 className="rc-record-title" style={{ marginTop: 4 }}>{ad.title}</h3>
                    </div>
                  </div>

                  {ad.description ? (
                    <div className="rc-card-sub" style={{ margin: "8px 0", fontSize: "0.85rem" }}>
                      {ad.description}
                    </div>
                  ) : null}

                  <div className="rc-card-metrics">
                    <div className="rc-metric-cell">
                      <span>Company Earned</span>
                      <strong style={{ color: "#10b981" }}>{formatRupee(ad.chargeAmount)}</strong>
                    </div>
                    <div className="rc-metric-cell">
                      <span>Duration</span>
                      <strong>{ad.durationDays} Days</strong>
                    </div>
                    <div className="rc-metric-cell">
                      <span>Impressions</span>
                      <strong>{(ad.impressionsCount ?? 0).toLocaleString()}</strong>
                    </div>
                    <div className="rc-metric-cell">
                      <span>Clicks (CTR)</span>
                      <strong>{ad.clicksCount ?? 0} <small style={{ color: "#f59e0b" }}>({ctr}%)</small></strong>
                    </div>
                  </div>

                  <div className="rc-timeline-box" style={{ padding: "10px 12px", borderRadius: 8, margin: "10px 0", fontSize: "0.8rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span className="rc-muted">Flight Period:</span>
                      <strong>{formatDateTime(ad.startsAt)} &rarr; {formatDateTime(ad.endsAt)}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="rc-muted">Destination:</span>
                      <a href={ad.targetUrl} target="_blank" rel="noreferrer" className="rc-inline-link" style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {ad.targetUrl || "—"} &rarr;
                      </a>
                    </div>
                  </div>

                  <div className="rc-record-foot">
                    <button
                      type="button"
                      className={`rc-btn rc-btn-sm ${ad.isPublished ? "rc-btn-ghost" : "rc-btn-primary"}`}
                      onClick={() => onTogglePublish(ad)}
                    >
                      {ad.isPublished ? "Pause Campaign" : "Resume Campaign"}
                    </button>
                    <button
                      type="button"
                      className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                      onClick={() => onDeleteAd(ad)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
