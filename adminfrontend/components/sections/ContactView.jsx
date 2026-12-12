import React, { useMemo, useState } from "react";
import { formatDateTime } from "../../lib/api";
import NavIcon from "../NavIcon";

export default function ContactView({
  contacts = [],
  onOpenContact,
  onToggleRead,
  onRequestDelete,
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (filter === "unread" && c.isRead) return false;
      if (filter === "read" && !c.isRead) return false;
      if (!q) return true;
      return `${c.id} ${c.name || ""} ${c.email || ""} ${c.subject || ""} ${c.message || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [contacts, filter, search]);

  const unreadCount = contacts.filter((c) => !c.isRead).length;

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Contact Message Records ({filtered.length})</h2>
          <p className="rc-section-sub">
            Click any message card to read the full inquiry (automatically marks unread messages as read).
          </p>
        </div>
        <div className="rc-toolbar-right">
          <div className="rc-pills">
            <button
              type="button"
              className={`rc-pill ${filter === "all" ? "active" : ""}`}
              onClick={() => setFilter("all")}
            >
              All ({contacts.length})
            </button>
            <button
              type="button"
              className={`rc-pill ${filter === "unread" ? "active" : ""}`}
              onClick={() => setFilter("unread")}
            >
              Unread ({unreadCount})
            </button>
            <button
              type="button"
              className={`rc-pill ${filter === "read" ? "active" : ""}`}
              onClick={() => setFilter("read")}
            >
              Read ({contacts.length - unreadCount})
            </button>
          </div>
          <div className="rc-search-box">
            <span className="rc-search-ico">
              <NavIcon name="search" size={14} />
            </span>
            <input
              type="search"
              className="rc-input"
              placeholder="Search id, sender, subject..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rc-card rc-empty">No contact message records match your filter.</div>
      ) : (
        <div className="rc-record-grid">
          {filtered.map((msg) => (
            <article
              key={msg.id}
              className={`rc-record-card rc-clickable-card ${!msg.isRead ? "rc-card-unread" : ""}`}
              onClick={() => onOpenContact?.(msg)}
            >
              <div className="rc-record-top">
                <div className="rc-id-strip">
                  <span className="rc-id-pill">id: {msg.id}</span>
                  <span className={`rc-badge ${msg.isRead ? "neutral" : "accent"}`}>
                    {msg.isRead ? "Read" : "Unread"}
                  </span>
                </div>
                <span className="rc-muted">{formatDateTime(msg.createdAt)}</span>
              </div>

              <div>
                <h3 className="rc-record-title">{msg.subject || "No Subject"}</h3>
                <div className="rc-record-sub">
                  {msg.name} • {msg.email}
                </div>
              </div>

              <div className="rc-quote-box">{msg.message}</div>

              <div className="rc-record-foot" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="rc-btn rc-btn-ghost rc-btn-sm"
                  onClick={() => onToggleRead?.(msg)}
                >
                  {msg.isRead ? "Mark Unread" : "Mark Read"}
                </button>
                <button
                  type="button"
                  className="rc-btn rc-btn-danger-ghost rc-btn-sm"
                  onClick={() => onRequestDelete?.(msg)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
