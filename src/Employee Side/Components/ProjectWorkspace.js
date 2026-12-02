import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "../CSS/ProjectWorkspace.module.css";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CircleAlert,
  CircleCheck,
  Clock,
  File,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Plus,
  RefreshCw,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import Createtask from "./CreateTask";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { DetailPageSkeleton } from "../../Adminside/Components/AdminSkeleton";
import PageMeta from "../../Adminside/Components/PageMeta";
import { useAdminData, useAdminResources } from "../../Adminside/context/AdminDataContext";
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
  safePercent,
} from "../../Adminside/utils/apiClient";

ChartJS.register(ArcElement, Tooltip, Legend);

function TaskStatusDonut({ completed, inProgress, inReview, todo }) {
  const total = completed + inProgress + inReview + todo;
  if (total === 0) {
    return (
      <div className={styles.donutEmpty}>
        <span>No tasks yet</span>
      </div>
    );
  }

  const data = {
    labels: ["Completed", "In Progress", "In Review", "To Do"],
    datasets: [
      {
        data: [completed, inProgress, inReview, todo],
        backgroundColor: ["#10B981", "#F59E0B", "#60A5FA", "#6366F1"],
        borderWidth: 0,
        cutout: "72%",
      },
    ],
  };

  return (
    <div className={styles.donutBox}>
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { enabled: true } },
        }}
      />
      <div className={styles.donutCenter}>
        <strong>{total}</strong>
        <span>Tasks</span>
      </div>
    </div>
  );
}

