import React, { useMemo, useRef, useState } from "react";
import styles from "../CSS/Taskspage.module.css";
import {
  Pencil,
  Trash,
  Search,
  X,
  ChevronDown,
  Clock3,
  TriangleAlert,
  ClipboardList,
  Plus,
  CheckCircle,
  Paperclip,
  FileText,
  Calendar,
  RefreshCw,
} from "lucide-react";
import dayjs from "dayjs";
import Createtaskmodal from "./Createtaskmodal";
import ConfirmModal from "./ConfirmModal";
import { KanbanSkeleton, KpiRowSkeleton } from "./AdminSkeleton";
import { useAdminData, useAdminResources } from "../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  formatHours,
  getInitials,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";

const PRIORITY_CFG = {
  Urgent: { color: "#a855f7", bg: "rgba(168,85,247,0.15)", border: "rgba(168,85,247,0.4)" },
  Critical: { color: "#f43f5e", bg: "rgba(244,63,94,0.15)", border: "rgba(244,63,94,0.4)" },
  High: { color: "#ef4444", bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)" },
  Medium: { color: "#f59e0b", bg: "rgba(245,158,11,0.15)", border: "rgba(245,158,11,0.4)" },
  Low: { color: "#22c55e", bg: "rgba(34,197,94,0.15)", border: "rgba(34,197,94,0.4)" },
};

