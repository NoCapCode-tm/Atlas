import React, { useMemo, useState } from "react";
import styles from "../styles/Performanceheatmap.module.css";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { RefreshCw } from "lucide-react";
import { ChartCardSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminResources } from "../../../context/AdminDataContext";
import { buildFileUrl, getInitials } from "../../../utils/apiClient";

const PerformanceHeatmap = () => {
  const [selectedEmp, setSelectedEmp] = useState("");

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "reports",
    "employees",
  ]);

  const reports = Array.isArray(data.reports) ? data.reports : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];

  const filteredReports = useMemo(() => {
    if (!selectedEmp) return reports;
    return reports.filter(
      (r) => String(r.user?._id || r.user || r.userId) === String(selectedEmp)
    );
  }, [reports, selectedEmp]);

  const daysArray = useMemo(() => {
    const dateMap = {};
    filteredReports.forEach((report) => {
      if (!report?.date) return;
      const key = new Date(report.date).toDateString();
      const weight = Math.max(1, report.relatedtasks?.length || 0);
      dateMap[key] = (dateMap[key] || 0) + weight;
    });

    const endDate = new Date();
    endDate.setHours(0, 0, 0, 0);

    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 364);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    const arr = [];
    const current = new Date(startDate);
    while (current <= endDate) {
      const key = current.toDateString();
      const count = dateMap[key] || 0;

      let color = "#0f131b";
      if (count === 1) color = "#123F2C";
      else if (count === 2) color = "#246F47";
      else if (count <= 4) color = "#43A56C";
      else if (count > 4) color = "#5FD89B";

      arr.push({ date: new Date(current), count, color });
      current.setDate(current.getDate() + 1);
    }
    return arr;
  }, [filteredReports]);

  const totalSubmitted = filteredReports.length;
  const totalTasks = filteredReports.reduce(
    (sum, report) => sum + (report.relatedtasks?.length || 0),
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
              <InfoTooltip text="Daily task & report contribution density across the last 52 weeks" />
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
            <KpiRowSkeleton count={3} />
            <ChartCardSkeleton height={220} />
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
                  {["#0f131b", "#123F2C", "#246F47", "#43A56C", "#5FD89B"].map((c) => (
                    <span
                      key={c}
                      className={styles.legendSquare}
                      style={{ background: c }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>

              <div className={styles.heatmapScroll}>
                <div className={styles.heatmap}>
                  {daysArray.map((day, index) => (
                    <div
                      key={index}
                      className={styles.box}
                      style={{ background: day.color }}
                      title={`${day.date.toDateString()}\nActivity Points: ${day.count}`}
                    />
                  ))}
                </div>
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
