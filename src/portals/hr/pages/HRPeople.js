import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  Search,
  Send,
  Star,
  Users,
  X,
} from "lucide-react";
import styles from "../styles/HRPeople.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  formatHours,
  getInitials,
  getUserAvatar,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";

export default function HRPeople() {
  const [tab, setTab] = useState("directory");
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [reviewTarget, setReviewTarget] = useState(null);
  const [hrRating, setHrRating] = useState(4);
  const [hrComment, setHrComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const [mailTarget, setMailTarget] = useState(null);
  const [mailSubject, setMailSubject] = useState("");
  const [mailBody, setMailBody] = useState("");
  const [sendingMail, setSendingMail] = useState(false);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "attendance",
    "reviews",
    "redflags",
    "scores",
  ]);

  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );
  const attendance = useMemo(
    () => (Array.isArray(data.attendance) ? data.attendance : []),
    [data.attendance]
  );
  const reviews = useMemo(
    () => (Array.isArray(data.reviews) ? data.reviews : []),
    [data.reviews]
  );
  const redflags = useMemo(
    () => (Array.isArray(data.redflags) ? data.redflags : []),
    [data.redflags]
  );
  const scores = useMemo(
    () => (Array.isArray(data.scores) ? data.scores : []),
    [data.scores]
  );

  const departmentOptions = useMemo(() => {
    const depts = [
      ...new Set(
        employees.map((e) => e.department).filter(Boolean)
      ),
    ];
    return [
      { value: "ALL", label: "All Departments" },
      ...depts.map((d) => ({ value: d, label: d })),
    ];
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== "ALL" && e.department !== deptFilter) return false;
      if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
      if (
        q &&
        !`${e.name || ""} ${e.empid || ""} ${e.role || ""} ${getUserEmail(e)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [employees, deptFilter, statusFilter, search]);

  const todayKey = new Date().toISOString().split("T")[0];
  const presentToday = useMemo(
    () =>
      attendance.filter(
        (a) =>
          a?.date &&
          new Date(a.date).toISOString().split("T")[0] === todayKey &&
          a.status === "Present"
      ).length,
    [attendance, todayKey]
  );

  const onLeaveToday = useMemo(
    () =>
      attendance.filter(
        (a) =>
          a?.date &&
          new Date(a.date).toISOString().split("T")[0] === todayKey &&
          (a.status === "On Leave" || a.status === "Absent")
      ).length,
    [attendance, todayKey]
  );

  const openReviewModal = (emp) => {
    const existing = reviews.find(
      (r) => String(r.user?._id || r.user) === String(emp._id)
    );
    setReviewTarget(emp);
    setHrRating(existing?.hrRating ?? 4);
    setHrComment(existing?.hrComment || "");
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget?._id) return;
    try {
      setSavingReview(true);
      const res = await apiClient.post("hr/review", {
        userId: reviewTarget._id,
        hrRating: Number(hrRating),
        hrComment: hrComment.trim(),
      });
      const saved = extractResponsePayload(res, "data");
      if (saved?._id) {
        upsertResourceItem("reviews", saved, { prepend: true });
      } else {
        refresh();
      }
      notifySuccess(`Saved HR evaluation for ${reviewTarget.name}`);
      setReviewTarget(null);
    } catch (err) {
      notifyError(err, "Could not save HR evaluation");
    } finally {
      setSavingReview(false);
    }
  };

  const openMailModal = (emp) => {
    setMailTarget(emp);
    setMailSubject("");
    setMailBody("");
  };

  const handleSendMail = async (e) => {
    e.preventDefault();
    const to = getUserEmail(mailTarget);
    if (!to || to === "—") {
      notifyError("Employee does not have a valid email address");
      return;
    }
    if (!mailSubject.trim() || !mailBody.trim()) {
      notifyError("Subject and message body are required");
      return;
    }
    try {
      setSendingMail(true);
      await apiClient.post("admin/sendmail", {
        to,
        recipientName: mailTarget.name,
        subject: mailSubject.trim(),
        message: mailBody.trim(),
      });
      notifySuccess(`Email sent to ${mailTarget.name}`);
      setMailTarget(null);
    } catch (err) {
      notifyError(err, "Email delivery failed");
    } finally {
      setSendingMail(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Workforce Directory, Attendance &amp; Reviews</h1>
            <p>Inspect staff profiles, monitor attendance, log HR evaluations, and message employees.</p>
          </div>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={refresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
        </header>

        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <CardGridSkeleton count={6} />
          </>
        ) : (
          <>
            <section className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Total Workforce</span>
                <strong>{employees.length}</strong>
                <small><Users size={13} /> Active profiles</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Present Today</span>
                <strong>{presentToday}</strong>
                <small><CheckCircle2 size={13} /> Punched in today</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Leaves / Absent Today</span>
                <strong>{onLeaveToday}</strong>
                <small><Clock size={13} /> Recorded attendance</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Compliance Red Flags</span>
                <strong>{redflags.length}</strong>
                <small><AlertTriangle size={13} /> Active incidents</small>
              </div>
            </section>

            <section className={styles.toolbar}>
              <div className={styles.tabs}>
                {[
                  { key: "directory", label: `Directory (${filteredEmployees.length})` },
                  { key: "attendance", label: `Attendance (${attendance.length})` },
                  { key: "reviews", label: `HR Evaluations (${reviews.length})` },
                  { key: "flags", label: `Red Flags (${redflags.length})` },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`${styles.tabBtn} ${
                      tab === item.key ? styles.activeTab : ""
                    }`}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {tab === "directory" && (
                <div className={styles.filters}>
                  <div className={styles.searchBox}>
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Search name, ID, role, email..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className={styles.filterWrap}>
                    <AdminSelect
                      size="sm"
                      value={deptFilter}
                      onChange={setDeptFilter}
                      options={departmentOptions}
                    />
                  </div>
                  <div className={styles.filterWrap}>
                    <AdminSelect
                      size="sm"
                      value={statusFilter}
                      onChange={setStatusFilter}
                      options={[
                        { value: "ALL", label: "All Statuses" },
                        { value: "Full Time", label: "Full Time" },
                        { value: "Contractual", label: "Contractual" },
                        { value: "Active & Paid", label: "Active & Paid" },
                        { value: "Onboarding", label: "Onboarding" },
                        { value: "Terminated", label: "Terminated" },
                      ]}
                    />
                  </div>
                </div>
              )}
            </section>

            {tab === "directory" && (
              filteredEmployees.length === 0 ? (
                <div className={styles.emptyCard}>
                  <Users size={34} />
                  <h3>No employees match those filters</h3>
                </div>
              ) : (
                <div className={styles.grid}>
                  {filteredEmployees.map((emp) => {
                    const av = getUserAvatar(emp);
                    const empScore = scores.find(
                      (s) => String(s.userId?._id || s.userId) === String(emp._id)
                    );
                    const latestReview = reviews.find(
                      (r) => String(r.user?._id || r.user) === String(emp._id)
                    );
                    return (
                      <article key={emp._id} className={styles.card}>
                        <div className={styles.cardTop}>
                          <div className={styles.avatar}>
                            {av ? (
                              <img
                                src={buildFileUrl(av)}
                                alt={emp.name}
                                className={styles.avatarImg}
                              />
                            ) : (
                              getInitials(emp.name)
                            )}
                          </div>
                          <div className={styles.empMeta}>
                            <h3>{emp.name}</h3>
                            <span>
                              {emp.role || emp?.designation?.name || "Member"} ·{" "}
                              {emp.department || "General"}
                            </span>
                            <small>{getUserEmail(emp)}</small>
                          </div>
                        </div>

                        <div className={styles.badges}>
                          <span className={styles.pillMuted}>{emp.empid || "—"}</span>
                          <span className={styles.pillBlue}>{emp.status || "Onboarding"}</span>
                          <span
                            className={
                              emp?.onboarding?.status === "Completed"
                                ? styles.pillGood
                                : styles.pillWarn
                            }
                          >
                            {emp?.onboarding?.status || "Incomplete"}
                          </span>
                        </div>

                        <div className={styles.statsLine}>
                          <div>
                            <span>HR Rating</span>
                            <strong>
                              {latestReview?.hrRating !== undefined
                                ? `${latestReview.hrRating}/5`
                                : "—"}
                            </strong>
                          </div>
                          <div>
                            <span>Score</span>
                            <strong>
                              {empScore?.totalScore ?? empScore?.score ?? "—"}
                            </strong>
                          </div>
                          <div>
                            <span>Work Mode</span>
                            <strong>{emp?.workdetails?.mode || "Remote"}</strong>
                          </div>
                        </div>

                        <div className={styles.cardActions}>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => openReviewModal(emp)}
                          >
                            <Star size={13} /> Evaluate
                          </button>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => openMailModal(emp)}
                          >
                            <Mail size={13} /> Email
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            )}

            {tab === "attendance" && (
              <div className={styles.tableCard}>
                <div className={styles.desktopWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Time Logged</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.slice(0, 60).map((a) => {
                        const emp = employees.find(
                          (e) => String(e._id) === String(a.user)
                        );
                        return (
                          <tr key={a._id}>
                            <td>
                              <strong>{emp?.name || "Team Member"}</strong>
                              <span className={styles.subText}>
                                {emp?.department || "—"}
                              </span>
                            </td>
                            <td>{formatDateShort(a.date || a.createdAt)}</td>
                            <td>
                              <span
                                className={
                                  a.status === "Present"
                                    ? styles.pillGood
                                    : styles.pillWarn
                                }
                              >
                                {a.status || "Present"}
                              </span>
                            </td>
                            <td>{formatHours((a.timespent || 0) / 3600)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "reviews" && (
              reviews.length === 0 ? (
                <div className={styles.emptyCard}>
                  <Award size={34} />
                  <h3>No HR or Manager evaluations yet</h3>
                  <p>Open Directory and click Evaluate on any team member to begin.</p>
                </div>
              ) : (
                <div className={styles.reviewList}>
                  {reviews.map((rv) => {
                    const emp = employees.find(
                      (e) => String(e._id) === String(rv.user?._id || rv.user)
                    );
                    return (
                      <div key={rv._id} className={styles.reviewItem}>
                        <div className={styles.reviewHead}>
                          <div>
                            <strong>{emp?.name || "Team Member"}</strong>
                            <span>
                              {emp?.role || emp?.department || "Employee"} ·{" "}
                              {rv.date}
                            </span>
                          </div>
                          <div className={styles.ratingPills}>
                            <span className={styles.pillBlue}>
                              HR: {rv.hrRating ?? 0}/5
                            </span>
                            <span className={styles.pillGood}>
                              Manager: {rv.managerRating ?? 0}/15
                            </span>
                          </div>
                        </div>
                        {rv.hrComment && (
                          <p className={styles.reviewComment}>
                            <strong>HR Notes:</strong> {rv.hrComment}
                          </p>
                        )}
                        {rv.managerComment && (
                          <p className={styles.reviewComment}>
                            <strong>Manager Notes:</strong> {rv.managerComment}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {tab === "flags" && (
              redflags.length === 0 ? (
                <div className={styles.emptyCard}>
                  <CheckCircle2 size={34} />
                  <h3>Zero compliance red flags recorded</h3>
                </div>
              ) : (
                <div className={styles.reviewList}>
                  {redflags.map((rf) => {
                    const emp = employees.find(
                      (e) => String(e._id) === String(rf.userId?._id || rf.userId || rf.user)
                    );
                    return (
                      <div key={rf._id} className={styles.flagCard}>
                        <AlertTriangle size={18} color="#f87171" />
                        <div>
                          <strong>
                            {rf.title || (Array.isArray(rf.reason) ? rf.reason.join(", ") : rf.reason) || "Compliance Warning"}
                          </strong>
                          <span>
                            {emp?.name || "Employee"} · {rf.severity || "Alert"} ·{" "}
                            {formatDateShort(rf.date || rf.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </>
        )}

        {/* HR EVALUATION MODAL */}
        {reviewTarget && (
          <div className={styles.overlay} onClick={() => setReviewTarget(null)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveReview}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>HR Culture &amp; Policy Evaluation</h2>
                  <p>{reviewTarget.name} (Score scale: 0 – 5)</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setReviewTarget(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.ratingBox}>
                <div className={styles.ratingTop}>
                  <label>HR Rating</label>
                  <strong>{hrRating} / 5</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.5"
                  value={hrRating}
                  onChange={(e) => setHrRating(Number(e.target.value))}
                />
              </div>

              <div className={styles.field}>
                <label>HR Feedback &amp; Policy Notes</label>
                <textarea
                  rows={4}
                  placeholder="Communication, culture alignment, attendance punctuality..."
                  value={hrComment}
                  onChange={(e) => setHrComment(e.target.value)}
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setReviewTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={savingReview}
                >
                  {savingReview ? "Saving..." : "Submit Evaluation"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SEND EMAIL MODAL */}
        {mailTarget && (
          <div className={styles.overlay} onClick={() => setMailTarget(null)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSendMail}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Email {mailTarget.name}</h2>
                  <p>To: {getUserEmail(mailTarget)}</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setMailTarget(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Subject *</label>
                <input
                  type="text"
                  placeholder="e.g. Onboarding Document Verification Reminder"
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Message *</label>
                <textarea
                  rows={4}
                  placeholder="Write official HR notice or check-in..."
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setMailTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={sendingMail}
                >
                  <Send size={14} /> {sendingMail ? "Sending..." : "Send Email"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
