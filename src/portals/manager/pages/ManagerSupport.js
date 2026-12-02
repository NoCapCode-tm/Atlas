import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Clock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Ticket,
  X,
} from "lucide-react";
import styles from "../styles/ManagerSupport.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateTimeShort,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { normalizeId } from "../utils/managerScope";

export default function ManagerSupport() {
  const [tab, setTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [posting, setPosting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "Operations",
    priority: "Medium",
    details: "",
  });

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tickets",
    "employees",
  ]);

  const user = data.user;
  const tickets = useMemo(
    () => (Array.isArray(data.tickets) ? data.tickets : []),
    [data.tickets]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const uid = normalizeId(user);
    return tickets.filter((t) => {
      if (tab === "MINE" && normalizeId(t.raisedby) !== uid) return false;
      if (tab === "OPEN" && t.status !== "Open" && t.status !== "In Progress") {
        return false;
      }
      if (tab === "CLOSED" && t.status !== "Resolved & Closed") return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (
        q &&
        !`${t.title || ""} ${t.details || ""} ${t.category || ""} ${t.ticketid || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tickets, tab, priorityFilter, search, user]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t._id === selectedId) || null,
    [tickets, selectedId]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.details.trim()) {
      notifyError("Subject and ticket description are required");
      return;
    }
    try {
      setCreating(true);
      const res = await apiClient.post("admin/createticket", {
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        details: form.details.trim(),
      });
      const created = extractResponsePayload(res, "message");
      if (created?._id) {
        upsertResourceItem("tickets", created, { prepend: true });
      }
      notifySuccess("Ticket logged successfully");
      setCreateOpen(false);
      setForm({ title: "", category: "Operations", priority: "Medium", details: "" });
    } catch (err) {
      notifyError(err, "Failed to submit ticket");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (status) => {
    if (!selectedTicket) return;
    try {
      const res = await apiClient.post("admin/updatestatus", {
        id: selectedTicket._id,
        status,
      });
      const updated = extractResponsePayload(res, "message");
      upsertResourceItem(
        "tickets",
        updated?._id ? updated : { ...selectedTicket, status }
      );
      notifySuccess(`Ticket status updated to ${status}`);
    } catch (err) {
      notifyError(err, "Could not update ticket status");
    }
  };

  const handleAssign = async (assignedto) => {
    if (!selectedTicket || !assignedto) return;
    try {
      const res = await apiClient.post("admin/assign", {
        id: selectedTicket._id,
        assignedto,
      });
      const updated = extractResponsePayload(res, "message");
      upsertResourceItem(
        "tickets",
        updated?._id ? updated : { ...selectedTicket, assignedto }
      );
      notifySuccess("Assignee updated");
    } catch (err) {
      notifyError(err, "Could not assign ticket");
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !commentText.trim()) return;
    try {
      setPosting(true);
      const res = await apiClient.post("admin/comment", {
        id: selectedTicket._id,
        comment: commentText.trim(),
      });
      const updated = extractResponsePayload(res, "message");
      if (updated?._id) {
        upsertResourceItem("tickets", updated);
      }
      setCommentText("");
      notifySuccess("Reply posted");
    } catch (err) {
      notifyError(err, "Failed to post reply");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {selectedTicket ? (
          <div className={styles.detailWrap}>
            <div className={styles.detailTop}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setSelectedId(null)}
              >
                <ArrowLeft size={15} /> Back to Tickets
              </button>
              <div className={styles.detailControls}>
                <div className={styles.controlBox}>
                  <AdminSelect
                    size="sm"
                    value={selectedTicket.status || "Open"}
                    onChange={handleUpdateStatus}
                    options={[
                      { value: "Open", label: "Open" },
                      { value: "In Progress", label: "In Progress" },
                      { value: "Resolved & Closed", label: "Resolved & Closed" },
                    ]}
                  />
                </div>
                <div className={styles.controlBox}>
                  <AdminSelect
                    size="sm"
                    searchable
                    placeholder="Assign handler"
                    value={normalizeId(selectedTicket.assignedto)}
                    onChange={handleAssign}
                    options={employees.map((e) => ({
                      value: e._id,
                      label: e.name,
                    }))}
                  />
                </div>
              </div>
            </div>

            <div className={styles.detailGrid}>
              <div className={styles.detailCard}>
                <div className={styles.badges}>
                  <span className={styles.catPill}>
                    {selectedTicket.category || "Support"}
                  </span>
                  <span
                    className={`${styles.prioPill} ${
                      styles[(selectedTicket.priority || "medium").toLowerCase()] || ""
                    }`}
                  >
                    {selectedTicket.priority || "Medium"}
                  </span>
                  <span className={styles.idPill}>
                    #{selectedTicket.ticketid || selectedTicket._id.slice(-6)}
                  </span>
                </div>
                <h2>{selectedTicket.title}</h2>
                <p className={styles.meta}>
                  Opened {formatDateTimeShort(selectedTicket.raisedon || selectedTicket.createdAt)}
                </p>
                <div className={styles.bodyBox}>{selectedTicket.details}</div>

                <h4 className={styles.threadTitle}>
                  <MessageSquare size={15} /> Discussion Thread (
                  {(selectedTicket.comments || []).length})
                </h4>
                <div className={styles.threadList}>
                  {(selectedTicket.comments || []).length === 0 ? (
                    <span className={styles.emptyMsg}>No replies posted yet.</span>
                  ) : (
                    selectedTicket.comments.map((c, idx) => (
                      <div key={idx} className={styles.commentItem}>
                        <div className={styles.commentAvatar}>
                          {getInitials(c.by || "U")}
                        </div>
                        <div className={styles.commentBody}>
                          <div className={styles.commentMeta}>
                            <strong>{c.by || "Member"}</strong>
                            <span>{formatDateTimeShort(c.date)}</span>
                          </div>
                          <p>{c.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleComment} className={styles.replyForm}>
                  <input
                    type="text"
                    placeholder="Add escalation update or response..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button type="submit" disabled={posting}>
                    <Send size={14} /> {posting ? "Sending..." : "Send"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <>
            <header className={styles.header}>
              <div>
                <h1>Support &amp; Escalations</h1>
                <p>Track squad blockers, IT requests, and ticket resolutions.</p>
              </div>
              <div className={styles.headerActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={refresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
                  {isRefreshing ? "Syncing..." : "Refresh"}
                </button>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus size={16} /> New Ticket
                </button>
              </div>
            </header>

            <section className={styles.toolbar}>
              <div className={styles.tabs}>
                {[
                  { key: "ALL", label: "All Tickets" },
                  { key: "OPEN", label: "Active" },
                  { key: "MINE", label: "Raised by Me" },
                  { key: "CLOSED", label: "Resolved" },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`${styles.tabBtn} ${
                      tab === item.key ? styles.activeTab : ""
                    }`}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className={styles.filters}>
                <div className={styles.searchBox}>
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search subject or ticket ID..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className={styles.prioWrap}>
                  <AdminSelect
                    size="sm"
                    value={priorityFilter}
                    onChange={setPriorityFilter}
                    options={[
                      { value: "ALL", label: "All Priorities" },
                      { value: "Urgent", label: "Urgent" },
                      { value: "High", label: "High" },
                      { value: "Medium", label: "Medium" },
                      { value: "Low", label: "Low" },
                    ]}
                  />
                </div>
              </div>
            </section>

            {isLoading ? (
              <TableSkeleton rows={6} />
            ) : filtered.length === 0 ? (
              <div className={styles.emptyCard}>
                <Ticket size={34} />
                <h3>No tickets found</h3>
                <p>Everything in this queue has been cleared.</p>
              </div>
            ) : (
              <div className={styles.tableCard}>
                <div className={styles.desktopWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Ticket</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Opened</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((t) => (
                        <tr key={t._id} onClick={() => setSelectedId(t._id)}>
                          <td>
                            <strong>{t.title}</strong>
                            <span className={styles.rowSub}>{t.details}</span>
                          </td>
                          <td>{t.category || "General"}</td>
                          <td>
                            <span
                              className={`${styles.prioPill} ${
                                styles[(t.priority || "medium").toLowerCase()] || ""
                              }`}
                            >
                              {t.priority || "Medium"}
                            </span>
                          </td>
                          <td>{t.status || "Open"}</td>
                          <td>
                            <span className={styles.timeText}>
                              <Clock size={12} />{" "}
                              {formatDateTimeShort(t.raisedon || t.createdAt)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={styles.mobileCards}>
                  {filtered.map((t) => (
                    <div
                      key={t._id}
                      className={styles.mobileCard}
                      onClick={() => setSelectedId(t._id)}
                    >
                      <div className={styles.mobileTop}>
                        <strong>{t.title}</strong>
                        <span
                          className={`${styles.prioPill} ${
                            styles[(t.priority || "medium").toLowerCase()] || ""
                          }`}
                        >
                          {t.priority || "Medium"}
                        </span>
                      </div>
                      <p>{t.details}</p>
                      <div className={styles.mobileFoot}>
                        <span>{t.status || "Open"}</span>
                        <span>{formatDateTimeShort(t.raisedon || t.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {createOpen && (
          <div className={styles.overlay} onClick={() => setCreateOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreate}
            >
              <div className={styles.modalHeader}>
                <h2>Log Support Request</h2>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Subject *</label>
                <input
                  type="text"
                  placeholder="Brief summary of escalation or IT need"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Category</label>
                  <AdminSelect
                    value={form.category}
                    onChange={(v) => setForm((p) => ({ ...p, category: v }))}
                    options={[
                      { value: "Operations", label: "Operations" },
                      { value: "IT & Access", label: "IT & Access" },
                      { value: "HR & Policy", label: "HR & Policy" },
                      { value: "Infrastructure", label: "Infrastructure" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Priority</label>
                  <AdminSelect
                    value={form.priority}
                    onChange={(v) => setForm((p) => ({ ...p, priority: v }))}
                    options={[
                      { value: "Low", label: "Low" },
                      { value: "Medium", label: "Medium" },
                      { value: "High", label: "High" },
                      { value: "Urgent", label: "Urgent" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label>Details *</label>
                <textarea
                  rows={4}
                  placeholder="Include affected users, project, or urgency context..."
                  value={form.details}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, details: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={creating}
                >
                  {creating ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
