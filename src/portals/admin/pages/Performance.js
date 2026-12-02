import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../styles/Performance.module.css";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import {
  Users,
  BarChart3,
  Building2,
  Award,
  RefreshCw,
  Search,
} from "lucide-react";
import { KpiRowSkeleton, CardGridSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminResources } from "../../../context/AdminDataContext";
import { getInitials, safePercent } from "../../../utils/apiClient";

const calculateTenure = (createdAt) => {
  if (!createdAt) return "—";
  const start = new Date(createdAt);
  const diffDays = Math.max(
    0,
    Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24))
  );
  if (diffDays < 30) return `${diffDays}d`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months}m`;
  return `${(months / 12).toFixed(1)}y`;
};

export default function PerformanceSection() {
  const navigate = useNavigate();
  const [department, setDepartment] = useState("All");
  const [scoreRange, setScoreRange] = useState("All");
  const [search, setSearch] = useState("");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "scores",
    "tasks",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const performance = Array.isArray(data.scores) ? data.scores : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];

  const validEmployees = useMemo(
    () =>
      employees.filter(
        (e) =>
          e?.designation?.name !== "Administrator" &&
          e?.designation?.name !== "Manager"
      ),
    [employees]
  );

  const cards = useMemo(() => {
    return validEmployees.map((emp) => {
      const empScores = performance
        .filter((p) => String(p.userId?._id || p.userId) === String(emp._id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const latest = empScores[0];
      const previous = empScores[1];

      const empTasks = tasks.filter(
        (t) => String(t.assignedto) === String(emp._id)
      );
      const completedTasks = empTasks.filter((t) => t.status === "Completed").length;
      const fallbackScore = safePercent(completedTasks, empTasks.length);

      const score = Math.round(latest?.totalScore ?? latest?.score ?? fallbackScore);
      const prevScore =
        previous?.totalScore != null || previous?.score != null
          ? Math.round(previous.totalScore ?? previous.score)
          : null;
      const diff = prevScore !== null ? score - prevScore : 0;

      return {
        id: emp._id,
        name: emp.name,
        role: emp.role || emp?.designation?.name || "Employee",
        department: emp.department || emp?.designation?.name || "General",
        score,
        diff,
        completedTasks,
        totalTasks: empTasks.length,
        tenure: calculateTenure(emp.createdAt),
        avatar: emp.profilepicture || "",
      };
    });
  }, [validEmployees, performance, tasks]);

  const departments = useMemo(
    () => ["All", ...new Set(cards.map((c) => c.department).filter(Boolean))],
    [cards]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards
      .filter((x) => {
        const matchesDept = department === "All" || x.department === department;
        const matchesSearch =
          !q ||
          x.name.toLowerCase().includes(q) ||
          x.role.toLowerCase().includes(q);
        let matchesRange = true;
        if (scoreRange === "above70") matchesRange = x.score >= 70;
        else if (scoreRange === "40to70") matchesRange = x.score >= 40 && x.score < 70;
        else if (scoreRange === "below40") matchesRange = x.score < 40;
        return matchesDept && matchesSearch && matchesRange;
      })
      .sort((a, b) => b.score - a.score);
  }, [cards, department, scoreRange, search]);

  const avgScore = useMemo(() => {
    if (!cards.length) return 0;
    const sum = cards.reduce((s, c) => s + c.score, 0);
    return (sum / cards.length).toFixed(1);
  }, [cards]);

  const topDepartment = useMemo(() => {
    if (!cards.length) return "—";
    const byDept = {};
    cards.forEach((c) => {
      byDept[c.department] = byDept[c.department] || [];
      byDept[c.department].push(c.score);
    });
    let best = "—";
    let bestAvg = -1;
    Object.entries(byDept).forEach(([d, arr]) => {
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      if (avg > bestAvg) {
        bestAvg = avg;
        best = d;
      }
    });
    return best;
  }, [cards]);

  const topPerformer = filtered[0];

  return (
    <div className={styles.pageDark}>
      <div className={styles.innerDark}>
        <div className={styles.topHeader}>
          <div>
            <h1>
              Performance Center{" "}
              <InfoTooltip text="Live employee performance scoring computed from scored cycles and task execution" />
            </h1>
            <p>Track workforce output scores, trends, and top performers</p>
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
            <div className={styles.kpiGridDark}>
              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Evaluated Employees</span>
                  <Users size={18} color="#818cf8" />
                </div>
                <h2>{validEmployees.length}</h2>
              </div>
              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Average Performance Score</span>
                  <BarChart3 size={18} color="#34d399" />
                </div>
                <h2>{avgScore}%</h2>
              </div>
              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Top Performing Team</span>
                  <Building2 size={18} color="#38bdf8" />
                </div>
                <h2>{topDepartment}</h2>
              </div>
              <div className={styles.kpiCardDark}>
                <div className={styles.kpiRowTop}>
                  <span>Highest Performer</span>
                  <Award size={18} color="#fbbf24" />
                </div>
                <h2>{topPerformer ? `${topPerformer.name.split(" ")[0]} (${topPerformer.score}%)` : "—"}</h2>
              </div>
            </div>

            <div className={styles.toolbarDark}>
              <div className={styles.searchDark}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search employee or role..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.selectsDark}>
                <div className={styles.selectItem}>
                  <AdminSelect
                    size="sm"
                    searchable={departments.length > 6}
                    value={department}
                    onChange={setDepartment}
                    options={departments.map((d) => ({
                      label: d === "All" ? "All Departments" : d,
                      value: d,
                    }))}
                  />
                </div>

                <div className={styles.selectItem}>
                  <AdminSelect
                    size="sm"
                    value={scoreRange}
                    onChange={setScoreRange}
                    options={[
                      { label: "All Scores", value: "All" },
                      { label: "High (70%+)", value: "above70" },
                      { label: "Moderate (40%–69%)", value: "40to70" },
                      { label: "Needs Attention (<40%)", value: "below40" },
                    ]}
                  />
                </div>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className={styles.emptyDark}>
                No employees match the selected performance filters.
              </div>
            ) : (
              <div className={styles.perfGrid}>
                {filtered.map((emp) => (
                  <div
                    key={emp.id}
                    className={styles.perfCard}
                    onClick={() => navigate(`/employees/${emp.id}`)}
                  >
                    <div className={styles.perfCardTop}>
                      <div className={styles.perfUser}>
                        {emp.avatar ? (
                          <img src={emp.avatar} alt={emp.name} className={styles.perfAvatar} />
                        ) : (
                          <div className={styles.perfAvatarFallback}>
                            {getInitials(emp.name)}
                          </div>
                        )}
                        <div>
                          <h3>{emp.name}</h3>
                          <p>
                            {emp.role} · {emp.department}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`${styles.scoreBadge} ${
                          emp.score >= 70
                            ? styles.goodScore
                            : emp.score >= 40
                            ? styles.midScore
                            : styles.lowScore
                        }`}
                      >
                        {emp.score}%
                      </span>
                    </div>

                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressFill}
                        style={{ width: `${Math.min(100, emp.score)}%` }}
                      />
                    </div>

                    <div className={styles.perfMeta}>
                      <span>
                        Tasks: {emp.completedTasks}/{emp.totalTasks}
                      </span>
                      <span>Tenure: {emp.tenure}</span>
                      {emp.diff !== 0 && (
                        <span style={{ color: emp.diff > 0 ? "#34d399" : "#f87171" }}>
                          {emp.diff > 0 ? `+${emp.diff}` : emp.diff} vs prev
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
