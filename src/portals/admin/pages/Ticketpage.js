import React, { useMemo, useState } from "react";
import styles from "../styles/Ticketpage.module.css";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Ticket as TicketIcon,
  UserPlus,
  X,
} from "lucide-react";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateTimeShort,
  formatHours,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

const CATEGORY_COLORS = {
  Access: "#7C3AED",
  Payroll: "#10B981",
  Hardware: "#F97316",
  Software: "#3B82F6",
  Bug: "#EF4444",
};

const Ticketpage = () => {
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard | allticket
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  const [assignPopup, setAssignPopup] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [assigning, setAssigning] = useState(false);

  const [createTicketOpen, setCreateTicketOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "Software",
    priority: "Medium",
    description: "",
  });

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "tickets",
    "employees",
    "roles",
  ]);

  const tickets = Array.isArray(data.tickets) ? data.tickets : [];
  const users = Array.isArray(data.employees) ? data.employees : [];

  const activeTicket = useMemo(
    () => tickets.find((t) => String(t._id) === String(selectedTicketId)) || null,
    [tickets, selectedTicketId]
  );

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.status === "Open").length;
    const inProgress = tickets.filter((t) => t.status === "In Progress").length;
    const resolved = tickets.filter((t) => t.status === "Resolved & Closed").length;
    const urgent = tickets.filter(
      (t) =>
        (t.priority === "High" || t.priority === "Urgent") &&
        t.status !== "Resolved & Closed"
    ).length;
    return { open, inProgress, resolved, urgent };
  }, [tickets]);

  const avgResolution = useMemo(() => {
    const resolved = tickets.filter(
      (t) => t.status === "Resolved & Closed" && (t.raisedon || t.createdAt)
    );
    if (!resolved.length) return "0h";
    const totalHours = resolved.reduce((sum, t) => {
      const start = new Date(t.raisedon || t.createdAt).getTime();
      const end = new Date(t.updatedon || t.updatedAt || Date.now()).getTime();
      return sum + Math.max((end - start) / (1000 * 60 * 60), 0);
    }, 0);
    return formatHours(totalHours / resolved.length);
  }, [tickets]);

  const categoryCounts = useMemo(() => {
    const map = {};
    tickets.forEach((t) => {
      const cat = t.category || "General";
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map);
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const raiser = users.find((u) => String(u._id) === String(t.raisedby));
      const assignee = users.find((u) => String(u._id) === String(t.assignedto));

      const matchesSearch =
        !q ||
        t.title?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q) ||
        t.status?.toLowerCase().includes(q) ||
        raiser?.name?.toLowerCase().includes(q) ||
        assignee?.name?.toLowerCase().includes(q);

      const matchesCat = filterCategory ? t.category === filterCategory : true;
      const matchesStatus = filterStatus ? t.status === filterStatus : true;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [tickets, users, search, filterCategory, filterStatus]);

  const ticketsPerPage = 9;
  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / ticketsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentTickets = filteredTickets.slice(
    (safePage - 1) * ticketsPerPage,
    safePage * ticketsPerPage
  );

  const handleCreate = async (e) => {
    e?.preventDefault?.();
    if (!form.title.trim() || !form.category || !form.priority || !form.description.trim()) {
      notifyError("Please complete all ticket fields");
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
      }
      notifySuccess("Support ticket created");
      setForm({ title: "", category: "Software", priority: "Medium", description: "" });
      setCreateTicketOpen(false);
      setActiveTab("allticket");
    } catch (error) {
      notifyError(error, "Failed to create ticket");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (status) => {
    if (!activeTicket?._id) return;
    try {
      const res = await apiClient.post("admin/updatestatus", {
        id: activeTicket._id,
        status,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tickets", updated);
      }
      notifySuccess(`Ticket marked as ${status}`);
    } catch (error) {
      notifyError(error, "Could not update ticket status");
    }
  };

  const handleSendComment = async (e) => {
    e?.preventDefault?.();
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
      notifySuccess("Comment added");
    } catch (error) {
      notifyError(error, "Failed to post comment");
    } finally {
      setSendingComment(false);
    }
  };

  const handleAssignUser = async () => {
    if (!selectedEmployee || !activeTicket?._id) {
      notifyError("Select a team member to assign");
      return;
    }
    try {
      setAssigning(true);
      const res = await apiClient.post("admin/assign", {
        id: activeTicket._id,
        assignedto: selectedEmployee,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tickets", updated);
      }
      notifySuccess("Ticket assigned successfully");
      setSelectedEmployee("");
      setAssignPopup(false);
    } catch (error) {
      notifyError(error, "Error assigning user");
    } finally {
      setAssigning(false);
    }
  };

  const getSlaMeta = (t) => {
    const base = new Date(t.raisedon || t.createdAt || Date.now()).getTime();
    const elapsedHrs = Math.round((Date.now() - base) / (1000 * 60 * 60));
    const slaLimit = t.priority === "Urgent" ? 4 : t.priority === "High" ? 12 : 48;
    const dueHours = slaLimit - elapsedHrs;
    const label =
      t.status === "Resolved & Closed"
        ? "Completed"
        : dueHours <= 0
        ? `${Math.abs(dueHours)}h overdue`
        : `${dueHours}h left`;
    return { dueHours, label };
  };

  if (activeTicket) {
    const raiser = users.find((u) => String(u._id) === String(activeTicket.raisedby));
    const assignee = users.find((u) => String(u._id) === String(activeTicket.assignedto));

    return (
      <div className={styles.detailPageWrap}>
        <div className={styles.detailInner}>
          <div className={styles.detailTopNav}>
            <button
              type="button"
              className={styles.backToListBtn}
              onClick={() => setSelectedTicketId(null)}
            >
              <ArrowLeft size={16} /> Back to Tickets
            </button>

            <div className={styles.detailActions}>
              <button
                type="button"
                className={styles.assignBtnDark}
                onClick={() => {
                  setSelectedEmployee(activeTicket.assignedto || "");
                  setAssignPopup(true);
                }}
              >
                <UserPlus size={15} /> {assignee ? `Assigned: ${assignee.name}` : "Assign Staff"}
              </button>
              <div className={styles.detailStatusSelectWrap}>
                <AdminSelect
                  size="sm"
                  value={activeTicket.status}
                  onChange={handleStatusChange}
                  options={["Open", "In Progress", "Resolved & Closed"]}
                />
              </div>
            </div>
          </div>

          <div className={styles.detailGridDark}>
            <div className={styles.detailMainCard}>
              <div className={styles.detailBadgeRow}>
                <span className={styles.catBadge}>{activeTicket.category}</span>
                <span className={styles.prioBadge}>{activeTicket.priority} Priority</span>
                <span className={styles.statBadge}>{activeTicket.status}</span>
              </div>

              <h1 className={styles.detailTitle}>{activeTicket.title}</h1>
              <p className={styles.detailDesc}>{activeTicket.details}</p>

              <div className={styles.commentsBlock}>
                <h3>Discussion &amp; Audit Notes ({activeTicket.comments?.length || 0})</h3>

                <div className={styles.commentsStream}>
                  {!activeTicket.comments?.length ? (
                    <p className={styles.emptyCommentMsg}>
                      No comments yet. Reply below to update status and notify requester.
                    </p>
                  ) : (
                    activeTicket.comments.map((c, idx) => (
                      <div key={idx} className={styles.commentBubble}>
                        <div className={styles.commentMeta}>
                          <strong>{c.by || "Staff"}</strong>
                          <span>{formatDateTimeShort(c.date)}</span>
                        </div>
                        <p>{c.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form className={styles.commentForm} onSubmit={handleSendComment}>
                  <input
                    type="text"
                    placeholder="Add response note or resolution steps..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button type="submit" disabled={sendingComment || !commentText.trim()}>
                    <Send size={15} /> {sendingComment ? "Sending..." : "Post Reply"}
                  </button>
                </form>
              </div>
            </div>

            <div className={styles.detailSideCard}>
              <h3>Ticket Metadata</h3>
              <div className={styles.metaField}>
                <span>Raised By</span>
                <strong>{raiser?.name || "Employee"}</strong>
              </div>
              <div className={styles.metaField}>
                <span>Assigned Handler</span>
                <strong>{assignee?.name || "Unassigned"}</strong>
              </div>
              <div className={styles.metaField}>
                <span>Category</span>
                <strong>{activeTicket.category}</strong>
              </div>
              <div className={styles.metaField}>
                <span>Priority</span>
                <strong>{activeTicket.priority}</strong>
              </div>
              <div className={styles.metaField}>
                <span>Created On</span>
                <strong>{formatDateTimeShort(activeTicket.raisedon || activeTicket.createdAt)}</strong>
              </div>
              <div className={styles.metaField}>
                <span>Last Updated</span>
                <strong>{formatDateTimeShort(activeTicket.updatedon || activeTicket.updatedAt)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* ASSIGN MODAL */}
        {assignPopup && (
          <div
            className={styles.popupOverlay}
            onClick={() => !assigning && setAssignPopup(false)}
          >
            <div className={styles.popupBoxDark} onClick={(e) => e.stopPropagation()}>
              <div className={styles.popupHeader}>
                <div className={styles.popupTitleGroup}>
                  <div className={styles.popupIconBadge}>
                    <UserPlus size={18} />
                  </div>
                  <div>
                    <h3>Assign Ticket</h3>
                    <p className={styles.popupSub}>Select an owner responsible for resolution</p>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.closeBtnDark}
                  onClick={() => !assigning && setAssignPopup(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className={styles.fieldDark}>
                <label>Assignee</label>
                <AdminSelect
                  searchable
                  value={selectedEmployee}
                  onChange={setSelectedEmployee}
                  placeholder="Select Employee..."
                  options={[
                    { label: "Unassigned", value: "" },
                    ...users.map((u) => ({
                      label: u.name,
                      value: u._id,
                      description: u.role || u?.designation?.name || "Member",
                    })),
                  ]}
                />
              </div>

              <div className={styles.popupActions}>
                <button
                  type="button"
                  className={styles.cancelAssignBtnDark}
                  onClick={() => setAssignPopup(false)}
                  disabled={assigning}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.saveAssignBtn}
                  onClick={handleAssignUser}
                  disabled={assigning}
                >
                  {assigning ? "Assigning..." : "Assign"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.wholepage}>
      <div className={styles.pageInner}>
        <div className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <h1>Support &amp; Helpdesk Tickets</h1>
            <p>Monitor SLA compliance, triage urgent blockers, and assign responders</p>
          </div>

          <div className={styles.topBarRight}>
            <div className={styles.viewTabs}>
              <button
                type="button"
                className={activeTab === "dashboard" ? styles.activeTabBtn : ""}
                onClick={() => setActiveTab("dashboard")}
              >
                Overview
              </button>
              <button
                type="button"
                className={activeTab === "allticket" ? styles.activeTabBtn : ""}
                onClick={() => setActiveTab("allticket")}
              >
                All Tickets ({tickets.length})
              </button>
            </div>
            <button
              type="button"
              className={styles.syncBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            </button>
            <button
              type="button"
              className={styles.createTicketBtn}
              onClick={() => setCreateTicketOpen(true)}
            >
              <Plus size={16} /> New Ticket
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : (
          <>
            <div className={styles.kpiGridDark}>
              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Open &amp; Unresolved</span>
                  <TicketIcon size={18} color="#818cf8" />
                </div>
                <h2>{stats.open + stats.inProgress}</h2>
                <small>{stats.open} Open · {stats.inProgress} In Progress</small>
              </div>

              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Urgent / High Priority</span>
                  <Clock size={18} color="#f87171" />
                </div>
                <h2>{stats.urgent}</h2>
                <small>Active priority escalations</small>
              </div>

              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Resolved &amp; Closed</span>
                  <CheckCircle2 size={18} color="#34d399" />
                </div>
                <h2>{stats.resolved}</h2>
                <small>Completed support queue</small>
              </div>

              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>
                    Avg. Resolution Time{" "}
                    <InfoTooltip text="Mean turnaround between ticket creation and resolution" />
                  </span>
                  <Clock size={18} color="#38bdf8" />
                </div>
                <h2>{avgResolution}</h2>
                <small>Computed across resolved queue</small>
              </div>
            </div>

            {activeTab === "dashboard" ? (
              <div className={styles.overviewGridDark}>
                <div className={styles.panelDark}>
                  <h3>Tickets by Category</h3>
                  {!categoryCounts.length ? (
                    <p className={styles.emptyDarkMsg}>No ticket categories recorded yet.</p>
                  ) : (
                    <div className={styles.catBars}>
                      {categoryCounts.map(([cat, count]) => {
                        const pct = Math.round(
                          (count / Math.max(tickets.length, 1)) * 100
                        );
                        return (
                          <div key={cat} className={styles.catBarRow}>
                            <div className={styles.catLabel}>
                              <span>{cat}</span>
                              <strong>
                                {count} ({pct}%)
                              </strong>
                            </div>
                            <div className={styles.catTrack}>
                              <div
                                className={styles.catFill}
                                style={{
                                  width: `${pct}%`,
                                  background: CATEGORY_COLORS[cat] || "#6D78FF",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={styles.panelDark}>
                  <div className={styles.panelHeadBetween}>
                    <h3>Latest Active Queue</h3>
                    <button
                      type="button"
                      className={styles.linkBtnDark}
                      onClick={() => setActiveTab("allticket")}
                    >
                      View All Tickets →
                    </button>
                  </div>
                  <div className={styles.recentQueueList}>
                    {tickets.slice(0, 6).map((t) => {
                      const sla = getSlaMeta(t);
                      return (
                        <div
                          key={t._id}
                          className={styles.queueItem}
                          onClick={() => setSelectedTicketId(t._id)}
                        >
                          <div>
                            <h4>{t.title}</h4>
                            <span>
                              {t.category} · {t.priority} · {t.status}
                            </span>
                          </div>
                          <span
                            className={
                              sla.dueHours <= 0 && t.status !== "Resolved & Closed"
                                ? styles.breachedPill
                                : styles.slaPill
                            }
                          >
                            {sla.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.panelDark}>
                <div className={styles.toolbarDark}>
                  <div className={styles.searchBoxDark}>
                    <Search size={17} />
                    <input
                      type="text"
                      placeholder="Search ticket title, requester, assignee, status..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                    />
                  </div>

                  <div className={styles.filterRowDark}>
                    <div className={styles.filterSelectBox}>
                      <AdminSelect
                        size="sm"
                        value={filterCategory}
                        onChange={(val) => {
                          setFilterCategory(val);
                          setCurrentPage(1);
                        }}
                        placeholder="All Categories"
                        options={[
                          { label: "All Categories", value: "" },
                          ...["Access", "Payroll", "Hardware", "Software", "Bug", "IT", "HR"].map(
                            (c) => ({ label: c, value: c })
                          ),
                        ]}
                      />
                    </div>

                    <div className={styles.filterSelectBox}>
                      <AdminSelect
                        size="sm"
                        value={filterStatus}
                        onChange={(val) => {
                          setFilterStatus(val);
                          setCurrentPage(1);
                        }}
                        placeholder="All Statuses"
                        options={[
                          { label: "All Statuses", value: "" },
                          { label: "Open", value: "Open" },
                          { label: "In Progress", value: "In Progress" },
                          { label: "Resolved & Closed", value: "Resolved & Closed" },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {!filteredTickets.length ? (
                  <p className={styles.emptyDarkMsg}>No tickets match your search filters.</p>
                ) : (
                  <>
                    <div className={styles.desktopTableWrap}>
                      <table className={styles.tableDark}>
                        <thead>
                          <tr>
                            <th>Ticket</th>
                            <th>Raised By</th>
                            <th>Assigned To</th>
                            <th>Category</th>
                            <th>Priority</th>
                            <th>SLA</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentTickets.map((t) => {
                            const raiser = users.find(
                              (u) => String(u._id) === String(t.raisedby)
                            );
                            const assignee = users.find(
                              (u) => String(u._id) === String(t.assignedto)
                            );
                            const sla = getSlaMeta(t);

                            return (
                              <tr
                                key={t._id}
                                onClick={() => setSelectedTicketId(t._id)}
                                style={{ cursor: "pointer" }}
                              >
                                <td className={styles.titleCell}>{t.title}</td>
                                <td>
                                  <div className={styles.userMini}>
                                    <span className={styles.miniAvatar}>
                                      {getInitials(raiser?.name || "U")}
                                    </span>
                                    {raiser?.name || "Employee"}
                                  </div>
                                </td>
                                <td>{assignee?.name || "Unassigned"}</td>
                                <td>{t.category}</td>
                                <td>
                                  <span
                                    className={`${styles.priorityPill} ${
                                      styles[t.priority?.toLowerCase()] || ""
                                    }`}
                                  >
                                    {t.priority}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    className={
                                      sla.dueHours <= 0 &&
                                      t.status !== "Resolved & Closed"
                                        ? styles.breachedPill
                                        : styles.slaPill
                                    }
                                  >
                                    {sla.label}
                                  </span>
                                </td>
                                <td>
                                  <span className={styles.statusChipDark}>
                                    {t.status}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className={styles.openBtnDark}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedTicketId(t._id);
                                    }}
                                  >
                                    <Pencil size={13} /> Inspect
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.mobileTicketList}>
                      {currentTickets.map((t) => {
                        const sla = getSlaMeta(t);
                        return (
                          <div
                            key={t._id}
                            className={styles.mobileTicketCard}
                            onClick={() => setSelectedTicketId(t._id)}
                          >
                            <div className={styles.mobileTop}>
                              <h4>{t.title}</h4>
                              <span className={styles.statusChipDark}>{t.status}</span>
                            </div>
                            <p className={styles.mobileMeta}>
                              {t.category} · {t.priority} · {sla.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {totalPages > 1 && (
                      <div className={styles.paginationDark}>
                        <span>
                          Page {safePage} of {totalPages}
                        </span>
                        <div className={styles.pageBtns}>
                          <button
                            type="button"
                            disabled={safePage === 1}
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={safePage === totalPages}
                            onClick={() =>
                              setCurrentPage((p) => Math.min(totalPages, p + 1))
                            }
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* CREATE TICKET MODAL */}
      {createTicketOpen && (
        <div
          className={styles.popupOverlay}
          onClick={() => !creating && setCreateTicketOpen(false)}
        >
          <form
            className={`${styles.popupBoxDark} ${styles.createModalBox}`}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
          >
            <div className={styles.popupHeader}>
              <div className={styles.popupTitleGroup}>
                <div className={styles.popupIconBadge}>
                  <TicketIcon size={18} />
                </div>
                <div>
                  <h3>Create Support Ticket</h3>
                  <p className={styles.popupSub}>Log an internal request with SLA tracking</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtnDark}
                onClick={() => !creating && setCreateTicketOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.fieldDark}>
              <label>Title *</label>
              <input
                type="text"
                placeholder="Brief ticket title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className={styles.twoColDark}>
              <div className={styles.fieldDark}>
                <label>Category *</label>
                <AdminSelect
                  value={form.category}
                  onChange={(val) => setForm({ ...form, category: val })}
                  options={["Software", "Hardware", "Access", "Payroll", "Bug"]}
                />
              </div>

              <div className={styles.fieldDark}>
                <label>Priority *</label>
                <AdminSelect
                  value={form.priority}
                  onChange={(val) => setForm({ ...form, priority: val })}
                  options={["Low", "Medium", "High", "Urgent"]}
                />
              </div>
            </div>

            <div className={styles.fieldDark}>
              <label>Description *</label>
              <textarea
                rows={4}
                placeholder="Describe issue context and urgency..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>

            <div className={styles.popupActions}>
              <button
                type="button"
                className={styles.cancelAssignBtnDark}
                onClick={() => setCreateTicketOpen(false)}
                disabled={creating}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.saveAssignBtn}
                disabled={creating}
              >
                {creating ? "Submitting..." : "Create Ticket"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Ticketpage;
