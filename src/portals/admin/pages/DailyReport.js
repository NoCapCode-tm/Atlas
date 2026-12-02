import React, { useMemo, useState } from "react";
import styles from "../styles/DailyReport.module.css";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { RefreshCw } from "lucide-react";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { ChartCardSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminResources } from "../../../context/AdminDataContext";
import { safePercent } from "../../../utils/apiClient";

const toISTDateKey = (date) =>
  new Date(date).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

const startOfTodayIST = () => {
  const d = new Date();
  const ist = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  ist.setHours(0, 0, 0, 0);
  return ist;
};

const getLastNDaysIST = (n) => {
  const out = [];
  const today = startOfTodayIST();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push(toISTDateKey(d));
  }
  return out;
};

const makeWeekBuckets = (dates) => {
  const weeks = [];
  let idx = 1;
  for (let i = 0; i < dates.length; i += 7) {
    const chunk = dates.slice(i, i + 7);
    weeks.push({
      label: `W${idx} (${chunk[0].slice(5)}→${chunk[chunk.length - 1].slice(5)})`,
      dates: chunk,
    });
    idx++;
  }
  return weeks;
};

export default function DailyReport() {
  const [selectedUser, setSelectedUser] = useState("all");
  const [rangeDays, setRangeDays] = useState(30);

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "reports",
    "employees",
    "metrics",
  ]);

  const reports = Array.isArray(data.reports) ? data.reports : [];
  const users = Array.isArray(data.employees) ? data.employees : [];
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];

  const nonAdminUsers = useMemo(
    () => users.filter((u) => u?.designation?.name !== "Administrator"),
    [users]
  );

  const rangeDatesArr = useMemo(
    () => getLastNDaysIST(rangeDays),
    [rangeDays]
  );

  const companyChartData = useMemo(() => {
    const metricMap = new Map();
    metrics.forEach((m) => {
      if (m?.date) metricMap.set(toISTDateKey(m.date), m);
    });

    // Also count direct reports per date if metrics cron didn't backfill
    const reportCountMap = new Map();
    reports.forEach((r) => {
      if (!r?.date) return;
      const k = toISTDateKey(r.date);
      reportCountMap.set(k, (reportCountMap.get(k) || 0) + 1);
    });

    const expectedPerDay = Math.max(nonAdminUsers.length, 1);

    return rangeDatesArr.map((d) => {
      const m = metricMap.get(d);
      const submitted = Math.max(m?.reportsSubmitted || 0, reportCountMap.get(d) || 0);
      const pct = safePercent(submitted, expectedPerDay);
      return { date: d, submitted, expected: expectedPerDay, pct };
    });
  }, [metrics, reports, nonAdminUsers.length, rangeDatesArr]);

  const employeeWeeklyChartData = useMemo(() => {
    if (selectedUser === "all") return [];
    const userReports = reports.filter(
      (r) =>
        r?.date &&
        String(r.user?._id || r.user || r.userId) === String(selectedUser) &&
        rangeDatesArr.includes(toISTDateKey(r.date))
    );
    const weeks = makeWeekBuckets(rangeDatesArr);
    return weeks.map((w) => {
      const submitted = userReports.filter((r) =>
        w.dates.includes(toISTDateKey(r.date))
      ).length;
      const expected = w.dates.length;
      const pct = safePercent(submitted, expected);
      return { label: w.label, submitted, expected, pct };
    });
  }, [selectedUser, reports, rangeDatesArr]);

  const chartData = useMemo(() => {
    if (selectedUser === "all") {
      return companyChartData.map((d) => ({
        name: d.date.slice(5),
        value: d.pct,
      }));
    }
    return employeeWeeklyChartData.map((w) => ({
      name: w.label,
      value: w.pct,
    }));
  }, [selectedUser, companyChartData, employeeWeeklyChartData]);

  const summary = useMemo(() => {
    const src =
      selectedUser === "all" ? companyChartData : employeeWeeklyChartData;
    const totalSubmitted = src.reduce((s, x) => s + x.submitted, 0);
    const totalExpected = src.reduce((s, x) => s + x.expected, 0);
    const avgPct = safePercent(totalSubmitted, totalExpected);
    return {
      avgPct,
      totalSubmitted,
      totalExpected,
      missing: Math.max(0, totalExpected - totalSubmitted),
    };
  }, [selectedUser, companyChartData, employeeWeeklyChartData]);

  return (
    <div className={styles.wrap}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <div>
            <h1>
              Daily Report Submissions{" "}
              <InfoTooltip text="Daily compliance rate comparing submitted reports vs expected workforce count" />
            </h1>
            <p className={styles.subText}>
              Track reporting cadence across employees and rolling windows
            </p>
          </div>

          <div className={styles.controls}>
            <div className={styles.selectWrap}>
              <label>Employee</label>
              <AdminSelect
                size="sm"
                searchable
                value={selectedUser}
                onChange={setSelectedUser}
                options={[
                  { label: "Company Average", value: "all" },
                  ...nonAdminUsers.map((u) => ({
                    label: u.name,
                    value: u._id,
                    description: u.role || u?.designation?.name || "Member",
                  })),
                ]}
              />
            </div>

            <div className={styles.selectWrap}>
              <label>Window</label>
              <AdminSelect
                size="sm"
                value={rangeDays}
                onChange={(val) => setRangeDays(Number(val))}
                options={[
                  { label: "Last 7 Days", value: 7 },
                  { label: "Last 14 Days", value: 14 },
                  { label: "Last 30 Days", value: 30 },
                  { label: "Last 90 Days", value: 90 },
                ]}
              />
            </div>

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
        </div>

        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <KpiRowSkeleton count={4} />
            <ChartCardSkeleton height={280} />
          </div>
        ) : (
          <>
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Compliance Rate</span>
                <strong>{summary.avgPct}%</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Reports Submitted</span>
                <strong>{summary.totalSubmitted}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Expected Volume</span>
                <strong>{summary.totalExpected}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Missed / Pending</span>
                <strong style={{ color: "#f87171" }}>{summary.missing}</strong>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardTitle}>
                <h3>
                  {selectedUser === "all"
                    ? "Daily Submission Compliance (%)"
                    : "Weekly Employee Submission Rate (%)"}
                </h3>
              </div>

              <div className={styles.chartArea}>
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="dailyRepGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="10%" stopColor="#6D78FF" stopOpacity={0.75} />
                        <stop offset="95%" stopColor="#2035FF" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#94a3b8", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`${val}%`, "Submission Rate"]}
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
                      fill="url(#dailyRepGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={styles.summaryCard}>
              <h3>Period Summary</h3>
              <div className={styles.summaryGrid}>
                <div className={styles.leftCol}>
                  <p>
                    Average compliance rate:{" "}
                    <span className={styles.big}>{summary.avgPct}%</span>
                  </p>
                  <p>
                    Submitted / Expected:{" "}
                    <span className={styles.big}>
                      {summary.totalSubmitted} / {summary.totalExpected}
                    </span>
                  </p>
                </div>
                <div className={styles.rightCol}>
                  <p>
                    Missing slots:{" "}
                    <span className={styles.big}>{summary.missing}</span>
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
