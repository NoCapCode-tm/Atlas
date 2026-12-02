import React, { useEffect, useMemo, useState } from "react";
import styles from "../CSS/DailyReports.module.css";
import dayjs from "dayjs";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  RefreshCw,
  Send,
} from "lucide-react";
import DailyReportModal from "./DailyReportModal";
import { KpiRowSkeleton, TableSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminResources } from "../../Adminside/context/AdminDataContext";
import { formatDateShort } from "../../Adminside/utils/apiClient";

export default function DailyReports() {
  const [modalOpen, setModalOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState("00:00:00");
  const [progress, setProgress] = useState(0);

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "reports",
  ]);

  const user = data.user || null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allReports = Array.isArray(data.reports) ? data.reports : [];

  const myTasks = useMemo(
    () => allTasks.filter((t) => String(t.assignedto) === String(user?._id)),
    [allTasks, user?._id]
  );

  const todaysTasks = useMemo(() => {
    const today = dayjs().startOf("day");
    return myTasks.filter((t) => t.dueAt && dayjs(t.dueAt).isSame(today, "day"));
  }, [myTasks]);

  const userReports = useMemo(
    () =>
      allReports.filter((r) => String(r.user?._id || r.user) === String(user?._id)),
    [allReports, user?._id]
  );

  const last7DaysFeed = useMemo(() => {
    const days = [...Array(7)].map((_, i) => dayjs().subtract(i, "day").startOf("day"));
    return days.map((day) => {
      const found = userReports.find((r) =>
        dayjs(r.date || r.createdAt).isSame(day, "day")
      );
      if (!found) {
        return {
          key: day.format("YYYY-MM-DD"),
          date: day,
          status: day.isSame(dayjs(), "day") ? "pending" : "missed",
        };
      }
      return {
        ...found,
        key: found._id || day.format("YYYY-MM-DD"),
        date: day,
        status: "submitted",
      };
    });
  }, [userReports]);

  const stats = useMemo(() => {
    const submittedWeek = last7DaysFeed.filter((r) => r.status === "submitted").length;
    const missedWeek = last7DaysFeed.filter((r) => r.status === "missed").length;
    const todayDone = last7DaysFeed[0]?.status === "submitted";
    return {
      totalAllTime: userReports.length,
      submittedWeek,
      missedWeek,
      todayDone,
    };
  }, [last7DaysFeed, userReports.length]);

  // Countdown until end of day (23:59:59)
  useEffect(() => {
    const updateClock = () => {
      const now = dayjs();
      const endOfDay = dayjs().endOf("day");
      const diff = Math.max(0, endOfDay.diff(now));
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setTimeLeft(
        `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(
          secs
        ).padStart(2, "0")}`
      );
      const dayTotal = 24 * 60 * 60 * 1000;
      setProgress(Math.min(100, Math.max(0, ((dayTotal - diff) / dayTotal) * 100)));
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDayLabel = (day) => {
    if (dayjs(day).isSame(dayjs(), "day")) return "Today";
    if (dayjs(day).isSame(dayjs().subtract(1, "day"), "day")) return "Yesterday";
    return dayjs(day).format("ddd, MMM DD");
  };

  const modalChecklist = todaysTasks.map((t) => ({
    id: t._id,
    text: t.title || t.name,
    done: t.status === "Completed",
    status: t.status,
  }));

  const incompleteTasks = myTasks.filter((t) => t.status !== "Completed");

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <div className={styles.header}>
          <div>
            <h1>Daily Reports</h1>
            <p className={styles.subtitle}>
              Log your end-of-day standups, accomplishments, and rolling 7-day compliance
            </p>
          </div>

          <div className={styles.headerRight}>
            <div className={styles.dateBox}>
              <span>{dayjs().format("dddd")}</span>
              <small>{dayjs().format("DD MMM YYYY")}</small>
            </div>
            <button
              type="button"
              className={styles.refreshBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              <span className={styles.hideMobile}>
                {isRefreshing ? "Syncing..." : "Refresh"}
              </span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <TableSkeleton rows={5} cols={3} />
          </div>
        ) : (
          <>
            {/* KPI STRIP */}
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Today&apos;s Status</span>
                <strong style={{ color: stats.todayDone ? "#34d399" : "#fbbf24" }}>
                  {stats.todayDone ? "Submitted" : "Pending"}
                </strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Submitted (7 Days)</span>
                <strong style={{ color: "#818cf8" }}>{stats.submittedWeek} / 7</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Missed (7 Days)</span>
                <strong style={{ color: stats.missedWeek ? "#f87171" : "#34d399" }}>
                  {stats.missedWeek}
                </strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Lifetime Standups</span>
                <strong>{stats.totalAllTime}</strong>
              </div>
            </div>

            {/* TOP FEATURE CARDS */}
            <div className={styles.topGrid}>
              <div className={styles.deadlineCard}>
                <div className={styles.deadlineLeft}>
                  <div className={styles.iconCircle}>
                    <Clock size={22} />
                  </div>
                  <div>
                    <h4>Daily Cutoff Window</h4>
                    <p>Submissions close tonight at 11:59 PM IST</p>
                  </div>
                </div>

                <div className={styles.timerPanel}>
                  <div className={styles.timeDigits}>
                    <span>{timeLeft.slice(0, 5)}</span>
                    <small>{timeLeft.slice(5)} remaining</small>
                  </div>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${Math.max(4, 100 - progress)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.submitCard}>
                <div>
                  <h4>
                    {stats.todayDone ? "Today's Report Complete" : "Ready to Submit?"}
                  </h4>
                  <p>
                    {stats.todayDone
                      ? "Your standup entry for today has been recorded in Atlas."
                      : "Attach completed tasks or notes along with your daily work summary."}
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setModalOpen(true)}
                  disabled={stats.todayDone}
                >
                  {stats.todayDone ? (
                    <>
                      <CheckCircle2 size={16} /> Submitted Today
                    </>
                  ) : (
                    <>
                      <Plus size={16} /> Submit Daily Report
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 7-DAY HISTORY */}
            <div className={styles.pastReports}>
              <div className={styles.pastHeader}>
                <div className={styles.pastTitle}>
                  <FileText size={18} color="#818cf8" />
                  <h3>Standup Log</h3>
                </div>
                <span>Rolling Last 7 Days</span>
              </div>

              <div className={styles.historyList}>
                {last7DaysFeed.map((rep) => {
                  const taskCount = rep.relatedtasks?.length || 0;
                  const extraCount = rep.subtasks?.length || 0;

                  return (
                    <div key={rep.key} className={styles.reportItem}>
                      <div
                        className={`${styles.statusIcon} ${
                          rep.status === "submitted"
                            ? styles.iconSuccess
                            : rep.status === "pending"
                            ? styles.iconPending
                            : styles.iconMissed
                        }`}
                      >
                        {rep.status === "submitted" ? (
                          <CheckCircle2 size={17} />
                        ) : rep.status === "pending" ? (
                          <Clock size={17} />
                        ) : (
                          <AlertCircle size={17} />
                        )}
                      </div>

                      <div className={styles.reportInfo}>
                        <div className={styles.reportTopLine}>
                          <h4>{formatDayLabel(rep.date)}</h4>
                          <span
                            className={`${styles.badge} ${
                              rep.status === "submitted"
                                ? styles.badgeSuccess
                                : rep.status === "pending"
                                ? styles.badgePending
                                : styles.badgeMissed
                            }`}
                          >
                            {rep.status === "submitted"
                              ? "Submitted"
                              : rep.status === "pending"
                              ? "Due Today"
                              : "Missed"}
                          </span>
                        </div>

                        {rep.status === "submitted" ? (
                          <>
                            <p className={styles.summaryText}>{rep.summary}</p>
                            <div className={styles.metaPills}>
                              <span>{taskCount} Linked Task(s)</span>
                              {extraCount > 0 && <span>+{extraCount} Ad-hoc Note(s)</span>}
                              {rep.createdAt && (
                                <span>Logged on {formatDateShort(rep.createdAt)}</span>
                              )}
                            </div>
                          </>
                        ) : rep.status === "pending" ? (
                          <p className={styles.summaryMuted}>
                            Awaiting today&apos;s standup entry.
                          </p>
                        ) : (
                          <p className={styles.summaryMuted}>No standup submitted for this day.</p>
                        )}
                      </div>

                      {rep.status === "pending" && (
                        <button
                          type="button"
                          className={styles.quickActionBtn}
                          onClick={() => setModalOpen(true)}
                        >
                          <Send size={14} /> Submit
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <DailyReportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        user={user}
        tasks={modalChecklist}
        allTasks={incompleteTasks}
      />
    </div>
  );
}
