import React, { useMemo, useState } from "react";
import styles from "../styles/Performanceheatmap.module.css";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { RefreshCw } from "lucide-react";
import { ChartCardSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminResources } from "../../../context/AdminDataContext";
import { buildFileUrl, getInitials } from "../../../utils/apiClient";

// Exact 5-level green activity palette matching the legend swatches
const HEATMAP_LEVELS = [
  { level: 0, bg: "#0f131b", border: "#22262d", label: "No activity (0 pts)" },
  { level: 1, bg: "#123f2c", border: "#284e3c", label: "Low (1 pt)" },
  { level: 2, bg: "#246f47", border: "#387a55", label: "Moderate (2 pts)" },
  { level: 3, bg: "#42a56c", border: "#54ac78", label: "High (3–4 pts)" },
  { level: 4, bg: "#5fd89b", border: "#6edba3", label: "Peak (5+ pts)" },
];

const getLocalDateKey = (value) => {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const getLevelForCount = (count) => {
  if (!count || count <= 0) return HEATMAP_LEVELS[0];
  if (count === 1) return HEATMAP_LEVELS[1];
  if (count === 2) return HEATMAP_LEVELS[2];
  if (count <= 4) return HEATMAP_LEVELS[3];
  return HEATMAP_LEVELS[4];
};

const PerformanceHeatmap = () => {
  const [selectedEmp, setSelectedEmp] = useState("");
  const [hoveredDay, setHoveredDay] = useState(null);

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "reports",
    "tasks",
    "employees",
  ]);

  const reports = useMemo(
    () => (Array.isArray(data.reports) ? data.reports : []),
    [data.reports]
  );
  const tasks = useMemo(
    () => (Array.isArray(data.tasks) ? data.tasks.filter((t) => !t.deleted) : []),
    [data.tasks]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  const filteredReports = useMemo(() => {
    if (!selectedEmp) return reports;
    return reports.filter(
      (r) => String(r.user?._id || r.user || r.userId) === String(selectedEmp)
    );
  }, [reports, selectedEmp]);

  const filteredCompletedTasks = useMemo(() => {
    const completed = tasks.filter((t) => t.status === "Completed" && (t.completedAt || t.updatedAt));
    if (!selectedEmp) return completed;
    return completed.filter(
      (t) => String(t.assignedto?._id || t.assignedto) === String(selectedEmp)
    );
  }, [tasks, selectedEmp]);

  const daysArray = useMemo(() => {
    const activityMap = {};

    const ensureBucket = (key) => {
      if (!activityMap[key]) {
        activityMap[key] = { points: 0, reportsCount: 0, reportedTasks: 0, completedTasks: 0 };
      }
      return activityMap[key];
    };

    filteredReports.forEach((report) => {
      const key = getLocalDateKey(report?.date || report?.createdAt);
      if (!key) return;
      const relatedCount =
        (report.relatedtasks?.length || 0) + (report.subtasks?.length || 0);
      const bucket = ensureBucket(key);
      bucket.reportsCount += 1;
      bucket.reportedTasks += relatedCount;
      bucket.points += Math.max(1, relatedCount);
    });

    filteredCompletedTasks.forEach((task) => {
      const key = getLocalDateKey(task.completedAt || task.updatedAt);
      if (!key) return;
      const bucket = ensureBucket(key);
      bucket.completedTasks += 1;
      bucket.points += 1;
    });

    const endDate = new Date();
    endDate.setHours(0, 0, 0, 0);

    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 364);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    const arr = [];
    const current = new Date(startDate);
    while (current <= endDate) {
      const key = getLocalDateKey(current);
      const bucket = activityMap[key] || {
        points: 0,
        reportsCount: 0,
        reportedTasks: 0,
        completedTasks: 0,
      };
      const palette = getLevelForCount(bucket.points);

      arr.push({
        key,
        date: new Date(current),
        count: bucket.points,
        reportsCount: bucket.reportsCount,
        reportedTasks: bucket.reportedTasks,
        completedTasks: bucket.completedTasks,
        level: palette.level,
        color: palette.bg,
        borderColor: palette.border,
      });
      current.setDate(current.getDate() + 1);
    }
    return arr;
  }, [filteredReports, filteredCompletedTasks]);

  const monthLabels = useMemo(() => {
    const labels = [];
    let lastMonth = "";
    const totalWeeks = Math.ceil(daysArray.length / 7);
    for (let w = 0; w < totalWeeks; w += 1) {
      const firstDayInCol = daysArray[w * 7];
      if (!firstDayInCol) continue;
      const mLabel = firstDayInCol.date.toLocaleDateString("en-US", { month: "short" });
      if (mLabel !== lastMonth) {
        labels.push({ weekIndex: w, label: mLabel });
        lastMonth = mLabel;
      }
    }
    return { totalWeeks, labels };
  }, [daysArray]);

  const totalSubmitted = filteredReports.length;
  const totalTasks = filteredReports.reduce(
    (sum, report) =>
      sum + (report.relatedtasks?.length || 0) + (report.subtasks?.length || 0),
    0
  );
  const activeDays = daysArray.filter((day) => day.count > 0).length;
  const consistencyPercent = daysArray.length
    ? Math.round((activeDays / daysArray.length) * 100)
    : 0;

  const selectedEmpObj = employees.find((e) => String(e._id) === String(selectedEmp));

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.title}>
              Performance Activity Heatmap
              <InfoTooltip text="Daily report submissions and task completion density across the last 52 weeks" />
            </h1>
            <p className={styles.subtitle}>
              Visualizing daily execution cadence across individuals and the whole company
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
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <KpiRowSkeleton count={4} />
            <ChartCardSkeleton height={240} />
          </div>
        ) : (
          <>
            <div className={styles.wrapper}>
              <div className={styles.filters}>
                <div className={styles.employeeFilterBar}>
                  <div className={styles.leftAvatarBadge}>
                    {selectedEmpObj?.profilepicture ? (
                      <img
                        src={buildFileUrl(selectedEmpObj.profilepicture)}
                        alt={selectedEmpObj.name}
                      />
                    ) : (
                      <span className={styles.initialsDot}>
                        {selectedEmpObj ? getInitials(selectedEmpObj.name) : "All"}
                      </span>
                    )}
                  </div>

                  <div className={styles.heatmapSelectWrap}>
                    <AdminSelect
                      size="sm"
                      searchable
                      value={selectedEmp}
                      onChange={setSelectedEmp}
                      placeholder="All Employees"
                      options={[
                        { label: "All Employees", value: "" },
                        ...employees.map((emp) => ({
                          label: emp.name,
                          value: emp._id,
                          description: emp.role || emp?.designation?.name || "Member",
                        })),
                      ]}
                    />
                  </div>
                </div>

                <div className={styles.legendRow}>
                  <span>Less</span>
                  {HEATMAP_LEVELS.map((tier) => (
                    <span
                      key={tier.level}
                      className={styles.legendSquare}
                      style={{
                        backgroundColor: tier.bg,
                        borderColor: tier.border,
                      }}
                      title={tier.label}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>

              <div className={styles.heatmapScroll}>
                <div className={styles.calendarFrame}>
                  <div className={styles.dayLabels}>
                    <span />
                    <span>Mon</span>
                    <span />
                    <span>Wed</span>
                    <span />
                    <span>Fri</span>
                    <span />
                  </div>

                  <div className={styles.gridColumnWrap}>
                    <div
                      className={styles.monthLabels}
                      style={{
                        gridTemplateColumns: `repeat(${Math.max(1, monthLabels.totalWeeks)}, 16px)`,
                      }}
                    >
                      {monthLabels.labels.map((m) => (
                        <span
                          key={`${m.label}-${m.weekIndex}`}
                          style={{ gridColumnStart: m.weekIndex + 1 }}
                        >
                          {m.label}
                        </span>
                      ))}
                    </div>

                    <div className={styles.heatmap}>
                      {daysArray.map((day) => (
                        <div
                          key={day.key}
                          className={styles.box}
                          style={{
                            backgroundColor: day.color,
                            borderColor: day.borderColor,
                          }}
                          onMouseEnter={() => setHoveredDay(day)}
                          onClick={() => setHoveredDay(day)}
                          title={`${day.date.toDateString()}\nActivity Points: ${day.count}\nReports: ${day.reportsCount} · Completed Tasks: ${day.completedTasks}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.inspectBar}>
                {hoveredDay ? (
                  <>
                    <strong>{hoveredDay.date.toDateString()}</strong>
                    <span>
                      {hoveredDay.count} activity point{hoveredDay.count === 1 ? "" : "s"} ·{" "}
                      {hoveredDay.reportsCount} report{hoveredDay.reportsCount === 1 ? "" : "s"} ·{" "}
                      {hoveredDay.completedTasks} task{hoveredDay.completedTasks === 1 ? "" : "s"} completed
                    </span>
                  </>
                ) : (
                  <span>
                    Hover or tap any day cell to inspect standup and task activity for that date.
                  </span>
                )}
              </div>
            </div>

            <div className={styles.summaryCard}>
              <h2 className={styles.summaryTitle}>52-Week Activity Summary</h2>
              <div className={styles.summaryStats}>
                <div className={styles.summaryMetric}>
                  <span>Active Contribution Days</span>
                  <strong>{activeDays}</strong>
                </div>
                <div className={styles.summaryMetric}>
                  <span>Total Reports Submitted</span>
                  <strong>{totalSubmitted}</strong>
                </div>
                <div className={styles.summaryMetric}>
                  <span>Linked Tasks Reported</span>
                  <strong>{totalTasks}</strong>
                </div>
                <div className={styles.summaryMetric}>
                  <span>Annual Consistency</span>
                  <strong>{consistencyPercent}%</strong>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PerformanceHeatmap;