export default function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [projectDetail, setProjectDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [taskFilter, setTaskFilter] = useState("All");
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTaskId, setUploadTaskId] = useState("");
  const [uploadFileObj, setUploadFileObj] = useState(null);
  const [uploading, setUploading] = useState(false);

  const { upsertResourceItem, fetchResource } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "projects",
    "employees",
  ]);

  const user = data.user || null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allProjects = Array.isArray(data.projects) ? data.projects : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];

  useEffect(() => {
    let mounted = true;
    const loadDetail = async () => {
      try {
        setDetailLoading(true);
        const res = await apiClient.get(`admin/getprojectdetails/${id}`);
        if (!mounted) return;
        const payload = extractResponsePayload(res, "message");
        setProjectDetail(payload || null);
      } catch (err) {
        notifyError(err, "Failed to load project workspace");
      } finally {
        if (mounted) setDetailLoading(false);
      }
    };
    loadDetail();
    return () => {
      mounted = false;
    };
  }, [id]);

  const project = useMemo(() => {
    if (projectDetail) return projectDetail;
    return allProjects.find((p) => String(p._id) === String(id)) || null;
  }, [projectDetail, allProjects, id]);

  const projectTasks = useMemo(
    () => allTasks.filter((t) => String(t.projectId) === String(id)),
    [allTasks, id]
  );

  const filteredTasks = useMemo(() => {
    if (taskFilter === "All") return projectTasks;
    return projectTasks.filter((t) => t.status === taskFilter);
  }, [projectTasks, taskFilter]);

  const files = useMemo(
    () =>
      projectTasks.flatMap((t) =>
        (t?.dependencies?.files || []).map((f) => ({
          ...f,
          taskTitle: t.title,
          taskId: t._id,
        }))
      ),
    [projectTasks]
  );

  const teamMembers = useMemo(() => {
    const rawMembers = project?.team?.assignedMembers || [];
    return rawMembers.map((m, idx) => {
      const uid = String(m?.userId ?? m);
      const emp = employees.find((u) => String(u._id) === uid);
      return {
        id: uid || idx,
        name: emp?.name || "Team Member",
        role: emp?.role || emp?.designation?.name || "Member",
        avatar: getUserAvatar(emp),
      };
    });
  }, [project?.team?.assignedMembers, employees]);

  const counts = useMemo(() => {
    const completed = projectTasks.filter((t) => t.status === "Completed").length;
    const inProgress = projectTasks.filter((t) => t.status === "In Progress").length;
    const inReview = projectTasks.filter((t) => t.status === "In Review").length;
    const todo = projectTasks.filter(
      (t) => !t.status || t.status === "To Do" || t.status === "Pending"
    ).length;
    const highPriority = projectTasks.filter(
      (t) => (t.priority === "High" || t.priority === "Urgent") && t.status !== "Completed"
    ).length;
    return {
      total: projectTasks.length,
      completed,
      inProgress,
      inReview,
      todo,
      pending: projectTasks.length - completed,
      highPriority,
    };
  }, [projectTasks]);

  const progressPct = useMemo(() => {
    if (project?.progress?.percent > 0) return Math.min(100, project.progress.percent);
    return safePercent(counts.completed, counts.total);
  }, [project?.progress?.percent, counts]);

  const hoursSpent = useMemo(() => {
    const totalMs = projectTasks
      .filter((t) => t.status === "Completed" && t.completedAt && t.createdAt)
      .reduce((sum, t) => {
        const start = new Date(t.createdAt).getTime();
        const end = new Date(t.completedAt).getTime();
        return sum + Math.max(end - start, 0);
      }, 0);
    return Math.round(totalMs / 3600000);
  }, [projectTasks]);

  const handleTaskStatusChange = async (taskItem, nextStatus) => {
    if (!taskItem?._id || taskItem.status === nextStatus) return;
    const prev = { ...taskItem };
    try {
      upsertResourceItem("tasks", {
        ...taskItem,
        status: nextStatus,
        completedAt: nextStatus === "Completed" ? new Date().toISOString() : null,
      });
      const res = await apiClient.put(`employee/updatetask/${taskItem._id}`, {
        status: nextStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
      }
      notifySuccess(`Task updated to ${nextStatus}`);
    } catch (err) {
      upsertResourceItem("tasks", prev);
      notifyError(err, "Failed to update task status");
    }
  };

  const handleUploadProjectFile = async (e) => {
    e.preventDefault();
    if (!uploadTaskId || !uploadFileObj) {
      notifyError("Select a task and file to upload");
      return;
    }
    try {
      setUploading(true);
      const fd = new FormData();
      fd.append("file", uploadFileObj);
      fd.append("taskId", uploadTaskId);
      const res = await apiClient.post("employee/task/upload-attachment", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const payload = extractResponsePayload(res, "message");
      if (payload?.task && payload.task._id) {
        upsertResourceItem("tasks", payload.task);
      } else {
        await fetchResource("tasks", { force: true, silent: true });
      }
      notifySuccess(`Uploaded ${uploadFileObj.name}`);
      setUploadModalOpen(false);
      setUploadFileObj(null);
      setUploadTaskId("");
    } catch (err) {
      notifyError(err, "File upload failed");
    } finally {
      setUploading(false);
    }
  };

  const getFileMeta = (url = "", fallback = "File") => {
    if (!url) return { name: fallback, type: "file" };
    const name = decodeURIComponent(url.split("/").pop().split("?")[0]) || fallback;
    const ext = name.split(".").pop().toLowerCase();
    let type = "file";
    if (ext === "pdf") type = "pdf";
    else if (["xls", "xlsx", "csv"].includes(ext)) type = "excel";
    else if (["jpg", "jpeg", "png", "webp"].includes(ext)) type = "image";
    return { name, type };
  };

  const renderFileIcon = (type) => {
    if (type === "image") return <ImageIcon size={24} />;
    if (type === "pdf") return <FileText size={24} />;
    if (type === "excel") return <FileSpreadsheet size={24} />;
    return <File size={24} />;
  };

  const managerObj = employees.find(
    (e) => String(e._id) === String(project?.manager)
  );

  return (
    <div className={styles.page}>
      {project?.projectname && (
        <PageMeta
          title={`${project.projectname} — Workspace`}
          description={
            project.description ||
            `Team deliverables, files, and milestones for ${project.projectname}.`
          }
          path={`/employee/projects/${id}`}
          noIndex
        />
      )}
      <div className={styles.pageInner}>
        <div className={styles.topNav}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => navigate("/employee/projects")}
          >
            <ArrowLeft size={16} /> Back to My Projects
          </button>

          <button
            type="button"
            className={styles.refreshBtn}
            onClick={refresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
        </div>

        {isLoading || detailLoading ? (
          <DetailPageSkeleton />
        ) : !project ? (
          <div className={styles.emptyCard}>
            <h3>Project not found</h3>
            <p>This project may have been removed or reassigned.</p>
          </div>
        ) : (
          <>
            {/* HEADER */}
            <div className={styles.headerSection}>
              <div className={styles.headerLeft}>
                <div className={styles.titleLine}>
                  <h1>{project.projectname}</h1>
                  <span className={styles.statusBadge}>
                    {project?.progress?.status || "Ongoing"}
                  </span>
                </div>
                <p className={styles.description}>{project.description}</p>

                <div className={styles.metaRow}>
                  <span>
                    <Calendar size={14} /> {formatDateShort(project?.timeline?.startDate)}{" "}
                    → {formatDateShort(project?.timeline?.endDate)}
                  </span>
                  <span>
                    <Users size={14} /> Manager: {managerObj?.name || "Assigned Lead"}
                  </span>

                  <div className={styles.avatars}>
                    {teamMembers.slice(0, 5).map((mem, idx) =>
                      mem.avatar ? (
                        <img
                          key={mem.id || idx}
                          src={buildFileUrl(mem.avatar)}
                          alt={mem.name}
                          title={`${mem.name} · ${mem.role}`}
                          className={styles.headerAvatarImg}
                        />
                      ) : (
                        <span
                          key={mem.id || idx}
                          className={styles.avatarFallback}
                          title={`${mem.name} · ${mem.role}`}
                        >
                          {getInitials(mem.name)}
                        </span>
                      )
                    )}
                    {teamMembers.length > 5 && (
                      <span className={styles.avatarMore}>+{teamMembers.length - 5}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.headerRight}>
                <button
                  type="button"
                  className={styles.addTaskBtn}
                  onClick={() => setCreateTaskOpen(true)}
                >
                  <Plus size={15} /> Add Task
                </button>
                <div className={styles.progressWrap}>
                  <div className={styles.progressInfo}>
                    <span>Project Completion</span>
                    <strong>{progressPct}%</strong>
                  </div>
                  <div className={styles.progressBar}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* TABS */}
            <div className={styles.tabs}>
              {[
                { key: "overview", label: "Overview" },
                { key: "tasks", label: `Tasks (${projectTasks.length})` },
                { key: "files", label: `Files (${files.length})` },
                { key: "team", label: `Team (${teamMembers.length})` },
                { key: "milestone", label: "Milestones" },
              ].map((item) => (
                <button
                  type="button"
                  key={item.key}
                  className={tab === item.key ? styles.activeTab : styles.tab}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* TAB PANELS */}
            {tab === "overview" && (
              <>
                <div className={styles.statsGrid}>
                  <div className={styles.statCard}>
                    <div className={styles.statIcon}>
                      <CircleCheck size={20} color="#818cf8" />
                    </div>
                    <div>
                      <span>Total Tasks</span>
                      <strong>{counts.total}</strong>
                    </div>
                  </div>
                  <div className={styles.statCard}>
                    <div className={styles.statIcon}>
                      <Clock size={20} color="#60a5fa" />
                    </div>
                    <div>
                      <span>Cycle Hours Logged</span>
                      <strong>{hoursSpent}h</strong>
                    </div>
                  </div>
                  <div className={styles.statCard}>
                    <div className={styles.statIcon}>
                      <CircleAlert size={20} color="#f59e0b" />
                    </div>
                    <div>
                      <span>Open Deliverables</span>
                      <strong>{counts.pending}</strong>
                    </div>
                  </div>
                  <div className={styles.statCard}>
                    <div className={styles.statIcon}>
                      <AlertTriangle size={20} color="#f87171" />
                    </div>
                    <div>
                      <span>High Priority Open</span>
                      <strong>{counts.highPriority}</strong>
                    </div>
                  </div>
                </div>

                <div className={styles.bottomGrid}>
                  <div className={styles.panelCard}>
                    <h3>Recent Project Activity</h3>
                    {!project?.recentActivity?.length ? (
                      <p className={styles.muted}>No project activity logged yet.</p>
                    ) : (
                      <div className={styles.activityList}>
                        {[...project.recentActivity]
                          .reverse()
                          .slice(0, 8)
                          .map((act, idx) => {
                            const refTask = projectTasks.find(
                              (t) => String(t._id) === String(act?.refs)
                            );
                            return (
                              <div key={idx} className={styles.activityItem}>
                                <span className={styles.activityDot} />
                                <div className={styles.activityContent}>
                                  <p>
                                    <strong>{act?.user || "Member"}</strong> {act?.title}
                                  </p>
                                  {refTask && (
                                    <span className={styles.activityTask}>
                                      {refTask.title}
                                    </span>
                                  )}
                                </div>
                                <small className={styles.activityTime}>
                                  {formatDateTimeShort(act?.time)}
                                </small>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <div className={styles.panelCard}>
                    <h3>Task Breakdown</h3>
                    <div className={styles.doughnutWrapper}>
                      <TaskStatusDonut
                        completed={counts.completed}
                        inProgress={counts.inProgress}
                        inReview={counts.inReview}
                        todo={counts.todo}
                      />
                    </div>
                    <div className={styles.legend}>
                      <div>
                        <span style={{ background: "#10B981" }} /> Completed ({counts.completed})
                      </div>
                      <div>
                        <span style={{ background: "#F59E0B" }} /> In Progress ({counts.inProgress})
                      </div>
                      <div>
                        <span style={{ background: "#60A5FA" }} /> In Review ({counts.inReview})
                      </div>
                      <div>
                        <span style={{ background: "#6366F1" }} /> To Do ({counts.todo})
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === "tasks" && (
              <div className={styles.panelCard}>
                <div className={styles.taskFilters}>
                  {["All", "To Do", "In Progress", "In Review", "Completed"].map((st) => (
                    <button
                      type="button"
                      key={st}
                      className={`${styles.filterTab} ${
                        taskFilter === st ? styles.activeFilter : ""
                      }`}
                      onClick={() => setTaskFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {!filteredTasks.length ? (
                  <p className={styles.muted}>No tasks in this stage for {project.projectname}.</p>
                ) : (
                  <>
                    <div className={styles.desktopTableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Task Title</th>
                            <th>Stage</th>
                            <th>Priority</th>
                            <th>Assignee</th>
                            <th>Due Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTasks.map((t) => {
                            const assignee = employees.find(
                              (u) => String(u._id) === String(t.assignedto)
                            );
                            const isMine = String(t.assignedto) === String(user?._id);
                            return (
                              <tr key={t._id}>
                                <td>
                                  <strong>{t.title}</strong>
                                  <span className={styles.rowSub}>{t.description}</span>
                                </td>
                                <td style={{ minWidth: 165 }}>
                                  {isMine ? (
                                    <AdminSelect
                                      size="sm"
                                      value={t.status || "To Do"}
                                      onChange={(val) => handleTaskStatusChange(t, val)}
                                      options={[
                                        "To Do",
                                        "In Progress",
                                        "In Review",
                                        "Completed",
                                      ]}
                                    />
                                  ) : (
                                    <span className={styles.statusChip}>{t.status}</span>
                                  )}
                                </td>
                                <td>
                                  <span
                                    className={`${styles.priorityPill} ${
                                      styles[(t.priority || "medium").toLowerCase()] || ""
                                    }`}
                                  >
                                    {t.priority || "Medium"}
                                  </span>
                                </td>
                                <td>{assignee?.name || "Unassigned"}</td>
                                <td>{formatDateShort(t.dueAt)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.mobileCards}>
                      {filteredTasks.map((t) => {
                        const isMine = String(t.assignedto) === String(user?._id);
                        return (
                          <div key={t._id} className={styles.mobileCard}>
                            <div className={styles.mobileCardTop}>
                              <strong>{t.title}</strong>
                              <span
                                className={`${styles.priorityPill} ${
                                  styles[(t.priority || "medium").toLowerCase()] || ""
                                }`}
                              >
                                {t.priority || "Medium"}
                              </span>
                            </div>
                            <p>Due {formatDateShort(t.dueAt)}</p>
                            {isMine ? (
                              <AdminSelect
                                size="sm"
                                value={t.status || "To Do"}
                                onChange={(val) => handleTaskStatusChange(t, val)}
                                options={[
                                  "To Do",
                                  "In Progress",
                                  "In Review",
                                  "Completed",
                                ]}
                              />
                            ) : (
                              <span className={styles.statusChip}>{t.status}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === "files" && (
              <div className={styles.filesGrid}>
                {files.map((f, idx) => {
                  const meta = getFileMeta(f?.img, f?.name);
                  return (
                    <a
                      key={idx}
                      href={buildFileUrl(f?.img)}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.fileCard}
                    >
                      <div className={styles.fileIcon}>{renderFileIcon(meta.type)}</div>
                      <div className={styles.fileInfo}>
                        <strong>{meta.name}</strong>
                        <span>Task: {f.taskTitle}</span>
                      </div>
                      <div className={styles.fileUploader}>
                        <span className={styles.uploaderAvatar}>
                          {getInitials(f?.name || "Member")}
                        </span>
                        <span>Uploaded by {f?.name || "Team Member"}</span>
                      </div>
                    </a>
                  );
                })}

                <button
                  type="button"
                  className={`${styles.fileCard} ${styles.uploadCard}`}
                  onClick={() => {
                    if (!projectTasks.length) {
                      notifyError("Create a task first before attaching files");
                      return;
                    }
                    setUploadTaskId(projectTasks[0]?._id || "");
                    setUploadModalOpen(true);
                  }}
                >
                  <div className={styles.uploadIcon}>
                    <Upload size={22} />
                  </div>
                  <strong>Upload File</strong>
                  <span>Attach deliverable to a project task</span>
                </button>
              </div>
            )}

            {tab === "team" && (
              <div className={styles.panelCard}>
                <h3>Assigned Team Members ({teamMembers.length})</h3>
                {!teamMembers.length ? (
                  <p className={styles.muted}>No team members assigned to this project.</p>
                ) : (
                  <div className={styles.rosterGrid}>
                    {teamMembers.map((mem) => (
                      <div key={mem.id} className={styles.rosterCard}>
                        {mem.avatar ? (
                          <img
                            src={buildFileUrl(mem.avatar)}
                            alt={mem.name}
                            className={styles.rosterAvatarImg}
                          />
                        ) : (
                          <div className={styles.rosterAvatarFallback}>
                            {getInitials(mem.name)}
                          </div>
                        )}
                        <div>
                          <strong>{mem.name}</strong>
                          <span>{mem.role}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "milestone" && (
              <div className={styles.panelCard}>
                <h3>Project Milestones</h3>
                <div className={styles.milestoneList}>
                  {project?.milestones?.length ? (
                    project.milestones.map((m, idx) => (
                      <div key={idx} className={styles.milestoneItem}>
                        <div className={styles.milestoneDot} />
                        <div>
                          <div className={styles.milestoneHead}>
                            <strong>{m.title}</strong>
                            <span>{formatDateShort(m.dueDate)}</span>
                          </div>
                          <p>{m.description}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className={styles.milestoneItem}>
                        <div className={styles.milestoneDot} />
                        <div>
                          <div className={styles.milestoneHead}>
                            <strong>Project Kickoff &amp; Scoping</strong>
                            <span>{formatDateShort(project?.timeline?.startDate)}</span>
                          </div>
                          <p>Initial scoping, role assignments, and delivery baseline established.</p>
                        </div>
                      </div>
                      <div className={styles.milestoneItem}>
                        <div className={styles.milestoneDot} />
                        <div>
                          <div className={styles.milestoneHead}>
                            <strong>Active Sprint Execution</strong>
                            <span>{progressPct}% complete</span>
                          </div>
                          <p>
                            {counts.completed} of {counts.total} deliverables completed across
                            assigned streams.
                          </p>
                        </div>
                      </div>
                      <div className={styles.milestoneItem}>
                        <div className={styles.milestoneDot} />
                        <div>
                          <div className={styles.milestoneHead}>
                            <strong>Target Delivery</strong>
                            <span>{formatDateShort(project?.timeline?.endDate)}</span>
                          </div>
                          <p>Final QA review, sign-off, and stakeholder handover.</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* UPLOAD ATTACHMENT MODAL */}
      {uploadModalOpen && (
        <div
          className={styles.overlay}
          onClick={() => !uploading && setUploadModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleUploadProjectFile}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Upload size={18} />
                </div>
                <div>
                  <h3>Upload Project File</h3>
                  <p>Attach a document or asset to a task in {project?.projectname}</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !uploading && setUploadModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Target Task *</label>
              <AdminSelect
                searchable
                value={uploadTaskId}
                onChange={setUploadTaskId}
                placeholder="Select task..."
                options={projectTasks.map((t) => ({
                  label: t.title,
                  value: t._id,
                }))}
              />
            </div>

            <div className={styles.field}>
              <label>Choose File *</label>
              <div
                className={styles.fileDropTrigger}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={18} />
                <span>
                  {uploadFileObj
                    ? `${uploadFileObj.name} (${Math.max(
                        1,
                        Math.round(uploadFileObj.size / 1024)
                      )} KB)`
                    : "Click to select document, screenshot, or archive..."}
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                style={{ display: "none" }}
                onChange={(e) => setUploadFileObj(e.target.files?.[0] || null)}
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setUploadModalOpen(false)}
                disabled={uploading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.submitBtn}
                disabled={uploading || !uploadFileObj}
              >
                {uploading ? "Uploading..." : "Upload File"}
              </button>
            </div>
          </form>
        </div>
      )}

      {createTaskOpen && (
        <Createtask
          modal={createTaskOpen}
          setModal={setCreateTaskOpen}
          user={user}
          projects={allProjects}
          defaultProjectId={project?._id || ""}
          onCreated={() => {}}
        />
      )}
    </div>
  );
}
