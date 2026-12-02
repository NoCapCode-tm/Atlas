import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../styles/ProductivityReport.module.css";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import { RefreshCw, Search } from "lucide-react";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { ChartCardSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import { useAdminResources } from "../../../context/AdminDataContext";
import { getUserEmail, safePercent } from "../../../utils/apiClient";

const toISTDateKey = (date) =>
  new Date(date).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

const getISTWeekday = (date) =>
  new Date(date).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "Asia/Kolkata",
  });

export default function ProductivityReport() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const employeesPerPage = 8;

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "metrics",
    "attendance",
    "employees",
    "tasks",
    "scores",
  ]);

  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const attendance = Array.isArray(data.attendance) ? data.attendance : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const scores = Array.isArray(data.scores) ? data.scores : [];

  const last6Days = useMemo(() => {
    const days = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        key: toISTDateKey(d),
        label: getISTWeekday(d),
      });
    }
    return days;
  }, []);

  const barChartData = useMemo(
    () =>
      last6Days.map((d) => {
        const m = metrics.find(
          (x) => x?.date && toISTDateKey(x.date) === d.key
        );
        return {
          day: d.label,
          tasks: m?.tasksCompleted || 0,
        };
      }),
    [last6Days, metrics]
  );

  const lineChartData = useMemo(() => {
    const attendanceByDate = attendance.reduce((acc, a) => {
      if (!a?.date) return acc;
      const key = toISTDateKey(a.date);
      acc[key] = (acc[key] || 0) + (Number(a.timespent) || 0);
      return acc;
    }, {});

    return last6Days.map((d) => ({
      day: d.label,
      hours: Number(((attendanceByDate[d.key] || 0) / 3600).toFixed(1)),
    }));
  }, [last6Days, attendance]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const email = getUserEmail(e).toLowerCase();
      return (
        !q ||
        e.name?.toLowerCase().includes(q) ||
        email.includes(q) ||
        e.role?.toLowerCase().includes(q)
      );
    });
  }, [employees, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / employeesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentEmployees = filteredEmployees.slice(
    (safePage - 1) * employeesPerPage,
    safePage * employeesPerPage
  );

  const minutesBetween = (start, end) => {
    if (!start || !end) return 0;
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
    return Math.round((e - s) / 60000);
  };

  const tableRows = useMemo(
    () =>
      currentEmployees.map((emp) => {
        const empTasks = tasks.filter(
          (t) => String(t.assignedto) === String(emp._id)
        );
        const completed = empTasks.filter(
          (t) => String(t.status || "").toLowerCase() === "completed"
        );
        const totalMin = completed.reduce(
          (sum, t) => sum + minutesBetween(t.createdAt, t.completedAt),
          0
        );
        const avgMin = completed.length ? Math.round(totalMin / completed.length) : 0;
        const avgTime =
          avgMin >= 60 ? `${Math.floor(avgMin / 60)}h ${avgMin % 60}m` : `${avgMin}m`;

        const latestScore = scores.find(
          (s) => String(s.userId?._id || s.userId) === String(emp._id)
        );
        const pct =
          latestScore?.totalScore != null
            ? Math.round(latestScore.totalScore)
            : safePercent(completed.length, empTasks.length);

        return {
          _id: emp._id,
          name: emp.name,
          email: getUserEmail(emp),
          role: emp.role || emp?.designation?.name || "Employee",
          assignedCount: empTasks.length,
          completedCount: completed.length,
          avgTime: completed.length ? avgTime : "—",
          score: `${pct}%`,
        };
      }),
    [currentEmployees, tasks, scores]
  );

  return (
    <div className={styles.page}>
      <div style={{ maxWidth: 1920, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: 14,
            marginBottom: 20,
          }}
        >
          <div>
            <h1 className={styles.title}>
              Productivity Report
              <InfoTooltip text="Detailed insights into individual task throughput and logged work hours" />
            </h1>
            <p className={styles.subtitle}>Company &amp; Employee Breakdown</p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 16px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.14)",
              color: "#e2e8f0",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className={styles.wrapper}>
              <ChartCardSkeleton height={220} />
              <ChartCardSkeleton height={220} />
            </div>
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : (
          <>
            <div className={styles.wrapper}>
              <div className={styles.card}>
                <h3>Tasks Completed (Last 6 Days)</h3>
                <div className={styles.chart}>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart
                      data={barChartData}
                      margin={{ top: 20, right: 15, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke="#17181d" />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: "#94a3b8", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis hide />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.04)" }}
                        contentStyle={{
                          background: "#17181d",
                          border: "1px solid #2f3138",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Bar
                        dataKey="tasks"
                        radius={[6, 6, 0, 0]}
                        fill="#1D7CFF"
                        maxBarSize={34}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className={styles.card}>
                <h3>Total Hours Logged (Last 6 Days)</h3>
                <div className={styles.chart}>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart
                      data={lineChartData}
                      margin={{ top: 20, right: 15, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="prodHrsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6D78FF" stopOpacity={0.75} />
                          <stop offset="95%" stopColor="#4654FF" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="#17181d" />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: "#94a3b8", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val) => [`${val} hrs`, "Logged"]}
                        contentStyle={{
                          background: "#17181d",
                          border: "1px solid #2f3138",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        stroke="#6D78FF"
                        strokeWidth={2.5}
                        fill="url(#prodHrsGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className={styles.tableCard}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <h3 style={{ margin: 0 }}>Employee Breakdown</h3>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    background: "#0b0d13",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 10,
                    padding: "8px 12px",
                  }}
                >
                  <Search size={15} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Filter employee..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      outline: "none",
                      color: "#fff",
                      fontSize: 13.5,
                    }}
                  />
                </div>
              </div>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Role</th>
                      <th>Assigned</th>
                      <th>Completed</th>
                      <th>Avg. Turnaround</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((r) => (
                      <tr
                        key={r._id}
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate(`/employees/${r._id}`)}
                      >
                        <td>
                          <strong>{r.name}</strong>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{r.email}</div>
                        </td>
                        <td>{r.role}</td>
                        <td>{r.assignedCount}</td>
                        <td>{r.completedCount}</td>
                        <td>{r.avgTime}</td>
                        <td>
                          <span className={styles.scorePill}>{r.score}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className={styles.pagination}>
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </button>
                  <span>
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
