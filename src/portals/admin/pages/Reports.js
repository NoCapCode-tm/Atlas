import React, { useEffect, useState } from "react";
import styles from "../styles/Reports.module.css";
import { generateReportAPI, fetchReportsAPI } from "../../../services/reports.api";
import dayjs from "dayjs";
import { Download, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import { TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { buildFileUrl, notifyError, notifySuccess } from "../../../utils/apiClient";

export default function Reports() {
  const [type, setType] = useState("");
  const [from, setFrom] = useState(
    dayjs().subtract(30, "day").format("YYYY-MM-DD")
  );
  const [to, setTo] = useState(dayjs().format("YYYY-MM-DD"));
  const [format, setFormat] = useState("excel");
  const [options] = useState({
    includeRawTasks: true,
    summaryOnly: false,
    employeeBreakdown: true,
    includeCharts: true,
  });

  const [generating, setGenerating] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [exportsList, setExportsList] = useState([]);

  const loadExports = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoadingList(true);
      const res = await fetchReportsAPI();
      setExportsList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (!silent) notifyError(err, "Failed to load export history");
    } finally {
      if (!silent) setLoadingList(false);
    }
  };

  useEffect(() => {
    loadExports();
  }, []);

  // Poll cleanly while any export is still processing
  useEffect(() => {
    const hasProcessing = exportsList.some((r) => r.status === "processing");
    if (!hasProcessing) return;

    const timer = setInterval(() => {
      loadExports({ silent: true });
    }, 2000);

    return () => clearInterval(timer);
  }, [exportsList]);

  const handleGenerate = async (e) => {
    e?.preventDefault?.();
    if (!type || !from || !to) {
      notifyError("Select report type, start date, and end date");
      return;
    }
    if (new Date(from) > new Date(to)) {
      notifyError("Start date cannot be after end date");
      return;
    }

    try {
      setGenerating(true);
      await generateReportAPI({
        type,
        from,
        to,
        format,
        options,
      });
      notifySuccess("Export started — your file will be ready in seconds");
      await loadExports({ silent: true });
    } catch (err) {
      notifyError(err, "Failed to start report export");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.headerRow}>
          <div>
            <h2 className={styles.heading}>
              Reports &amp; Data Export
              <InfoTooltip text="Generate downloadable Excel workbooks and formatted PDF compliance reports" />
            </h2>
            <p className={styles.subheading}>
              Generate, track, and download operational datasets across your organization
            </p>
          </div>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => loadExports()}
            disabled={loadingList}
          >
            <RefreshCw size={15} className={loadingList ? styles.spin : ""} />
            Refresh History
          </button>
        </div>

        <form className={styles.card} onSubmit={handleGenerate}>
          <h4>Generate New Export</h4>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label}>Report Dataset *</label>
              <AdminSelect
                value={type}
                onChange={setType}
                placeholder="Select Dataset..."
                options={[
                  { label: "Tasks Execution Log", value: "tasks" },
                  { label: "Daily Metrics & SLA", value: "metrics" },
                  { label: "Employee Performance Scores", value: "performance" },
                  { label: "Employees Directory", value: "employees" },
                  { label: "Red Flags Audit", value: "redflags" },
                ]}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Start Date *</label>
              <input
                type="date"
                className={styles.control}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>End Date *</label>
              <input
                type="date"
                className={styles.control}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Format *</label>
              <div className={styles.formatRow}>
                <button
                  type="button"
                  className={`${styles.formatBtn} ${
                    format === "excel" ? styles.formatActive : ""
                  }`}
                  onClick={() => setFormat("excel")}
                >
                  <FileSpreadsheet size={16} /> Excel (.xlsx)
                </button>
                <button
                  type="button"
                  className={`${styles.formatBtn} ${
                    format === "pdf" ? styles.formatActive : ""
                  }`}
                  onClick={() => setFormat("pdf")}
                >
                  <FileText size={16} /> PDF (.pdf)
                </button>
              </div>
            </div>
          </div>

          <div className={styles.formFooter}>
            <button
              type="submit"
              className={styles.btn}
              disabled={generating}
            >
              {generating ? "Queueing Export..." : "Generate Export"}
            </button>
          </div>
        </form>

        <div className={styles.card}>
          <h4>Recent Exports</h4>
          {loadingList && exportsList.length === 0 ? (
            <TableSkeleton rows={5} cols={4} />
          ) : exportsList.length === 0 ? (
            <p className={styles.emptyMsg}>No reports generated yet. Configure an export above.</p>
          ) : (
            <>
              <div className={styles.desktopview}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>File Name</th>
                      <th>Dataset</th>
                      <th>Date Generated</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exportsList.map((r) => (
                      <tr key={r._id}>
                        <td>
                          {r.type}-report-{dayjs(r.createdAt).format("YYYY-MM")}.
                          {r.format === "excel" ? "xlsx" : "pdf"}
                        </td>
                        <td className={styles.capCell}>{r.type}</td>
                        <td>{dayjs(r.createdAt).format("YYYY-MM-DD HH:mm")}</td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              r.status === "ready"
                                ? styles.ready
                                : r.status === "failed"
                                ? styles.failed
                                : styles.processing
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td>
                          {r.status === "ready" && r.fileUrl ? (
                            <a
                              href={buildFileUrl(r.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className={styles.link}
                            >
                              <Download size={14} /> Download
                            </a>
                          ) : r.status === "failed" ? (
                            <span className={styles.errText}>
                              {r.error || "Export failed"}
                            </span>
                          ) : (
                            <span className={styles.processingText}>Generating...</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.mobileView}>
                {exportsList.map((r) => (
                  <div className={styles.employeeCard} key={r._id}>
                    <div className={styles.cardTop}>
                      <h3>
                        {r.type}-report-{dayjs(r.createdAt).format("YYYY-MM")}.
                        {r.format === "excel" ? "xlsx" : "pdf"}
                      </h3>
                      <span
                        className={`${styles.badge} ${
                          r.status === "ready"
                            ? styles.ready
                            : r.status === "failed"
                            ? styles.failed
                            : styles.processing
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className={styles.mobileDate}>
                      {dayjs(r.createdAt).format("YYYY-MM-DD HH:mm")}
                    </p>
                    {r.status === "ready" && r.fileUrl && (
                      <a
                        href={buildFileUrl(r.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.link}
                      >
                        <Download size={14} /> Download File
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
