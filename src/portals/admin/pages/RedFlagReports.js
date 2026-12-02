import React, { useMemo, useState } from "react";
import styles from "../styles/RedFlagsReport.module.css";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  CheckCircle2,
  CircleCheckBig,
  Clock,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { ChartCardSkeleton, KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  notifyError,
  notifySuccess,
  safePercent,
} from "../../../utils/apiClient";

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "Medium");

export default function RedFlagReports() {
  const [sourceTab, setSourceTab] = useState("all"); // all | risks | compliance
  const [severityFilter, setSeverityFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [resolvingId, setResolvingId] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 8;

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "projects",
    "redflags",
    "employees",
  ]);

  const projects = Array.isArray(data.projects) ? data.projects : [];
  const complianceFlags = Array.isArray(data.redflags) ? data.redflags : [];
  const users = Array.isArray(data.employees) ? data.employees : [];

  const userMap = useMemo(() => {
    const m = {};
    users.forEach((u) => {
      m[String(u._id)] = u.name;
    });
    return m;
  }, [users]);

  const combinedItems = useMemo(() => {
    const list = [];

    projects.forEach((p) => {
      (p.risks || []).forEach((r) => {
        list.push({
          id: r._id,
          source: "risks",
          projectId: p._id,
          title: r.title || r.category || "Project Risk",
          context: p.projectname || "Project",
          severity: cap(r.severity || "Medium"),
          type: r.category || "General",
          status: r.status || "Raised",
          date: r.raisedon || p.updatedAt,
          resolvedOn: r.resolvedon || null,
          actor: userMap[String(r.raisedby)] || "Project Member",
        });
      });
    });

    complianceFlags.forEach((rf) => {
      list.push({
        id: rf._id,
        source: "compliance",
        projectId: null,
        title: rf.reason || rf.title || "Workforce Flag",
        context: userMap[String(rf.userId?._id || rf.userId)] || "Employee",
        severity: cap(rf.severity || "Medium"),
        type: rf.type || "Compliance",
        status: rf.resolved ? "Resolved" : "Raised",
        date: rf.date || rf.createdAt,
        resolvedOn: null,
        actor: userMap[String(rf.userId?._id || rf.userId)] || "System Monitor",
      });
    });

    return list.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [projects, complianceFlags, userMap]);

  const uniqueTypes = useMemo(
    () => [...new Set(combinedItems.map((i) => i.type).filter(Boolean))],
    [combinedItems]
  );

  const filtered = useMemo(() => {
    return combinedItems.filter((x) => {
      if (sourceTab !== "all" && x.source !== sourceTab) return false;
      if (
        severityFilter &&
        x.severity.toLowerCase() !== severityFilter.toLowerCase()
      ) {
        return false;
      }
      if (typeFilter && x.type.toLowerCase() !== typeFilter.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [combinedItems, sourceTab, severityFilter, typeFilter]);

  const summary = useMemo(() => {
    const total = filtered.length;
    const resolved = filtered.filter((f) => f.status === "Resolved").length;
    const open = total - resolved;
    const resolvedPercent = safePercent(resolved, total);
    const openPercent = safePercent(open, total);
    const criticalHigh = filtered.filter(
      (f) => f.severity === "Critical" || f.severity === "High"
    ).length;

    return { total, resolved, open, resolvedPercent, openPercent, criticalHigh };
  }, [filtered]);

  const chartData = useMemo(() => {
    const map = {};
    filtered.forEach((r) => {
      if (!r.date) return;
      const key = new Date(r.date).toISOString().slice(0, 10);
      if (!map[key]) {
        map[key] = { date: key.slice(5), Critical: 0, High: 0, Medium: 0, Low: 0 };
      }
      const sev = map[key][r.severity] !== undefined ? r.severity : "Medium";
      map[key][sev]++;
    });
    return Object.values(map).slice(-14);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const handleResolveProjectRisk = async (item) => {
    if (!item.projectId || !item.id) return;
    try {
      setResolvingId(item.id);
      const res = await apiClient.put("admin/resolveissue", {
        projectId: item.projectId,
        riskId: item.id,
        status: "Resolved",
      });
      const updatedProj = extractResponsePayload(res, "message");
      if (updatedProj && updatedProj._id) {
        upsertResourceItem("projects", updatedProj);
      }
      notifySuccess(`Marked "${item.title}" as resolved`);
    } catch (err) {
      notifyError(err, "Failed to update risk");
    } finally {
      setResolvingId("");
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.title}>
              Red Flags &amp; Escalation Reports
              <InfoTooltip text="Unified audit of project execution risks and automated workforce red flags" />
            </h1>
            <p className={styles.subtitle}>
              Monitor compliance breaches, missed reports, and resolve open project blockers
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
          <div className={styles.stack}>
            <KpiRowSkeleton count={4} />
            <ChartCardSkeleton height={240} />
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : (
          <>
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Total Flags</span>
                  <ShieldAlert size={18} color="#818cf8" />
                </div>
                <h2>{summary.total}</h2>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Open / Raised</span>
                  <TriangleAlert size={18} color="#f87171" />
                </div>
                <h2>
                  {summary.open} <small>({summary.openPercent}%)</small>
                </h2>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Resolved</span>
                  <CircleCheckBig size={18} color="#34d399" />
                </div>
                <h2>
                  {summary.resolved} <small>({summary.resolvedPercent}%)</small>
                </h2>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>High / Critical</span>
                  <Clock size={18} color="#fbbf24" />
                </div>
                <h2>{summary.criticalHigh}</h2>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.controlsBar}>
                <div className={styles.tabGroup}>
                  {[
                    { id: "all", label: `All (${combinedItems.length})` },
                    { id: "risks", label: "Project Risks" },
                    { id: "compliance", label: "Workforce Flags" },
                  ].map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      className={sourceTab === t.id ? styles.tabActive : ""}
                      onClick={() => {
                        setSourceTab(t.id);
                        setPage(1);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className={styles.selectRow}>
                  <div className={styles.filterSelectBox}>
                    <AdminSelect
                      size="sm"
                      value={severityFilter}
                      onChange={(val) => {
                        setSeverityFilter(val);
                        setPage(1);
                      }}
                      placeholder="All Severities"
                      options={[
                        { label: "All Severities", value: "" },
                        { label: "Critical", value: "Critical" },
                        { label: "High", value: "High" },
                        { label: "Medium", value: "Medium" },
                        { label: "Low", value: "Low" },
                      ]}
                    />
                  </div>

                  <div className={styles.filterSelectBox}>
                    <AdminSelect
                      size="sm"
                      searchable={uniqueTypes.length > 6}
                      value={typeFilter}
                      onChange={(val) => {
                        setTypeFilter(val);
                        setPage(1);
                      }}
                      placeholder="All Categories"
                      options={[
                        { label: "All Categories", value: "" },
                        ...uniqueTypes.map((tp) => ({ label: tp, value: tp })),
                      ]}
                    />
                  </div>
                </div>
              </div>

              {chartData.length > 0 && (
                <div style={{ width: "100%", height: 240, marginBottom: 16 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#131620",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#fff",
                          borderRadius: 10,
                        }}
                      />
                      <Legend />
                      <Bar dataKey="Critical" stackId="a" fill="#DC2626" />
                      <Bar dataKey="High" stackId="a" fill="#F97316" />
                      <Bar dataKey="Medium" stackId="a" fill="#F59E0B" />
                      <Bar dataKey="Low" stackId="a" fill="#3B82F6" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {pageData.length === 0 ? (
                <p className={styles.emptyMsg}>No flags or risks found in this filter scope.</p>
              ) : (
                <>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Title &amp; Scope</th>
                          <th>Owner / Employee</th>
                          <th>Category</th>
                          <th>Severity</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageData.map((row) => (
                          <tr key={`${row.source}-${row.id}`}>
                            <td>
                              <strong>{row.title}</strong>
                              <div className={styles.subContext}>{row.context}</div>
                            </td>
                            <td>{row.actor}</td>
                            <td>{row.type}</td>
                            <td>
                              <span
                                className={`${styles.sevPill} ${
                                  styles[row.severity.toLowerCase()] || ""
                                }`}
                              >
                                {row.severity}
                              </span>
                            </td>
                            <td>{formatDateShort(row.date)}</td>
                            <td>
                              <span
                                className={
                                  row.status === "Resolved"
                                    ? styles.resolvedPill
                                    : styles.openPill
                                }
                              >
                                {row.status}
                              </span>
                            </td>
                            <td>
                              {row.source === "risks" && row.status !== "Resolved" ? (
                                <button
                                  type="button"
                                  className={styles.resolveBtn}
                                  disabled={resolvingId === row.id}
                                  onClick={() => handleResolveProjectRisk(row)}
                                >
                                  <CheckCircle2 size={14} />{" "}
                                  {resolvingId === row.id ? "..." : "Resolve"}
                                </button>
                              ) : (
                                <span className={styles.mutedDash}>—</span>
                              )}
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
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </button>
                      <span>
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage === totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
