import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../CSS/ProjectSuccessReport.module.css";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { RefreshCw } from "lucide-react";
import { InfoTooltip } from "./InfoTooltip";
import { ChartCardSkeleton, TableSkeleton } from "./AdminSkeleton";
import { useAdminResources } from "../context/AdminDataContext";
import { formatDateShort, safePercent } from "../utils/apiClient";

const severityColor = {
  Critical: "#ef4444",
  Warning: "#f59e0b",
  Minor: "#60a5fa",
};

export default function ProjectSuccessReports() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("All Projects");
  const [ownerFilter, setOwnerFilter] = useState("All Owners");
  const [timeframe, setTimeframe] = useState("All Time");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "projects",
    "employees",
    "tasks",
  ]);

  const projects = Array.isArray(data.projects) ? data.projects : [];
  const users = Array.isArray(data.employees) ? data.employees : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];

  const userMap = useMemo(() => {
    const m = {};
    users.forEach((u) => {
      m[String(u._id)] = u;
    });
    return m;
  }, [users]);

  const enriched = useMemo(() => {
    return projects.map((p) => {
      const managerObj = userMap[String(p.manager)] || null;
      const pTasks = tasks.filter((t) => String(t.projectId) === String(p._id));
      const completedTasks = pTasks.filter((t) => t.status === "Completed").length;
      const completion = pTasks.length
        ? safePercent(completedTasks, pTasks.length)
        : Number(p.progress?.percent || 0);

      const risks = Array.isArray(p.risks) ? p.risks : [];
      const openRisks = risks.filter((r) => r.status !== "Resolved");
      const hasCriticalOpen = openRisks.some(
        (r) => String(r.severity).toLowerCase() === "critical" || String(r.severity).toLowerCase() === "high"
      );

      let health = "Healthy";
      if (hasCriticalOpen) health = "At Risk";
      else if (completion >= 75 || p.progress?.status === "Completed") health = "Healthy";
      else if (completion >= 40) health = "Warning";
      else health = openRisks.length > 0 ? "At Risk" : "Warning";

      return {
        ...p,
        managerObj,
        completion,
        risks,
        openRisksCount: openRisks.length,
        taskCount: pTasks.length,
        health,
      };
    });
  }, [projects, userMap, tasks]);

  const filteredProjects = useMemo(() => {
    let arr = [...enriched];
    if (statusFilter !== "All Projects") {
      arr = arr.filter((p) => p.health === statusFilter);
    }
    if (ownerFilter !== "All Owners") {
      arr = arr.filter((p) => String(p.manager) === String(ownerFilter));
    }
    if (timeframe === "Last 30 days") {
      const cut = new Date();
      cut.setDate(cut.getDate() - 30);
      arr = arr.filter(
        (p) => new Date(p.createdAt || p.timeline?.startDate || 0) >= cut
      );
    } else if (timeframe === "Last 90 days") {
      const cut = new Date();
      cut.setDate(cut.getDate() - 90);
      arr = arr.filter(
        (p) => new Date(p.createdAt || p.timeline?.startDate || 0) >= cut
      );
    }
    return arr;
  }, [enriched, statusFilter, ownerFilter, timeframe]);

  const bottleneckData = useMemo(() => {
    const rows = [];
    const now = new Date();

    filteredProjects.forEach((p) => {
      p.risks.forEach((r) => {
        if (r.status === "Resolved") return;
        const start = r.raisedon ? new Date(r.raisedon) : null;
        if (!start) return;
        const delayDays = Math.max(
          1,
          Math.round((now - start) / (1000 * 60 * 60 * 24))
        );
        const sev =
          delayDays >= 10 ? "Critical" : delayDays >= 5 ? "Warning" : "Minor";

        rows.push({
          title: `${r.title || r.category || "Risk"} (${p.projectname})`,
          delay: delayDays,
          Critical: sev === "Critical" ? delayDays : 0,
          Warning: sev === "Warning" ? delayDays : 0,
          Minor: sev === "Minor" ? delayDays : 0,
        });
      });
    });

    return rows.sort((a, b) => b.delay - a.delay).slice(0, 12);
  }, [filteredProjects]);

  const managers = useMemo(
    () =>
      users.filter(
        (u) =>
          u?.designation?.name === "Manager" ||
          u?.designation?.name === "Administrator"
      ),
    [users]
  );

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.topHeader}>
          <div>
            <h1>
              Project Success &amp; Health Reports{" "}
              <InfoTooltip text="Evaluate delivery health, task completion %, and unresolved risk bottlenecks" />
            </h1>
            <p className={styles.sub}>
              Monitor project health grades, completion velocity, and schedule bottlenecks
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

        <div className={styles.filters}>
          <div className={styles.control}>
            <label>Health Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option>All Projects</option>
              <option>Healthy</option>
              <option>Warning</option>
              <option>At Risk</option>
            </select>
          </div>

          <div className={styles.control}>
            <label>Project Manager</label>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
            >
              <option value="All Owners">All Owners</option>
              {managers.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.control}>
            <label>Timeframe</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
            >
              <option>All Time</option>
              <option>Last 30 days</option>
              <option>Last 90 days</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.stack}>
            <TableSkeleton rows={5} cols={5} />
            <ChartCardSkeleton height={300} />
          </div>
        ) : (
          <>
            <div className={styles.card}>
              <h3>Project Portfolio Health</h3>
              {!filteredProjects.length ? (
                <p className={styles.empty}>No projects match the current filters.</p>
              ) : (
                <>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Project Name</th>
                          <th>Lead Manager</th>
                          <th>End Date</th>
                          <th>Completion</th>
                          <th>Open Risks</th>
                          <th>Health</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProjects.map((p) => (
                          <tr
                            key={p._id}
                            className={styles.clickRow}
                            onClick={() => navigate(`/projects/${p._id}`)}
                          >
                            <td>
                              <strong>{p.projectname}</strong>
                              <div className={styles.subCell}>
                                {p.taskCount} tasks tracked
                              </div>
                            </td>
                            <td>{p.managerObj?.name || "Unassigned"}</td>
                            <td>{formatDateShort(p?.timeline?.endDate)}</td>
                            <td>
                              <div className={styles.progCell}>
                                <div className={styles.progBar}>
                                  <div
                                    style={{ width: `${p.completion}%` }}
                                  />
                                </div>
                                <span>{p.completion}%</span>
                              </div>
                            </td>
                            <td>{p.openRisksCount}</td>
                            <td>
                              <span
                                className={`${styles.healthPill} ${
                                  p.health === "Healthy"
                                    ? styles.healthy
                                    : p.health === "Warning"
                                    ? styles.warning
                                    : styles.atRisk
                                }`}
                              >
                                {p.health}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className={styles.mobileView}>
                    {filteredProjects.map((p) => (
                      <div
                        key={p._id}
                        className={styles.mobileCard}
                        onClick={() => navigate(`/projects/${p._id}`)}
                      >
                        <div className={styles.mobileTop}>
                          <strong>{p.projectname}</strong>
                          <span
                            className={`${styles.healthPill} ${
                              p.health === "Healthy"
                                ? styles.healthy
                                : p.health === "Warning"
                                ? styles.warning
                                : styles.atRisk
                            }`}
                          >
                            {p.health}
                          </span>
                        </div>
                        <p className={styles.mobileSub}>
                          Lead: {p.managerObj?.name || "Unassigned"} · {p.completion}% done ·{" "}
                          {p.openRisksCount} open risks
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className={styles.card}>
              <h3>Open Bottleneck Age (Days Unresolved)</h3>
              <p className={styles.cardSub}>
                Unresolved risks ranked by age across matching projects
              </p>

              {bottleneckData.length === 0 ? (
                <div className={styles.empty}>
                  All project bottlenecks are clear — zero open aged risks!
                </div>
              ) : (
                <div style={{ width: "100%", height: 340 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={bottleneckData}
                      margin={{ top: 16, right: 20, left: 0, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                      <XAxis
                        dataKey="title"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                        interval={0}
                        tickFormatter={(v) => (v.length > 18 ? `${v.slice(0, 16)}…` : v)}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#131620",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Legend />
                      <Bar dataKey="Critical" stackId="a" fill={severityColor.Critical} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Warning" stackId="a" fill={severityColor.Warning} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Minor" stackId="a" fill={severityColor.Minor} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
