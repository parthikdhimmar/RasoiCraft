import { useEffect, useRef, useState } from "react";

export default function SelectDropdown({
  value,
  options = [],
  onChange,
  placeholder = "Select...",
  minWidth = 195,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const activeOption = options.find((opt) => String(opt.value) === String(value));
  const displayLabel = activeOption ? activeOption.label : placeholder;

  return (
    <div
      ref={rootRef}
      className={`rc-dd ${open ? "is-open" : ""}`}
      style={{ minWidth }}
    >
      <button
        type="button"
        className="rc-dd-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="rc-dd-label">{displayLabel}</span>
        <svg
          className="rc-dd-chevron"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className="rc-dd-menu" role="listbox">
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`rc-dd-option ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
              >
                <span className="rc-dd-opt-text">{opt.label}</span>
                {isSelected ? <span className="rc-dd-check">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

