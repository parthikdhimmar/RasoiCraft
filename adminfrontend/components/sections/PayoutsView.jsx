import { useMemo, useState } from "react";
import { formatDateTime, formatRupee } from "../../lib/api";
import SelectDropdown from "../SelectDropdown";

export default function PayoutsView({ payouts = [], onProcessPayout, onOpenUserById }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [decisionModal, setDecisionModal] = useState(null); // { item, mode: 'Paid' | 'Rejected' }
  const [selectedRecord, setSelectedRecord] = useState(null); // full item details modal
  const [transactionRef, setTransactionRef] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filterOptions = [
    { value: "all", label: "All Requests" },
    { value: "Pending", label: "Pending" },
    { value: "Paid", label: "Paid" },
    { value: "Rejected", label: "Rejected" },
  ];

  const stats = useMemo(() => {
    let pendingCount = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let paidAmount = 0;
    let rejectedCount = 0;

    for (const p of payouts) {
      const amt = Number(p.amount || 0);
      if (p.status === "Pending") {
        pendingCount++;
        pendingAmount += amt;
      } else if (p.status === "Paid") {
        paidCount++;
        paidAmount += amt;
      } else if (p.status === "Rejected") {
        rejectedCount++;
      }
    }

    return {
      total: payouts.length,
      pendingCount,
      pendingAmount,
      paidCount,
      paidAmount,
      rejectedCount,
    };
  }, [payouts]);

  const filtered = useMemo(() => {
    return payouts.filter((p) => statusFilter === "all" || p.status === statusFilter);
  }, [payouts, statusFilter]);

  const openModal = (item, mode) => {
    setDecisionModal({ item, mode });
    setTransactionRef(mode === "Paid" ? `UTR${Date.now().toString().slice(-8)}` : "");
    setAdminNote("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setSubmitting(true);
    try {
      await onProcessPayout(decisionModal.item.id, {
        status: decisionModal.mode,
        transactionRef,
        adminNote,
      });
      if (selectedRecord && selectedRecord.id === decisionModal.item.id) {
        setSelectedRecord((prev) => ({
          ...prev,
          status: decisionModal.mode,
          transactionRef,
          adminNote,
          processedAt: new Date().toISOString(),
        }));
      }
      setDecisionModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rc-section">
      <div className="rc-toolbar">
        <div className="rc-toolbar-left">
          <h2 className="rc-section-title">Chef Withdrawals &amp; Payouts ({filtered.length})</h2>
          <p className="rc-section-sub">
            Track and process withdrawal requests submitted by creators from My Recipes → Earnings Wallet (Minimum ₹500).
          </p>
        </div>
        <div className="rc-toolbar-right">
          <SelectDropdown value={statusFilter} onChange={setStatusFilter} options={filterOptions} />
        </div>
      </div>

      {/* Top Summary Cards */}
      <div className="rc-detail-grid" style={{ marginBottom: 20 }}>
        <div className="rc-stat-box" style={{ borderLeft: "4px solid #f59e0b" }}>
          <span>Pending Chef Requests</span>
          <strong style={{ fontSize: 18, color: "#f59e0b" }}>
            {stats.pendingCount} <small style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)" }}>({formatRupee(stats.pendingAmount)})</small>
          </strong>
        </div>
        <div className="rc-stat-box" style={{ borderLeft: "4px solid #10b981" }}>
          <span>Completed / Paid Out</span>
          <strong style={{ fontSize: 18, color: "#10b981" }}>
            {stats.paidCount} <small style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)" }}>({formatRupee(stats.paidAmount)})</small>
          </strong>
        </div>
        <div className="rc-stat-box" style={{ borderLeft: "4px solid #ef4444" }}>
          <span>Rejected Requests</span>
          <strong style={{ fontSize: 18, color: "#ef4444" }}>{stats.rejectedCount}</strong>
        </div>
        <div className="rc-stat-box" style={{ borderLeft: "4px solid #ea580c" }}>
          <span>Total Chef Requests</span>
          <strong style={{ fontSize: 18, color: "#ea580c" }}>{stats.total}</strong>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rc-empty">No payout requests matching your filter yet.</div>
      ) : (
        <div className="rc-table-wrap">
          <table className="rc-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Chef</th>
                <th>Amount</th>
                <th>Method &amp; Account / UPI</th>
                <th>Requested</th>
                <th>Status</th>
                <th>UTR / Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id}>
                  <td><strong>#{w.id}</strong></td>
                  <td>
                    <button type="button" className="rc-link-btn" onClick={() => onOpenUserById && onOpenUserById(w.chefUserId)}>
                      <strong>{w.chefName}</strong>
                    </button>
                    <div className="rc-muted-xs">{w.chefEmail}</div>
                  </td>
                  <td><strong>{formatRupee(w.amount)}</strong></td>
                  <td>
                    <div><strong>{w.payoutMethod}</strong></div>
                    <div className="rc-muted-xs">{w.upiOrAccountDetails}</div>
                  </td>
                  <td>{formatDateTime(w.requestedAt)}</td>
                  <td>
                    <span className={`rc-badge ${w.status === "Paid" ? "veg" : w.status === "Rejected" ? "nonveg" : "neutral"}`}>
                      {w.status}
                    </span>
                  </td>
                  <td>
                    <div>{w.transactionRef || "—"}</div>
                    {w.adminNote ? <small className="rc-muted-xs">{w.adminNote}</small> : null}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="rc-btn rc-btn-ghost rc-btn-sm"
                        onClick={() => setSelectedRecord(w)}
                        title="View Full Withdrawal Record"
                      >
                        Details
                      </button>
                      {w.status === "Pending" ? (
                        <>
                          <button type="button" className="rc-btn rc-btn-primary rc-btn-sm" onClick={() => openModal(w, "Paid")}>
                            Mark Paid
                          </button>
                          <button type="button" className="rc-btn rc-btn-danger-ghost rc-btn-sm" onClick={() => openModal(w, "Rejected")}>
                            Reject
                          </button>
                        </>
                      ) : (
                        <small className="rc-muted-xs">{w.processedAt ? formatDateTime(w.processedAt) : "Processed"}</small>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Record Details Modal */}
      {selectedRecord ? (
        <div className="rc-modal-backdrop" onClick={() => setSelectedRecord(null)}>
          <div className="rc-modal" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
            <div className="rc-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Chef Withdrawal Record #{selectedRecord.id}</h3>
                <span className="rc-muted-xs">Submitted {formatDateTime(selectedRecord.requestedAt)}</span>
              </div>
              <button type="button" className="rc-close-btn" onClick={() => setSelectedRecord(null)}>✕</button>
            </div>
            <div className="rc-modal-body" style={{ padding: "16px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, padding: "12px 16px", borderRadius: 12, background: "var(--bg-elev-2)", border: "1px solid var(--border)" }}>
                <div>
                  <span style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Withdrawal Amount</span>
                  <div style={{ fontSize: 24, fontWeight: 800, color: "#ea580c" }}>{formatRupee(selectedRecord.amount)}</div>
                </div>
                <div>
                  <span className={`rc-badge ${selectedRecord.status === "Paid" ? "veg" : selectedRecord.status === "Rejected" ? "nonveg" : "neutral"}`} style={{ fontSize: 13, padding: "4px 12px" }}>
                    {selectedRecord.status}
                  </span>
                </div>
              </div>

              <div className="rc-detail-grid" style={{ marginBottom: 16 }}>
                <div className="rc-stat-box">
                  <span>Chef Name</span>
                  <strong>{selectedRecord.chefName}</strong>
                </div>
                <div className="rc-stat-box">
                  <span>Chef Email</span>
                  <strong>{selectedRecord.chefEmail}</strong>
                </div>
                <div className="rc-stat-box">
                  <span>Chef User ID</span>
                  <strong>
                    {onOpenUserById ? (
                      <button
                        type="button"
                        className="rc-link-btn"
                        onClick={() => {
                          const cid = selectedRecord.chefUserId;
                          setSelectedRecord(null);
                          onOpenUserById(cid);
                        }}
                      >
                        #{selectedRecord.chefUserId} (Open Profile →)
                      </button>
                    ) : (
                      `#${selectedRecord.chefUserId}`
                    )}
                  </strong>
                </div>
                <div className="rc-stat-box">
                  <span>Payout Method</span>
                  <strong>{selectedRecord.payoutMethod || "UPI"}</strong>
                </div>
              </div>

              <div className="rc-stat-box" style={{ marginBottom: 16 }}>
                <span>Account / UPI Settlement Details</span>
                <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>{selectedRecord.upiOrAccountDetails}</strong>
              </div>

              <div className="rc-detail-grid" style={{ marginBottom: 16 }}>
                <div className="rc-stat-box">
                  <span>Requested On</span>
                  <strong>{formatDateTime(selectedRecord.requestedAt)}</strong>
                </div>
                <div className="rc-stat-box">
                  <span>Processed On</span>
                  <strong>{selectedRecord.processedAt ? formatDateTime(selectedRecord.processedAt) : "Pending Review"}</strong>
                </div>
                <div className="rc-stat-box">
                  <span>UTR / Reference ID</span>
                  <strong>{selectedRecord.transactionRef || "—"}</strong>
                </div>
                <div className="rc-stat-box">
                  <span>Admin Note</span>
                  <strong>{selectedRecord.adminNote || "—"}</strong>
                </div>
              </div>

              <div className="rc-modal-actions" style={{ marginTop: 20 }}>
                {selectedRecord.status === "Pending" ? (
                  <>
                    <button
                      type="button"
                      className="rc-btn rc-btn-primary"
                      onClick={() => {
                        const rec = selectedRecord;
                        openModal(rec, "Paid");
                      }}
                    >
                      Mark as Paid
                    </button>
                    <button
                      type="button"
                      className="rc-btn rc-btn-danger-ghost"
                      onClick={() => {
                        const rec = selectedRecord;
                        openModal(rec, "Rejected");
                      }}
                    >
                      Reject Request
                    </button>
                  </>
                ) : null}
                <button type="button" className="rc-btn rc-btn-ghost" onClick={() => setSelectedRecord(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Process Payout Modal (Paid / Rejected) */}
      {decisionModal ? (
        <div className="rc-modal-backdrop" onClick={() => !submitting && setDecisionModal(null)}>
          <div className="rc-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="rc-modal-head">
              <h3>{decisionModal.mode === "Paid" ? "Confirm Chef Payout" : "Reject Payout Request"}</h3>
              <button type="button" className="rc-close-btn" onClick={() => setDecisionModal(null)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} className="rc-form">
              <p className="rc-section-sub" style={{ marginBottom: 12 }}>
                Chef: <strong>{decisionModal.item.chefName}</strong> • Amount: <strong>{formatRupee(decisionModal.item.amount)}</strong> ({decisionModal.item.payoutMethod}: {decisionModal.item.upiOrAccountDetails})
              </p>
              {decisionModal.mode === "Paid" ? (
                <div className="rc-field">
                  <label>UPI / Bank UTR Transaction Reference</label>
                  <input
                    type="text"
                    className="rc-input"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Enter UTR / Transaction ID"
                    required
                  />
                </div>
              ) : null}
              <div className="rc-field">
                <label>Admin Note (optional)</label>
                <input
                  type="text"
                  className="rc-input"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder={decisionModal.mode === "Paid" ? "Transferred via UPI" : "Reason for rejection"}
                />
              </div>
              <div className="rc-modal-actions">
                <button type="button" className="rc-btn rc-btn-ghost" onClick={() => setDecisionModal(null)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="rc-btn rc-btn-primary" disabled={submitting}>
                  {submitting ? "Saving..." : decisionModal.mode === "Paid" ? "Confirm Paid" : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
