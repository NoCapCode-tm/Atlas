import React, { useMemo, useState } from "react";
import styles from "../CSS/EmployeeProjectpage.module.css";
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  FolderOpen,
  RefreshCw,
  Search,
  Target,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { CardGridSkeleton, KpiRowSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminResources } from "../../Adminside/context/AdminDataContext";
import {
  buildFileUrl,
  formatDateShort,
  getInitials,
  safePercent,
} from "../../Adminside/utils/apiClient";

const EmployeesProjectpage = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [rangeFilter, setRangeFilter] = useState("All Time");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "projects",
    "employees",
    "tasks",
  ]);

  const user = data.user || null;
  const allProjects = Array.isArray(data.projects) ? data.projects : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];

  const myProjects = useMemo(() => {
    if (!user?._id) return [];
    return allProjects.filter((p) => {
      const isManager = String(p?.manager) === String(user._id);
      const isMember = p?.team?.assignedMembers?.some(
        (m) => String(m?.userId ?? m) === String(user._id)
      );
      return isManager || isMember;
    });
  }, [allProjects, user?._id]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const cutoffDays =
      rangeFilter === "Last 30 Days" ? 30 : rangeFilter === "Last 90 Days" ? 90 : null;

    return myProjects.filter((p) => {
      const matchSearch =
        !q ||
        p.projectname?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q);
      const status = p?.progress?.status || "Pending";
      const hasRisk = Array.isArray(p?.risks) && p.risks.some((r) => r.status !== "Resolved");
      const matchStatus =
        statusFilter === "All" ||
        (statusFilter === "At Risk" ? hasRisk : status === statusFilter);

      let matchRange = true;
      if (cutoffDays && p?.timeline?.startDate) {
        const ageDays = (nowMs - new Date(p.timeline.startDate).getTime()) / 86400000;
        matchRange = ageDays <= cutoffDays;
      }
      return matchSearch && matchStatus && matchRange;
    });
  }, [myProjects, search, statusFilter, rangeFilter]);

  const stats = useMemo(() => {
    const active = myProjects.filter((p) => p?.progress?.status === "Ongoing").length;
    const pending = myProjects.filter((p) => p?.progress?.status === "Pending").length;
    const completed = myProjects.filter((p) => p?.progress?.status === "Completed").length;
    const atRisk = myProjects.filter(
      (p) => Array.isArray(p?.risks) && p.risks.some((r) => r.status !== "Resolved")
    ).length;
    return { active, pending, completed, atRisk };
  }, [myProjects]);

  const getComputedPercent = (project) => {
    if (project?.progress?.percent > 0) return Math.min(100, project.progress.percent);
    const projTasks = allTasks.filter(
      (t) => String(t.projectId) === String(project._id)
    );
    if (!projTasks.length) return 0;
    const done = projTasks.filter((t) => t.status === "Completed").length;
    return safePercent(done, projTasks.length);
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>My Projects</h1>
            <p className={styles.subtitle}>
              Collaborate across assigned initiatives, files, and project milestones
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
            <KpiRowSkeleton count={4} />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <>
            {/* KPI CARDS */}
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <div>
                  <span className={styles.statLabel}>Active / Ongoing</span>
                  <strong className={styles.statNumber}>{stats.active}</strong>
                </div>
                <div className={styles.statIconBox} style={{ color: "#60a5fa" }}>
                  <FolderOpen size={22} />
                </div>
              </div>

              <div className={styles.statCard}>
                <div>
                  <span className={styles.statLabel}>Planned / Pending</span>
                  <strong className={styles.statNumber}>{stats.pending}</strong>
                </div>
                <div className={styles.statIconBox} style={{ color: "#818cf8" }}>
                  <Target size={22} />
                </div>
              </div>

              <div className={styles.statCard}>
                <div>
                  <span className={styles.statLabel}>At Risk</span>
                  <strong className={styles.statNumber}>{stats.atRisk}</strong>
                </div>
                <div className={styles.statIconBox} style={{ color: "#f59e0b" }}>
                  <AlertTriangle size={22} />
                </div>
              </div>

              <div className={styles.statCard}>
                <div>
                  <span className={styles.statLabel}>Completed</span>
                  <strong className={styles.statNumber}>{stats.completed}</strong>
                </div>
                <div className={styles.statIconBox} style={{ color: "#34d399" }}>
                  <CheckCircle size={22} />
                </div>
              </div>
            </div>

            {/* FILTER BAR */}
            <div className={styles.filterBar}>
              <div className={styles.searchBox}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search assigned projects..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.filterDropdowns}>
                <div className={styles.filterSlot}>
                  <AdminSelect
                    size="sm"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { label: "All Statuses", value: "All" },
                      "Ongoing",
                      "Pending",
                      "At Risk",
                      "Completed",
                    ]}
                  />
                </div>
                <div className={styles.filterSlot}>
                  <AdminSelect
                    size="sm"
                    value={rangeFilter}
                    onChange={setRangeFilter}
                    options={["All Time", "Last 30 Days", "Last 90 Days"]}
                  />
                </div>
              </div>
            </div>

            {/* PROJECTS GRID */}
            {filteredProjects.length === 0 ? (
              <div className={styles.emptyState}>
                <FolderOpen size={42} color="#64748b" />
                <h3>No matching projects found</h3>
                <p>Projects assigned to you by your manager or admin will appear here.</p>
              </div>
            ) : (
              <div className={styles.projectsGrid}>
                {filteredProjects.map((p) => {
                  const percent = getComputedPercent(p);
                  const status = p.progress?.status || "Pending";
                  const openRisks = (p.risks || []).filter((r) => r.status !== "Resolved");
                  const members = p.team?.assignedMembers || [];

                  return (
                    <div
                      key={p._id}
                      className={styles.projectCard}
                      onClick={() => navigate(`/employee/projects/${p._id}`)}
                    >
                      <div className={styles.cardTop}>
                        <span
                          className={`${styles.statusPill} ${
                            status === "Completed"
                              ? styles.pillDone
                              : openRisks.length > 0
                              ? styles.pillRisk
                              : styles.pillActive
                          }`}
                        >
                          {openRisks.length > 0 ? "At Risk" : status}
                        </span>
                        <span className={styles.codeTag}>{p.projectCode || "ATLAS"}</span>
                      </div>

                      <h3 className={styles.projectTitle}>{p.projectname}</h3>
                      <p className={styles.projectDesc}>{p.description}</p>

                      <div className={styles.progressSection}>
                        <div className={styles.progressHeader}>
                          <span>Progress</span>
                          <strong>{percent}%</strong>
                        </div>
                        <div className={styles.progressBarContainer}>
                          <div
                            className={styles.progressBarFill}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>

                      <div className={styles.projectFooter}>
                        <div className={styles.avatarStack}>
                          {members.slice(0, 4).map((m, idx) => {
                            const uid = m?.userId ?? m;
                            const emp = employees.find(
                              (u) => String(u._id) === String(uid)
                            );
                            return emp?.profilepicture ? (
                              <img
                                key={uid || idx}
                                src={buildFileUrl(emp.profilepicture)}
                                alt={emp.name}
                                title={emp.name}
                                className={styles.avatarImg}
                              />
                            ) : (
                              <div
                                key={uid || idx}
                                className={styles.avatarFallback}
                                title={emp?.name || "Member"}
                              >
                                {getInitials(emp?.name || "?")}
                              </div>
                            );
                          })}
                          {members.length > 4 && (
                            <div className={styles.avatarMore}>+{members.length - 4}</div>
                          )}
                        </div>

                        <div className={styles.projectDate}>
                          <Calendar size={13} />
                          <span>{formatDateShort(p.timeline?.endDate)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default EmployeesProjectpage;
