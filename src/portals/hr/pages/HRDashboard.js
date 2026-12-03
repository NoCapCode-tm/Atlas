import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  Gauge,
  RefreshCw,
  ShieldAlert,
  Smile,
  Ticket,
  TrendingDown,
  UserPlus,
  Users,
} from "lucide-react";
import styles from "../styles/HRDashboard.module.css";
import { useAdminResources } from "../../../context/AdminDataContext";
import {
  formatDateShort,
  getUserEmail,
  notifySuccess,
  safePercent,
} from "../../../utils/apiClient";
import {
  ChartCardSkeleton,
  KpiRowSkeleton,
  SkeletonBlock,
} from "../../../components/ui/AdminSkeleton";

export default function HRDashboard() {
  const navigate = useNavigate();

  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "employees",
    "attendance",
    "tickets",
    "redflags",
    "reviews",
    "scores",
    "jobs",
  ]);

  const user = data.user;
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );
  const attendance = useMemo(
    () => (Array.isArray(data.attendance) ? data.attendance : []),
    [data.attendance]
  );
  const tickets = useMemo(
    () => (Array.isArray(data.tickets) ? data.tickets : []),
    [data.tickets]
  );
  const redflags = useMemo(
    () => (Array.isArray(data.redflags) ? data.redflags : []),
    [data.redflags]
  );
  const reviews = useMemo(
    () => (Array.isArray(data.reviews) ? data.reviews : []),
    [data.reviews]
  );
  const scores = useMemo(
    () => (Array.isArray(data.scores) ? data.scores : []),
    [data.scores]
  );
  const jobs = useMemo(
    () => (Array.isArray(data.jobs) ? data.jobs : []),
    [data.jobs]
  );

  const metrics = useMemo(() => {
    const activeEmployees = employees.filter(
      (e) => e.status !== "Terminated" && e?.designation?.name !== "Administrator"
    );
    const terminatedCount = employees.filter(
      (e) => e.status === "Terminated"
    ).length;

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const newJoinees = activeEmployees.filter((e) => {
      const joined = new Date(e.createdAt || e.startedAt).getTime();
      return Number.isFinite(joined) && joined >= thirtyDaysAgo;
    });

    const onboardingCompleted = activeEmployees.filter(
      (e) => (e?.onboarding?.status || "Incomplete") === "Completed"
    );
    const onboardingIncomplete = activeEmployees.filter(
      (e) => (e?.onboarding?.status || "Incomplete") !== "Completed"
    );
    const onboardingPercent = safePercent(
      onboardingCompleted.length,
      activeEmployees.length
    );

    const payrollProcessed = activeEmployees.filter((e) =>
      ["Completed", "Paid"].includes(e?.salary?.paymentstatus)
    );
    const payrollPending = activeEmployees.filter(
      (e) => !["Completed", "Paid"].includes(e?.salary?.paymentstatus)
    );
    const pendingPayrollAmount = payrollPending.reduce(
      (sum, e) => sum + (Number(e?.salary?.amount) || 0),
      0
    );
    const totalPayrollAmount = activeEmployees.reduce(
      (sum, e) => sum + (Number(e?.salary?.amount) || 0),
      0
    );
    const payrollPercent = safePercent(
      payrollProcessed.length,
      activeEmployees.length
    );

    const docsVerified = activeEmployees.filter(
      (e) =>
        Boolean(e?.documents?.govid1?.image) ||
        Boolean(e?.documents?.govid2?.image) ||
        Boolean(e?.documents?.passportimage)
    ).length;
    const docsPending = activeEmployees.length - docsVerified;
    const policySigned = activeEmployees.filter((e) => Boolean(e.policyhandbook)).length;

    const todayKey = new Date().toISOString().split("T")[0];
    const todayAttendance = attendance.filter((a) => {
      if (!a?.date) return false;
      return new Date(a.date).toISOString().split("T")[0] === todayKey;
    });
    const onLeaveToday = todayAttendance.filter(
      (a) => a.status === "On Leave" || a.status === "Absent"
    ).length;

    // Department onboarding breakdown
    const deptBuckets = {};
    activeEmployees.forEach((emp) => {
      const dept = emp.department || emp?.designation?.name || "General";
      if (!deptBuckets[dept]) {
        deptBuckets[dept] = { total: 0, completed: 0 };
      }
      deptBuckets[dept].total += 1;
      if ((emp?.onboarding?.status || "Incomplete") === "Completed") {
        deptBuckets[dept].completed += 1;
      }
    });
    const pipeline = Object.entries(deptBuckets)
      .map(([dept, stats]) => ({
        dept,
        count: stats.total,
        percent: safePercent(stats.completed, stats.total),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Sentiment / Satisfaction derived from HR reviews + Scores
    const ratingSources = [
      ...reviews
        .filter((r) => typeof r.hrRating === "number" && r.hrRating > 0)
        .map((r) => (r.hrRating / 5) * 100),
      ...scores
        .filter((s) => typeof (s.totalScore ?? s.score) === "number")
        .map((s) => Math.min(100, Math.max(0, Number(s.totalScore ?? s.score)))),
    ];
    let positivePct = 0;
    let neutralPct = 0;
    let negativePct = 0;
    if (ratingSources.length > 0) {
      const pos = ratingSources.filter((v) => v >= 70).length;
      const neu = ratingSources.filter((v) => v >= 45 && v < 70).length;
      const neg = ratingSources.filter((v) => v < 45).length;
      positivePct = safePercent(pos, ratingSources.length);
      neutralPct = safePercent(neu, ratingSources.length);
      negativePct = Math.max(0, 100 - positivePct - neutralPct);
      if (neg === 0 && positivePct + neutralPct === 100) negativePct = 0;
    } else {
      positivePct = onboardingPercent;
      neutralPct = Math.max(0, 100 - onboardingPercent);
    }

    const avgSatisfaction = ratingSources.length
      ? Math.round(
          ratingSources.reduce((s, v) => s + v, 0) / ratingSources.length
        )
      : onboardingPercent;

    // Tickets
    const openTickets = tickets.filter((t) => t.status === "Open").length;
    const progressTickets = tickets.filter((t) => t.status === "In Progress").length;
    const urgentTickets = tickets.filter(
      (t) =>
        t.status !== "Resolved & Closed" &&
        (t.priority === "Urgent" || t.priority === "High")
    ).length;

    // Risk monitor
    const belowThreshold = scores.filter(
      (s) => Number(s.totalScore ?? s.score ?? 100) < 40
    ).length;
    const attritionPercent = safePercent(terminatedCount, employees.length);

    return {
      totalActive: activeEmployees.length,
      terminatedCount,
      newJoineesCount: newJoinees.length,
      onboardingIncompleteCount: onboardingIncomplete.length,
      onboardingPercent,
      payrollPendingCount: payrollPending.length,
      pendingPayrollAmount,
      totalPayrollAmount,
      payrollPercent,
      docsVerified,
      docsPending,
      policyUnsigned: activeEmployees.length - policySigned,
      onLeaveToday,
      pipeline,
      avgSatisfaction,
      positivePct,
      neutralPct,
      negativePct,
      openTickets,
      progressTickets,
      urgentTickets,
      belowThreshold,
      redFlagsCount: redflags.length,
      attritionPercent,
      jobsCount: jobs.length,
    };
  }, [employees, attendance, tickets, redflags, reviews, scores, jobs]);

  const handleExportCSV = () => {
    const header = [
      "EmpID",
      "Name",
      "Email",
      "Department",
      "Role",
      "Status",
      "Onboarding",
      "Salary",
      "PayrollStatus",
      "Joined",
    ];
    const rows = employees.map((e) => [
      e.empid || "",
      `"${String(e.name || "").replace(/"/g, '""')}"`,
      getUserEmail(e),
      e.department || "",
      e.role || e?.designation?.name || "",
      e.status || "",
      e?.onboarding?.status || "Incomplete",
      e?.salary?.amount || 0,
      e?.salary?.paymentstatus || "Pending",
      formatDateShort(e.createdAt || e.startedAt),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `atlas-hr-snapshot-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notifySuccess("Workforce HR CSV exported");
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrowRow}>
              <span className={styles.roleBadge}>Human Resource Hub</span>
              {user?.empid && <span className={styles.idPill}>{user.empid}</span>}
            </div>
            <h1>Welcome, {user?.name?.split(" ")[0] || "HR Lead"}</h1>
            <p>Real-time people operations, onboarding compliance, hiring, and payroll health.</p>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              {isRefreshing ? "Syncing..." : "Refresh"}
            </button>

            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={handleExportCSV}
              disabled={isLoading || employees.length === 0}
            >
              <Download size={15} /> Export CSV
            </button>

            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => navigate("/hr/onboarding")}
            >
              <UserPlus size={15} /> Manage Onboarding
            </button>
          </div>
        </header>

        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <div className={styles.healthRow}>
              <ChartCardSkeleton height={180} />
              <ChartCardSkeleton height={180} />
            </div>
            <div className={styles.opsRow}>
              <SkeletonBlock height="210px" radius="16px" />
              <SkeletonBlock height="210px" radius="16px" />
              <SkeletonBlock height="210px" radius="16px" />
            </div>
          </>
        ) : (
          <>
            {/* TOP 4 KPI CARDS */}
            <section className={styles.kpiGrid}>
              <div
                className={styles.kpiCard}
                onClick={() => navigate("/hr/people")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiIcon}><Users size={20} /></span>
                  <span className={styles.kpiPillGood}>{metrics.jobsCount} Open Roles</span>
                </div>
                <span className={styles.kpiTitle}>Total Active Employees</span>
                <strong className={styles.kpiValue}>{metrics.totalActive}</strong>
                <small className={styles.kpiSub}>Active workforce across departments</small>
              </div>

              <div
                className={styles.kpiCard}
                onClick={() => navigate("/hr/onboarding")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiIcon}><UserPlus size={20} /></span>
                  <span className={styles.kpiPillBlue}>Last 30 days</span>
                </div>
                <span className={styles.kpiTitle}>New Joinees</span>
                <strong className={styles.kpiValue}>{metrics.newJoineesCount}</strong>
                <small className={styles.kpiSub}>
                  {metrics.onboardingIncompleteCount} awaiting completion
                </small>
              </div>

              <div
                className={styles.kpiCard}
                onClick={() => navigate("/hr/onboarding")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiIcon}><CreditCard size={20} /></span>
                  <span className={styles.kpiPillWarn}>
                    {metrics.payrollPendingCount} Pending
                  </span>
                </div>
                <span className={styles.kpiTitle}>Payroll Pending</span>
                <strong className={styles.kpiValue}>
                  ₹{metrics.pendingPayrollAmount.toLocaleString("en-IN")}
                </strong>
                <small className={styles.kpiSub}>
                  {metrics.payrollPendingCount} employee approvals left
                </small>
              </div>

              <div
                className={styles.kpiCard}
                onClick={() => navigate("/hr/onboarding")}
              >
                <div className={styles.kpiTop}>
                  <span className={styles.kpiIcon}><CheckCircle2 size={20} /></span>
                  <span className={styles.kpiPillGood}>Compliance</span>
                </div>
                <span className={styles.kpiTitle}>Onboarding Completion</span>
                <strong className={styles.kpiValue}>{metrics.onboardingPercent}%</strong>
                <small className={styles.kpiSub}>
                  {metrics.docsVerified}/{metrics.totalActive} KYC docs verified
                </small>
              </div>
            </section>

            {/* HEALTH & SENTIMENT */}
            <section className={styles.healthRow}>
              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Organizational Health</h3>
                    <p>Live evaluation, retention, and ticket resolution snapshot</p>
                  </div>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => navigate("/hr/people")}
                  >
                    People Directory <ArrowUpRight size={14} />
                  </button>
                </div>

                <div className={styles.healthStats}>
                  <div className={styles.statBlock}>
                    <strong className={styles.statBlue}>
                      {metrics.avgSatisfaction}
                      <span>%</span>
                    </strong>
                    <span>Org Health Score</span>
                  </div>
                  <div className={styles.statDivider} />
                  <div className={styles.statBlock}>
                    <strong className={styles.statRed}>{metrics.openTickets}</strong>
                    <span>Open Tickets / Grievances</span>
                  </div>
                  <div className={styles.statDivider} />
                  <div className={styles.statBlock}>
                    <strong className={styles.statAmber}>
                      {metrics.attritionPercent}%
                    </strong>
                    <span>Offboarded Ratio</span>
                  </div>
                </div>
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Workforce Pulse Sentiment</h3>
                    <p>Based on live performance &amp; HR reviews</p>
                  </div>
                  <Smile size={18} className={styles.accentIcon} />
                </div>

                <div className={styles.pulseRows}>
                  <div className={styles.pulseRow}>
                    <div className={styles.pulseLabels}>
                      <span>Positive (≥ 70%)</span>
                      <strong>{metrics.positivePct}%</strong>
                    </div>
                    <div className={styles.track}>
                      <div
                        className={`${styles.fill} ${styles.fillBlue}`}
                        style={{ width: `${metrics.positivePct}%` }}
                      />
                    </div>
                  </div>

                  <div className={styles.pulseRow}>
                    <div className={styles.pulseLabels}>
                      <span>Neutral (45–69%)</span>
                      <strong>{metrics.neutralPct}%</strong>
                    </div>
                    <div className={styles.track}>
                      <div
                        className={`${styles.fill} ${styles.fillSlate}`}
                        style={{ width: `${metrics.neutralPct}%` }}
                      />
                    </div>
                  </div>

                  <div className={styles.pulseRow}>
                    <div className={styles.pulseLabels}>
                      <span>Needs Support (&lt; 45%)</span>
                      <strong>{metrics.negativePct}%</strong>
                    </div>
                    <div className={styles.track}>
                      <div
                        className={`${styles.fill} ${styles.fillRed}`}
                        style={{ width: `${metrics.negativePct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ACTION CENTER, LEAVES & EXITS, DOC VERIFICATION */}
            <section className={styles.opsRow}>
              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div className={styles.titleWithIcon}>
                    <AlertTriangle size={16} color="#f59e0b" />
                    <h3>HR Action Center</h3>
                  </div>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => navigate("/hr/support")}
                  >
                    Open Desk
                  </button>
                </div>

                <div className={styles.actionList}>
                  <div
                    className={`${styles.actionItem} ${styles.actionRed}`}
                    onClick={() => navigate("/hr/onboarding")}
                  >
                    <FileCheck2 size={16} />
                    <div>
                      <div className={styles.actionTop}>
                        <strong>Document Verification Gap</strong>
                        <span>Review</span>
                      </div>
                      <p>
                        {metrics.docsPending} active staff missing ID / passport upload.
                      </p>
                    </div>
                  </div>

                  <div
                    className={`${styles.actionItem} ${styles.actionAmber}`}
                    onClick={() => navigate("/hr/support")}
                  >
                    <Clock size={16} />
                    <div>
                      <div className={styles.actionTop}>
                        <strong>High Priority Support Queue</strong>
                        <span>Assign</span>
                      </div>
                      <p>
                        {metrics.urgentTickets} high/urgent tickets awaiting coordinator action.
                      </p>
                    </div>
                  </div>

                  <div
                    className={`${styles.actionItem} ${styles.actionBlue}`}
                    onClick={() => navigate("/hr/onboarding")}
                  >
                    <UserPlus size={16} />
                    <div>
                      <div className={styles.actionTop}>
                        <strong>Onboarding Stalled</strong>
                        <span>Nudge</span>
                      </div>
                      <p>
                        {metrics.onboardingIncompleteCount} hires have not finalized onboarding.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Leaves &amp; Exits</h3>
                    <p>Today&apos;s absences &amp; offboarding</p>
                  </div>
                </div>

                <div className={styles.splitMetrics}>
                  <div>
                    <strong className={styles.bigBlue}>{metrics.onLeaveToday}</strong>
                    <span>ON LEAVE / ABSENT TODAY</span>
                  </div>
                  <div className={styles.hDivider} />
                  <div>
                    <strong className={styles.bigRed}>{metrics.terminatedCount}</strong>
                    <span>EXITED / OFFBOARDED</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.cardCtaBtn}
                  onClick={() => navigate("/hr/onboarding")}
                >
                  Manage Exits &amp; Access
                </button>
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Compliance &amp; Docs</h3>
                    <p>KYC and policy handbook status</p>
                  </div>
                </div>

                <div className={styles.docList}>
                  <div className={styles.docRow}>
                    <span>Verified Documents</span>
                    <strong className={styles.goodText}>{metrics.docsVerified}</strong>
                  </div>
                  <div className={styles.docRow}>
                    <span>Missing Gov ID / KYC</span>
                    <strong className={styles.warnText}>{metrics.docsPending}</strong>
                  </div>
                  <div className={styles.docRow}>
                    <span>Policy Handbook Pending</span>
                    <strong className={styles.dangerText}>{metrics.policyUnsigned}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.cardCtaBtn}
                  onClick={() => navigate("/hr/onboarding")}
                >
                  Review Compliance Queue
                </button>
              </div>
            </section>

            {/* PIPELINE, PAYROLL CYCLE & TICKETS */}
            <section className={styles.pipelineRow}>
              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Onboarding Pipeline by Department</h3>
                    <p>Completion rate per team</p>
                  </div>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => navigate("/hr/hiring")}
                  >
                    <Briefcase size={13} /> {metrics.jobsCount} Open Roles
                  </button>
                </div>

                {metrics.pipeline.length === 0 ? (
                  <p className={styles.mutedText}>No department data yet.</p>
                ) : (
                  <div className={styles.pipelineList}>
                    {metrics.pipeline.map((p) => (
                      <div className={styles.pipelineItem} key={p.dept}>
                        <div className={styles.pipelineTop}>
                          <span>
                            {p.dept} ({p.count})
                          </span>
                          <strong>{p.percent}%</strong>
                        </div>
                        <div className={styles.track}>
                          <div
                            className={`${styles.fill} ${styles.fillBlue}`}
                            style={{ width: `${p.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Payroll Cycle</h3>
                    <p>Monthly disbursement completion</p>
                  </div>
                </div>

                <div className={styles.payrollCenter}>
                  <div className={styles.ringWrap}>
                    <svg width="112" height="112" viewBox="0 0 112 112">
                      <circle
                        cx="56"
                        cy="56"
                        r="44"
                        fill="none"
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="10"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r="44"
                        fill="none"
                        stroke="#2563eb"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 44}
                        strokeDashoffset={
                          2 * Math.PI * 44 * (1 - metrics.payrollPercent / 100)
                        }
                        transform="rotate(-90 56 56)"
                      />
                    </svg>
                    <span className={styles.ringLabel}>
                      {metrics.payrollPercent}%
                    </span>
                  </div>
                  <strong className={styles.payrollTitle}>Processed</strong>
                  <span className={styles.payrollSub}>
                    Monthly Total: ₹{metrics.totalPayrollAmount.toLocaleString("en-IN")}
                  </span>
                </div>

                <button
                  type="button"
                  className={styles.cardCtaBtn}
                  onClick={() => navigate("/hr/onboarding")}
                >
                  Open Payroll Batch
                </button>
              </div>

              <div className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>Ticket &amp; Grievance Desk</h3>
                    <p>Live workspace ticket volume</p>
                  </div>
                  <Ticket size={16} color="#93c5fd" />
                </div>

                <div className={styles.docList}>
                  <div className={styles.docRow}>
                    <span>Open</span>
                    <strong>{metrics.openTickets}</strong>
                  </div>
                  <div className={styles.docRow}>
                    <span>In Progress</span>
                    <strong className={styles.blueText}>{metrics.progressTickets}</strong>
                  </div>
                  <div className={styles.docRow}>
                    <span>High / Urgent Active</span>
                    <strong className={styles.dangerText}>{metrics.urgentTickets}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.cardCtaBtn}
                  onClick={() => navigate("/hr/support")}
                >
                  Open Ticket Console
                </button>
              </div>
            </section>

            {/* PERFORMANCE RISK MONITOR */}
            <section className={styles.panelCard}>
              <div className={styles.cardHeader}>
                <div className={styles.titleWithIcon}>
                  <Gauge size={18} color="#818cf8" />
                  <h3>Workforce Risk Monitor</h3>
                </div>
                <button
                  type="button"
                  className={styles.linkBtn}
                  onClick={() => navigate("/hr/people")}
                >
                  Inspect People <ArrowUpRight size={14} />
                </button>
              </div>

              <div className={styles.riskGrid}>
                <div className={styles.riskTile}>
                  <span className={styles.riskLabel}>
                    <TrendingDown size={13} /> BELOW SCORE THRESHOLD
                  </span>
                  <div className={styles.riskNumRow}>
                    <strong>{metrics.belowThreshold}</strong>
                    <small>Employees (&lt; 40 pts)</small>
                  </div>
                  <p>Eligible for coaching &amp; HR review check-in.</p>
                </div>

                <div className={styles.riskTile}>
                  <span className={`${styles.riskLabel} ${styles.riskWarn}`}>
                    <ShieldAlert size={13} /> COMPLIANCE &amp; RED FLAGS
                  </span>
                  <div className={styles.riskNumRow}>
                    <strong>{metrics.redFlagsCount}</strong>
                    <small>Recorded Flags</small>
                  </div>
                  <p>Missed standups, overdue tasks, or SLA warnings.</p>
                </div>

                <div className={styles.riskTile}>
                  <span className={`${styles.riskLabel} ${styles.riskGood}`}>
                    <CheckCircle2 size={13} /> HIRING PIPELINE
                  </span>
                  <div className={styles.riskNumRow}>
                    <strong>{metrics.jobsCount}</strong>
                    <small>Active Job Openings</small>
                  </div>
                  <p>Manage requisitions inside the Hiring &amp; Openings view.</p>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
