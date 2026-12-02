import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  File,
  FolderKanban,
  LayoutGrid,
  List as ListIcon,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import styles from "../styles/ManagerTasks.module.css";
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
import {
  KpiRowSkeleton,
  TableSkeleton,
} from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import Createtaskmodal from "../../admin/components/Createtaskmodal";
import EmployeeSubTask from "../../employee/components/EmployeeSubTask";
import {
  getManagedProjects,
  getManagedSquad,
  normalizeId,
} from "../utils/managerScope";

const STAGES = ["To Do", "In Progress", "In Review", "Completed"];

export default function ManagerTasks() {
  const [view, setView] = useState("board");
  const [scope, setScope] = useState("mine");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");
  const [reviewOnly, setReviewOnly] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [subtaskParent, setSubtaskParent] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [drawerTab, setDrawerTab] = useState("overview");
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [openMobileStages, setOpenMobileStages] = useState({
    "In Review": true,
    "In Progress": true,
    "To Do": false,
    Completed: false,
  });

  const fileInputRef = useRef(null);
  const { upsertResourceItem, removeResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "projects",
    "employees",
    "subtasks",
  ]);

  const user = data.user;
  const allTasks = useMemo(
    () => (Array.isArray(data.tasks) ? data.tasks.filter((t) => !t.deleted) : []),
    [data.tasks]
  );
  const allProjects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );
  const subtasks = useMemo(
    () => (Array.isArray(data.subtasks) ? data.subtasks : []),
    [data.subtasks]
  );

  const managedProjects = useMemo(
    () => getManagedProjects(allProjects, user),
    [allProjects, user]
  );
  const managedSquad = useMemo(
    () => getManagedSquad(employees, managedProjects, user),
    [employees, managedProjects, user]
  );

  const managedProjectIds = useMemo(
    () => new Set(managedProjects.map((p) => normalizeId(p))),
    [managedProjects]
  );
  const managedSquadIds = useMemo(
    () => new Set(managedSquad.map((e) => normalizeId(e))),
    [managedSquad]
  );

  const scopedTasks = useMemo(() => {
    if (scope === "all") return allTasks;
    return allTasks.filter(
      (t) =>
        managedProjectIds.has(normalizeId(t.projectId)) ||
        managedSquadIds.has(normalizeId(t.assignedto))
    );
  }, [scope, allTasks, managedProjectIds, managedSquadIds]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedTasks.filter((t) => {
      if (reviewOnly && t.status !== "In Review") return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (projectFilter !== "ALL" && normalizeId(t.projectId) !== projectFilter) {
        return false;
      }
      if (
        assigneeFilter !== "ALL" &&
        normalizeId(t.assignedto) !== assigneeFilter
      ) {
        return false;
      }
      if (
        q &&
        !`${t.title || ""} ${t.description || ""}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    scopedTasks,
    reviewOnly,
    priorityFilter,
    projectFilter,
    assigneeFilter,
    search,
  ]);

  const kpis = useMemo(() => {
    const now = Date.now();
    const inReview = scopedTasks.filter((t) => t.status === "In Review").length;
    const overdue = scopedTasks.filter(
      (t) => t.status !== "Completed" && t.dueAt && new Date(t.dueAt).getTime() < now
    ).length;
    const completed = scopedTasks.filter((t) => t.status === "Completed").length;
    return {
      total: scopedTasks.length,
      inReview,
      overdue,
      completed,
    };
  }, [scopedTasks]);

  const selectedTask = useMemo(
    () => allTasks.find((t) => t._id === selectedTaskId) || null,
    [allTasks, selectedTaskId]
  );

  const updateTaskField = async (task, patch, toastLabel) => {
    try {
      const res = await apiClient.put(`admin/updatetask/${task._id}`, patch);
      const updated = extractResponsePayload(res, "message");
      upsertResourceItem(
        "tasks",
        updated?._id ? updated : { ...task, ...patch }
      );
      if (toastLabel) notifySuccess(toastLabel);
    } catch (err) {
      notifyError(err, "Failed to update task");
    }
  };

  const handleDropOnStage = (stage) => {
    if (!draggedTaskId) return;
    const task = allTasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === stage) return;
    updateTaskField(task, { status: stage }, `Moved "${task.title}" to ${stage}`);
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!selectedTask || !commentText.trim()) return;
    try {
      setPostingComment(true);
      const res = await apiClient.post("employee/commentsend", {
        taskid: selectedTask._id,
        comment: commentText.trim(),
      });
      const updatedComments = extractResponsePayload(res, "message");
      upsertResourceItem("tasks", {
        ...selectedTask,
        comments: Array.isArray(updatedComments)
          ? updatedComments
          : [
              ...(selectedTask.comments || []),
              {
                commentby: user?.name || "Manager",
                text: commentText.trim(),
                timeat: new Date().toISOString(),
              },
            ],
      });
      setCommentText("");
      notifySuccess("Comment added");
    } catch (err) {
      notifyError(err, "Failed to post comment");
    } finally {
      setPostingComment(false);
    }
  };

  const handleUploadAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTask) return;
    try {
      setUploadingFile(true);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("taskId", selectedTask._id);
      const res = await apiClient.post("employee/task/upload-attachment", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const payload = extractResponsePayload(res, "data") || extractResponsePayload(res, "message");
      if (payload?._id) {
        upsertResourceItem("tasks", payload);
      } else {
        refresh();
      }
      notifySuccess("Attachment uploaded");
    } catch (err) {
      notifyError(err, "Attachment upload failed");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await apiClient.delete(`admin/deletetask/${deleteTarget._id}`);
      removeResourceItem("tasks", deleteTarget._id);
      if (selectedTaskId === deleteTarget._id) setSelectedTaskId(null);
      notifySuccess("Task deleted");
      setDeleteTarget(null);
    } catch (err) {
      notifyError(err, "Could not delete task");
    } finally {
      setDeleting(false);
    }
  };

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects" },
      ...(scope === "all" ? allProjects : managedProjects).map((p) => ({
        value: p._id,
        label: p.projectname,
      })),
    ],
    [scope, allProjects, managedProjects]
  );

  const assigneeOptions = useMemo(
    () => [
      { value: "ALL", label: "All Assignees" },
      ...employees
        .filter((e) => e?.designation?.name !== "Administrator")
        .map((e) => ({ value: e._id, label: e.name, description: e.role })),
    ],
    [employees]
  );

  const selectedTaskSubtasks = useMemo(() => {
    if (!selectedTask) return [];
    return subtasks.filter((s) => normalizeId(s.task) === selectedTask._id);
  }, [subtasks, selectedTask]);

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Team Tasks &amp; Review Board</h1>
            <p>Assign deliverables, drag tasks across stages, and approve In Review items.</p>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.viewToggle}>
              <button
                type="button"
                className={view === "board" ? styles.activeViewBtn : ""}
                onClick={() => setView("board")}
              >
                <LayoutGrid size={14} /> Board
              </button>
              <button
                type="button"
                className={view === "list" ? styles.activeViewBtn : ""}
                onClick={() => setView("list")}
              >
                <ListIcon size={14} /> List
              </button>
            </div>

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
              <Plus size={16} /> Assign Task
            </button>
          </div>
        </header>

        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <TableSkeleton rows={6} />
          </>
        ) : (
          <>
            <section className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Tasks In Scope</span>
                <strong>{kpis.total}</strong>
                <small><FolderKanban size={13} /> Managed items</small>
              </div>
              <div
                className={`${styles.kpiCard} ${styles.reviewAccent}`}
                onClick={() => setReviewOnly((v) => !v)}
              >
                <span>In Review Queue</span>
                <strong>{kpis.inReview}</strong>
                <small>
                  <ClipboardCheck size={13} />{" "}
                  {reviewOnly ? "Showing queue only" : "Click to filter queue"}
                </small>
              </div>
              <div className={styles.kpiCard}>
                <span>Overdue</span>
                <strong>{kpis.overdue}</strong>
                <small><AlertTriangle size={13} /> Needs follow-up</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Completed</span>
                <strong>{kpis.completed}</strong>
                <small><CheckCircle2 size={13} /> Approved</small>
              </div>
            </section>

            {/* FILTERS */}
            <section className={styles.toolbar}>
              <div className={styles.searchBox}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search task title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.filters}>
                <div className={styles.filterItem}>
                  <AdminSelect
                    size="sm"
                    value={scope}
                    onChange={setScope}
                    options={[
                      { value: "mine", label: "My Team & Projects" },
                      { value: "all", label: "All Tasks" },
                    ]}
                  />
                </div>
                <div className={styles.filterItem}>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={projectFilter}
                    onChange={setProjectFilter}
                    options={projectOptions}
                  />
                </div>
                <div className={styles.filterItem}>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={assigneeFilter}
                    onChange={setAssigneeFilter}
                    options={assigneeOptions}
                  />
                </div>
                <div className={styles.filterItem}>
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
                {reviewOnly && (
                  <button
                    type="button"
                    className={styles.clearQueueBtn}
                    onClick={() => setReviewOnly(false)}
                  >
                    <X size={13} /> Clear Queue Filter
                  </button>
                )}
              </div>
            </section>

            {/* KANBAN BOARD */}
            {view === "board" ? (
              <section className={styles.board}>
                {STAGES.map((stage) => {
                  const stageTasks = filteredTasks.filter(
                    (t) => (t.status || "To Do") === stage
                  );
                  const isOpenMobile = Boolean(openMobileStages[stage]);
                  return (
                    <div
                      key={stage}
                      className={styles.column}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnStage(stage)}
                    >
                      <button
                        type="button"
                        className={styles.colHeader}
                        onClick={() =>
                          setOpenMobileStages((p) => ({
                            ...p,
                            [stage]: !p[stage],
                          }))
                        }
                      >
                        <span className={styles.colTitle}>{stage}</span>
                        <div className={styles.colMeta}>
                          <span className={styles.colCount}>{stageTasks.length}</span>
                          <ChevronDown
                            size={15}
                            className={`${styles.mobileChevron} ${
                              isOpenMobile ? styles.rotate : ""
                            }`}
                          />
                        </div>
                      </button>

                      <div
                        className={`${styles.colCards} ${
                          !isOpenMobile ? styles.mobileCollapsed : ""
                        }`}
                      >
                        {stageTasks.length === 0 ? (
                          <div className={styles.emptyCol}>No tasks in {stage}</div>
                        ) : (
                          stageTasks.map((task) => {
                            const emp = employees.find(
                              (e) => normalizeId(e) === normalizeId(task.assignedto)
                            );
                            const proj = allProjects.find(
                              (p) => normalizeId(p) === normalizeId(task.projectId)
                            );
                            const av = getUserAvatar(emp);
                            const isOverdue =
                              task.status !== "Completed" &&
                              task.dueAt &&
                              new Date(task.dueAt).getTime() < Date.now();
                            const taskSubs = subtasks.filter(
                              (s) => normalizeId(s.task) === task._id
                            );

                            return (
                              <article
                                key={task._id}
                                draggable
                                onDragStart={() => setDraggedTaskId(task._id)}
                                className={styles.taskCard}
                                onClick={() => {
                                  setSelectedTaskId(task._id);
                                  setDrawerTab("overview");
                                }}
                              >
                                <div className={styles.cardTop}>
                                  <span
                                    className={`${styles.prioPill} ${
                                      styles[(task.priority || "medium").toLowerCase()] || ""
                                    }`}
                                  >
                                    {task.priority || "Medium"}
                                  </span>
                                  {proj?.projectname && (
                                    <span className={styles.projTag}>
                                      {proj.projectname}
                                    </span>
                                  )}
                                </div>

                                <h4>{task.title}</h4>
                                <p className={styles.cardDesc}>{task.description}</p>

                                {stage === "In Review" && (
                                  <div
                                    className={styles.reviewActionRow}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      className={styles.approveMini}
                                      onClick={() =>
                                        updateTaskField(
                                          task,
                                          { status: "Completed" },
                                          `Approved "${task.title}"`
                                        )
                                      }
                                    >
                                      <CheckCircle2 size={13} /> Approve
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.reviseMini}
                                      onClick={() =>
                                        updateTaskField(
                                          task,
                                          { status: "In Progress" },
                                          `Returned "${task.title}" to In Progress`
                                        )
                                      }
                                    >
                                      <XCircle size={13} /> Revise
                                    </button>
                                  </div>
                                )}

                                <div className={styles.cardFoot}>
                                  <div className={styles.cardUser}>
                                    <div className={styles.avatar}>
                                      {av ? (
                                        <img
                                          src={buildFileUrl(av)}
                                          alt={emp?.name || "Assignee"}
                                          className={styles.avatarImg}
                                        />
                                      ) : (
                                        getInitials(emp?.name || "U")
                                      )}
                                    </div>
                                    <span>{emp?.name?.split(" ")[0] || "Unassigned"}</span>
                                  </div>

                                  <div
                                    className={styles.cardRightMeta}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {taskSubs.length > 0 && (
                                      <span className={styles.miniStat}>
                                        {taskSubs.length} sub
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      className={styles.subAddMini}
                                      onClick={() => setSubtaskParent(task)}
                                    >
                                      + Sub
                                    </button>
                                    <span
                                      className={`${styles.dueText} ${
                                        isOverdue ? styles.overdue : ""
                                      }`}
                                    >
                                      <Clock size={12} />{" "}
                                      {formatDateShort(task.dueAt)}
                                    </span>
                                  </div>
                                </div>
                              </article>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            ) : (
              /* LIST VIEW */
              <section className={styles.listCard}>
                <div className={styles.desktopTableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Assignee</th>
                        <th>Project</th>
                        <th>Priority</th>
                        <th>Due Date</th>
                        <th>Stage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.length === 0 ? (
                        <tr>
                          <td colSpan={6} className={styles.emptyTable}>
                            No tasks match the current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredTasks.map((t) => {
                          const emp = employees.find(
                            (e) => normalizeId(e) === normalizeId(t.assignedto)
                          );
                          const proj = allProjects.find(
                            (p) => normalizeId(p) === normalizeId(t.projectId)
                          );
                          return (
                            <tr
                              key={t._id}
                              onClick={() => {
                                setSelectedTaskId(t._id);
                                setDrawerTab("overview");
                              }}
                            >
                              <td>
                                <strong>{t.title}</strong>
                                <span className={styles.tableSub}>{t.description}</span>
                              </td>
                              <td>{emp?.name || "Unassigned"}</td>
                              <td>{proj?.projectname || "Standalone"}</td>
                              <td>
                                <span
                                  className={`${styles.prioPill} ${
                                    styles[(t.priority || "medium").toLowerCase()] || ""
                                  }`}
                                >
                                  {t.priority || "Medium"}
                                </span>
                              </td>
                              <td>{formatDateShort(t.dueAt)}</td>
                              <td
                                style={{ minWidth: 165 }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <AdminSelect
                                  size="sm"
                                  value={t.status || "To Do"}
                                  onChange={(val) =>
                                    updateTaskField(
                                      t,
                                      { status: val },
                                      `Stage updated to ${val}`
                                    )
                                  }
                                  options={STAGES.map((s) => ({
                                    value: s,
                                    label: s,
                                  }))}
                                />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}

        {/* SLIDE OVER TASK INSPECTOR */}
        {selectedTask && (
          <div
            className={styles.backdrop}
            onClick={() => setSelectedTaskId(null)}
          >
            <aside
              className={styles.panel}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.panelHeader}>
                <div className={styles.panelBadges}>
                  <span
                    className={`${styles.prioPill} ${
                      styles[(selectedTask.priority || "medium").toLowerCase()] || ""
                    }`}
                  >
                    {selectedTask.priority || "Medium"}
                  </span>
                  <span className={styles.stageTag}>
                    {selectedTask.status || "To Do"}
                  </span>
                </div>
                <div className={styles.panelHeaderBtns}>
                  <button
                    type="button"
                    className={styles.dangerIconBtn}
                    onClick={() => setDeleteTarget(selectedTask)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={15} />
                  </button>
                  <button
                    type="button"
                    className={styles.closeBtn}
                    onClick={() => setSelectedTaskId(null)}
                    aria-label="Close drawer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <h2 className={styles.panelTitle}>{selectedTask.title}</h2>
              <p className={styles.panelProject}>
                <FolderKanban size={14} />{" "}
                {allProjects.find(
                  (p) => normalizeId(p) === normalizeId(selectedTask.projectId)
                )?.projectname || "Standalone Deliverable"}
              </p>

              <div className={styles.panelControls}>
                <div>
                  <label>Workflow Stage</label>
                  <AdminSelect
                    size="sm"
                    value={selectedTask.status || "To Do"}
                    onChange={(val) =>
                      updateTaskField(
                        selectedTask,
                        { status: val },
                        `Stage changed to ${val}`
                      )
                    }
                    options={STAGES.map((s) => ({ value: s, label: s }))}
                  />
                </div>
                <div>
                  <label>Assignee</label>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={normalizeId(selectedTask.assignedto)}
                    onChange={(val) =>
                      updateTaskField(
                        selectedTask,
                        { employeeid: val },
                        "Reassigned task"
                      )
                    }
                    options={employees
                      .filter((e) => e?.designation?.name !== "Administrator")
                      .map((e) => ({ value: e._id, label: e.name }))}
                  />
                </div>
                <div>
                  <label>Priority</label>
                  <AdminSelect
                    size="sm"
                    value={selectedTask.priority || "Medium"}
                    onChange={(val) =>
                      updateTaskField(
                        selectedTask,
                        { priority: val },
                        `Priority set to ${val}`
                      )
                    }
                    options={[
                      { value: "Urgent", label: "Urgent" },
                      { value: "High", label: "High" },
                      { value: "Medium", label: "Medium" },
                      { value: "Low", label: "Low" },
                    ]}
                  />
                </div>
                <div>
                  <label>Due Date</label>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={
                      selectedTask.dueAt
                        ? new Date(selectedTask.dueAt).toISOString().split("T")[0]
                        : ""
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        updateTaskField(
                          selectedTask,
                          { dueAt: e.target.value },
                          "Due date updated"
                        );
                      }
                    }}
                  />
                </div>
              </div>

              <div className={styles.panelTabs}>
                {[
                  { key: "overview", label: "Brief & Files" },
                  { key: "subtasks", label: `Subtasks (${selectedTaskSubtasks.length})` },
                  {
                    key: "comments",
                    label: `Comments (${(selectedTask.comments || []).length})`,
                  },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`${styles.tabBtn} ${
                      drawerTab === t.key ? styles.activeTab : ""
                    }`}
                    onClick={() => setDrawerTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {drawerTab === "overview" && (
                <div className={styles.drawerSection}>
                  <p className={styles.briefBox}>{selectedTask.description}</p>

                  <div className={styles.attachHeader}>
                    <strong>
                      <Paperclip size={14} /> Attachments (
                      {(selectedTask.dependencies?.files || []).length})
                    </strong>
                    <input
                      ref={fileInputRef}
                      type="file"
                      hidden
                      onChange={handleUploadAttachment}
                    />
                    <button
                      type="button"
                      className={styles.uploadBtn}
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={13} />{" "}
                      {uploadingFile ? "Uploading..." : "Attach File"}
                    </button>
                  </div>

                  {(selectedTask.dependencies?.files || []).length === 0 ? (
                    <span className={styles.mutedText}>
                      No files attached to this deliverable yet.
                    </span>
                  ) : (
                    <div className={styles.filesList}>
                      {selectedTask.dependencies.files.map((f, idx) => (
                        <a
                          key={idx}
                          href={buildFileUrl(f.img)}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.fileChip}
                        >
                          <File size={14} />{" "}
                          {f.name || "Attachment"}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {drawerTab === "subtasks" && (
                <div className={styles.drawerSection}>
                  <div className={styles.attachHeader}>
                    <strong>Task Checklist</strong>
                    <button
                      type="button"
                      className={styles.uploadBtn}
                      onClick={() => setSubtaskParent(selectedTask)}
                    >
                      <Plus size={13} /> Add Subtask
                    </button>
                  </div>
                  {selectedTaskSubtasks.length === 0 ? (
                    <span className={styles.mutedText}>No subtasks added yet.</span>
                  ) : (
                    <div className={styles.subList}>
                      {selectedTaskSubtasks.map((s) => (
                        <div key={s._id} className={styles.subItem}>
                          <strong>{s.title}</strong>
                          <p>{s.description || "No additional notes"}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {drawerTab === "comments" && (
                <div className={styles.drawerSection}>
                  <div className={styles.commentsBox}>
                    {(selectedTask.comments || []).length === 0 ? (
                      <div className={styles.emptyComments}>
                        <MessageSquare size={20} />
                        <span>Start feedback conversation below.</span>
                      </div>
                    ) : (
                      selectedTask.comments.map((c, idx) => (
                        <div key={idx} className={styles.commentItem}>
                          <div className={styles.commentTop}>
                            <strong>{c.commentby || "Member"}</strong>
                            <span>{formatDateTimeShort(c.timeat)}</span>
                          </div>
                          <p>{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleAddComment} className={styles.commentForm}>
                    <input
                      type="text"
                      placeholder="Write review feedback or note..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                    />
                    <button type="submit" disabled={postingComment}>
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}
            </aside>
          </div>
        )}

        {createOpen && (
          <Createtaskmodal
            setModal={setCreateOpen}
            projects={managedProjects.length ? managedProjects : allProjects}
            users={managedSquad.length ? managedSquad : employees}
          />
        )}

        {subtaskParent && (
          <EmployeeSubTask
            task={subtaskParent}
            tasks={allTasks}
            close={() => setSubtaskParent(null)}
          />
        )}

        {deleteTarget && (
          <ConfirmModal
            title="Delete Deliverable?"
            message={`Are you sure you want to delete "${deleteTarget.title}"?`}
            confirmText="Delete Task"
            danger
            loading={deleting}
            onConfirm={handleDeleteConfirm}
            onCancel={() => setDeleteTarget(null)}
          />
        )}
      </div>
    </div>
  );
}
