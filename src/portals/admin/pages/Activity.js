import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity as ActivityIcon,
  Clock,
  FileText,
  CheckSquare,
  ShieldAlert,
  Search,
  RefreshCw,
} from "lucide-react";
import styles from "../styles/Activity.module.css";
import { useAdminResources } from "../../../context/AdminDataContext";
import { formatDateTimeShort, formatHours, getInitials } from "../../../utils/apiClient";
import { KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";

const CATEGORIES = [
  { id: "all", label: "All Events" },
  { id: "attendance", label: "Attendance" },
  { id: "report", label: "Daily Reports" },
  { id: "task", label: "Tasks" },
  { id: "flag", label: "Red Flags" },
];

const Activity = () => {
  const navigate = useNavigate();
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "attendance",
    "reports",
    "tasks",
    "redflags",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const attendance = Array.isArray(data.attendance) ? data.attendance : [];
  const reports = Array.isArray(data.reports) ? data.reports : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const redflags = Array.isArray(data.redflags) ? data.redflags : [];

  const employeeMap = useMemo(() => {
    const map = new Map();
    employees.forEach((e) => map.set(String(e._id), e));
    return map;
  }, [employees]);

  const feed = useMemo(() => {
    const items = [];

    attendance.forEach((a) => {
      const actor = employeeMap.get(String(a.user));
      items.push({
        id: `att-${a._id}`,
        category: "attendance",
        actorName: actor?.name || "Team Member",
        actorId: actor?._id,
        title: `Attendance logged (${formatHours((a.timespent || 0) / 3600)})`,
        subtitle: a.status || "Checked In",
        timestamp: a.updatedAt || a.date || a.createdAt,
        route: actor?._id ? `/employees/${actor._id}` : null,
      });
    });

    reports.forEach((r) => {
      const uid = r.user?._id || r.user || r.userId;
      const actor = employeeMap.get(String(uid));
      items.push({
        id: `rep-${r._id}`,
        category: "report",
        actorName: actor?.name || "Team Member",
        actorId: actor?._id,
        title: "Submitted daily progress report",
        subtitle: r.summary || r.workDone || "Daily report recorded",
        timestamp: r.date || r.createdAt,
        route: "/daily-report-submission",
      });
    });

    tasks.forEach((t) => {
      const assignee = employeeMap.get(String(t.assignedto?._id || t.assignedto));
      const latestHist = Array.isArray(t.history) && t.history.length
        ? t.history[t.history.length - 1]
        : null;
      items.push({
        id: `tsk-${t._id}`,
        category: "task",
        actorName: latestHist?.actionby || assignee?.name || "Admin",
        actorId: assignee?._id,
        title: latestHist?.title ? `${latestHist.title} — ${t.title}` : `Task: ${t.title}`,
        subtitle: `Status: ${t.status} · Priority: ${t.priority}`,
        timestamp: latestHist?.timeat || t.updatedAt || t.createdAt,
        route: "/tasks",
      });
    });

    redflags.forEach((rf) => {
      const actor = employeeMap.get(String(rf.userId?._id || rf.userId));
      items.push({
        id: `rf-${rf._id}`,
        category: "flag",
        actorName: actor?.name || "Team Member",
        actorId: actor?._id,
        title: rf.reason || rf.title || "Compliance Red Flag",
        subtitle: `Severity: ${rf.severity || "Medium"}`,
        timestamp: rf.date || rf.createdAt,
        route: "/redreport",
      });
    });

    return items
      .filter((i) => i.timestamp)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [attendance, reports, tasks, redflags, employeeMap]);

  const filteredFeed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return feed.filter((item) => {
      const matchesCat = category === "all" || item.category === category;
      const matchesQuery =
        !q ||
        item.actorName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [feed, category, search]);

  const badgeIcon = (cat) => {
    if (cat === "attendance") return <Clock size={16} />;
    if (cat === "report") return <FileText size={16} />;
    if (cat === "task") return <CheckSquare size={16} />;
    return <ShieldAlert size={16} />;
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div>
            <h1>Activity &amp; Workforce Pulse</h1>
            <p>
              Real-time chronological stream of attendance, reports, task transitions, and flags
            </p>
          </div>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={refresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            {isRefreshing ? "Syncing..." : "Refresh Stream"}
          </button>
        </div>

        {isLoading ? (
          <div className={styles.stack}>
            <KpiRowSkeleton count={4} />
            <TableSkeleton rows={6} cols={4} />
          </div>
        ) : (
          <>
            <div className={styles.kpiGrid}>
              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Attendance Events</span>
                  <Clock size={18} color="#38BDF8" />
                </div>
                <h2>{attendance.length}</h2>
              </div>
              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Reports Logged</span>
                  <FileText size={18} color="#10B981" />
                </div>
                <h2>{reports.length}</h2>
              </div>
              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Task Actions</span>
                  <CheckSquare size={18} color="#6D78FF" />
                </div>
                <h2>{tasks.length}</h2>
              </div>
              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Red Flag Alerts</span>
                  <ShieldAlert size={18} color="#F87171" />
                </div>
                <h2>{redflags.length}</h2>
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.toolbar}>
                <div className={styles.searchBox}>
                  <Search size={17} />
                  <input
                    type="text"
                    placeholder="Filter by employee, task title, or activity..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className={styles.pills}>
                  {CATEGORIES.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className={`${styles.pillBtn} ${
                        category === c.id ? styles.pillActive : ""
                      }`}
                      onClick={() => setCategory(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFeed.length === 0 ? (
                <div className={styles.empty}>
                  <ActivityIcon size={32} />
                  <p>No activity records match your filter.</p>
                </div>
              ) : (
                <div className={styles.feedList}>
                  {filteredFeed.slice(0, 60).map((item) => (
                    <div
                      key={item.id}
                      className={styles.feedRow}
                      onClick={() => item.route && navigate(item.route)}
                    >
                      <div className={styles.feedLeft}>
                        <div className={`${styles.catIcon} ${styles[item.category] || ""}`}>
                          {badgeIcon(item.category)}
                        </div>
                        <div className={styles.avatar}>{getInitials(item.actorName)}</div>
                        <div className={styles.feedText}>
                          <h4>
                            <strong>{item.actorName}</strong> · {item.title}
                          </h4>
                          <p>{item.subtitle}</p>
                        </div>
                      </div>
                      <span className={styles.timestamp}>
                        {formatDateTimeShort(item.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Activity;