const Taskpage = () => {
  const [modal, setModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [inspectedTaskId, setInspectedTaskId] = useState(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [openColumn, setOpenColumn] = useState("To Do");
  const [draggedTask, setDraggedTask] = useState(null);
  const [tab, setTab] = useState("details");
  const [comment, setComment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [sendingComment, setSendingComment] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    employeeid: "",
    priority: "",
    status: "",
    dueAt: "",
  });

  const { upsertResourceItem, removeResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "tasks",
    "employees",
    "projects",
    "user",
  ]);

  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const users = Array.isArray(data.employees) ? data.employees : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const currentUser = data.user;

  const inspectedTask = useMemo(
    () => tasks.find((t) => String(t._id) === String(inspectedTaskId)) || null,
    [tasks, inspectedTaskId]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const emp = users.find((u) => String(u._id) === String(t.assignedto));
      const proj = projects.find((p) => String(p._id) === String(t.projectId));

      const matchesSearch =
        !q ||
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        emp?.name?.toLowerCase().includes(q) ||
        proj?.projectname?.toLowerCase().includes(q);

      const matchesProject =
        projectFilter === "All" ||
        (projectFilter === "Standalone" && !t.projectId) ||
        String(t.projectId) === String(projectFilter);

      const matchesPriority =
        priorityFilter === "All" || t.priority === priorityFilter;

      return matchesSearch && matchesProject && matchesPriority;
    });
  }, [tasks, users, projects, search, projectFilter, priorityFilter]);

  const handleDrop = async (columnId) => {
    if (!draggedTask) return;
    if (columnId === "Overdue" || draggedTask.status === columnId) {
      setDraggedTask(null);
      return;
    }

    const previous = draggedTask;
    setDraggedTask(null);

    // Optimistic update
    upsertResourceItem("tasks", { ...previous, status: columnId });
    try {
      const res = await apiClient.put(`admin/updatetask/${previous._id}`, {
        status: columnId,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess(`Moved to ${columnId}`);
    } catch (err) {
      upsertResourceItem("tasks", previous);
      notifyError(err, "Failed to move task");
    }
  };

  const openEditModal = (task, e) => {
    e?.stopPropagation?.();
    setEditingTask(task);
    setForm({
      employeeid: task.assignedto || "",
      priority: task.priority || "Medium",
      status: task.status || "To Do",
      dueAt: task.dueAt ? dayjs(task.dueAt).format("YYYY-MM-DD") : "",
    });
  };

  const handleSaveEdit = async (e) => {
    e?.preventDefault?.();
    if (!editingTask?._id) return;

    try {
      setSavingEdit(true);
      const res = await apiClient.put(`admin/updatetask/${editingTask._id}`, form);
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess("Task updated successfully");
      setEditingTask(null);
    } catch (err) {
      notifyError(err, "Could not update task");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTask?._id) return;
    try {
      setDeleting(true);
      await apiClient.delete(`admin/deletetask/${confirmDeleteTask._id}`);
      removeResourceItem("tasks", confirmDeleteTask._id);
      if (String(inspectedTaskId) === String(confirmDeleteTask._id)) {
        setInspectedTaskId(null);
      }
      notifySuccess(`Task "${confirmDeleteTask.title}" deleted`);
      setConfirmDeleteTask(null);
    } catch (err) {
      notifyError(err, "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const handleComment = async () => {
    if (!comment.trim() || !inspectedTask?._id) return;
    try {
      setSendingComment(true);
      await apiClient.post("employee/commentsend", {
        comment: comment.trim(),
        taskid: inspectedTask._id,
        userid: currentUser?._id,
      });
      const nextComment = {
        text: comment.trim(),
        commentby: currentUser?.name || "Admin",
        timeat: new Date().toISOString(),
      };
      upsertResourceItem("tasks", {
        ...inspectedTask,
        comments: [...(inspectedTask.comments || []), nextComment],
      });
      setComment("");
      notifySuccess("Comment added");
    } catch (err) {
      notifyError(err, "Could not send comment");
    } finally {
      setSendingComment(false);
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !inspectedTask?._id) return;
    try {
      setUploadingFile(true);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("taskId", inspectedTask._id);
      const res = await apiClient.post("employee/task/upload-attachment", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      } else {
        refresh();
      }
      notifySuccess("Attachment uploaded");
    } catch (err) {
      notifyError(err, "Upload failed");
    } finally {
      setUploadingFile(false);
      e.target.value = "";
    }
  };

  const handleStatusQuickChange = async (nextStatus) => {
    if (!inspectedTask?._id) return;
    try {
      const res = await apiClient.put(`admin/updatetask/${inspectedTask._id}`, {
        status: nextStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess(`Task moved to ${nextStatus}`);
    } catch (err) {
      notifyError(err, "Status update failed");
    }
  };

  // KPI computations
  const activeTasks = tasks.filter(
    (t) => t.status?.toLowerCase() !== "completed"
  ).length;
  const completedTasks = tasks.filter(
    (t) => t.status?.toLowerCase() === "completed"
  );
  const highRiskTasks = tasks.filter(
    (t) =>
      ["high", "urgent", "critical"].includes(t.priority?.toLowerCase() || "") &&
      t.status?.toLowerCase() !== "completed"
  ).length;

  const averageCompletionTime = useMemo(() => {
    if (!completedTasks.length) return "0h";
    const totalHours = completedTasks.reduce((sum, task) => {
      if (!task.createdAt || !task.completedAt) return sum;
      const diff = new Date(task.completedAt) - new Date(task.createdAt);
      return sum + Math.max(diff / (1000 * 60 * 60), 0);
    }, 0);
    return formatHours(totalHours / completedTasks.length);
  }, [completedTasks]);

  const stats = [
    {
      title: "Active Tasks",
      value: activeTasks,
      sub: `${completedTasks.length} Completed`,
      icon: <ClipboardList size={26} color="#818cf8" />,
    },
    {
      title: "High Priority Open",
      value: highRiskTasks,
      sub: highRiskTasks > 0 ? "Needs attention" : "On track",
      icon: <TriangleAlert size={26} color={highRiskTasks ? "#f87171" : "#34d399"} />,
    },
    {
      title: "Avg. Completion Time",
      value: averageCompletionTime,
      sub: `${completedTasks.length} Closed Tasks`,
      icon: <Clock3 size={26} color="#38bdf8" />,
    },
  ];

  const taskColumns = useMemo(() => {
    const now = new Date();
    return {
      todo: filteredTasks.filter((t) => t.status === "To Do" || t.status === "Pending"),
      inProgress: filteredTasks.filter((t) => t.status === "In Progress"),
      review: filteredTasks.filter((t) => t.status === "In Review"),
      completed: filteredTasks.filter((t) => t.status === "Completed"),
      overdue: filteredTasks.filter(
        (t) =>
          t.dueAt &&
          new Date(t.dueAt) < now &&
          t.status?.toLowerCase() !== "completed"
      ),
    };
  }, [filteredTasks]);

  const getDueText = (due) => {
    if (!due) return "No due date";
    const now = new Date();
    const end = new Date(due);
    const diff = end - now;
    if (diff <= 0) return "Overdue";
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return `Due in ${days}d`;
  };

  const getPriorityClass = (priority) => {
    const p = priority?.toLowerCase();
    if (p === "high" || p === "urgent" || p === "critical") return styles.high;
    if (p === "medium") return styles.medium;
    return styles.low;
  };

  const TaskCard = ({ task }) => {
    const emp = users.find((u) => String(u._id) === String(task.assignedto));
    const proj = projects.find((p) => String(p._id) === String(task.projectId));

    return (
      <div
        className={styles.taskCard}
        draggable
        onDragStart={() => setDraggedTask(task)}
        onClick={() => {
          setTab("details");
          setInspectedTaskId(task._id);
        }}
      >
        <div className={styles.cardTop}>
          <div>
            <h4>{task.title}</h4>
            <div className={styles.cardBadges}>
              <span className={`${styles.priority} ${getPriorityClass(task.priority)}`}>
                {task.priority}
              </span>
              {proj && <span className={styles.projTag}>{proj.projectname}</span>}
            </div>
          </div>

          {emp?.profilepicture ? (
            <img src={emp.profilepicture} className={styles.avatar} alt={emp.name} />
          ) : (
            <div className={styles.avatar} title={emp?.name || "Unassigned"}>
              {getInitials(emp?.name)}
            </div>
          )}
        </div>

        <div className={styles.cardBottom}>
          <span>{getDueText(task.dueAt)}</span>
          <div className={styles.actions}>
            <Pencil
              size={14}
              onClick={(e) => openEditModal(task, e)}
              title="Edit Task"
            />
            <Trash
              size={14}
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDeleteTask(task);
              }}
              title="Delete Task"
            />
          </div>
        </div>
      </div>
    );
  };

  const TaskColumn = ({ id, title, list, color }) => {
    const isOpen = openColumn === id;
    return (
      <div
        className={styles.column}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => handleDrop(id)}
      >
        <div
          className={styles.columnHeader}
          style={{ background: color.header }}
          onClick={() => setOpenColumn(isOpen ? null : id)}
        >
          <span>{title}</span>
          <div className={styles.colHeaderRight}>
            <span className={styles.count}>{list.length}</span>
            <ChevronDown
              size={16}
              className={`${styles.mobileArrow} ${isOpen ? styles.rotate : ""}`}
            />
          </div>
        </div>

        <div
          className={`${styles.columnBody} ${isOpen ? styles.open : ""}`}
          style={{ background: color.background }}
        >
          {list.length === 0 ? (
            <p className={styles.emptyColText}>Drop task here</p>
          ) : (
            list.map((task) => <TaskCard key={task._id} task={task} />)
          )}
        </div>
      </div>
    );
  };

  const inspectedAssignee = useMemo(
    () =>
      users.find((u) => String(u._id) === String(inspectedTask?.assignedto)) ||
      null,
    [users, inspectedTask]
  );

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <div className={styles.header}>
          <div>
            <h1>Task Management</h1>
            <p>Drag tasks across stages, inspect comments/files, and assign deliverables</p>
          </div>
          <div className={styles.headerBtns}>
            <button
              type="button"
              className={styles.syncBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              {isRefreshing ? "Syncing..." : "Refresh"}
            </button>
            <button
              type="button"
              className={styles.createBtn}
              onClick={() => setModal(true)}
            >
              <Plus size={16} /> Create Task
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={3} />
            <KanbanSkeleton cols={4} cardsPerCol={3} />
          </div>
        ) : (
          <>
            <div className={styles.statsRow}>
              {stats.map((item, index) => (
                <div key={index} className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>{item.title}</span>
                    {item.icon}
                  </div>
                  <div className={styles.statValue}>{item.value}</div>
                  <div className={styles.statSub}>{item.sub}</div>
                </div>
              ))}
            </div>

            <div className={styles.filterToolbar}>
              <div className={styles.searchBox}>
                <Search size={17} />
                <input
                  type="text"
                  placeholder="Search task title, description, assignee, project..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.selectFilters}>
                <select
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                >
                  <option value="All">All Projects</option>
                  <option value="Standalone">Standalone Tasks</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.projectname}
                    </option>
                  ))}
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="All">All Priorities</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div className={styles.kanbanBoard}>
              <TaskColumn
                id="To Do"
                title="To Do / Pending"
                list={taskColumns.todo}
                color={{ background: "#14161D", header: "#475569" }}
              />
              <TaskColumn
                id="In Progress"
                title="In Progress"
                list={taskColumns.inProgress}
                color={{ background: "#231B12", header: "#D97706" }}
              />
              <TaskColumn
                id="In Review"
                title="In Review"
                list={taskColumns.review}
                color={{ background: "#132234", header: "#2563EB" }}
              />
              <TaskColumn
                id="Completed"
                title="Completed"
                list={taskColumns.completed}
                color={{ background: "#112821", header: "#059669" }}
              />
              <TaskColumn
                id="Overdue"
                title="Overdue"
                list={taskColumns.overdue}
                color={{ background: "#2B1517", header: "#DC2626" }}
              />
            </div>
          </>
        )}
      </div>

      {/* CREATE TASK MODAL */}
      {modal && (
        <Createtaskmodal
          modal={modal}
          setModal={setModal}
          projects={projects}
          users={users}
        />
      )}

      {/* EDIT TASK MODAL */}
      {editingTask && (
        <div
          className={styles.overlay}
          onClick={() => !savingEdit && setEditingTask(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.editModal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
          >
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => !savingEdit && setEditingTask(null)}
            >
              <X size={18} />
            </button>

            <h2 className={styles.editTitle}>Edit Task: {editingTask.title}</h2>

            <label className={styles.editLabel}>Assignee</label>
            <select
              className={styles.input}
              value={form.employeeid}
              onChange={(e) => setForm({ ...form, employeeid: e.target.value })}
            >
              <option value="">Select Assignee</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>

            <label className={styles.editLabel}>Priority</label>
            <select
              className={styles.input}
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {["Low", "Medium", "High", "Urgent"].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <label className={styles.editLabel}>Status</label>
            <select
              className={styles.input}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {["To Do", "Pending", "In Progress", "In Review", "Completed"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <label className={styles.editLabel}>Due Date</label>
            <input
              type="date"
              className={styles.input}
              value={form.dueAt}
              onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
            />

            <button
              type="submit"
              className={styles.saveBtn}
              disabled={savingEdit}
            >
              {savingEdit ? "Saving..." : "Save Changes →"}
            </button>
          </form>
        </div>
      )}

      {/* SLIDE-OVER TASK INSPECTOR */}
      {inspectedTask && (
        <div
          className={styles.backdrop}
          onClick={() => setInspectedTaskId(null)}
        >
          <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <div className={styles.panelBadges}>
                {(() => {
                  const pcfg = PRIORITY_CFG[inspectedTask.priority] || PRIORITY_CFG.Low;
                  return (
                    <span
                      className={styles.priorityBadge}
                      style={{
                        color: pcfg.color,
                        background: pcfg.bg,
                        border: `1px solid ${pcfg.border}`,
                      }}
                    >
                      {inspectedTask.priority} Priority
                    </span>
                  );
                })()}
                <span className={styles.statusBadge}>{inspectedTask.status}</span>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setInspectedTaskId(null)}
              >
                <X size={16} />
              </button>
            </div>

            <h2 className={styles.panelTitle}>{inspectedTask.title}</h2>

            <div className={styles.panelMeta}>
              <div>
                <span>ASSIGNEE</span>
                <p>{inspectedAssignee?.name || "Unassigned"}</p>
              </div>
              <div>
                <span>DUE DATE</span>
                <p>
                  <Calendar size={13} /> {formatDateShort(inspectedTask.dueAt)}
                </p>
              </div>
            </div>

            <div className={styles.panelTabs}>
              <button
                type="button"
                className={tab === "details" ? styles.activeTab : styles.tabBtn}
                onClick={() => setTab("details")}
              >
                Details
              </button>
              <button
                type="button"
                className={tab === "activity" ? styles.activeTab : styles.tabBtn}
                onClick={() => setTab("activity")}
              >
                Activity &amp; Comments ({inspectedTask.comments?.length || 0})
              </button>
            </div>

            {tab === "details" ? (
              <div className={styles.panelContent}>
                <div className={styles.panelCard}>
                  <h4>
                    <FileText size={15} /> Description
                  </h4>
                  <p>{inspectedTask.description}</p>
                </div>

                <div className={styles.panelCard}>
                  <h4>
                    <Paperclip size={15} /> Attachments (
                    {inspectedTask?.dependencies?.files?.length || 0})
                  </h4>
                  {!inspectedTask?.dependencies?.files?.length ? (
                    <p className={styles.muted}>No attachments uploaded yet</p>
                  ) : (
                    <ul className={styles.attachList}>
                      {inspectedTask.dependencies.files.map((f, i) => {
                        const raw = typeof f === "string" ? f : f?.img || "";
                        const fileName = decodeURIComponent(
                          raw.split("/").pop().split("?")[0] || `Attachment-${i + 1}`
                        );
                        return (
                          <a
                            key={i}
                            href={buildFileUrl(raw)}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.fileCard}
                          >
                            <li>
                              <Paperclip size={13} /> {fileName}
                            </li>
                          </a>
                        );
                      })}
                    </ul>
                  )}
                  <button
                    type="button"
                    className={styles.attachBtn}
                    disabled={uploadingFile}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploadingFile ? "Uploading..." : "+ Add Attachment"}
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    onChange={handleFileSelect}
                  />
                </div>

                {inspectedTask.status !== "Completed" && (
                  <div className={styles.panelFooter}>
                    <button
                      type="button"
                      className={styles.completeBtn}
                      onClick={() => handleStatusQuickChange("Completed")}
                    >
                      <CheckCircle size={16} /> Mark Complete
                    </button>
                    <button
                      type="button"
                      className={styles.reviewBtn}
                      onClick={() => handleStatusQuickChange("In Review")}
                      disabled={inspectedTask.status === "In Review"}
                    >
                      Move to Review
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.panelContent}>
                <div className={styles.comments}>
                  {!inspectedTask.comments?.length ? (
                    <p className={styles.muted}>No comments yet. Start a thread below.</p>
                  ) : (
                    inspectedTask.comments.map((c, i) => (
                      <div key={i} className={styles.commentCard}>
                        <div className={styles.commentHeader}>
                          <span className={styles.commentAuthor}>
                            {c.commentby || "Member"}
                          </span>
                          <span className={styles.commentTime}>
                            {c.timeat
                              ? new Date(c.timeat).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                          </span>
                        </div>
                        <p>{c.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className={styles.commentBox}>
                  <textarea
                    placeholder="Write a comment..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.sendBtn}
                    onClick={handleComment}
                    disabled={sendingComment || !comment.trim()}
                  >
                    {sendingComment ? "..." : "➤"}
                  </button>
                </div>

                <div className={styles.historySection}>
                  <h4>TASK HISTORY</h4>
                  <div className={styles.timeline}>
                    {(inspectedTask.history || []).map((h, i) => (
                      <div key={i} className={styles.timelineItem}>
                        <span className={styles.timelineDot} />
                        <div>
                          <p>
                            <strong>{h.actionby}</strong> {h.title}
                          </p>
                          <span>
                            {h.timeat
                              ? `${formatDateShort(h.timeat)} · ${new Date(
                                  h.timeat
                                ).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}`
                              : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteTask)}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${confirmDeleteTask?.title}"?`}
        confirmLabel="Delete Task"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setConfirmDeleteTask(null)}
      />
    </div>
  );
};

export default Taskpage;
