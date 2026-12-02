import React, { useMemo, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { RefreshCw } from "lucide-react";
import styles from "../styles/SLAComplianceDashboard.module.css";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { ChartCardSkeleton, KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminResources } from "../../../context/AdminDataContext";
import { formatDateShort } from "../../../utils/apiClient";

const SLA_TYPES = [
  { key: "P1", min: 0.000001, max: 10, color: "#A78BFA" },
  { key: "P2", min: 10.000001, max: 22, color: "#8B5CF6" },
  { key: "P3", min: 22.000001, max: 30, color: "#7C3AED" },
  { key: "F4", min: 30.000001, max: 48, color: "#6D28D9" },
  { key: "F5", min: 48.000001, max: 72, color: "#5B21B6" },
  { key: "F6", min: 72.000001, max: Infinity, color: "#4C1D95" },
];

export default function SLAComplianceDashboard() {
  const [selectedSLAType, setSelectedSLAType] = useState("All");
  const [selectedProject, setSelectedProject] = useState("All");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "tasks",
    "employees",
    "projects",
  ]);

  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];

  const getOverdueHours = (task) => {
    if (!task.completedAt || !task.dueAt) return null;
    return (new Date(task.completedAt) - new Date(task.dueAt)) / (1000 * 60 * 60);
  };

  const mapOverdueToType = (overdueHours) => {
    if (overdueHours == null || overdueHours <= 0) return null;
    for (const t of SLA_TYPES) {
      if (overdueHours > t.min - 0.0001 && overdueHours <= t.max) return t.key;
    }
    return null;
  };

  const scopedTasks = useMemo(
    () =>
      selectedProject === "All"
        ? tasks
        : tasks.filter((t) => String(t.projectId) === String(selectedProject)),
    [tasks, selectedProject]
  );

  const enrichedTasks = useMemo(
    () =>
      scopedTasks
        .filter((t) => t.dueAt && t.completedAt && t.createdAt)
        .map((t) => {
          const overdueHours = getOverdueHours(t);
          const slaType = mapOverdueToType(overdueHours);
          const targetHours = Math.max(
            0,
            Math.round(
              (new Date(t.dueAt) - new Date(t.createdAt)) / (1000 * 60 * 60)
            )
          );
          const actualHours = Math.max(
            0,
            Math.round(
              (new Date(t.completedAt) - new Date(t.createdAt)) / (1000 * 60 * 60)
            )
          );
          const slaPercent =
            targetHours > 0
              ? actualHours <= targetHours
                ? 100
                : Math.round((targetHours / actualHours) * 100)
              : 100;

          return {
            ...t,
            overdueHours,
            slaType,
            targetHours,
            actualHours,
            slaPercent,
          };
        }),
    [scopedTasks]
  );

  const filteredTasks = useMemo(
    () =>
      selectedSLAType === "All"
        ? enrichedTasks
        : enrichedTasks.filter((t) => t.slaType === selectedSLAType),
    [enrichedTasks, selectedSLAType]
  );

  const projectOnTime = enrichedTasks.filter(
    (t) => new Date(t.completedAt) <= new Date(t.dueAt)
  ).length;
  const donutPercentage =
    enrichedTasks.length > 0
      ? Math.round((projectOnTime / enrichedTasks.length) * 100)
      : 0;

  const barData = useMemo(
    () =>
      SLA_TYPES.map((typeObj) => {
        const count = filteredTasks.filter((t) => t.slaType === typeObj.key).length;
        const pct =
          scopedTasks.length > 0
            ? Number(((count / scopedTasks.length) * 100).toFixed(2))
            : 0;
        return { name: typeObj.key, value: pct, color: typeObj.color };
      }),
    [filteredTasks, scopedTasks.length]
  );

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.heading}>
              Task Delivery &amp; SLA Compliance
              <InfoTooltip text="On-time delivery rate and SLA breach buckets across completed tasks" />
            </h1>
            <p className={styles.subhead}>
              Measure deadline adherence and identify recurring delivery lag buckets
            </p>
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

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={3} />
            <div className={styles.chartRow}>
              <ChartCardSkeleton height={240} />
              <ChartCardSkeleton height={240} />
            </div>
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : (
          <>
            <div className={styles.filterRow}>
              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>SLA Tier</span>
                <div className={styles.filterSelectBox}>
                  <AdminSelect
                    size="sm"
                    value={selectedSLAType}
                    onChange={setSelectedSLAType}
                    options={[
                      { label: "All Tiers", value: "All" },
                      ...SLA_TYPES.map((t) => ({ label: t.key, value: t.key })),
                    ]}
                  />
                </div>
              </div>

              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>Project Scope</span>
                <div className={styles.filterSelectBox}>
                  <AdminSelect
                    size="sm"
                    searchable
                    value={selectedProject}
                    onChange={setSelectedProject}
                    options={[
                      { label: "All Projects", value: "All" },
                      ...projects.map((p) => ({
                        label: p.projectname,
                        value: p._id,
                      })),
                    ]}
                  />
                </div>
              </div>
            </div>

            <div className={styles.chartRow}>
              <div className={styles.donutBox}>
                <h3>On-Time SLA Compliance</h3>
                <div className={styles.donutWrap}>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: "On Time", value: donutPercentage },
                          { name: "Breached / Open", value: Math.max(0, 100 - donutPercentage) },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={75}
                        outerRadius={105}
                        paddingAngle={2}
                        dataKey="value"
                        startAngle={90}
                        endAngle={-270}
                        isAnimationActive={false}
                      >
                        <Cell fill="#0050B8" />
                        <Cell fill="rgba(255,255,255,0.1)" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.donutText}>{donutPercentage}%</div>
                </div>
              </div>

              <div className={styles.barBox}>
                <h3>SLA Breach Distribution</h3>
                <div style={{ width: "100%", height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData} barCategoryGap="22%">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(v) => `${v}%`}
                        contentStyle={{
                          background: "#131620",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {barData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className={styles.tableContainer}>
              {filteredTasks.length === 0 ? (
                <p className={styles.emptyMsg}>
                  No completed tasks with recorded turnaround times in this filter scope.
                </p>
              ) : (
                <>
                  <div className={styles.desktopTable}>
                    <table className={styles.table1}>
                      <thead>
                        <tr>
                          <th>Task / Project</th>
                          <th>Owner</th>
                          <th>Completed</th>
                          <th>Target (hrs)</th>
                          <th>Actual (hrs)</th>
                          <th>SLA Bucket</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTasks.map((t) => {
                          const owner =
                            employees.find((u) => String(u._id) === String(t.assignedto))
                              ?.name || "Unassigned";
                          const proj =
                            projects.find((p) => String(p._id) === String(t.projectId))
                              ?.projectname || "Standalone";
                          return (
                            <tr key={t._id}>
                              <td>
                                <strong>{t.title}</strong>
                                <div className={styles.subTextCell}>{proj}</div>
                              </td>
                              <td>{owner}</td>
                              <td>{formatDateShort(t.completedAt)}</td>
                              <td>{t.targetHours}h</td>
                              <td>{t.actualHours}h</td>
                              <td>
                                <span
                                  className={
                                    t.slaType ? styles.breachPill : styles.onTimePill
                                  }
                                >
                                  {t.slaType || "On Time"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className={styles.mobileList}>
                    {filteredTasks.map((t) => (
                      <div key={t._id} className={styles.mobileCard}>
                        <div className={styles.mobileTop}>
                          <strong>{t.title}</strong>
                          <span className={t.slaType ? styles.breachPill : styles.onTimePill}>
                            {t.slaType || "On Time"}
                          </span>
                        </div>
                        <p className={styles.mobileSub}>
                          Target: {t.targetHours}h · Actual: {t.actualHours}h
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
