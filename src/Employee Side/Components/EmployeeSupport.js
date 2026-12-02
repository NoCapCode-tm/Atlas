import React, { useMemo, useState } from "react";
import styles from "../CSS/EmployeeSupport.module.css";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { KpiRowSkeleton, TableSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../Adminside/context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  formatDateTimeShort,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

const formatElapsed = (start) => {
  if (!start) return "—";
  const diffMs = Math.max(0, Date.now() - new Date(start).getTime());
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  if (hrs >= 24) return `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
  return `${hrs}h ${mins}m`;
};

export default function EmployeeSupport() {
  const [activeTab, setActiveTab] = useState("myrequests");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "Access",
    priority: "Medium",
    description: "",
  });

  const { upsertResourceItem, fetchResource } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tickets",
    "employees",
  ]);

  const user = data.user || null;
  const allTickets = Array.isArray(data.tickets) ? data.tickets : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];

  const myTickets = useMemo(
    () =>
      allTickets.filter(
        (t) =>
          String(t.raisedby) === String(user?._id) ||
          String(t.assignedto) === String(user?._id)
      ),
    [allTickets, user?._id]
  );

  const scopedList = activeTab === "myrequests" ? myTickets : allTickets;

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedList.filter((t) => {
      const matchSearch =
        !q ||
        t.title?.toLowerCase().includes(q) ||
        t.details?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q);
      const matchStatus = statusFilter === "All" || t.status === statusFilter;
      const matchPrio = priorityFilter === "All" || t.priority === priorityFilter;
      return matchSearch && matchStatus && matchPrio;
    });
  }, [scopedList, search, statusFilter, priorityFilter]);

  const stats = useMemo(
    () => ({
      total: scopedList.length,
      open: scopedList.filter((t) => t.status === "Open").length,
      inProgress: scopedList.filter((t) => t.status === "In Progress").length,
      resolved: scopedList.filter((t) => t.status === "Resolved & Closed").length,
    }),
    [scopedList]
  );

  const activeTicket = useMemo(
    () => allTickets.find((t) => String(t._id) === String(selectedTicketId)) || null,
    [allTickets, selectedTicketId]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      notifyError("Please enter ticket title and details");
      return;
    }

    try {
      setCreating(true);
      const res = await apiClient.post("admin/createticket", {
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        details: form.description.trim(),
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("tickets", created, { prepend: true });
      } else {
        await fetchResource("tickets", { force: true, silent: true });
      }
      notifySuccess("Support ticket created");
      setCreateOpen(false);
      setForm({ title: "", category: "Access", priority: "Medium", description: "" });
    } catch (err) {
      notifyError(err, "Failed to create support ticket");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!activeTicket?._id || activeTicket.status === newStatus) return;
    const prev = { ...activeTicket };
    try {
      setUpdatingStatus(true);
      upsertResourceItem("tickets", { ...activeTicket, status: newStatus });
      const res = await apiClient.post("admin/updatestatus", {
        id: activeTicket._id,
        status: newStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tickets", updated);
      }
      notifySuccess(`Ticket marked as ${newStatus}`);
    } catch (err) {
      upsertResourceItem("tickets", prev);
      notifyError(err, "Failed to update ticket status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeTicket?._id) return;
    try {
      setSendingComment(true);
      const res = await apiClient.post("admin/comment", {
        id: activeTicket._id,
        comment: commentText.trim(),
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tickets", updated);
      }
      setCommentText("");
      notifySuccess("Reply posted");
    } catch (err) {
      notifyError(err, "Failed to post reply");
    } finally {
      setSendingComment(false);
    }
  };

  const findUserName = (id) =>
    employees.find((u) => String(u._id) === String(id))?.name || "Unassigned";

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {activeTicket ? (
          /* TICKET DETAIL VIEW */
          <div className={styles.detailWrap}>
            <div className={styles.detailTopBar}>
              <button
                type="button"
                className={styles.backBtn}
                onClick={() => setSelectedTicketId(null)}
              >
                <ArrowLeft size={16} /> Back to Tickets
              </button>

              <div className={styles.detailStatusControl}>
                <span>Status</span>
                <div className={styles.statusSelectBox}>
                  <AdminSelect
                    size="sm"
                    disabled={updatingStatus}
                    value={activeTicket.status || "Open"}
                    onChange={handleStatusChange}
                    options={["Open", "In Progress", "Resolved & Closed"]}
                  />
                </div>
              </div>
            </div>

            <div className={styles.detailGrid}>
              <div className={styles.detailMain}>
                <div className={styles.detailCard}>
                  <div className={styles.badgeRow}>
                    <span className={styles.idPill}>
                      TKT-{String(activeTicket._id).slice(-5).toUpperCase()}
                    </span>
                    <span className={styles.catPill}>{activeTicket.category}</span>
                    <span
                      className={`${styles.prioPill} ${
                        styles[(activeTicket.priority || "medium").toLowerCase()] || ""
                      }`}
                    >
                      {activeTicket.priority || "Medium"} Priority
                    </span>
                  </div>

                  <h2 className={styles.detailTitle}>{activeTicket.title}</h2>
                  <p className={styles.detailMeta}>
                    Raised by <strong>{findUserName(activeTicket.raisedby)}</strong> ·{" "}
                    {formatDateTimeShort(activeTicket.raisedon || activeTicket.createdAt)}
                  </p>

                  <div className={styles.detailBodyBox}>{activeTicket.details}</div>
                </div>

                <div className={styles.detailCard}>
                  <h3 className={styles.threadHeading}>
                    <MessageSquare size={16} /> Discussion Thread (
                    {activeTicket.comments?.length || 0})
                  </h3>

                  <div className={styles.commentThread}>
                    {!activeTicket.comments?.length ? (
                      <p className={styles.emptyMsg}>
                        No replies yet. Add context or follow up below.
                      </p>
                    ) : (
                      activeTicket.comments.map((c, idx) => (
                        <div key={idx} className={styles.commentItem}>
                          <div className={styles.commentAvatar}>
                            {getInitials(c.by || "User")}
                          </div>
                          <div className={styles.commentContent}>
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

                  <form className={styles.replyForm} onSubmit={handleSendComment}>
                    <input
                      type="text"
                      placeholder="Write a reply to support..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={sendingComment || !commentText.trim()}
                    >
                      <Send size={15} />
                      {sendingComment ? "Sending..." : "Send"}
                    </button>
                  </form>
                </div>
              </div>

              <div className={styles.detailSide}>
                <div className={styles.sideCard}>
                  <h4>Assignment &amp; Metadata</h4>
                  <div className={styles.metaRow}>
                    <span>Assigned To</span>
                    <strong>{findUserName(activeTicket.assignedto)}</strong>
                  </div>
                  <div className={styles.metaRow}>
                    <span>Category</span>
                    <strong>{activeTicket.category}</strong>
                  </div>
                  <div className={styles.metaRow}>
                    <span>Priority</span>
                    <strong>{activeTicket.priority}</strong>
                  </div>
                  <div className={styles.metaRow}>
                    <span>Opened</span>
                    <strong>
                      {formatDateShort(activeTicket.raisedon || activeTicket.createdAt)}
                    </strong>
                  </div>
                  <div className={styles.metaRow}>
                    <span>Elapsed</span>
                    <strong>
                      {formatElapsed(activeTicket.raisedon || activeTicket.createdAt)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* LIST VIEW */
          <>
            <div className={styles.top}>
              <div>
                <h1 className={styles.title}>Support &amp; Service Desk</h1>
                <p className={styles.subtitle}>
                  Raise IT, access, payroll, or equipment requests and track resolution
                </p>
              </div>

              <div className={styles.topActions}>
                <button
                  type="button"
                  className={styles.refreshBtn}
                  onClick={refresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
                  <span className={styles.hideMobile}>
                    {isRefreshing ? "Syncing..." : "Refresh"}
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.createBtn}
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus size={16} /> Create Ticket
                </button>
              </div>
            </div>

            <div className={styles.tabsBar}>
              <button
                type="button"
                className={activeTab === "myrequests" ? styles.activeMainTab : styles.mainTab}
                onClick={() => setActiveTab("myrequests")}
              >
                My Tickets &amp; Requests ({myTickets.length})
              </button>
              <button
                type="button"
                className={activeTab === "alltickets" ? styles.activeMainTab : styles.mainTab}
                onClick={() => setActiveTab("alltickets")}
              >
                All Workspace Tickets ({allTickets.length})
              </button>
            </div>

            {isLoading ? (
              <div className={styles.skeletonStack}>
                <KpiRowSkeleton count={4} />
                <TableSkeleton rows={5} cols={5} />
              </div>
            ) : (
              <>
                <div className={styles.statsGrid}>
                  <div className={styles.statCard}>
                    <span>Total Tickets</span>
                    <strong>{stats.total}</strong>
                  </div>
                  <div className={styles.statCard}>
                    <span>Open</span>
                    <strong style={{ color: "#fbbf24" }}>{stats.open}</strong>
                  </div>
                  <div className={styles.statCard}>
                    <span>In Progress</span>
                    <strong style={{ color: "#818cf8" }}>{stats.inProgress}</strong>
                  </div>
                  <div className={styles.statCard}>
                    <span>Resolved &amp; Closed</span>
                    <strong style={{ color: "#34d399" }}>{stats.resolved}</strong>
                  </div>
                </div>

                <div className={styles.panel}>
                  <div className={styles.toolbar}>
                    <div className={styles.searchBox}>
                      <Search size={16} />
                      <input
                        type="text"
                        placeholder="Search tickets by subject, category, or description..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>

                    <div className={styles.filterGroup}>
                      <div className={styles.filterSlot}>
                        <AdminSelect
                          size="sm"
                          value={statusFilter}
                          onChange={setStatusFilter}
                          options={[
                            { label: "All Statuses", value: "All" },
                            "Open",
                            "In Progress",
                            "Resolved & Closed",
                          ]}
                        />
                      </div>
                      <div className={styles.filterSlot}>
                        <AdminSelect
                          size="sm"
                          value={priorityFilter}
                          onChange={setPriorityFilter}
                          options={[
                            { label: "All Priorities", value: "All" },
                            "Low",
                            "Medium",
                            "High",
                            "Urgent",
                          ]}
                        />
                      </div>
                    </div>
                  </div>

                  {!filteredTickets.length ? (
                    <div className={styles.emptyMsg}>
                      No support tickets match your current filters.
                    </div>
                  ) : (
                    <>
                      <div className={styles.desktopTableWrap}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>Ticket</th>
                              <th>Category</th>
                              <th>Status</th>
                              <th>Priority</th>
                              <th>Assignee</th>
                              <th>Elapsed</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredTickets.map((t) => (
                              <tr
                                key={t._id}
                                onClick={() => setSelectedTicketId(t._id)}
                              >
                                <td>
                                  <strong>{t.title}</strong>
                                  <span className={styles.rowSub}>{t.details}</span>
                                </td>
                                <td>
                                  <span className={styles.catPill}>{t.category}</span>
                                </td>
                                <td>
                                  <span
                                    className={`${styles.statusBadge} ${
                                      t.status === "Resolved & Closed"
                                        ? styles.statusDone
                                        : t.status === "In Progress"
                                        ? styles.statusProgress
                                        : styles.statusOpen
                                    }`}
                                  >
                                    {t.status}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    className={`${styles.prioPill} ${
                                      styles[(t.priority || "medium").toLowerCase()] || ""
                                    }`}
                                  >
                                    {t.priority}
                                  </span>
                                </td>
                                <td>{findUserName(t.assignedto)}</td>
                                <td>
                                  <span className={styles.elapsedText}>
                                    {t.status === "Resolved & Closed" ? (
                                      <CheckCircle2 size={13} color="#34d399" />
                                    ) : (
                                      <Clock size={13} color="#94a3b8" />
                                    )}{" "}
                                    {formatElapsed(t.raisedon || t.createdAt)}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className={styles.mobileCards}>
                        {filteredTickets.map((t) => (
                          <div
                            key={t._id}
                            className={styles.mobileCard}
                            onClick={() => setSelectedTicketId(t._id)}
                          >
                            <div className={styles.mobileCardTop}>
                              <span className={styles.catPill}>{t.category}</span>
                              <span
                                className={`${styles.prioPill} ${
                                  styles[(t.priority || "medium").toLowerCase()] || ""
                                }`}
                              >
                                {t.priority}
                              </span>
                            </div>
                            <strong>{t.title}</strong>
                            <p>{t.details}</p>
                            <div className={styles.mobileCardFoot}>
                              <span>{t.status}</span>
                              <small>{formatElapsed(t.raisedon || t.createdAt)}</small>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* CREATE TICKET OVERLAY */}
      {createOpen && (
        <div
          className={styles.overlay}
          onClick={() => !creating && setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <TicketIcon size={18} />
                </div>
                <div>
                  <h3>Create Support Ticket</h3>
                  <p>Route your access, IT, hardware, or payroll issue to the support team</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !creating && setCreateOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Ticket Title *</label>
              <input
                type="text"
                placeholder="e.g. Need production repo / Figma editor access"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className={styles.twoCol}>
              <div className={styles.field}>
                <label>Category *</label>
                <AdminSelect
                  value={form.category}
                  onChange={(val) => setForm({ ...form, category: val })}
                  options={["Access", "Payroll", "Hardware", "Software", "Bug"]}
                />
              </div>

              <div className={styles.field}>
                <label>Priority *</label>
                <AdminSelect
                  value={form.priority}
                  onChange={(val) => setForm({ ...form, priority: val })}
                  options={["Low", "Medium", "High", "Urgent"]}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Detailed Description *</label>
              <textarea
                rows={4}
                placeholder="Describe steps, impact, or requested permissions..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                Cancel
              </button>
              <button type="submit" className={styles.submitBtn} disabled={creating}>
                {creating ? "Creating..." : "Submit Ticket"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
