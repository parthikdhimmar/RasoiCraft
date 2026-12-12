import { useEffect, useState } from "react";
import { resolveImg } from "../lib/api";

export default function CategoryModal({ open, category, onClose, onSave }) {
  const isEdit = Boolean(category);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [veg, setVeg] = useState(true);
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(category?.name || "");
    setSlug(category?.id || "");
    setVeg(category ? Boolean(category.veg) : true);
    setDesc(category?.desc || "");
    setFile(null);
    setPreview(category?.img ? resolveImg(category.img) : "");
    setError("");
  }, [open, category]);

  if (!open) return null;

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }
    if (!isEdit && !file) {
      setError("Please upload a category image.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("Name", name.trim());
      if (!isEdit) {
        fd.append("Id", slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"));
      }
      fd.append("Veg", veg ? "true" : "false");
      fd.append("Desc", desc.trim());
      if (file) fd.append("ImageFile", file);
      await onSave(fd, isEdit ? category.id : null);
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rc-modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="rc-modal rc-modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="rc-modal-head">
          <div>
            <span className="rc-eyebrow">{isEdit ? `EDIT CATEGORY • ${category.id}` : "NEW CATEGORY"}</span>
            <h3>{isEdit ? `Edit "${category.name}"` : "Add New Category"}</h3>
          </div>
          <button type="button" className="rc-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="rc-form">
          {error ? <div className="rc-form-error">{error}</div> : null}

          <label className="rc-field">
            <span>Category Name *</span>
            <input
              type="text"
              className="rc-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Gujarati Specials"
              required
            />
          </label>

          {!isEdit ? (
            <label className="rc-field">
              <span>Slug / ID (optional)</span>
              <input
                type="text"
                className="rc-input"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated-from-name"
              />
            </label>
          ) : null}

          <div className="rc-field">
            <span>Dietary Type *</span>
            <div className="rc-pills">
              <button
                type="button"
                className={`rc-pill ${veg ? "active veg" : ""}`}
                onClick={() => setVeg(true)}
              >
                Vegetarian
              </button>
              <button
                type="button"
                className={`rc-pill ${!veg ? "active nonveg" : ""}`}
                onClick={() => setVeg(false)}
              >
                Non-Vegetarian
              </button>
            </div>
          </div>

          <label className="rc-field">
            <span>Description</span>
            <textarea
              rows={3}
              className="rc-textarea"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Short category description..."
            />
          </label>

          <label className="rc-field">
            <span>Category Image {isEdit ? "(optional replacement)" : "*"}</span>
            <input type="file" accept="image/*" className="rc-input" onChange={handleFile} />
            {preview ? (
              <div className="rc-preview-box">
                <img src={preview} alt="Preview" />
              </div>
            ) : null}
          </label>

          <div className="rc-form-actions">
            <button type="button" className="rc-btn rc-btn-ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="rc-btn rc-btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Category"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
