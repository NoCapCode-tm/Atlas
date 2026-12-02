import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts";
import styles from "../styles/ManagerDashboard.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import {
  ChartCardSkeleton,
  KpiRowSkeleton,
} from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import Createtaskmodal from "../../admin/components/Createtaskmodal";
import {
  getDateKey,
  getManagedProjects,
  getManagedSquad,
  getTaskProgressPercent,
  getTodayKey,
  normalizeId,
} from "../utils/managerScope";

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const [scope, setScope] = useState("mine");
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState("");

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "projects",
    "tasks",
    "employees",
    "reports",
    "attendance",
    "redflags",
    "reviews",
  ]);

  const user = data.user;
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
  const reports = useMemo(
    () => (Array.isArray(data.reports) ? data.reports : []),
    [data.reports]
  );
  const attendance = useMemo(
    () => (Array.isArray(data.attendance) ? data.attendance : []),
    [data.attendance]
  );
  const redflags = useMemo(
    () => (Array.isArray(data.redflags) ? data.redflags : []),
    [data.redflags]
  );

  const managedProjects = useMemo(
    () => getManagedProjects(allProjects, user),
    [allProjects, user]
  );
  const scopedProjects = useMemo(() => {
    if (scope === "all") return allProjects;
    return managedProjects;
  }, [scope, allProjects, managedProjects]);

  const scopedProjectIds = useMemo(
    () => new Set(scopedProjects.map((p) => normalizeId(p))),
    [scopedProjects]
  );

  const managedSquad = useMemo(
    () => getManagedSquad(employees, managedProjects, user),
    [employees, managedProjects, user]
  );

  const scopedTeam = useMemo(() => {
    if (scope === "all") {
      return employees.filter((e) => e?.designation?.name !== "Administrator");
    }
    return managedSquad;
  }, [scope, employees, managedSquad]);

  const scopedTeamIds = useMemo(
    () => new Set(scopedTeam.map((e) => normalizeId(e))),
    [scopedTeam]
  );

  const scopedTasks = useMemo(() => {
    if (scope === "all") return allTasks;
    return allTasks.filter(
      (t) =>
        scopedProjectIds.has(normalizeId(t.projectId)) ||
        scopedTeamIds.has(normalizeId(t.assignedto))
    );
  }, [scope, allTasks, scopedProjectIds, scopedTeamIds]);

  const todayKey = getTodayKey();

  const metrics = useMemo(() => {
    const now = Date.now();
    const inReviewTasks = scopedTasks.filter((t) => t.status === "In Review");
    const overdueTasks = scopedTasks.filter(
      (t) =>
        t.status !== "Completed" &&
        t.dueAt &&
        new Date(t.dueAt).getTime() < now
    );
    const completedTasks = scopedTasks.filter((t) => t.status === "Completed");
    const openRisks = scopedProjects.reduce(
      (sum, p) =>
        sum + (p.risks || []).filter((r) => r.status !== "Resolved").length,
      0
    );

    const todayReports = reports.filter(
      (r) =>
        getDateKey(r.date) === todayKey &&
        (scope === "all" || scopedTeamIds.has(normalizeId(r.user)))
    );
    const presentToday = attendance.filter(
      (a) =>
        getDateKey(a.date) === todayKey &&
        a.status === "Present" &&
        (scope === "all" || scopedTeamIds.has(normalizeId(a.user)))
    );

    const completionRate =
      scopedTasks.length > 0
        ? Math.round((completedTasks.length / scopedTasks.length) * 100)
        : 0;

    return {
      projectCount: scopedProjects.length,
      inReviewCount: inReviewTasks.length,
      overdueCount: overdueTasks.length,
      openRisks,
      completionRate,
      teamCount: scopedTeam.length,
      presentCount: presentToday.length,
      standupCount: new Set(todayReports.map((r) => normalizeId(r.user))).size,
      inReviewTasks,
      todayReports,
    };
  }, [
    scopedTasks,
    scopedProjects,
    scopedTeam.length,
    scopedTeamIds,
    reports,
    attendance,
    todayKey,
    scope,
  ]);

  const pipelineChartData = useMemo(() => {
    const counts = { "To Do": 0, "In Progress": 0, "In Review": 0, Completed: 0 };
    scopedTasks.forEach((t) => {
      const k = counts[t.status] !== undefined ? t.status : "To Do";
      counts[k] += 1;
    });
    return Object.entries(counts).map(([stage, total]) => ({ stage, total }));
  }, [scopedTasks]);

  const trendChartData = useMemo(() => {
    const out = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getDateKey(d);
      const label = d.toLocaleDateString("en-IN", { weekday: "short" });
      const done = scopedTasks.filter(
        (t) => t.status === "Completed" && getDateKey(t.completedAt) === key
      ).length;
      const standups = reports.filter(
        (r) =>
          getDateKey(r.date) === key &&
          (scope === "all" || scopedTeamIds.has(normalizeId(r.user)))
      ).length;
      out.push({ day: label, completed: done, standups });
    }
    return out;
  }, [scopedTasks, reports, scope, scopedTeamIds]);

  const activeRedFlags = useMemo(() => {
    return redflags
      .filter((rf) => scope === "all" || scopedTeamIds.has(normalizeId(rf.user)))
      .slice(0, 5);
  }, [redflags, scope, scopedTeamIds]);

  const handleReviewAction = async (task, nextStatus) => {
    try {
      setUpdatingTaskId(task._id);
      const res = await apiClient.put(`admin/updatetask/${task._id}`, {
        status: nextStatus,
      });
      const updated = extractResponsePayload(res, "message");
      upsertResourceItem(
        "tasks",
        updated?._id ? updated : { ...task, status: nextStatus }
      );
      notifySuccess(
        nextStatus === "Completed"
          ? `Approved "${task.title}"`
          : `Returned "${task.title}" to In Progress`
      );
    } catch (err) {
      notifyError(err, "Failed to update task review status");
    } finally {
      setUpdatingTaskId("");
    }
  };

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrowRow}>
              <span className={styles.roleBadge}>
                {user?.department || "Operations"} · Manager Console
              </span>
              {user?.empid && (
                <span className={styles.idPill}>{user.empid}</span>
              )}
            </div>
            <h1>
              {getGreeting()}, {user?.name?.split(" ")[0] || "Manager"}
            </h1>
            <p>
              Track squad deliverables, approve In Review submissions, and
              resolve project blockers.
            </p>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.scopeSelectWrap}>
              <AdminSelect
                size="sm"
                value={scope}
                onChange={setScope}
                options={[
                  { value: "mine", label: "My Managed Scope" },
                  { value: "all", label: "All Workspace" },
                ]}
              />
            </div>

            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw
                size={15}
                className={isRefreshing ? styles.spin : ""}
              />
              {isRefreshing ? "Syncing..." : "Refresh"}
            </button>

            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => navigate("/manager/projects")}
            >
              <FolderKanban size={15} /> Projects
            </button>

            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => setTaskModalOpen(true)}
            >
              <Plus size={16} /> Assign Task
            </button>
          </div>
        </header>

        {/* KPI ROW */}
        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <div className={styles.chartGrid}>
              <ChartCardSkeleton height={240} />
              <ChartCardSkeleton height={240} />
            </div>
          </>
        ) : (
          <>
            <section className={styles.kpiGrid}>
              <div
                className={styles.kpiCard}
                onClick={() => navigate("/manager/projects")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiLabel}>Active Projects</span>
                  <span className={`${styles.kpiIcon} ${styles.indigo}`}>
                    <FolderKanban size={18} />
                  </span>
                </div>
                <strong className={styles.kpiValue}>
                  {metrics.projectCount}
                </strong>
                <span className={styles.kpiFoot}>
                  {metrics.openRisks} open risks tracked
                </span>
              </div>

              <div
                className={styles.kpiCard}
                onClick={() => navigate("/manager/tasks")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiLabel}>Awaiting Approval</span>
                  <span className={`${styles.kpiIcon} ${styles.amber}`}>
                    <ClipboardCheck size={18} />
                  </span>
                </div>
                <strong className={styles.kpiValue}>
                  {metrics.inReviewCount}
                </strong>
                <span className={styles.kpiFoot}>
                  {metrics.overdueCount} overdue across scope
                </span>
              </div>

              <div
                className={styles.kpiCard}
                onClick={() => navigate("/manager/team")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiLabel}>Squad Attendance</span>
                  <span className={`${styles.kpiIcon} ${styles.emerald}`}>
                    <Users size={18} />
                  </span>
                </div>
                <strong className={styles.kpiValue}>
                  {metrics.presentCount}
                  <small> / {metrics.teamCount}</small>
                </strong>
                <span className={styles.kpiFoot}>
                  {metrics.standupCount} daily standups sent today
                </span>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span className={styles.kpiLabel}>Sprint Delivery</span>
                  <span className={`${styles.kpiIcon} ${styles.blue}`}>
                    <TrendingUp size={18} />
                  </span>
                </div>
                <strong className={styles.kpiValue}>
                  {metrics.completionRate}%
                </strong>
                <span className={styles.kpiFoot}>
                  {scopedTasks.length} total deliverables
                </span>
              </div>
            </section>

            {/* CHARTS */}
            <section className={styles.chartGrid}>
              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Deliverables Pipeline</h3>
                    <p>Current distribution across workflow stages</p>
                  </div>
                </div>
                <div className={styles.chartWrap}>
                  <ResponsiveContainer width="100%" height={235}>
                    <BarChart data={pipelineChartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148,163,184,0.12)"
                      />
                      <XAxis dataKey="stage" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#0f1422",
                          border: "1px solid rgba(148,163,184,0.22)",
                          borderRadius: 10,
                          color: "#f8fafc",
                        }}
                      />
                      <Bar
                        dataKey="total"
                        fill="#6366f1"
                        radius={[8, 8, 0, 0]}
                        barSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>7-Day Execution &amp; Standups</h3>
                    <p>Tasks completed vs daily team reports submitted</p>
                  </div>
                </div>
                <div className={styles.chartWrap}>
                  <ResponsiveContainer width="100%" height={235}>
                    <AreaChart data={trendChartData}>
                      <defs>
                        <linearGradient id="mgrDoneGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="mgrRepGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148,163,184,0.12)"
                      />
                      <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#0f1422",
                          border: "1px solid rgba(148,163,184,0.22)",
                          borderRadius: 10,
                          color: "#f8fafc",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        name="Completed Tasks"
                        stroke="#3b82f6"
                        fill="url(#mgrDoneGrad)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="standups"
                        name="Standups"
                        stroke="#10b981"
                        fill="url(#mgrRepGrad)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* APPROVAL QUEUE + PROJECTS GRID */}
            <section className={styles.mainGrid}>
              {/* Left: Tasks Awaiting Manager Approval */}
              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Approval Queue</h3>
                    <p>Tasks marked In Review requiring your sign-off</p>
                  </div>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => navigate("/manager/tasks")}
                  >
                    Open Board <ArrowUpRight size={14} />
                  </button>
                </div>

                {metrics.inReviewTasks.length === 0 ? (
                  <div className={styles.emptyBox}>
                    <CheckCircle2 size={28} />
                    <strong>All caught up</strong>
                    <span>No deliverables waiting for review right now.</span>
                  </div>
                ) : (
                  <div className={styles.queueList}>
                    {metrics.inReviewTasks.slice(0, 6).map((task) => {
                      const assignee = employees.find(
                        (e) => normalizeId(e) === normalizeId(task.assignedto)
                      );
                      const proj = allProjects.find(
                        (p) => normalizeId(p) === normalizeId(task.projectId)
                      );
                      const busy = updatingTaskId === task._id;
                      return (
                        <div key={task._id} className={styles.queueItem}>
                          <div className={styles.queueMain}>
                            <div className={styles.queueBadges}>
                              <span
                                className={`${styles.prioBadge} ${
                                  styles[(task.priority || "medium").toLowerCase()] || ""
                                }`}
                              >
                                {task.priority || "Medium"}
                              </span>
                              <span className={styles.projectTag}>
                                {proj?.projectname || "Standalone"}
                              </span>
                            </div>
                            <h4>{task.title}</h4>
                            <p>
                              Submitted by{" "}
                              <strong>{assignee?.name || "Team Member"}</strong> · Due{" "}
                              {formatDateShort(task.dueAt)}
                            </p>
                          </div>

                          <div className={styles.queueActions}>
                            <button
                              type="button"
                              className={styles.approveBtn}
                              disabled={busy}
                              onClick={() => handleReviewAction(task, "Completed")}
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className={styles.rejectBtn}
                              disabled={busy}
                              onClick={() => handleReviewAction(task, "In Progress")}
                            >
                              <XCircle size={14} /> Revise
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Standups & Red Flags */}
              <div className={styles.sideColumn}>
                <div className={styles.panelCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3>Today&apos;s Standups</h3>
                      <p>Recent team logs sent today</p>
                    </div>
                    <button
                      type="button"
                      className={styles.linkBtn}
                      onClick={() => navigate("/manager/team")}
                    >
                      All Team <ArrowUpRight size={14} />
                    </button>
                  </div>

                  {metrics.todayReports.length === 0 ? (
                    <div className={styles.compactEmpty}>
                      <FileText size={20} /> No standup reports submitted yet today.
                    </div>
                  ) : (
                    <div className={styles.feedList}>
                      {metrics.todayReports.slice(0, 4).map((rep) => {
                        const member = employees.find(
                          (e) => normalizeId(e) === normalizeId(rep.user)
                        );
                        const avatar = getUserAvatar(member);
                        return (
                          <div key={rep._id} className={styles.feedItem}>
                            <div className={styles.feedAvatar}>
                              {avatar ? (
                                <img
                                  src={buildFileUrl(avatar)}
                                  alt={member?.name || "Member"}
                                  className={styles.avatarImg}
                                />
                              ) : (
                                getInitials(member?.name || "M")
                              )}
                            </div>
                            <div className={styles.feedBody}>
                              <strong>{member?.name || "Team Member"}</strong>
                              <p>{rep.summary || "Standup submitted"}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h3>Attention &amp; Red Flags</h3>
                      <p>Overdue alerts &amp; compliance warnings</p>
                    </div>
                  </div>
                  {activeRedFlags.length === 0 ? (
                    <div className={styles.compactEmpty}>
                      <ShieldAlert size={20} /> Zero active red flags in your scope.
                    </div>
                  ) : (
                    <div className={styles.feedList}>
                      {activeRedFlags.map((rf) => (
                        <div key={rf._id} className={styles.flagItem}>
                          <AlertTriangle size={16} className={styles.flagIcon} />
                          <div>
                            <strong>{rf.title || rf.reason || "Attention Required"}</strong>
                            <span>
                              {rf.severity || "Alert"} · {formatDateShort(rf.date || rf.createdAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* PORTFOLIO SNAPSHOT */}
            <section className={styles.panelCard}>
              <div className={styles.cardHeader}>
                <div>
                  <h3>Managed Projects Snapshot</h3>
                  <p>
                    {scopedProjects.length} project
                    {scopedProjects.length === 1 ? "" : "s"} in view
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.linkBtn}
                  onClick={() => navigate("/manager/projects")}
                >
                  View Portfolio <ArrowUpRight size={14} />
                </button>
              </div>

              {scopedProjects.length === 0 ? (
                <div className={styles.emptyBox}>
                  <FolderKanban size={28} />
                  <strong>No projects assigned yet</strong>
                  <span>
                    Switch scope to &quot;All Workspace&quot; or launch a new project.
                  </span>
                </div>
              ) : (
                <div className={styles.projectCardsGrid}>
                  {scopedProjects.slice(0, 6).map((proj) => {
                    const pct = getTaskProgressPercent(proj, allTasks);
                    const openRiskCount = (proj.risks || []).filter(
                      (r) => r.status !== "Resolved"
                    ).length;
                    const members = proj.team?.assignedMembers || [];
                    return (
                      <div
                        key={proj._id}
                        className={styles.projectCard}
                        onClick={() => navigate(`/manager/projects/${proj._id}`)}
                      >
                        <div className={styles.projectTop}>
                          <span
                            className={`${styles.statusPill} ${
                              styles[
                                (proj?.progress?.status || "pending").toLowerCase()
                              ] || ""
                            }`}
                          >
                            {proj?.progress?.status || "Pending"}
                          </span>
                          {openRiskCount > 0 && (
                            <span className={styles.riskChip}>
                              <AlertTriangle size={12} /> {openRiskCount} risk
                              {openRiskCount > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>

                        <h4>{proj.projectname}</h4>
                        <p className={styles.projectDesc}>{proj.description}</p>

                        <div className={styles.progressWrap}>
                          <div className={styles.progressLabels}>
                            <span>Delivery Progress</span>
                            <strong>{pct}%</strong>
                          </div>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressBar}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className={styles.projectFoot}>
                          <div className={styles.avatarStack}>
                            {members.slice(0, 3).map((m, idx) => {
                              const emp = employees.find(
                                (e) => normalizeId(e) === normalizeId(m.userId)
                              );
                              const av = getUserAvatar(emp);
                              return (
                                <div key={idx} className={styles.stackAvatar}>
                                  {av ? (
                                    <img
                                      src={buildFileUrl(av)}
                                      alt={emp?.name || "Member"}
                                      className={styles.stackAvatarImg}
                                    />
                                  ) : (
                                    getInitials(emp?.name || "U")
                                  )}
                                </div>
                              );
                            })}
                            {members.length > 3 && (
                              <div className={styles.stackMore}>
                                +{members.length - 3}
                              </div>
                            )}
                          </div>
                          <span className={styles.dueDateChip}>
                            <Calendar size={12} />{" "}
                            {formatDateShort(proj?.timeline?.endDate)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {taskModalOpen && (
          <Createtaskmodal
            setModal={setTaskModalOpen}
            projects={scopedProjects.length ? scopedProjects : allProjects}
            users={scopedTeam.length ? scopedTeam : employees}
          />
        )}
      </div>
    </div>
  );
}
