import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import styles from "../styles/ManagerProjectDetails.module.css";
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
import { DetailPageSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import PageMeta from "../../../components/routing/PageMeta";
import Createtaskmodal from "../../admin/components/Createtaskmodal";
import { getTaskProgressPercent, normalizeId } from "../utils/managerScope";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function ManagerProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tab, setTab] = useState("overview");
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    projectname: "",
    description: "",
    manager: "",
    startdate: "",
    enddate: "",
    status: "Ongoing",
    percent: 0,
    budget: "",
    teamIds: [],
  });

  const [riskOpen, setRiskOpen] = useState(false);
  const [savingRisk, setSavingRisk] = useState(false);
  const [riskForm, setRiskForm] = useState({
    title: "",
    details: "",
    category: "Frontend",
    severity: "Medium",
  });

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "projects",
    "tasks",
    "employees",
  ]);

  const allProjects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );
  const allTasks = useMemo(
    () => (Array.isArray(data.tasks) ? data.tasks.filter((t) => !t.deleted) : []),
    [data.tasks]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        setDetailLoading(true);
        const res = await apiClient.get(`admin/getprojectdetails/${id}`);
        const payload = extractResponsePayload(res, "data");
        if (mounted && payload?._id) {
          setDetail(payload);
        }
      } catch {
        // Fallback smoothly to cached projects resource
      } finally {
        if (mounted) setDetailLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  const project = useMemo(() => {
    if (detail) return detail;
    return allProjects.find((p) => normalizeId(p) === String(id)) || null;
  }, [detail, allProjects, id]);

  const projectTasks = useMemo(
    () => allTasks.filter((t) => normalizeId(t.projectId) === String(id)),
    [allTasks, id]
  );

  const squadMembers = useMemo(() => {
    const raw = project?.team?.assignedMembers || [];
    return raw
      .map((m) => employees.find((e) => normalizeId(e) === normalizeId(m.userId)))
      .filter(Boolean);
  }, [project, employees]);

  const lead = useMemo(
    () => employees.find((e) => normalizeId(e) === normalizeId(project?.manager)),
    [employees, project?.manager]
  );

  const progressPct = useMemo(
    () => (project ? getTaskProgressPercent(project, allTasks) : 0),
    [project, allTasks]
  );

  const taskStats = useMemo(() => {
    const todo = projectTasks.filter((t) => t.status === "To Do").length;
    const progress = projectTasks.filter((t) => t.status === "In Progress").length;
    const review = projectTasks.filter((t) => t.status === "In Review").length;
    const completed = projectTasks.filter((t) => t.status === "Completed").length;
    return { todo, progress, review, completed };
  }, [projectTasks]);

  const doughnutData = useMemo(
    () => ({
      labels: ["To Do", "In Progress", "In Review", "Completed"],
      datasets: [
        {
          data: [
            taskStats.todo,
            taskStats.progress,
            taskStats.review,
            taskStats.completed,
          ],
          backgroundColor: ["#64748b", "#3b82f6", "#f59e0b", "#10b981"],
          borderWidth: 0,
        },
      ],
    }),
    [taskStats]
  );

  const openEditModal = () => {
    if (!project) return;
    setEditForm({
      projectname: project.projectname || "",
      description: project.description || "",
      manager: normalizeId(project.manager),
      startdate: project?.timeline?.startDate
        ? new Date(project.timeline.startDate).toISOString().split("T")[0]
        : "",
      enddate: project?.timeline?.endDate
        ? new Date(project.timeline.endDate).toISOString().split("T")[0]
        : "",
      status: project?.progress?.status || "Ongoing",
      percent: Number(project?.progress?.percent) || 0,
      budget: project.budget ?? 0,
      teamIds: (project?.team?.assignedMembers || []).map((m) =>
        normalizeId(m.userId)
      ),
    });
    setEditOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (
      !editForm.projectname.trim() ||
      !editForm.description.trim() ||
      !editForm.manager ||
      !editForm.startdate ||
      !editForm.enddate ||
      editForm.teamIds.length === 0
    ) {
      notifyError("Fill all required project details and keep at least 1 squad member");
      return;
    }

    try {
      setSavingEdit(true);
      const res = await apiClient.put("admin/updateproject", {
        projectId: project._id,
        projectname: editForm.projectname.trim(),
        description: editForm.description.trim(),
        manager: editForm.manager,
        startdate: editForm.startdate,
        enddate: editForm.enddate,
        status: editForm.status,
        percent: Number(editForm.percent) || 0,
        budget: Number(editForm.budget) || 0,
        team: editForm.teamIds.map((userId) => ({ userId })),
      });
      const updated = extractResponsePayload(res, "data") || extractResponsePayload(res, "message");
      if (updated?._id) {
        setDetail(updated);
        upsertResourceItem("projects", updated);
      }
      notifySuccess("Project updated successfully");
      setEditOpen(false);
    } catch (err) {
      notifyError(err, "Could not update project");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleInlineTaskStatus = async (task, newStatus) => {
    try {
      const res = await apiClient.put(`admin/updatetask/${task._id}`, {
        status: newStatus,
      });
      const updated = extractResponsePayload(res, "message");
      upsertResourceItem("tasks", updated?._id ? updated : { ...task, status: newStatus });
      notifySuccess(`Updated "${task.title}" to ${newStatus}`);
    } catch (err) {
      notifyError(err, "Failed to update task status");
    }
  };

  const handleRaiseRisk = async (e) => {
    e.preventDefault();
    if (!riskForm.title.trim() || !riskForm.details.trim()) {
      notifyError("Risk title and details are required");
      return;
    }

    try {
      setSavingRisk(true);
      const res = await apiClient.post("admin/createissue", {
        id: project._id,
        title: riskForm.title.trim(),
        details: riskForm.details.trim(),
        category: riskForm.category,
        severity: riskForm.severity,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated?._id) {
        setDetail(updated);
        upsertResourceItem("projects", updated);
      }
      notifySuccess("Risk logged to project register");
      setRiskOpen(false);
      setRiskForm({ title: "", details: "", category: "Frontend", severity: "Medium" });
    } catch (err) {
      notifyError(err, "Failed to raise project risk");
    } finally {
      setSavingRisk(false);
    }
  };

  const handleResolveRisk = async (risk) => {
    try {
      const res = await apiClient.put("admin/resolveissue", {
        projectId: project._id,
        riskId: risk._id,
        status: "Resolved",
      });
      const updated = extractResponsePayload(res, "data") || extractResponsePayload(res, "message");
      if (updated?._id) {
        setDetail(updated);
        upsertResourceItem("projects", updated);
      }
      notifySuccess("Risk marked as resolved");
    } catch (err) {
      notifyError(err, "Could not update risk status");
    }
  };

  const leadOptions = useMemo(() => {
    const leads = employees.filter(
      (e) =>
        e?.designation?.name === "Manager" ||
        e?.designation?.name === "Administrator"
    );
    return (leads.length ? leads : employees).map((e) => ({
      value: e._id,
      label: e.name,
      description: e.role || e?.designation?.name || "Manager",
    }));
  }, [employees]);

  return (
    <div className={styles.page}>
      {project?.projectname && (
        <PageMeta
          title={`${project.projectname} — Manager Workspace`}
          description={
            project.description ||
            `Delivery oversight, team tasks, and risks for ${project.projectname}.`
          }
          path={`/manager/projects/${id}`}
          noIndex
        />
      )}

      <div className={styles.pageInner}>
        <div className={styles.topNav}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => navigate("/manager/projects")}
          >
            <ArrowLeft size={16} /> Back to Portfolio
          </button>
          <div className={styles.topRight}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              {isRefreshing ? "Syncing..." : "Refresh"}
            </button>
            {project && (
              <>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={openEditModal}
                >
                  <Pencil size={15} /> Edit Project
                </button>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setTaskModalOpen(true)}
                >
                  <Plus size={15} /> Assign Task
                </button>
              </>
            )}
          </div>
        </div>

        {isLoading || (detailLoading && !project) ? (
          <DetailPageSkeleton />
        ) : !project ? (
          <div className={styles.emptyCard}>
            <h3>Project not found</h3>
            <p>This project may have been removed or reassigned.</p>
          </div>
        ) : (
          <>
            <section className={styles.heroCard}>
              <div className={styles.heroLeft}>
                <div className={styles.heroBadges}>
                  <span
                    className={`${styles.statusBadge} ${
                      styles[(project?.progress?.status || "pending").toLowerCase()] || ""
                    }`}
                  >
                    {project?.progress?.status || "Pending"}
                  </span>
                  <span className={styles.metaChip}>
                    <Users size={13} /> Lead: {lead?.name || "Manager"}
                  </span>
                  <span className={styles.metaChip}>
                    <Calendar size={13} /> {formatDateShort(project?.timeline?.startDate)} →{" "}
                    {formatDateShort(project?.timeline?.endDate)}
                  </span>
                  <span className={styles.metaChip}>
                    <IndianRupee size={13} />{" "}
                    {Number(project.budget || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <h1>{project.projectname}</h1>
                <p>{project.description}</p>
              </div>

              <div className={styles.heroProgressBox}>
                <span>Overall Progress</span>
                <strong>{progressPct}%</strong>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressBar}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <small>
                  {taskStats.completed} of {projectTasks.length} tasks completed
                </small>
              </div>
            </section>

            <div className={styles.tabs}>
              {[
                { key: "overview", label: "Overview" },
                { key: "tasks", label: `Deliverables (${projectTasks.length})` },
                { key: "team", label: `Squad (${squadMembers.length})` },
                { key: "risks", label: `Risks (${(project.risks || []).length})` },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`${styles.tabBtn} ${tab === item.key ? styles.activeTab : ""}`}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className={styles.overviewGrid}>
                <div className={styles.panelCard}>
                  <h3>Deliverable Breakdown</h3>
                  <div className={styles.doughnutWrap}>
                    <Doughnut
                      data={doughnutData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: {
                            position: "bottom",
                            labels: { color: "#cbd5e1", boxWidth: 12 },
                          },
                        },
                      }}
                    />
                  </div>
                </div>

                <div className={styles.panelCard}>
                  <h3>Recent Project Activity</h3>
                  {(!project.recentActivity || project.recentActivity.length === 0) ? (
                    <p className={styles.mutedMsg}>No activity events recorded yet.</p>
                  ) : (
                    <div className={styles.activityList}>
                      {[...project.recentActivity]
                        .reverse()
                        .slice(0, 8)
                        .map((act, idx) => (
                          <div key={idx} className={styles.activityItem}>
                            <span className={styles.activityDot} />
                            <div>
                              <strong>{act.title}</strong>
                              <small>
                                {act.user || "Member"} · {formatDateTimeShort(act.time)}
                              </small>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "tasks" && (
              <div className={styles.panelCard}>
                {projectTasks.length === 0 ? (
                  <div className={styles.emptyInner}>
                    <Clock size={26} />
                    <p>No deliverables created inside this project yet.</p>
                  </div>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Task</th>
                          <th>Assignee</th>
                          <th>Priority</th>
                          <th>Due Date</th>
                          <th>Stage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectTasks.map((t) => {
                          const emp = employees.find(
                            (e) => normalizeId(e) === normalizeId(t.assignedto)
                          );
                          return (
                            <tr key={t._id}>
                              <td>
                                <strong>{t.title}</strong>
                                <span className={styles.rowSub}>{t.description}</span>
                              </td>
                              <td>{emp?.name || "Unassigned"}</td>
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
                              <td style={{ minWidth: 165 }}>
                                <AdminSelect
                                  size="sm"
                                  value={t.status || "To Do"}
                                  onChange={(val) => handleInlineTaskStatus(t, val)}
                                  options={[
                                    { value: "To Do", label: "To Do" },
                                    { value: "In Progress", label: "In Progress" },
                                    { value: "In Review", label: "In Review" },
                                    { value: "Completed", label: "Completed" },
                                  ]}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === "team" && (
              <div className={styles.teamGrid}>
                {squadMembers.map((emp) => {
                  const avatar = getUserAvatar(emp);
                  const empTasks = projectTasks.filter(
                    (t) => normalizeId(t.assignedto) === normalizeId(emp)
                  );
                  const done = empTasks.filter((t) => t.status === "Completed").length;
                  return (
                    <div key={emp._id} className={styles.memberCard}>
                      <div className={styles.memberAvatar}>
                        {avatar ? (
                          <img
                            src={buildFileUrl(avatar)}
                            alt={emp.name}
                            className={styles.memberAvatarImg}
                          />
                        ) : (
                          getInitials(emp.name)
                        )}
                      </div>
                      <div className={styles.memberBody}>
                        <strong>{emp.name}</strong>
                        <span>{emp.role || emp.department || "Contributor"}</span>
                        <small>
                          {done}/{empTasks.length} tasks completed in project
                        </small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "risks" && (
              <div className={styles.panelCard}>
                <div className={styles.riskHeader}>
                  <div>
                    <h3>Project Risk Register</h3>
                    <p>Identify delivery blockers and resolve escalated risks.</p>
                  </div>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => setRiskOpen(true)}
                  >
                    <Plus size={15} /> Log Risk
                  </button>
                </div>

                {(project.risks || []).length === 0 ? (
                  <div className={styles.emptyInner}>
                    <ShieldAlert size={26} />
                    <p>No active risks logged on this project.</p>
                  </div>
                ) : (
                  <div className={styles.riskList}>
                    {project.risks.map((risk) => (
                      <div key={risk._id} className={styles.riskCard}>
                        <div className={styles.riskMain}>
                          <div className={styles.riskBadges}>
                            <span
                              className={`${styles.sevBadge} ${
                                styles[(risk.severity || "medium").toLowerCase()] || ""
                              }`}
                            >
                              <AlertTriangle size={12} /> {risk.severity}
                            </span>
                            <span className={styles.catBadge}>{risk.category}</span>
                            <span
                              className={`${styles.riskStatus} ${
                                risk.status === "Resolved"
                                  ? styles.resolved
                                  : styles.raised
                              }`}
                            >
                              {risk.status}
                            </span>
                          </div>
                          <h4>{risk.title}</h4>
                          <p>{risk.details}</p>
                        </div>

                        {risk.status !== "Resolved" && (
                          <button
                            type="button"
                            className={styles.resolveBtn}
                            onClick={() => handleResolveRisk(risk)}
                          >
                            <CheckCircle2 size={14} /> Mark Resolved
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {taskModalOpen && project && (
          <Createtaskmodal
            setModal={setTaskModalOpen}
            projects={allProjects}
            users={squadMembers.length ? squadMembers : employees}
            defaultProjectId={project._id}
          />
        )}

        {/* EDIT PROJECT MODAL */}
        {editOpen && (
          <div className={styles.overlay} onClick={() => setEditOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveProject}
            >
              <div className={styles.modalHeader}>
                <h2>Edit Project Settings</h2>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setEditOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Project Name *</label>
                <input
                  type="text"
                  value={editForm.projectname}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, projectname: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Description *</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, description: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Lead Manager *</label>
                  <AdminSelect
                    searchable
                    value={editForm.manager}
                    onChange={(val) => setEditForm((p) => ({ ...p, manager: val }))}
                    options={leadOptions}
                  />
                </div>
                <div className={styles.field}>
                  <label>Project Status</label>
                  <AdminSelect
                    value={editForm.status}
                    onChange={(val) => setEditForm((p) => ({ ...p, status: val }))}
                    options={[
                      { value: "Pending", label: "Pending" },
                      { value: "Ongoing", label: "Ongoing" },
                      { value: "Completed", label: "Completed" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.row3}>
                <div className={styles.field}>
                  <label>Start Date *</label>
                  <input
                    type="date"
                    value={editForm.startdate}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, startdate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>End Date *</label>
                  <input
                    type="date"
                    value={editForm.enddate}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, enddate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Completion %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editForm.percent}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, percent: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label>Squad Contributors ({editForm.teamIds.length})</label>
                <div className={styles.editTeamGrid}>
                  {employees
                    .filter((e) => e?.designation?.name !== "Administrator")
                    .map((emp) => {
                      const active = editForm.teamIds.includes(emp._id);
                      return (
                        <button
                          type="button"
                          key={emp._id}
                          className={`${styles.memberChipBtn} ${
                            active ? styles.memberChipActive : ""
                          }`}
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              teamIds: active
                                ? prev.teamIds.filter((i) => i !== emp._id)
                                : [...prev.teamIds, emp._id],
                            }))
                          }
                        >
                          <span>{emp.name}</span>
                          {active && <Check size={13} />}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setEditOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={savingEdit}
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* RAISE RISK MODAL */}
        {riskOpen && (
          <div className={styles.overlay} onClick={() => setRiskOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleRaiseRisk}
            >
              <div className={styles.modalHeader}>
                <h2>Log Project Risk</h2>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setRiskOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Risk Title *</label>
                <input
                  type="text"
                  placeholder="e.g. API rate limit on staging cluster"
                  value={riskForm.title}
                  onChange={(e) =>
                    setRiskForm((p) => ({ ...p, title: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Category</label>
                  <AdminSelect
                    value={riskForm.category}
                    onChange={(val) => setRiskForm((p) => ({ ...p, category: val }))}
                    options={[
                      { value: "Frontend", label: "Frontend" },
                      { value: "Backend", label: "Backend" },
                      { value: "Deployement", label: "Deployment" },
                      { value: "Access", label: "Access" },
                      { value: "Others", label: "Others" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Severity</label>
                  <AdminSelect
                    value={riskForm.severity}
                    onChange={(val) => setRiskForm((p) => ({ ...p, severity: val }))}
                    options={[
                      { value: "Low", label: "Low" },
                      { value: "Medium", label: "Medium" },
                      { value: "High", label: "High" },
                      { value: "Critical", label: "Critical" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label>Mitigation / Impact Details *</label>
                <textarea
                  rows={3}
                  placeholder="Describe blocker scope and mitigation plan..."
                  value={riskForm.details}
                  onChange={(e) =>
                    setRiskForm((p) => ({ ...p, details: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setRiskOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={savingRisk}
                >
                  {savingRisk ? "Submitting..." : "Log Risk"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
