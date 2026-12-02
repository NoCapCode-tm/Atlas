import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "../styles/EmployeeDashboard.module.css";
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Square,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useNavigate } from "react-router-dom";
import DailyReportModal from "../components/DailyReportModal";
import Createtask from "../components/CreateTask";
import useWindowWidth from "../../../hooks/useWindowWidth";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  formatDateShort,
  formatDateTimeShort,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import {
  ChartCardSkeleton,
  KpiRowSkeleton,
  SkeletonBlock,
  TableSkeleton,
} from "../../../components/ui/AdminSkeleton";

const getLocalDateKey = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const formatTimer = (secs) => {
  const s = Math.max(0, Number(secs) || 0);
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const rem = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${rem}`;
};

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const width = useWindowWidth();
  const isMobile = width < 768;

  const [timerStatus, setTimerStatus] = useState("PUNCH_OUT");
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState("tasks");
  const [busyTaskId, setBusyTaskId] = useState(null);

  const { upsertResourceItem, fetchResource } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "projects",
    "attendance",
    "reports",
    "announcements",
    "employees",
  ]);

  const user = data.user || null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allProjects = Array.isArray(data.projects) ? data.projects : [];
  const allAttendance = Array.isArray(data.attendance) ? data.attendance : [];
  const allReports = Array.isArray(data.reports) ? data.reports : [];
  const allAnnouncements = Array.isArray(data.announcements) ? data.announcements : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];

  // Synchronized attendance timer without page reload
  useEffect(() => {
    const syncTimer = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const status = localStorage.getItem("prism_timer_status");
      const start = localStorage.getItem("prism_timer_start");

      if (status === "PUNCH_IN" && start) {
        setTimerStatus("PUNCH_IN");
        setSeconds(Math.max(0, Math.floor((Date.now() - Number(start)) / 1000)));
        timerRef.current = setInterval(() => {
          setSeconds(Math.max(0, Math.floor((Date.now() - Number(start)) / 1000)));
        }, 1000);
      } else if (status === "BREAK") {
        setTimerStatus("BREAK");
        setSeconds(0);
      } else {
        setTimerStatus("PUNCH_OUT");
        setSeconds(0);
      }
    };

    syncTimer();
    window.addEventListener("atlas:timer-sync", syncTimer);
    window.addEventListener("storage", syncTimer);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      window.removeEventListener("atlas:timer-sync", syncTimer);
      window.removeEventListener("storage", syncTimer);
    };
  }, []);

  const punchIn = async () => {
    if (timerStatus === "PUNCH_IN" || !user?._id) return;
    try {
      await apiClient.post("employee/start-attendance", { userId: user._id });
      const startTime = Date.now();
      localStorage.setItem("prism_timer_status", "PUNCH_IN");
      localStorage.setItem("prism_timer_start", String(startTime));
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("Punched in — timer active");
    } catch (err) {
      notifyError(err, "Could not start shift timer");
    }
  };

  const takeBreak = async () => {
    if (timerStatus !== "PUNCH_IN" || !user?._id) return;
    try {
      const start = Number(localStorage.getItem("prism_timer_start"));
      const workedSeconds = start
        ? Math.max(0, Math.floor((Date.now() - start) / 1000))
        : 0;
      await apiClient.post("employee/save-time", {
        userId: user._id,
        seconds: workedSeconds,
      });
      localStorage.setItem("prism_timer_status", "BREAK");
      localStorage.removeItem("prism_timer_start");
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("On break — work time saved");
    } catch (err) {
      notifyError(err, "Failed to switch to break");
    }
  };

  const punchOut = async () => {
    if (!user?._id || timerStatus === "PUNCH_OUT") return;
    try {
      const start = localStorage.getItem("prism_timer_start");
      const status = localStorage.getItem("prism_timer_status");
      const workedSeconds =
        status === "PUNCH_IN" && start
          ? Math.max(0, Math.floor((Date.now() - Number(start)) / 1000))
          : 0;
      await apiClient.post("employee/punchout", {
        userId: user._id,
        seconds: workedSeconds,
      });
      localStorage.removeItem("prism_timer_status");
      localStorage.removeItem("prism_timer_start");
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("Punched out safely");
    } catch (err) {
      notifyError(err, "Punch out failed");
    }
  };

  const myTasks = useMemo(
    () => allTasks.filter((t) => String(t.assignedto) === String(user?._id)),
    [allTasks, user?._id]
  );

  const myProjects = useMemo(
    () =>
      allProjects.filter((p) =>
        p?.team?.assignedMembers?.some(
          (m) => String(m?.userId ?? m) === String(user?._id)
        )
      ),
    [allProjects, user?._id]
  );

  const attendance = useMemo(
    () => allAttendance.filter((a) => String(a.user) === String(user?._id)),
    [allAttendance, user?._id]
  );

  const reports = useMemo(
    () =>
      allReports
        .filter((r) => String(r.user?._id || r.user) === String(user?._id))
        .sort(
          (a, b) =>
            new Date(b.createdAt || b.date).getTime() -
            new Date(a.createdAt || a.date).getTime()
        ),
    [allReports, user?._id]
  );

  const announcements = useMemo(() => {
    if (!user?._id) return [];
    return allAnnouncements.filter((a) => {
      const targetedAll = a?.audience?.name === "All Employees";
      const includedUser =
        Array.isArray(a?.audience?.includeUsers) &&
        a.audience.includeUsers.some((uid) => String(uid) === String(user._id));
      return targetedAll || includedUser;
    });
  }, [allAnnouncements, user?._id]);

  const completedTasks = useMemo(
    () => myTasks.filter((t) => t.status === "Completed"),
    [myTasks]
  );
  const inProgressTasks = useMemo(
    () => myTasks.filter((t) => t.status === "In Progress"),
    [myTasks]
  );
  const pendingReviewTasks = useMemo(
    () =>
      myTasks.filter(
        (t) => t.status === "In Review" || t.status === "To Do" || t.status === "Pending"
      ),
    [myTasks]
  );

  const todayKey = getLocalDateKey(new Date());

  const todayTasks = useMemo(() => {
    const dueOrCreatedToday = myTasks.filter(
      (t) =>
        (t.dueAt && getLocalDateKey(t.dueAt) === todayKey) ||
        (t.createdAt && getLocalDateKey(t.createdAt) === todayKey)
    );
    if (dueOrCreatedToday.length > 0) return dueOrCreatedToday;
    return myTasks.filter((t) => t.status !== "Completed").slice(0, 5);
  }, [myTasks, todayKey]);

  const todayReportSubmitted = useMemo(
    () => reports.some((r) => getLocalDateKey(r.createdAt || r.date) === todayKey),
    [reports, todayKey]
  );

  const lastReportText = useMemo(() => {
    if (!reports.length) return "No reports submitted yet";
    const latest = reports[0];
    return `Last sent: ${formatDateTimeShort(latest.createdAt || latest.date)}`;
  }, [reports]);

  const realNotifications = useMemo(() => {
    const notifs = [];
    const now = Date.now();
    myTasks.forEach((t) => {
      if (t.status === "Completed" || !t.dueAt) return;
      const dueMs = new Date(t.dueAt).getTime();
      const diffHrs = (dueMs - now) / 3600000;
      if (dueMs < now) {
        notifs.push({
          title: "Task Overdue",
          sub: t.title,
          time: formatDateShort(t.dueAt),
          type: "overdue",
        });
      } else if (diffHrs <= 24) {
        notifs.push({
          title: "Due Within 24h",
          sub: t.title,
          time: "Due soon",
          type: "soon",
        });
      }
    });

    const recentActs = Array.isArray(user?.recentActivity) ? user.recentActivity : [];
    [...recentActs]
      .reverse()
      .slice(0, 3)
      .forEach((r) => {
        const tc = myTasks.find((t) => String(t._id) === String(r?.refs));
        notifs.push({
          title: r?.name || "Workspace Activity",
          sub: tc?.title || "Recorded action",
          time: r?.time ? formatDateTimeShort(r.time) : "Recent",
          type: "activity",
        });
      });

    return notifs.slice(0, 5);
  }, [myTasks, user?.recentActivity]);

  const productivityData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        key: getLocalDateKey(d),
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        value: 0,
      });
    }
    completedTasks.forEach((task) => {
      const k = getLocalDateKey(task.completedAt);
      const bucket = days.find((d) => d.key === k);
      if (bucket) bucket.value += 1;
    });
    return days;
  }, [completedTasks]);

  const heatmapData = useMemo(() => {
    if (!user?._id) return [];
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();

    return Array.from({ length: totalDays }, (_, i) => {
      const d = new Date(year, month, i + 1);
      const dateKey = getLocalDateKey(d);
      if (dateKey > todayKey) {
        return { dateKey, level: null, day: i + 1 };
      }

      const hasAttendance = attendance.some(
        (a) => a.date && getLocalDateKey(a.date) === dateKey
      );
      const hasReport = reports.some(
        (r) => (r.createdAt || r.date) && getLocalDateKey(r.createdAt || r.date) === dateKey
      );

      if (!hasAttendance && !hasReport) {
        return { dateKey, level: 0, day: i + 1 };
      }

      const dailyTasks = myTasks.filter(
        (t) => t.dueAt && getLocalDateKey(t.dueAt) === dateKey
      );
      const completedDayCount = dailyTasks.filter((t) => t.status === "Completed").length;

      if (hasAttendance && hasReport && (dailyTasks.length === 0 || completedDayCount === dailyTasks.length)) {
        return { dateKey, level: 2, day: i + 1 };
      }
      return { dateKey, level: 1, day: i + 1 };
    });
  }, [user?._id, todayKey, attendance, reports, myTasks]);

  const handleToggleTaskComplete = async (taskItem) => {
    if (taskItem.status === "Completed" || busyTaskId === taskItem._id) return;
    try {
      setBusyTaskId(taskItem._id);
      await apiClient.post("employee/completedtask", { taskid: taskItem._id });
      upsertResourceItem("tasks", {
        ...taskItem,
        status: "Completed",
        completedAt: new Date().toISOString(),
      });
      notifySuccess(`"${taskItem.title}" marked complete`);
    } catch (err) {
      notifyError(err, "Failed to update task status");
    } finally {
      setBusyTaskId(null);
    }
  };

  const openReportModalWithTasks = () => {
    setReportModalOpen(true);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const recentFeed = useMemo(() => {
    const acts = Array.isArray(user?.recentActivity) ? user.recentActivity : [];
    return [...acts].reverse().slice(0, 6);
  }, [user?.recentActivity]);

  const avatar = getUserAvatar(user);
  const modalTodayTasks = todayTasks.map((t) => ({
    id: t._id,
    text: t.title || t.name,
    done: t.status === "Completed",
    status: t.status,
  }));
  const incompleteTasks = myTasks.filter((t) => t.status !== "Completed");

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* TOP HEADER */}
        <div className={styles.topHeader}>
          <div className={styles.leftHeader}>
            <div className={styles.avatarWrap}>
              {avatar ? (
                <img
                  src={buildFileUrl(avatar)}
                  alt={user?.name || "Profile"}
                  className={styles.avatarImg}
                />
              ) : (
                <div className={styles.avatarFallback}>{getInitials(user?.name)}</div>
              )}
            </div>

            <div className={styles.userText}>
              <div className={styles.greetingRow}>
                <h2>
                  {getGreeting()}, {user?.name?.split(" ")[0] || "Team"}!
                </h2>
                <div
                  className={`${styles.statusBadge} ${
                    timerStatus === "PUNCH_IN"
                      ? styles.badgeOnline
                      : timerStatus === "BREAK"
                      ? styles.badgeBreak
                      : styles.badgeOffline
                  }`}
                >
                  <span className={styles.statusDot} />
                  {timerStatus === "PUNCH_IN"
                    ? `Online · ${formatTimer(seconds)}`
                    : timerStatus === "BREAK"
                    ? "On Break"
                    : "Offline"}
                </div>
              </div>
              <p className={styles.userSubMeta}>
                {user?.role || "Member"} · {user?.designation?.name || "Employee"} ·{" "}
                {myProjects.length} Active Project{myProjects.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.quickShiftBar}>
              {timerStatus !== "PUNCH_IN" ? (
                <button type="button" className={styles.shiftStartBtn} onClick={punchIn}>
                  <Play size={14} fill="currentColor" /> Punch In
                </button>
              ) : (
                <>
                  <button type="button" className={styles.shiftBreakBtn} onClick={takeBreak}>
                    <Pause size={14} fill="currentColor" /> Break
                  </button>
                  <button type="button" className={styles.shiftOutBtn} onClick={punchOut}>
                    <Square size={14} fill="currentColor" /> Punch Out
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              className={styles.refreshBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              <span className={styles.hideOnTiny}>
                {isRefreshing ? "Syncing..." : "Sync"}
              </span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <div className={styles.dashboardMain}>
              <div className={styles.mainLeft}>
                <TableSkeleton rows={4} cols={3} />
                <div className={styles.bottomRow}>
                  <ChartCardSkeleton height={210} />
                  <ChartCardSkeleton height={210} />
                </div>
              </div>
              <div className={styles.mainRight}>
                <SkeletonBlock height="185px" radius="16px" />
                <SkeletonBlock height="220px" radius="16px" />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* KPI STRIP */}
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard} onClick={() => navigate("/employees/tasks")}>
                <span>Total Assigned</span>
                <strong>{myTasks.length}</strong>
                <small>Click to open board</small>
              </div>
              <div className={styles.kpiCard} onClick={() => navigate("/employees/tasks")}>
                <span>In Progress</span>
                <strong style={{ color: "#fbbf24" }}>{inProgressTasks.length}</strong>
                <small>Active deliverables</small>
              </div>
              <div className={styles.kpiCard} onClick={() => navigate("/employees/tasks")}>
                <span>To Do / Review</span>
                <strong style={{ color: "#818cf8" }}>{pendingReviewTasks.length}</strong>
                <small>Upcoming queue</small>
              </div>
              <div className={styles.kpiCard} onClick={() => navigate("/employees/tasks")}>
                <span>Completed</span>
                <strong style={{ color: "#34d399" }}>{completedTasks.length}</strong>
                <small>Finished tasks</small>
              </div>
            </div>

            {/* MOBILE REPORT & TABS */}
            {isMobile && (
              <div className={styles.mobileQuickStrip}>
                <button
                  type="button"
                  className={styles.mobileStandupBtn}
                  onClick={openReportModalWithTasks}
                >
                  <Send size={15} />{" "}
                  {todayReportSubmitted ? "Report Submitted Today ✓" : "Submit Daily Standup"}
                </button>
                <div className={styles.mobileTabBar}>
                  <button
                    type="button"
                    className={mobileTab === "tasks" ? styles.mobileTabActive : ""}
                    onClick={() => setMobileTab("tasks")}
                  >
                    <Calendar size={14} /> Today&apos;s Tasks
                  </button>
                  <button
                    type="button"
                    className={mobileTab === "activity" ? styles.mobileTabActive : ""}
                    onClick={() => setMobileTab("activity")}
                  >
                    <Clock size={14} /> Activity
                  </button>
                </div>
              </div>
            )}

            {/* MAIN GRID */}
            <div className={styles.dashboardMain}>
              <div className={styles.mainLeft}>
                {(!isMobile || mobileTab === "tasks") && (
                  <div className={styles.panelCard}>
                    <div className={styles.cardHeader}>
                      <div className={styles.cardTitleWrap}>
                        <Calendar size={18} color="#818cf8" />
                        <h3>Today&apos;s Focus Tasks</h3>
                      </div>
                      <div className={styles.cardHeaderBtns}>
                        <button
                          type="button"
                          className={styles.linkBtn}
                          onClick={() => navigate("/employees/tasks")}
                        >
                          View Board <ArrowRight size={13} />
                        </button>
                        <button
                          type="button"
                          className={styles.primaryMiniBtn}
                          onClick={() => setCreateTaskOpen(true)}
                        >
                          <Plus size={14} /> Add Task
                        </button>
                      </div>
                    </div>

                    {todayTasks.length === 0 ? (
                      <div className={styles.emptyBlock}>
                        No active tasks queued. Add a personal task or check your Kanban board.
                      </div>
                    ) : (
                      <div className={styles.taskList}>
                        {todayTasks.map((t) => {
                          const proj = allProjects.find(
                            (p) => String(p._id) === String(t.projectId)
                          );
                          const isDone = t.status === "Completed";
                          return (
                            <div key={t._id} className={styles.taskRow}>
                              <input
                                type="checkbox"
                                checked={isDone}
                                disabled={isDone || busyTaskId === t._id}
                                onChange={() => handleToggleTaskComplete(t)}
                              />
                              <div
                                className={styles.taskInfo}
                                onClick={() => navigate("/employees/tasks")}
                              >
                                <p className={isDone ? styles.doneTitle : ""}>{t.title}</p>
                                <span>
                                  {proj?.projectname || "Standalone"} · Due{" "}
                                  {formatDateShort(t.dueAt)}
                                </span>
                              </div>
                              <span
                                className={`${styles.priorityTag} ${
                                  styles[(t.priority || "medium").toLowerCase()] || ""
                                }`}
                              >
                                {t.priority || "Medium"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {(!isMobile || mobileTab === "activity") && (
                  <div className={styles.panelCard}>
                    <div className={styles.cardHeader}>
                      <div className={styles.cardTitleWrap}>
                        <Clock size={18} color="#818cf8" />
                        <h3>Recent Activity</h3>
                      </div>
                      <button
                        type="button"
                        className={styles.linkBtn}
                        onClick={() => navigate("/employee/projects")}
                      >
                        <FolderKanban size={13} /> Projects
                      </button>
                    </div>

                    {recentFeed.length === 0 ? (
                      <div className={styles.emptyBlock}>No recent workspace activity recorded yet.</div>
                    ) : (
                      <ul className={styles.activityList}>
                        {recentFeed.map((act, idx) => {
                          const refTask = allTasks.find(
                            (t) => String(t._id) === String(act?.refs)
                          );
                          return (
                            <li key={idx}>
                              <span className={styles.activityDot} />
                              <span className={styles.activityText}>
                                <strong>{act?.name}</strong>
                                {refTask ? ` · ${refTask.title}` : ""}
                              </span>
                              <span className={styles.activityTime}>
                                {act?.time ? formatDateTimeShort(act.time) : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {/* CHARTS */}
                <div className={styles.bottomRow}>
                  <div className={styles.panelCard}>
                    <div className={styles.cardHeader}>
                      <h3>Productivity Trend (7 Days)</h3>
                    </div>
                    <div className={styles.chartBox}>
                      <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={productivityData}>
                          <defs>
                            <linearGradient id="empProdGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#818cf8" stopOpacity={0.45} />
                              <stop offset="95%" stopColor="#818cf8" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(148,163,184,0.12)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="day"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 12 }}
                          />
                          <YAxis
                            allowDecimals={false}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#64748b", fontSize: 11 }}
                            width={26}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "#0f1320",
                              border: "1px solid rgba(129,140,248,0.35)",
                              borderRadius: 10,
                              color: "#f8fafc",
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="value"
                            name="Tasks Completed"
                            stroke="#818cf8"
                            strokeWidth={2.5}
                            fill="url(#empProdGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className={styles.panelCard}>
                    <div className={styles.cardHeader}>
                      <h3>Monthly Check-in Pulse</h3>
                      <span className={styles.monthTag}>
                        {new Date().toLocaleDateString("en-US", {
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    <ActivityHeatmap heatmapData={heatmapData} reports={reports} />
                    <div className={styles.legend}>
                      <div>
                        <span className={styles.rest} /> Rest
                      </div>
                      <div>
                        <span className={styles.good} /> Partial
                      </div>
                      <div>
                        <span className={styles.great} /> Great
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT SIDEBAR CARDS */}
              <div className={styles.mainRight}>
                <div className={styles.reportCard}>
                  <div className={styles.reportTopIcon}>
                    <Send size={20} />
                  </div>
                  <h3>Daily Standup Report</h3>
                  <p>
                    Log your completed deliverables and daily summary before end of shift.
                  </p>
                  <button
                    type="button"
                    className={styles.reportSubmitBtn}
                    onClick={openReportModalWithTasks}
                  >
                    {todayReportSubmitted ? (
                      <>
                        <CheckCircle2 size={15} /> View / Add Follow-up
                      </>
                    ) : (
                      <>
                        <Send size={15} /> Submit Report
                      </>
                    )}
                  </button>
                  <span className={styles.reportMeta}>
                    <CheckSquare size={12} /> {lastReportText}
                  </span>
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.cardHeader}>
                    <div className={styles.cardTitleWrap}>
                      <Bell size={17} color="#818cf8" />
                      <h3>Notifications</h3>
                    </div>
                  </div>
                  {realNotifications.length === 0 ? (
                    <div className={styles.emptyBlock}>All caught up — zero alerts.</div>
                  ) : (
                    <div className={styles.notifList}>
                      {realNotifications.map((n, i) => (
                        <div
                          key={i}
                          className={styles.notifRow}
                          onClick={() => navigate("/employees/tasks")}
                        >
                          <span
                            className={`${styles.notifDot} ${styles[n.type] || ""}`}
                          />
                          <div className={styles.notifBody}>
                            <p>{n.title}</p>
                            <span>{n.sub}</span>
                          </div>
                          <small>{n.time}</small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.cardHeader}>
                    <div className={styles.cardTitleWrap}>
                      <Megaphone size={17} color="#818cf8" />
                      <h3>Announcements</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.linkBtn}
                      onClick={() => navigate("/employee/announcement")}
                    >
                      All ({announcements.length})
                    </button>
                  </div>

                  {announcements.length === 0 ? (
                    <div className={styles.emptyBlock}>No broadcasts right now.</div>
                  ) : (
                    <div className={styles.announceList}>
                      {announcements.slice(0, 3).map((a) => {
                        const sender = employees.find(
                          (e) => e.name === a?.scheduledby
                        );
                        const senderAvatar = getUserAvatar(sender);
                        return (
                          <div
                            key={a._id}
                            className={styles.announceItem}
                            onClick={() => navigate("/employee/announcement")}
                          >
                            <div className={styles.announceAvatar}>
                              {senderAvatar ? (
                                <img
                                  src={buildFileUrl(senderAvatar)}
                                  alt={a?.scheduledby || "Sender"}
                                />
                              ) : (
                                <span>{getInitials(a?.scheduledby || "HR")}</span>
                              )}
                            </div>
                            <div className={styles.announceText}>
                              <strong>{a?.title || a?.scheduledby}</strong>
                              <p>{a?.details}</p>
                              <small>
                                {a?.scheduledby || "Workspace"} ·{" "}
                                {formatDateShort(a?.createdon || a?.createdAt)}
                              </small>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <DailyReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        user={user}
        tasks={modalTodayTasks}
        allTasks={incompleteTasks}
      />

      {createTaskOpen && (
        <Createtask
          modal={createTaskOpen}
          setModal={setCreateTaskOpen}
          user={user}
          projects={allProjects}
          onCreated={() => {}}
        />
      )}
    </div>
  );
}

function ActivityHeatmap({ heatmapData, reports }) {
  const [hovered, setHovered] = useState(null);

  const reportByDate = useMemo(() => {
    const map = {};
    reports.forEach((r) => {
      const k = getLocalDateKey(r.createdAt || r.date);
      if (k) map[k] = r;
    });
    return map;
  }, [reports]);

  return (
    <div className={styles.heatmapWrapper}>
      <div className={styles.heatmapGrid}>
        {heatmapData.map((item, idx) => {
          const rep = reportByDate[item.dateKey];
          const cls =
            item.level === null
              ? styles.future
              : item.level === 0
              ? styles.rest
              : item.level === 1
              ? styles.good
              : styles.great;
          return (
            <span
              key={idx}
              className={`${styles.heatCell} ${cls}`}
              title={`${item.dateKey}${rep ? `: ${rep.summary}` : ""}`}
              onMouseEnter={() =>
                setHovered({
                  dateKey: item.dateKey,
                  summary: rep?.summary || "No report submitted on this day",
                })
              }
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
      </div>

      {hovered && (
        <div className={styles.heatmapCaption}>
          <strong>{formatDateShort(hovered.dateKey)}</strong> — {hovered.summary}
        </div>
      )}
    </div>
  );
}
