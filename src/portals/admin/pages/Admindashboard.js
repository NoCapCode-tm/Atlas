import React, { useMemo, useState } from "react";
import styles from "../styles/AdminDashboard.module.css";
import {
  ChevronRight,
  ChevronLeft,
  Eye,
  Plus,
  RefreshCw,
  UserPlus,
  X,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatHours,
  getInitials,
  getUserEmail,
  notifyError,
  notifySuccess,
  safePercent,
} from "../../../utils/apiClient";
import {
  ChartCardSkeleton,
  KpiRowSkeleton,
  TableSkeleton,
} from "../../../components/ui/AdminSkeleton";

const ROLE_OPTIONS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "UI/UX Designer",
  "QA",
  "Devops",
  "Manager",
  "Content Writer",
];

function Admindashboard() {
  const navigate = useNavigate();

  const [overlay, setOverlay] = useState(false);
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [activegraph, setActivegraph] = useState("daily");
  const [currentPage, setCurrentPage] = useState(1);
  const [saving, setSaving] = useState(false);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "tasks",
    "attendance",
    "reports",
    "projects",
    "metrics",
    "redflags",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const attendance = Array.isArray(data.attendance) ? data.attendance : [];
  const reports = Array.isArray(data.reports) ? data.reports : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const redflags = Array.isArray(data.redflags) ? data.redflags : [];

  const fullName = `${firstName} ${lastName}`.trim();

  const completedTasksCount = useMemo(
    () => tasks.filter((t) => t.status === "Completed").length,
    [tasks]
  );

  const resetAddForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPassword("");
    setRole("");
    setDob("");
    setGender("");
  };

  const handleAddEmployee = async (e) => {
    e?.preventDefault?.();
    if (!firstName.trim() || !email.trim() || !password || !role) {
      notifyError("First name, role, email, and password are required");
      return;
    }

    try {
      setSaving(true);
      const response = await apiClient.post("admin/addemployee", {
        name: fullName,
        email: email.trim(),
        password,
        role,
        dob,
        gender,
      });
      const created = extractResponsePayload(response, "message");
      if (created && created._id) {
        upsertResourceItem("employees", created, { prepend: true });
      }
      notifySuccess("Employee created and onboarding email queued");
      resetAddForm();
      setOverlay(false);
    } catch (error) {
      notifyError(error, "Could not add employee");
    } finally {
      setSaving(false);
    }
  };

  const projectStats = useMemo(() => {
    const today = new Date();
    let pending = 0;
    let inProgress = 0;
    let overdue = 0;
    let completed = 0;

    projects.forEach((project) => {
      const status = String(project?.progress?.status || "").toLowerCase();
      if (status === "completed") {
        completed++;
        return;
      }
      const startDate = new Date(project?.timeline?.startDate);
      const endDate = new Date(project?.timeline?.endDate);

      if (!Number.isNaN(startDate.getTime()) && today < startDate) {
        pending++;
      } else if (!Number.isNaN(endDate.getTime()) && today > endDate) {
        overdue++;
      } else {
        inProgress++;
      }
    });

    return { pending, inProgress, overdue, completed };
  }, [projects]);

  const recentRedFlags = useMemo(() => {
    const todayKey = new Date().toLocaleDateString("en-CA");
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yesterdayKey = yest.toLocaleDateString("en-CA");

    const recent = redflags.filter((flag) => {
      const d = flag?.createdAt || flag?.date;
      if (!d) return false;
      const key = new Date(d).toLocaleDateString("en-CA");
      return key === todayKey || key === yesterdayKey;
    });

    const source = recent.length > 0 ? recent : [...redflags].slice(0, 8);
    return source.slice(0, 8);
  }, [redflags]);

  const workingHoursToday = useMemo(() => {
    const nowIST = new Date().toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
    });

    return attendance
      .filter(
        (a) =>
          a?.date &&
          new Date(a.date).toLocaleDateString("en-IN", {
            timeZone: "Asia/Kolkata",
          }) === nowIST
      )
      .sort((a, b) => (b.timespent || 0) - (a.timespent || 0));
  }, [attendance]);

  const todayReports = useMemo(() => {
    const nowIST = new Date().toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
    });

    const submitted = reports.filter(
      (a) =>
        a?.date &&
        new Date(a.date).toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
        }) === nowIST
    ).length;

    const totalEligible = employees.filter(
      (e) => e?.designation?.name !== "Administrator"
    ).length;

    const percent = safePercent(submitted, totalEligible);
    const missing = Math.max(0, totalEligible - submitted);

    return { submitted, totalEligible, percent, missing };
  }, [reports, employees]);

  const cards = useMemo(
    () => [
      { title: "Completed", count: projectStats.completed },
      { title: "In Progress", count: projectStats.inProgress },
      { title: "Overdue", count: projectStats.overdue },
      { title: "Pending", count: projectStats.pending },
    ],
    [projectStats]
  );

  const perPage = 6;
  const totalPages = Math.max(1, Math.ceil(employees.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = employees.slice(
    (safePage - 1) * perPage,
    safePage * perPage
  );

  const chartData = useMemo(() => {
    if (!reports.length) return [];
    const sorted = [...reports]
      .filter((r) => r?.date)
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    if (activegraph === "daily") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dailyMap = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        dailyMap[key] = {
          name: d.toLocaleDateString("en-US", { weekday: "short" }),
          value: 0,
        };
      }
      sorted.forEach((report) => {
        const key = new Date(report.date).toISOString().slice(0, 10);
        if (dailyMap[key]) dailyMap[key].value++;
      });
      return Object.values(dailyMap);
    }

    if (activegraph === "weekly") {
      const weekly = {};
      sorted.forEach((report) => {
        const date = new Date(report.date);
        const firstDay = new Date(date.getFullYear(), 0, 1);
        const week = Math.ceil(
          ((date - firstDay) / 86400000 + firstDay.getDay() + 1) / 7
        );
        const key = `${date.getFullYear()}-${week}`;
        if (!weekly[key]) {
          weekly[key] = { name: `W${week}`, value: 0 };
        }
        weekly[key].value++;
      });
      return Object.values(weekly).slice(-8);
    }

    const monthly = {};
    sorted.forEach((report) => {
      const date = new Date(report.date);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      if (!monthly[key]) {
        monthly[key] = {
          name: date.toLocaleDateString("en-US", { month: "short" }),
          value: 0,
        };
      }
      monthly[key].value++;
    });
    return Object.values(monthly).slice(-12);
  }, [reports, activegraph]);

  const getLocalKey = (val) => {
    if (!val) return "";
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const metricsMap = useMemo(() => {
    const map = {};

    // Fallback aggregation from live reports, completed tasks & attendance
    reports.forEach((rep) => {
      const key = getLocalKey(rep?.date || rep?.createdAt);
      if (!key) return;
      if (!map[key]) {
        map[key] = { reportsSubmitted: 0, tasksCompleted: 0, activeUsers: 0, _users: new Set() };
      }
      map[key].reportsSubmitted += 1;
      const uid = String(rep.user?._id || rep.user || rep.userId || "");
      if (uid) map[key]._users.add(uid);
      map[key].activeUsers = map[key]._users.size;
    });

    tasks.forEach((t) => {
      if (t.status !== "Completed") return;
      const key = getLocalKey(t.completedAt || t.updatedAt);
      if (!key) return;
      if (!map[key]) {
        map[key] = { reportsSubmitted: 0, tasksCompleted: 0, activeUsers: 0, _users: new Set() };
      }
      map[key].tasksCompleted += 1;
    });

    attendance.forEach((a) => {
      const key = getLocalKey(a?.date || a?.createdAt);
      if (!key) return;
      if (!map[key]) {
        map[key] = { reportsSubmitted: 0, tasksCompleted: 0, activeUsers: 0, _users: new Set() };
      }
      const uid = String(a.user?._id || a.user || "");
      if (uid) map[key]._users.add(uid);
      map[key].activeUsers = Math.max(map[key].activeUsers, map[key]._users.size);
    });

    // Prefer explicit backend Metrics docs when present
    metrics.forEach((metric) => {
      const key = getLocalKey(metric?.date);
      if (!key) return;
      const prev = map[key];
      map[key] = {
        reportsSubmitted: Math.max(metric.reportsSubmitted || 0, prev?.reportsSubmitted || 0),
        tasksCompleted: Math.max(metric.tasksCompleted || 0, prev?.tasksCompleted || 0),
        activeUsers: Math.max(metric.activeUsers || 0, prev?.activeUsers || 0),
      };
    });

    return map;
  }, [metrics, reports, tasks, attendance]);

  const heatmap = useMemo(() => {
    const cells = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    start.setDate(start.getDate() - start.getDay());

    const activeEntries = Object.values(metricsMap);
    const maxReports = Math.max(...activeEntries.map((m) => m.reportsSubmitted || 0), 1);
    const maxTasks = Math.max(...activeEntries.map((m) => m.tasksCompleted || 0), 1);
    const maxUsers = Math.max(...activeEntries.map((m) => m.activeUsers || 0), 1);

    const current = new Date(start);
    while (current <= today) {
      const key = getLocalKey(current);
      const metric = metricsMap[key];
      let level = "veryLow";
      if (metric) {
        const totalActivity =
          (metric.reportsSubmitted || 0) +
          (metric.tasksCompleted || 0) +
          (metric.activeUsers || 0);
        if (totalActivity > 0) {
          const score =
            ((metric.reportsSubmitted || 0) / maxReports) * 0.4 +
            ((metric.tasksCompleted || 0) / maxTasks) * 0.4 +
            ((metric.activeUsers || 0) / maxUsers) * 0.2;
          if (score < 0.25) level = "low1";
          else if (score < 0.5) level = "moderate";
          else if (score < 0.75) level = "high1";
          else level = "exceptional";
        }
      }
      cells.push({ date: new Date(current), metric, level });
      current.setDate(current.getDate() + 1);
    }
    return cells;
  }, [metricsMap]);

  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset =
    donutCircumference - (todayReports.percent / 100) * donutCircumference;

  return (
    <div className={styles.mainContainer}>
      <div className={styles.topcontainer}>
        <div className={styles.topleft}>
          <div className={styles.topleft1}>Dashboard</div>
          <div className={styles.topleft2}>Here&apos;s what&apos;s happening across Atlas today.</div>
        </div>
        <div className={styles.topright}>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={refresh}
            disabled={isRefreshing}
            title="Sync latest workspace data"
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            <span>{isRefreshing ? "Syncing" : "Refresh"}</span>
          </button>
          <button
            type="button"
            className={styles.topright1}
            onClick={() => setOverlay(true)}
          >
            <Plus size={16} /> New Employee
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.skeletonStack}>
          <KpiRowSkeleton count={4} />
          <div className={styles.skeletonGrid}>
            <ChartCardSkeleton height={250} />
            <ChartCardSkeleton height={250} />
          </div>
          <TableSkeleton rows={5} cols={6} />
        </div>
      ) : (
        <>
          <div className={styles.cards}>
            <div
              className={styles.card}
              onClick={() => navigate("/people/employees")}
            >
              <div className={styles.cardleft}>
                <div className={styles.cardleft1}>
                  Total Employees
                  <InfoTooltip text="Active team members currently registered in the organization" />
                </div>
                <div className={styles.cardleft2}>{employees.length}</div>
              </div>
            </div>

            <div className={styles.card1} onClick={() => navigate("/tasks")}>
              <div className={styles.cardleft}>
                <div className={styles.cardleft1}>
                  Total Tasks
                  <InfoTooltip text="Total tasks created across all projects and standalone assignments" />
                </div>
                <div className={styles.cardleft2}>{tasks.length}</div>
              </div>
            </div>

            <div className={styles.card2} onClick={() => navigate("/tasks")}>
              <div className={styles.cardleft}>
                <div className={styles.cardleft1}>
                  Completed Tasks
                  <InfoTooltip text="Tasks marked as Completed across all active sprints" />
                </div>
                <div className={styles.cardleft2}>{completedTasksCount}</div>
              </div>
            </div>

            <div className={styles.card3} onClick={() => navigate("/projects")}>
              <div className={styles.cardleft}>
                <div className={styles.cardleft1}>
                  Total Projects
                  <InfoTooltip text="Total initiatives tracked across planning, active, and completed states" />
                </div>
                <div className={styles.cardleft2}>{projects.length}</div>
              </div>
            </div>
          </div>

          {/* Graph + Project Status */}
          <div className={styles.graphcontainer}>
            <div className={styles.graphleft}>
              <div className={styles.bothgraph}>
                <div className={styles.graphleft1}>
                  Company Report Activity
                  <InfoTooltip text="Submitted daily reports over time grouped by day, week, or month" />
                </div>
                <div className={styles.graphleft2}>
                  <div className={styles.graphtoggle}>
                    {["daily", "weekly", "monthly"].map((period) => (
                      <div
                        key={period}
                        className={`${styles.leftweekly} ${
                          activegraph === period ? styles.active : ""
                        }`}
                        onClick={() => setActivegraph(period)}
                      >
                        {period.charAt(0).toUpperCase() + period.slice(1)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className={styles.graphleft3}>
                <div className={styles.gandmekeeda}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="10%" stopColor="#6D78FF" stopOpacity={0.75} />
                          <stop offset="95%" stopColor="#2035FF" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#6D78FF25" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#94a3b8", fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#131620",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#6D78FF"
                        strokeWidth={2.5}
                        fill="url(#colorValue)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className={styles.graphright} onClick={() => navigate("/projects")}>
              <div className={styles.graphrighttop}>
                Project Status Overview
                <InfoTooltip text="Breakdown of tracked projects by completion and deadline status" />
              </div>
              <div className={styles.newproject}>
                <h1>{projects.length}</h1>
                <h2>Projects Tracked</h2>
                <div className={styles.container}>
                  {cards.map((card, index) => (
                    <div className={styles.cardpr} key={index}>
                      <span className={styles.text}>
                        {card.title} — {card.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Active Users + Redflags */}
          <div className={styles.dashboardRow}>
            <div className={styles.cardred}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.cardHeader}>Users Active Today</div>
                <button
                  type="button"
                  className={styles.inlineLink}
                  onClick={() => navigate("/people/analytics")}
                >
                  Activity Feed
                </button>
              </div>

              <div className={styles.usersList}>
                {workingHoursToday.length === 0 ? (
                  <p className={styles.emptyPanelText}>No attendance logs recorded today yet.</p>
                ) : (
                  workingHoursToday.map((att, i) => {
                    const emp = employees.find((e) => String(e._id) === String(att.user));
                    return (
                      <div
                        key={att._id || i}
                        className={styles.userItem}
                        onClick={() => emp?._id && navigate(`/employees/${emp._id}`)}
                      >
                        <span className={styles.userName}>{emp?.name || "Team Member"}</span>
                        <span className={styles.userTime}>
                          {formatHours((att?.timespent || 0) / 3600)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className={styles.cardred}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.cardHeader}>Redflags Panel</div>
                <button
                  type="button"
                  className={styles.inlineLink}
                  onClick={() => navigate("/redreport")}
                >
                  View All
                </button>
              </div>

              <div className={styles.legend}>
                <div className={styles.legendItem}>
                  <span className={`${styles.dot} ${styles.highDot}`} /> High
                </div>
                <div className={styles.legendItem}>
                  <span className={`${styles.dot} ${styles.mediumDot}`} /> Medium
                </div>
                <div className={styles.legendItem}>
                  <span className={`${styles.dot} ${styles.lowDot}`} /> Low
                </div>
              </div>

              <div className={styles.redflagList}>
                {recentRedFlags.length === 0 ? (
                  <p className={styles.emptyPanelText}>No red flags flagged recently.</p>
                ) : (
                  recentRedFlags.map((flag, i) => {
                    const redEmp = employees.find((e) => String(e._id) === String(flag.userId));
                    return (
                      <div
                        key={flag._id || i}
                        className={`${styles.flagItem} ${styles[flag.severity] || ""}`}
                        onClick={() => navigate("/redreport")}
                      >
                        <div className={styles.flagInfo}>
                          <div className={styles.flagName}>
                            {redEmp?.name || "Employee"}
                          </div>
                          <div className={styles.flagDate}>
                            {flag?.date
                              ? new Date(flag.date).toLocaleDateString("en-IN", {
                                  timeZone: "Asia/Kolkata",
                                })
                              : "—"}
                          </div>
                        </div>
                        <div className={styles.flagStatus}>{flag.reason || flag.title || "Alert"}</div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Heatmap + Donut */}
          <div className={styles.wrapper}>
            <div className={styles.heatmapCard}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.header}>Performance Heatmap</div>
                <button
                  type="button"
                  className={styles.inlineLink}
                  onClick={() => navigate("/heatmap")}
                >
                  Full Heatmap
                </button>
              </div>

              <div className={styles.body}>
                <div className={styles.legend}>
                  <div className={styles.legendItem}>
                    <span className={`${styles.box} ${styles.veryLow}`} /> Very Low
                  </div>
                  <div className={styles.legendItem}>
                    <span className={`${styles.box} ${styles.low1}`} /> Low
                  </div>
                  <div className={styles.legendItem}>
                    <span className={`${styles.box} ${styles.moderate}`} /> Moderate
                  </div>
                  <div className={styles.legendItem}>
                    <span className={`${styles.box} ${styles.high1}`} /> High
                  </div>
                  <div className={styles.legendItem}>
                    <span className={`${styles.box} ${styles.exceptional}`} /> Exceptional
                  </div>
                </div>

                <div className={styles.heatmapScroll}>
                  <div className={styles.grid}>
                    {heatmap.map((cell, index) => (
                      <div
                        key={index}
                        className={`${styles.cell} ${styles[cell.level]}`}
                        title={
                          cell.metric
                            ? `${cell.date.toDateString()}\nReports: ${cell.metric.reportsSubmitted || 0}\nTasks: ${cell.metric.tasksCompleted || 0}\nUsers: ${cell.metric.activeUsers || 0}`
                            : `${cell.date.toDateString()}\nNo activity`
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div
              className={styles.reportCard}
              onClick={() => navigate("/daily-report-submission")}
            >
              <div className={styles.header}>Daily Report Submissions</div>
              <div className={styles.reportBody}>
                <div className={styles.svgDonutWrap}>
                  <svg className={styles.svgDonut} viewBox="0 0 140 140">
                    <circle
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="12"
                      fill="none"
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      stroke="#10b981"
                      strokeWidth="12"
                      fill="none"
                      strokeDasharray={donutCircumference}
                      strokeDashoffset={donutOffset}
                      strokeLinecap="round"
                      transform="rotate(-90 70 70)"
                    />
                  </svg>
                  <div className={styles.svgDonutLabel}>{todayReports.percent}%</div>
                </div>

                <div className={styles.stats}>
                  <div className={styles.stat}>
                    <span className={`${styles.dot} ${styles.red}`} />
                    Expected: {todayReports.totalEligible}
                  </div>
                  <div className={styles.stat}>
                    <span className={`${styles.dot} ${styles.green}`} />
                    Submitted: {todayReports.submitted}
                  </div>
                  <div className={styles.stat}>
                    <span className={`${styles.dot} ${styles.orange}`} />
                    Missing: {todayReports.missing}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Employees Table + Mobile Cards */}
          <div className={styles.wrapper2}>
            <div className={styles.cardHeaderRow} style={{ marginBottom: 14 }}>
              <div className={styles.header}>Recent Employees</div>
              <button
                type="button"
                className={styles.inlineLink}
                onClick={() => navigate("/people/employees")}
              >
                Manage All ({employees.length})
              </button>
            </div>

            <div className={styles.desktopview}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Manager</th>
                    <th>Projects</th>
                    <th>Issues</th>
                    <th>Onboarding</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedEmployees.map((emp) => {
                    const mgr = employees.find(
                      (e) => String(e._id) === String(emp?.managerAssigned)
                    );
                    const empProjects = projects.filter((p) =>
                      p?.team?.assignedMembers?.some(
                        (member) => String(member.userId) === String(emp._id)
                      )
                    );
                    const onboarded = emp?.onboarding?.status === "Completed";

                    return (
                      <tr
                        key={emp._id}
                        className={styles.clickableRow}
                        onClick={() => navigate(`/employees/${emp._id}`)}
                      >
                        <td>
                          <div className={styles.employee}>
                            <div className={styles.avatar}>{getInitials(emp.name)}</div>
                            <div>
                              <span>{emp.name}</span>
                              <small className={styles.empEmailSmall}>
                                {getUserEmail(emp)}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td className={styles.role}>{emp.role || emp?.designation?.name || "—"}</td>
                        <td>{mgr?.name || "Unassigned"}</td>
                        <td className={styles.center}>{empProjects.length}</td>
                        <td className={styles.center}>
                          {emp?.ticketsraised?.length || 0}
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              onboarded ? styles.paid : styles.unpaid
                            }`}
                          >
                            {emp?.onboarding?.status || "Incomplete"}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={styles.viewBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/employees/${emp._id}`);
                            }}
                          >
                            <Eye size={14} /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.mobileview}>
              {paginatedEmployees.map((emp) => {
                const mgr = employees.find(
                  (e) => String(e._id) === String(emp?.managerAssigned)
                );
                const empProjects = projects.filter((p) =>
                  p?.team?.assignedMembers?.some(
                    (member) => String(member.userId) === String(emp._id)
                  )
                );
                return (
                  <div
                    key={emp._id}
                    className={styles.mobileCard}
                    onClick={() => navigate(`/employees/${emp._id}`)}
                  >
                    <div className={styles.cardTop}>
                      <div className={styles.avatar}>{getInitials(emp.name)}</div>
                      <div className={styles.cardUser}>
                        <h3>{emp.name}</h3>
                        <p>{getUserEmail(emp)}</p>
                      </div>
                    </div>
                    <div className={styles.cardDivider} />
                    <div className={styles.cardGrid}>
                      <div>
                        <span className={styles.cardLabel}>Role</span>
                        <h4>{emp.role || emp?.designation?.name || "—"}</h4>
                      </div>
                      <div>
                        <span className={styles.cardLabel}>Manager</span>
                        <h4>{mgr?.name || "Unassigned"}</h4>
                      </div>
                      <div>
                        <span className={styles.cardLabel}>Projects</span>
                        <h4>{empProjects.length}</h4>
                      </div>
                      <div>
                        <span
                          className={`${styles.mobileStatus} ${
                            emp?.onboarding?.status === "Completed"
                              ? styles.active
                              : styles.inactive
                          }`}
                        >
                          {emp?.onboarding?.status || "Incomplete"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {employees.length > perPage && (
              <div className={styles.pagination}>
                <span>
                  Showing {(safePage - 1) * perPage + 1}–
                  {Math.min(safePage * perPage, employees.length)} of{" "}
                  {employees.length}
                </span>
                <div className={styles.pagebtns1}>
                  <button
                    type="button"
                    className={styles.arrowBtn}
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .slice(
                      Math.max(0, safePage - 2),
                      Math.min(totalPages, safePage + 2)
                    )
                    .map((page) => (
                      <button
                        type="button"
                        key={page}
                        className={`${styles.pageNumber1} ${
                          safePage === page ? styles.activepage : ""
                        }`}
                        onClick={() => setCurrentPage(page)}
                      >
                        {page}
                      </button>
                    ))}
                  <button
                    type="button"
                    className={styles.arrowBtn}
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ADD EMPLOYEE MODAL */}
      {overlay && (
        <div
          className={styles.overlay}
          onClick={() => !saving && setOverlay(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal1}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddEmployee}
          >
            <div className={styles.modalTopHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <UserPlus size={20} />
                </div>
                <div className={styles.header1}>
                  <h2>Add Employee</h2>
                  <p>Create an account and send onboarding instructions</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !saving && setOverlay(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>
                  FIRST NAME <span>*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter first name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className={styles.field}>
                <label>LAST NAME</label>
                <input
                  type="text"
                  placeholder="Enter last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fullField}>
              <label>
                ROLE <span>*</span>
              </label>
              <AdminSelect
                value={role}
                onChange={setRole}
                placeholder="Select Role"
                searchable
                options={ROLE_OPTIONS}
              />
            </div>

            <div className={styles.fullField}>
              <label>
                EMAIL <span>*</span>
              </label>
              <input
                type="email"
                placeholder="employee@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className={styles.fullField}>
              <label>
                TEMPORARY PASSWORD <span>*</span>
              </label>
              <input
                type="password"
                placeholder="Set temporary login password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className={styles.rowBottom}>
              <div className={styles.field}>
                <label>DATE OF BIRTH</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label>GENDER</label>
                <AdminSelect
                  value={gender}
                  onChange={setGender}
                  placeholder="Select gender"
                  options={["Male", "Female", "Other"]}
                />
              </div>
            </div>

            <div className={styles.footer}>
              <p>
                <span>*</span> Required fields
              </p>
              <button
                type="submit"
                className={styles.addBtn}
                disabled={saving}
              >
                {saving ? "Adding Employee..." : "Add Employee"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default Admindashboard;
