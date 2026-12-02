import React, { useMemo, useRef, useState } from "react";
import styles from "../styles/Taskspage.module.css";
import {
  Pencil,
  Trash2,
  Search,
  X,
  ChevronDown,
  Clock3,
  TriangleAlert,
  ClipboardList,
  Plus,
  CheckCircle2,
  Paperclip,
  FileText,
  Calendar,
  RefreshCw,
  LayoutGrid,
  List,
  Eye,
  Send,
  Layers,
} from "lucide-react";
import dayjs from "dayjs";
import Createtaskmodal from "../components/Createtaskmodal";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import AdminSelect from "../../../components/ui/AdminSelect";
import { KanbanSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  formatHours,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

const PRIORITY_CFG = {
  Urgent: { color: "#c084fc", bg: "rgba(168,85,247,0.16)", border: "rgba(168,85,247,0.38)" },
  Critical: { color: "#fb7185", bg: "rgba(244,63,94,0.16)", border: "rgba(244,63,94,0.38)" },
  High: { color: "#f87171", bg: "rgba(239,68,68,0.16)", border: "rgba(239,68,68,0.38)" },
  Medium: { color: "#fbbf24", bg: "rgba(245,158,11,0.16)", border: "rgba(245,158,11,0.38)" },
  Low: { color: "#34d399", bg: "rgba(34,197,94,0.16)", border: "rgba(34,197,94,0.38)" },
};

const COLUMNS_META = [
  { id: "To Do", title: "To Do / Pending", dot: "#94a3b8", accent: "rgba(148,163,184,0.35)" },
  { id: "In Progress", title: "In Progress", dot: "#f59e0b", accent: "rgba(245,158,11,0.45)" },
  { id: "In Review", title: "In Review", dot: "#3b82f6", accent: "rgba(59,130,246,0.45)" },
  { id: "Completed", title: "Completed", dot: "#10b981", accent: "rgba(16,185,129,0.45)" },
  { id: "Overdue", title: "Overdue", dot: "#ef4444", accent: "rgba(239,68,68,0.45)" },
];

const Taskpage = () => {
  const [viewMode, setViewMode] = useState("board"); // board | table
  const [modal, setModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [inspectedTaskId, setInspectedTaskId] = useState(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [openColumn, setOpenColumn] = useState("To Do");
  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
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

  const projectFilterOptions = useMemo(
    () => [
      { value: "All", label: "All Projects" },
      { value: "Standalone", label: "Standalone Tasks" },
      ...projects.map((p) => ({ value: p._id, label: p.projectname })),
    ],
    [projects]
  );

  const priorityOptions = [
    { value: "All", label: "All Priorities" },
    { value: "Low", label: "Low" },
    { value: "Medium", label: "Medium" },
    { value: "High", label: "High" },
    { value: "Urgent", label: "Urgent" },
  ];

  const assigneeOptions = useMemo(
    () =>
      users
        .filter((u) => u?.designation?.name !== "Administrator")
        .map((u) => ({
          value: u._id,
          label: u.name,
          description: u.role || u?.designation?.name || "Employee",
        })),
    [users]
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
    setDragOverCol(null);
    if (!draggedTask) return;
    if (columnId === "Overdue" || draggedTask.status === columnId) {
      setDraggedTask(null);
      return;
    }

    const previous = draggedTask;
    setDraggedTask(null);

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

  const handleComment = async (e) => {
    e?.preventDefault?.();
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
      notifySuccess("Comment posted");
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

  const handleTaskStatusUpdate = async (taskId, nextStatus) => {
    try {
      const res = await apiClient.put(`admin/updatetask/${taskId}`, {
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

  const activeTasksCount = tasks.filter(
    (t) => t.status?.toLowerCase() !== "completed"
  ).length;
  const completedTasks = tasks.filter(
    (t) => t.status?.toLowerCase() === "completed"
  );
  const inReviewCount = tasks.filter((t) => t.status === "In Review").length;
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
      value: activeTasksCount,
      sub: `${completedTasks.length} completed overall`,
      icon: <ClipboardList size={20} color="#818cf8" />,
    },
    {
      title: "Pending Review",
      value: inReviewCount,
      sub: "Awaiting lead approval",
      icon: <Layers size={20} color="#60a5fa" />,
    },
    {
      title: "High / Urgent Open",
      value: highRiskTasks,
      sub: highRiskTasks > 0 ? "Needs priority action" : "Queue healthy",
      icon: (
        <TriangleAlert
          size={20}
          color={highRiskTasks ? "#f87171" : "#34d399"}
        />
      ),
    },
    {
      title: "Avg. Turnaround",
      value: averageCompletionTime,
      sub: `${completedTasks.length} closed deliverables`,
      icon: <Clock3 size={20} color="#34d399" />,
    },
  ];

  const taskColumns = useMemo(() => {
    const now = new Date();
    return {
      "To Do": filteredTasks.filter(
        (t) => t.status === "To Do" || t.status === "Pending"
      ),
      "In Progress": filteredTasks.filter((t) => t.status === "In Progress"),
      "In Review": filteredTasks.filter((t) => t.status === "In Review"),
      Completed: filteredTasks.filter((t) => t.status === "Completed"),
      Overdue: filteredTasks.filter(
        (t) =>
          t.dueAt &&
          new Date(t.dueAt) < now &&
          t.status?.toLowerCase() !== "completed"
      ),
    };
  }, [filteredTasks]);

  const getDueText = (due, status) => {
    if (status === "Completed") return "Done";
    if (!due) return "No due date";
    const diff = new Date(due) - new Date();
    if (diff <= 0) return "Overdue";
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return `Due in ${days}d`;
  };

  const inspectedAssignee = useMemo(
    () =>
      users.find((u) => String(u._id) === String(inspectedTask?.assignedto)) ||
      null,
    [users, inspectedTask]
  );

  const inspectedProject = useMemo(
    () =>
      projects.find((p) => String(p._id) === String(inspectedTask?.projectId)) ||
      null,
    [projects, inspectedTask]
  );

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* Command Header */}
        <div className={styles.header}>
          <div>
            <h1>Task Management</h1>
            <p>
              Organize sprint deliverables, track SLAs, review submissions, and balance team
              workload
            </p>
          </div>

          <div className={styles.headerBtns}>
            <div className={styles.viewSwitcher}>
              <button
                type="button"
                className={viewMode === "board" ? styles.viewActive : ""}
                onClick={() => setViewMode("board")}
              >
                <LayoutGrid size={15} /> Board
              </button>
              <button
                type="button"
                className={viewMode === "table" ? styles.viewActive : ""}
                onClick={() => setViewMode("table")}
              >
                <List size={15} /> List
              </button>
            </div>

            <button
              type="button"
              className={styles.syncBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              <span className={styles.btnLabel}>{isRefreshing ? "Syncing" : "Refresh"}</span>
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
            <KpiRowSkeleton count={4} />
            <KanbanSkeleton cols={4} cardsPerCol={3} />
          </div>
        ) : (
          <>
            {/* KPI Row */}
            <div className={styles.statsRow}>
              {stats.map((item, idx) => (
                <div key={idx} className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>{item.title}</span>
                    <div className={styles.statIconWrap}>{item.icon}</div>
                  </div>
                  <div className={styles.statValue}>{item.value}</div>
                  <div className={styles.statSub}>{item.sub}</div>
                </div>
              ))}
            </div>

            {/* Filter Command Bar */}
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
                <div className={styles.filterDropdownSlot}>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={projectFilter}
                    options={projectFilterOptions}
                    onChange={setProjectFilter}
                    placeholder="All Projects"
                  />
                </div>
                <div className={styles.filterDropdownSlot}>
                  <AdminSelect
                    size="sm"
                    value={priorityFilter}
                    options={priorityOptions}
                    onChange={setPriorityFilter}
                    placeholder="All Priorities"
                  />
                </div>
              </div>
            </div>

            {viewMode === "board" ? (
              <div className={styles.kanbanBoard}>
                {COLUMNS_META.map((col) => {
                  const list = taskColumns[col.id] || [];
                  const isOpenMobile = openColumn === col.id;
                  const isOver = dragOverCol === col.id;

                  return (
                    <div
                      key={col.id}
                      className={`${styles.column} ${isOver ? styles.columnDragOver : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverCol !== col.id) setDragOverCol(col.id);
                      }}
                      onDragLeave={() => setDragOverCol(null)}
                      onDrop={() => handleDrop(col.id)}
                    >
                      <div
                        className={styles.columnHeader}
                        style={{ borderTopColor: col.dot }}
                        onClick={() => setOpenColumn(isOpenMobile ? null : col.id)}
                      >
                        <div className={styles.colTitleGroup}>
                          <span
                            className={styles.colDot}
                            style={{ background: col.dot }}
                          />
                          <span>{col.title}</span>
                        </div>
                        <div className={styles.colHeaderRight}>
                          <span className={styles.count}>{list.length}</span>
                          <ChevronDown
                            size={16}
                            className={`${styles.mobileArrow} ${
                              isOpenMobile ? styles.rotate : ""
                            }`}
                          />
                        </div>
                      </div>

                      <div
                        className={`${styles.columnBody} ${
                          isOpenMobile ? styles.open : ""
                        }`}
                      >
                        {list.length === 0 ? (
                          <div className={styles.emptyColBox}>
                            {col.id === "Overdue" ? "No overdue tasks" : "Drop task here"}
                          </div>
                        ) : (
                          list.map((task) => {
                            const emp = users.find(
                              (u) => String(u._id) === String(task.assignedto)
                            );
                            const proj = projects.find(
                              (p) => String(p._id) === String(task.projectId)
                            );
                            const pcfg =
                              PRIORITY_CFG[task.priority] || PRIORITY_CFG.Medium;
                            const dueTxt = getDueText(task.dueAt, task.status);

                            return (
                              <div
                                key={task._id}
                                className={styles.taskCard}
                                draggable
                                onDragStart={() => setDraggedTask(task)}
                                onDragEnd={() => setDragOverCol(null)}
                                onClick={() => {
                                  setTab("details");
                                  setInspectedTaskId(task._id);
                                }}
                              >
                                <div className={styles.cardBadges}>
                                  <span
                                    className={styles.priorityPillSmall}
                                    style={{
                                      color: pcfg.color,
                                      background: pcfg.bg,
                                      border: `1px solid ${pcfg.border}`,
                                    }}
                                  >
                                    {task.priority}
                                  </span>
                                  {proj && (
                                    <span className={styles.projTag}>
                                      {proj.projectname}
                                    </span>
                                  )}
                                </div>

                                <h4 className={styles.cardTitle}>{task.title}</h4>
                                {task.description && (
                                  <p className={styles.cardDesc}>{task.description}</p>
                                )}

                                <div className={styles.cardBottom}>
                                  <div className={styles.assigneeChip}>
                                    {emp?.profilepicture ? (
                                      <img
                                        src={emp.profilepicture}
                                        className={styles.avatarImg}
                                        alt={emp.name}
                                      />
                                    ) : (
                                      <div className={styles.avatarFallback}>
                                        {getInitials(emp?.name)}
                                      </div>
                                    )}
                                    <span>{emp?.name?.split(" ")[0] || "Unassigned"}</span>
                                  </div>

                                  <div className={styles.cardMetaRight}>
                                    <span
                                      className={`${styles.dueTag} ${
                                        dueTxt === "Overdue" ? styles.dueOverdue : ""
                                      }`}
                                    >
                                      {dueTxt}
                                    </span>
                                    <div className={styles.actions}>
                                      <button
                                        type="button"
                                        className={styles.cardIconBtn}
                                        onClick={(e) => openEditModal(task, e)}
                                        title="Edit Task"
                                      >
                                        <Pencil size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className={`${styles.cardIconBtn} ${styles.cardIconDanger}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setConfirmDeleteTask(task);
                                        }}
                                        title="Delete Task"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles.listCard}>
                {filteredTasks.length === 0 ? (
                  <p className={styles.emptyListMsg}>
                    No tasks match your current filters.
                  </p>
                ) : (
                  <>
                    <div className={styles.desktopTableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Task</th>
                            <th>Project</th>
                            <th>Assignee</th>
                            <th>Priority</th>
                            <th>Due Date</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTasks.map((task) => {
                            const emp = users.find(
                              (u) => String(u._id) === String(task.assignedto)
                            );
                            const proj = projects.find(
                              (p) => String(p._id) === String(task.projectId)
                            );
                            const pcfg =
                              PRIORITY_CFG[task.priority] || PRIORITY_CFG.Medium;

                            return (
                              <tr
                                key={task._id}
                                onClick={() => setInspectedTaskId(task._id)}
                                className={styles.tableRowClick}
                              >
                                <td>
                                  <strong>{task.title}</strong>
                                </td>
                                <td>{proj?.projectname || "Standalone"}</td>
                                <td>
                                  <div className={styles.assigneeChip}>
                                    {emp?.profilepicture ? (
                                      <img
                                        src={emp.profilepicture}
                                        className={styles.avatarImg}
                                        alt={emp.name}
                                      />
                                    ) : (
                                      <div className={styles.avatarFallback}>
                                        {getInitials(emp?.name)}
                                      </div>
                                    )}
                                    <span>{emp?.name || "Unassigned"}</span>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={styles.priorityPillSmall}
                                    style={{
                                      color: pcfg.color,
                                      background: pcfg.bg,
                                      border: `1px solid ${pcfg.border}`,
                                    }}
                                  >
                                    {task.priority}
                                  </span>
                                </td>
                                <td>{formatDateShort(task.dueAt)}</td>
                                <td>
                                  <span className={styles.tableStatusChip}>
                                    {task.status}
                                  </span>
                                </td>
                                <td>
                                  <div className={styles.actions}>
                                    <button
                                      type="button"
                                      className={styles.cardIconBtn}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setInspectedTaskId(task._id);
                                      }}
                                      title="Inspect"
                                    >
                                      <Eye size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.cardIconBtn}
                                      onClick={(e) => openEditModal(task, e)}
                                      title="Edit"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.cardIconBtn} ${styles.cardIconDanger}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setConfirmDeleteTask(task);
                                      }}
                                      title="Delete"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.mobileTaskCards}>
                      {filteredTasks.map((task) => {
                        const emp = users.find(
                          (u) => String(u._id) === String(task.assignedto)
                        );
                        return (
                          <div
                            key={task._id}
                            className={styles.mobileTaskCard}
                            onClick={() => setInspectedTaskId(task._id)}
                          >
                            <div className={styles.mobileTaskTop}>
                              <strong>{task.title}</strong>
                              <span className={styles.tableStatusChip}>
                                {task.status}
                              </span>
                            </div>
                            <p className={styles.mobileTaskMeta}>
                              {emp?.name || "Unassigned"} · {task.priority} · Due{" "}
                              {formatDateShort(task.dueAt)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* CREATE TASK OVERLAY */}
      {modal && (
        <Createtaskmodal
          modal={modal}
          setModal={setModal}
          projects={projects}
          users={users}
        />
      )}

      {/* EDIT TASK OVERLAY */}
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
            <div className={styles.modalHeaderBar}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Pencil size={17} />
                </div>
                <div>
                  <h2>Edit Task</h2>
                  <p>{editingTask.title}</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !savingEdit && setEditingTask(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.editBody}>
              <AdminSelect
                label="Assignee"
                searchable
                value={form.employeeid}
                options={assigneeOptions}
                onChange={(val) => setForm({ ...form, employeeid: val })}
                placeholder="Select Assignee"
              />

              <div className={styles.editTwoCol}>
                <AdminSelect
                  label="Priority"
                  value={form.priority}
                  options={["Low", "Medium", "High", "Urgent"]}
                  onChange={(val) => setForm({ ...form, priority: val })}
                />
                <AdminSelect
                  label="Status"
                  value={form.status}
                  options={[
                    "To Do",
                    "Pending",
                    "In Progress",
                    "In Review",
                    "Completed",
                  ]}
                  onChange={(val) => setForm({ ...form, status: val })}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.editLabel}>Due Date</label>
                <input
                  type="date"
                  className={styles.input}
                  value={form.dueAt}
                  onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                />
              </div>
            </div>

            <div className={styles.modalFooterBar}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => !savingEdit && setEditingTask(null)}
                disabled={savingEdit}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.saveBtn}
                disabled={savingEdit}
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TASK INSPECTOR SLIDE-OVER OVERLAY */}
      {inspectedTask && (
        <div
          className={styles.backdrop}
          onClick={() => setInspectedTaskId(null)}
        >
          <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <div className={styles.panelBadges}>
                {(() => {
                  const pcfg =
                    PRIORITY_CFG[inspectedTask.priority] || PRIORITY_CFG.Medium;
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
                {inspectedProject && (
                  <span className={styles.projTag}>{inspectedProject.projectname}</span>
                )}
              </div>
              <div className={styles.panelTopRight}>
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={(e) => openEditModal(inspectedTask, e)}
                  title="Edit Task"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={() => setInspectedTaskId(null)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <h2 className={styles.panelTitle}>{inspectedTask.title}</h2>

            <div className={styles.panelMetaGrid}>
              <div className={styles.metaBox}>
                <span>ASSIGNEE</span>
                <div className={styles.assigneeChip}>
                  {inspectedAssignee?.profilepicture ? (
                    <img
                      src={inspectedAssignee.profilepicture}
                      alt={inspectedAssignee.name}
                      className={styles.avatarImg}
                    />
                  ) : (
                    <div className={styles.avatarFallback}>
                      {getInitials(inspectedAssignee?.name)}
                    </div>
                  )}
                  <p>{inspectedAssignee?.name || "Unassigned"}</p>
                </div>
              </div>

              <div className={styles.metaBox}>
                <span>DUE DATE</span>
                <p>
                  <Calendar size={14} /> {formatDateShort(inspectedTask.dueAt)}
                </p>
              </div>

              <div className={styles.metaBoxFull}>
                <AdminSelect
                  label="Current Stage"
                  size="sm"
                  value={inspectedTask.status}
                  options={[
                    "To Do",
                    "Pending",
                    "In Progress",
                    "In Review",
                    "Completed",
                  ]}
                  onChange={(val) => handleTaskStatusUpdate(inspectedTask._id, val)}
                />
              </div>
            </div>

            <div className={styles.panelTabs}>
              <button
                type="button"
                className={tab === "details" ? styles.activeTab : styles.tabBtn}
                onClick={() => setTab("details")}
              >
                Details &amp; Files
              </button>
              <button
                type="button"
                className={tab === "activity" ? styles.activeTab : styles.tabBtn}
                onClick={() => setTab("activity")}
              >
                Discussion &amp; Timeline ({inspectedTask.comments?.length || 0})
              </button>
            </div>

            {tab === "details" ? (
              <div className={styles.panelContent}>
                <div className={styles.panelCard}>
                  <h4>
                    <FileText size={15} /> Scope Description
                  </h4>
                  <p>{inspectedTask.description}</p>
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.attachHeadRow}>
                    <h4>
                      <Paperclip size={15} /> Attachments (
                      {inspectedTask?.dependencies?.files?.length || 0})
                    </h4>
                    <button
                      type="button"
                      className={styles.attachBtn}
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploadingFile ? "Uploading..." : "+ Upload File"}
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      onChange={handleFileSelect}
                    />
                  </div>

                  {!inspectedTask?.dependencies?.files?.length ? (
                    <p className={styles.muted}>No attachments uploaded yet.</p>
                  ) : (
                    <div className={styles.attachList}>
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
                            <Paperclip size={14} /> <span>{fileName}</span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                {inspectedTask.status !== "Completed" && (
                  <div className={styles.panelFooter}>
                    <button
                      type="button"
                      className={styles.reviewBtn}
                      onClick={() =>
                        handleTaskStatusUpdate(inspectedTask._id, "In Review")
                      }
                      disabled={inspectedTask.status === "In Review"}
                    >
                      Move to Review
                    </button>
                    <button
                      type="button"
                      className={styles.completeBtn}
                      onClick={() =>
                        handleTaskStatusUpdate(inspectedTask._id, "Completed")
                      }
                    >
                      <CheckCircle2 size={16} /> Mark Complete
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

                <form className={styles.commentBox} onSubmit={handleComment}>
                  <input
                    type="text"
                    placeholder="Write a comment or instruction..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <button
                    type="submit"
                    className={styles.sendBtn}
                    disabled={sendingComment || !comment.trim()}
                  >
                    <Send size={15} />
                  </button>
                </form>

                <div className={styles.historySection}>
                  <h4>AUDIT TIMELINE</h4>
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
