import { useEffect } from "react";
import NavIcon from "./NavIcon";

export default function AlertDialog({
  open,
  title,
  message,
  itemName,
  confirmLabel = "Delete Permanently",
  cancelLabel = "Cancel",
  loading = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !loading && onCancel) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="rc-modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="rcAlertTitle"
      onClick={() => !loading && onCancel && onCancel()}
    >
      <div className="rc-alert-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="rc-alert-icon">
          <NavIcon name="alert" size={26} />
        </div>
        <h3 id="rcAlertTitle">{title || "Confirm Deletion"}</h3>
        {itemName ? <div className="rc-alert-target">{itemName}</div> : null}
        <p>{message || "This action permanently removes this record from the database and cannot be undone."}</p>
        <div className="rc-alert-actions">
          <button
            type="button"
            className="rc-btn rc-btn-ghost"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="rc-btn rc-btn-danger"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
