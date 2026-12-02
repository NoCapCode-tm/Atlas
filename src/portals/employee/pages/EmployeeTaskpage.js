import React, { useMemo, useRef, useState } from "react";
import styles from "../styles/EmployeeTaskpage.module.css";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderKanban,
  GitBranchPlus,
  LayoutGrid,
  List,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import ECreatetaskmodal from "../components/EmployeeSubTask";
import Createtask from "../components/CreateTask";
import AdminSelect from "../../../components/ui/AdminSelect";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  formatDateTimeShort,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

const STATUS_COLUMNS = [
  { key: "To Do", title: "To Do", accent: "#22c55e", tint: "rgba(34, 197, 94, 0.14)" },
  { key: "In Progress", title: "In Progress", accent: "#f59e0b", tint: "rgba(245, 158, 11, 0.14)" },
  { key: "In Review", title: "In Review", accent: "#60a5fa", tint: "rgba(96, 165, 250, 0.14)" },
  { key: "Completed", title: "Completed", accent: "#a855f7", tint: "rgba(168, 85, 247, 0.14)" },
];

export default function EmployeeTaskpage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [viewMode, setViewMode] = useState("board");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");

  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [drawerTab, setDrawerTab] = useState("details");
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [subtaskParent, setSubtaskParent] = useState(null);
  const [subtaskModalOpen, setSubtaskModalOpen] = useState(false);
  const [openSubtasks, setOpenSubtasks] = useState({});
  const [collapsedMobileCols, setCollapsedMobileCols] = useState({});

  const { upsertResourceItem, fetchResource } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "projects",
    "subtasks",
  ]);

  const user = data.user || null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const subtasks = Array.isArray(data.subtasks) ? data.subtasks : [];

  const myTasks = useMemo(
    () => allTasks.filter((t) => String(t.assignedto) === String(user?._id)),
    [allTasks, user?._id]
  );

  const selectedTask = useMemo(
    () => myTasks.find((t) => String(t._id) === String(selectedTaskId)) || null,
    [myTasks, selectedTaskId]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myTasks.filter((t) => {
      const matchSearch =
        !q ||
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q);
      const matchPrio = priorityFilter === "All" || t.priority === priorityFilter;
      const matchProj =
        projectFilter === "All" ||
        (projectFilter === "Standalone"
          ? !t.projectId
          : String(t.projectId) === String(projectFilter));
      return matchSearch && matchPrio && matchProj;
    });
  }, [myTasks, search, priorityFilter, projectFilter]);

  const boardColumns = useMemo(
    () =>
      STATUS_COLUMNS.map((col) => {
        const colTasks = filteredTasks
          .filter((t) => {
            if (col.key === "To Do") {
              return !t.status || t.status === "To Do" || t.status === "Pending";
            }
            return t.status === col.key;
          })
          .sort((a, b) =>
            col.key === "Completed"
              ? new Date(b.completedAt || b.updatedAt).getTime() -
                new Date(a.completedAt || a.updatedAt).getTime()
              : new Date(a.dueAt || 0).getTime() - new Date(b.dueAt || 0).getTime()
          );
        return { ...col, count: colTasks.length, tasks: colTasks };
      }),
    [filteredTasks]
  );

  const stats = useMemo(
    () => ({
      total: myTasks.length,
      inProgress: myTasks.filter((t) => t.status === "In Progress").length,
      highPriority: myTasks.filter(
        (t) =>
          (t.priority === "High" || t.priority === "Urgent") &&
          t.status !== "Completed"
      ).length,
      completed: myTasks.filter((t) => t.status === "Completed").length,
    }),
    [myTasks]
  );

  const getProjectName = (projectId) => {
    if (!projectId) return "Standalone";
    const found = projects.find((p) => String(p._id) === String(projectId));
    return found?.projectname || "Project";
  };

  const getTaskSubtasks = (taskId) =>
    subtasks.filter((st) => String(st.relatedtasks) === String(taskId));

  const getDeadlineText = (task) => {
    if (task.status === "Completed") {
      return `Done ${formatDateShort(task.completedAt || task.updatedAt)}`;
    }
    if (!task.dueAt) return "No due date";
    const diffMs = new Date(task.dueAt).getTime() - Date.now();
    const days = Math.ceil(diffMs / 86400000);
    if (days < 0) return `Overdue ${Math.abs(days)}d`;
    if (days === 0) return "Due today";
    return `${days}d left`;
  };

  const handleStatusUpdate = async (taskItem, newStatus) => {
    if (!taskItem?._id || !newStatus || taskItem.status === newStatus) return;
    const prev = { ...taskItem };
    try {
      setUpdatingStatus(true);
      const optimistic = {
        ...taskItem,
        status: newStatus,
        completedAt: newStatus === "Completed" ? new Date().toISOString() : null,
      };
      upsertResourceItem("tasks", optimistic);

      const res = await apiClient.put(`employee/updatetask/${taskItem._id}`, {
        status: newStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess(`Moved to ${newStatus}`);
    } catch (err) {
      upsertResourceItem("tasks", prev);
      notifyError(err, "Failed to update task status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!selectedTask?._id || !user?._id) return;
    try {
      setUpdatingStatus(true);
      const res = await apiClient.post("employee/complete-task", {
        taskid: selectedTask._id,
        userid: user._id,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess("Task marked as completed");
    } catch (err) {
      notifyError(err, "Failed to complete task");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSendForReview = async () => {
    if (!selectedTask?._id || !user?._id) return;
    try {
      setUpdatingStatus(true);
      const res = await apiClient.post("employee/review-task", {
        taskid: selectedTask._id,
        userid: user._id,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess("Sent for review");
    } catch (err) {
      notifyError(err, "Failed to submit for review");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTask?._id) return;
    e.target.value = "";
    try {
      setUploadingFile(true);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("taskId", selectedTask._id);

      const res = await apiClient.post("employee/task/upload-attachment", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const payload = extractResponsePayload(res, "message");
      if (payload?.task && payload.task._id) {
        upsertResourceItem("tasks", payload.task);
      } else {
        await fetchResource("tasks", { force: true, silent: true });
      }
      notifySuccess(`Uploaded ${file.name}`);
    } catch (err) {
      notifyError(err, "Failed to upload attachment");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSendComment = async (e) => {
    e?.preventDefault?.();
    if (!commentText.trim() || !selectedTask?._id) return;
    try {
      setSendingComment(true);
      const res = await apiClient.post("employee/commentsend", {
        comment: commentText.trim(),
        taskid: selectedTask._id,
        userid: user?._id,
      });
      const nextComments = extractResponsePayload(res, "message");
      upsertResourceItem("tasks", {
        ...selectedTask,
        comments: Array.isArray(nextComments)
          ? nextComments
          : [
              ...(selectedTask.comments || []),
              {
                commentby: user?.name || "You",
                text: commentText.trim(),
                timeat: new Date().toISOString(),
              },
            ],
        history: [
          ...(selectedTask.history || []),
          {
            actionby: user?.name || "You",
            title: `Comment By ${user?.name || "You"}`,
            timeat: new Date().toISOString(),
          },
        ],
      });
      setCommentText("");
      notifySuccess("Comment added");
    } catch (err) {
      notifyError(err, "Failed to send comment");
    } finally {
      setSendingComment(false);
    }
  };

  const getFileMetaName = (url = "", fallback = "Attachment") => {
    if (!url) return fallback;
    try {
      return decodeURIComponent(url.split("/").pop().split("?")[0]) || fallback;
    } catch {
      return fallback;
    }
  };

  const userAvatar = getUserAvatar(user);

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <div className={styles.pageHeader}>
          <div>
            <h1>My Tasks</h1>
            <p className={styles.subText}>
              Track deliverables across workflow stages, attach files, and update progress
            </p>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.viewToggle}>
              <button
                type="button"
                className={viewMode === "board" ? styles.viewActive : ""}
                onClick={() => setViewMode("board")}
              >
                <LayoutGrid size={15} /> Board
              </button>
              <button
                type="button"
                className={viewMode === "list" ? styles.viewActive : ""}
                onClick={() => setViewMode("list")}
              >
                <List size={15} /> List
              </button>
            </div>

            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => navigate("/employee/projects")}
            >
              <FolderKanban size={15} /> My Projects
            </button>

            <button
              type="button"
              className={styles.secondaryBtn}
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
              className={styles.newBtn}
              onClick={() => setCreateTaskOpen(true)}
            >
              <Plus size={16} /> New Task
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <CardGridSkeleton count={4} />
          </div>
        ) : (
          <>
            {/* KPI CARDS */}
            <div className={styles.statsRow}>
              <div className={styles.statCard}>
                <span>Total Assigned</span>
                <strong>{stats.total}</strong>
              </div>
              <div className={styles.statCard}>
                <span>In Progress</span>
                <strong style={{ color: "#fbbf24" }}>{stats.inProgress}</strong>
              </div>
              <div className={styles.statCard}>
                <span>High / Urgent Active</span>
                <strong style={{ color: "#f87171" }}>{stats.highPriority}</strong>
              </div>
              <div className={styles.statCard}>
                <span>Completed</span>
                <strong style={{ color: "#34d399" }}>{stats.completed}</strong>
              </div>
            </div>

            {/* FILTER BAR */}
            <div className={styles.filterBar}>
              <div className={styles.searchBox}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search task title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.filterDropdowns}>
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
                <div className={styles.filterSlot}>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={projectFilter}
                    onChange={setProjectFilter}
                    options={[
                      { label: "All Projects", value: "All" },
                      { label: "Standalone", value: "Standalone" },
                      ...projects.map((p) => ({
                        label: p.projectname,
                        value: p._id,
                      })),
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* BOARD OR LIST VIEW */}
            {viewMode === "board" ? (
              <div className={styles.board}>
                {boardColumns.map((col) => {
                  const isCollapsed = Boolean(collapsedMobileCols[col.key]);
                  return (
                    <div
                      key={col.key}
                      className={`${styles.column} ${
                        dragOverCol === col.key ? styles.columnDragOver : ""
                      }`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverCol !== col.key) setDragOverCol(col.key);
                      }}
                      onDragLeave={() => setDragOverCol(null)}
                      onDrop={() => {
                        setDragOverCol(null);
                        if (draggedTask) {
                          handleStatusUpdate(draggedTask, col.key);
                          setDraggedTask(null);
                        }
                      }}
                    >
                      <div
                        className={styles.columnHeader}
                        onClick={() =>
                          setCollapsedMobileCols((prev) => ({
                            ...prev,
                            [col.key]: !prev[col.key],
                          }))
                        }
                      >
                        <div className={styles.colTitleWrap}>
                          <span
                            className={styles.colDot}
                            style={{ background: col.accent }}
                          />
                          <span className={styles.colTitle}>{col.title}</span>
                          <span className={styles.colCount}>{col.count}</span>
                        </div>
                        <ChevronDown
                          size={16}
                          className={`${styles.mobileChevron} ${
                            isCollapsed ? styles.chevronCollapsed : ""
                          }`}
                        />
                      </div>

                      <div
                        className={`${styles.cards} ${
                          isCollapsed ? styles.cardsHiddenMobile : ""
                        }`}
                      >
                        {col.tasks.length === 0 ? (
                          <div className={styles.emptyCol}>Drop or add tasks here</div>
                        ) : (
                          col.tasks.map((t) => {
                            const taskSubs = getTaskSubtasks(t._id);
                            const subsOpen = Boolean(openSubtasks[t._id]);
                            const overdue =
                              t.status !== "Completed" &&
                              t.dueAt &&
                              new Date(t.dueAt).getTime() < Date.now();

                            return (
                              <div
                                key={t._id}
                                className={styles.card}
                                draggable
                                onDragStart={() => setDraggedTask(t)}
                                onDragEnd={() => {
                                  setDraggedTask(null);
                                  setDragOverCol(null);
                                }}
                                onClick={() => {
                                  setSelectedTaskId(t._id);
                                  setDrawerTab("details");
                                }}
                              >
                                <div className={styles.cardTop}>
                                  <span
                                    className={`${styles.priorityPill} ${
                                      styles[(t.priority || "medium").toLowerCase()] || ""
                                    }`}
                                  >
                                    {t.priority || "Medium"}
                                  </span>
                                  <span className={styles.projTag}>
                                    {getProjectName(t.projectId)}
                                  </span>
                                </div>

                                <h4 className={styles.cardTitle}>{t.title}</h4>
                                <p className={styles.cardDesc}>{t.description}</p>

                                <div className={styles.cardFooter}>
                                  <div className={styles.cardUser}>
                                    {userAvatar ? (
                                      <img
                                        src={buildFileUrl(userAvatar)}
                                        alt={user?.name || "User"}
                                        className={styles.cardAvatarImg}
                                      />
                                    ) : (
                                      <span className={styles.cardAvatarFallback}>
                                        {getInitials(user?.name)}
                                      </span>
                                    )}
                                    <span
                                      className={`${styles.dueChip} ${
                                        overdue ? styles.overdueChip : ""
                                      }`}
                                    >
                                      {getDeadlineText(t)}
                                    </span>
                                  </div>

                                  <div
                                    className={styles.cardMiniActions}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      className={styles.subtaskBtn}
                                      onClick={() => {
                                        setSubtaskParent(t);
                                        setSubtaskModalOpen(true);
                                      }}
                                      title="Add Sub-Task"
                                    >
                                      <Plus size={12} /> Subtask
                                    </button>
                                  </div>
                                </div>

                                {taskSubs.length > 0 && (
                                  <div
                                    className={styles.subtaskBlock}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      className={styles.subtaskToggle}
                                      onClick={() =>
                                        setOpenSubtasks((prev) => ({
                                          ...prev,
                                          [t._id]: !prev[t._id],
                                        }))
                                      }
                                    >
                                      <GitBranchPlus size={13} />
                                      <span>
                                        {taskSubs.length} Sub-Task
                                        {taskSubs.length > 1 ? "s" : ""}
                                      </span>
                                      <ChevronDown
                                        size={13}
                                        className={subsOpen ? styles.rotate180 : ""}
                                      />
                                    </button>
                                    {subsOpen && (
                                      <div className={styles.subtaskList}>
                                        {taskSubs.map((st) => (
                                          <div key={st._id} className={styles.subtaskCard}>
                                            <b>{st.title}</b>
                                            <span>{st.description}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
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
                  <div className={styles.emptyListMsg}>
                    No tasks match your current filters.
                  </div>
                ) : (
                  <>
                    <div className={styles.desktopTableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Task Title</th>
                            <th>Project</th>
                            <th>Priority</th>
                            <th>Stage</th>
                            <th>Due</th>
                            <th>Subtasks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTasks.map((t) => (
                            <tr
                              key={t._id}
                              onClick={() => {
                                setSelectedTaskId(t._id);
                                setDrawerTab("details");
                              }}
                            >
                              <td>
                                <strong>{t.title}</strong>
                                <span className={styles.tableSub}>{t.description}</span>
                              </td>
                              <td>{getProjectName(t.projectId)}</td>
                              <td>
                                <span
                                  className={`${styles.priorityPill} ${
                                    styles[(t.priority || "medium").toLowerCase()] || ""
                                  }`}
                                >
                                  {t.priority || "Medium"}
                                </span>
                              </td>
                              <td>
                                <span className={styles.statusChip}>{t.status}</span>
                              </td>
                              <td>{formatDateShort(t.dueAt)}</td>
                              <td>{getTaskSubtasks(t._id).length}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.mobileTaskCards}>
                      {filteredTasks.map((t) => (
                        <div
                          key={t._id}
                          className={styles.mobileListItem}
                          onClick={() => {
                            setSelectedTaskId(t._id);
                            setDrawerTab("details");
                          }}
                        >
                          <div className={styles.mobileItemTop}>
                            <span
                              className={`${styles.priorityPill} ${
                                styles[(t.priority || "medium").toLowerCase()] || ""
                              }`}
                            >
                              {t.priority || "Medium"}
                            </span>
                            <span className={styles.statusChip}>{t.status}</span>
                          </div>
                          <strong>{t.title}</strong>
                          <p>
                            {getProjectName(t.projectId)} · Due {formatDateShort(t.dueAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* SLIDE-OVER TASK INSPECTOR */}
      {selectedTask && (
        <div
          className={styles.backdrop}
          onClick={() => setSelectedTaskId(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <div className={styles.panelBadges}>
                <span
                  className={`${styles.priorityPill} ${
                    styles[(selectedTask.priority || "medium").toLowerCase()] || ""
                  }`}
                >
                  {selectedTask.priority || "Medium"} Priority
                </span>
                <span className={styles.statusChip}>{selectedTask.status}</span>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSelectedTaskId(null)}
              >
                <X size={18} />
              </button>
            </div>

            <h2 className={styles.panelTitle}>{selectedTask.title}</h2>
            <p className={styles.panelProjectTag}>
              <FolderKanban size={14} /> {getProjectName(selectedTask.projectId)}
            </p>

            <div className={styles.panelMeta}>
              <div>
                <span>WORKFLOW STAGE</span>
                <AdminSelect
                  size="sm"
                  disabled={updatingStatus}
                  value={selectedTask.status || "To Do"}
                  onChange={(val) => handleStatusUpdate(selectedTask, val)}
                  options={["To Do", "In Progress", "In Review", "Completed"]}
                />
              </div>
              <div>
                <span>DUE DATE</span>
                <p>
                  <Calendar size={14} /> {formatDateShort(selectedTask.dueAt)}
                </p>
              </div>
            </div>

            <div className={styles.panelTabs}>
              <button
                type="button"
                className={drawerTab === "details" ? styles.activeTab : styles.tabBtn}
                onClick={() => setDrawerTab("details")}
              >
                Details &amp; Files
              </button>
              <button
                type="button"
                className={drawerTab === "activity" ? styles.activeTab : styles.tabBtn}
                onClick={() => setDrawerTab("activity")}
              >
                Comments &amp; History ({selectedTask.comments?.length || 0})
              </button>
            </div>

            {drawerTab === "details" ? (
              <div className={styles.panelContent}>
                <div className={styles.panelCard}>
                  <h4>
                    <FileText size={15} /> Description
                  </h4>
                  <p>{selectedTask.description}</p>
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.attachHeadRow}>
                    <h4>
                      <GitBranchPlus size={15} /> Sub-Tasks (
                      {getTaskSubtasks(selectedTask._id).length})
                    </h4>
                    <button
                      type="button"
                      className={styles.attachBtn}
                      onClick={() => {
                        setSubtaskParent(selectedTask);
                        setSubtaskModalOpen(true);
                      }}
                    >
                      + Add Subtask
                    </button>
                  </div>
                  {getTaskSubtasks(selectedTask._id).length === 0 ? (
                    <p className={styles.muted}>No sub-tasks added yet</p>
                  ) : (
                    <div className={styles.subtaskList}>
                      {getTaskSubtasks(selectedTask._id).map((st) => (
                        <div key={st._id} className={styles.subtaskCard}>
                          <b>{st.title}</b>
                          <span>{st.description}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.attachHeadRow}>
                    <h4>
                      <Paperclip size={15} /> Attachments (
                      {selectedTask?.dependencies?.files?.length || 0})
                    </h4>
                    <button
                      type="button"
                      className={styles.attachBtn}
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploadingFile ? "Uploading..." : "+ Upload File"}
                    </button>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    onChange={handleFileSelect}
                  />
                  {!selectedTask?.dependencies?.files?.length ? (
                    <p className={styles.muted}>No attachments uploaded yet</p>
                  ) : (
                    <div className={styles.attachList}>
                      {selectedTask.dependencies.files.map((f, idx) => (
                        <a
                          key={idx}
                          href={buildFileUrl(f?.img)}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.fileCard}
                        >
                          <Paperclip size={13} />
                          <span>{getFileMetaName(f?.img, f?.name)}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className={styles.panelContent}>
                <div className={styles.comments}>
                  {!selectedTask.comments?.length ? (
                    <p className={styles.muted}>No comments yet. Start the thread below.</p>
                  ) : (
                    selectedTask.comments.map((c, idx) => (
                      <div key={idx} className={styles.commentCard}>
                        <div className={styles.commentHeader}>
                          <span className={styles.commentAuthor}>{c.commentby || "Member"}</span>
                          <span className={styles.commentTime}>
                            {formatDateTimeShort(c.timeat)}
                          </span>
                        </div>
                        <p>{c.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form className={styles.commentBox} onSubmit={handleSendComment}>
                  <textarea
                    rows={2}
                    placeholder="Write an update or question..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button
                    type="submit"
                    className={styles.sendBtn}
                    disabled={sendingComment || !commentText.trim()}
                  >
                    <Send size={15} />
                  </button>
                </form>

                <div className={styles.historySection}>
                  <h4>TASK TIMELINE</h4>
                  <div className={styles.timeline}>
                    {(selectedTask.history || []).map((h, idx) => (
                      <div key={idx} className={styles.timelineItem}>
                        <span className={styles.timelineDot} />
                        <div>
                          <p>
                            <strong>{h.actionby}</strong> — {h.title}
                          </p>
                          <span>{formatDateTimeShort(h.timeat)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {selectedTask.status !== "Completed" && (
              <div className={styles.panelFooter}>
                <button
                  type="button"
                  className={styles.reviewBtn}
                  onClick={handleSendForReview}
                  disabled={updatingStatus || selectedTask.status === "In Review"}
                >
                  Submit for Review
                </button>
                <button
                  type="button"
                  className={styles.completeBtn}
                  onClick={handleMarkComplete}
                  disabled={updatingStatus}
                >
                  <CheckCircle2 size={16} /> Mark Complete
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {subtaskModalOpen && (
        <ECreatetaskmodal
          modal={subtaskModalOpen}
          setModal={setSubtaskModalOpen}
          tasks={subtaskParent}
          allTasks={myTasks}
        />
      )}

      {createTaskOpen && (
        <Createtask
          modal={createTaskOpen}
          setModal={setCreateTaskOpen}
          user={user}
          projects={projects}
          onCreated={() => {}}
        />
      )}
    </div>
  );
}
