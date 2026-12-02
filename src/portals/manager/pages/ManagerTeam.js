import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileText,
  RefreshCw,
  Search,
  Star,
  Users,
  X,
} from "lucide-react";
import styles from "../styles/ManagerTeam.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  getInitials,
  getUserAvatar,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import {
  getDateKey,
  getManagedProjects,
  getManagedSquad,
  getTodayKey,
  normalizeId,
} from "../utils/managerScope";

export default function ManagerTeam() {
  const [tab, setTab] = useState("squad");
  const [scope, setScope] = useState("mine");
  const [search, setSearch] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(12);
  const [comment, setComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "employees",
    "projects",
    "tasks",
    "attendance",
    "reports",
    "redflags",
    "reviews",
    "scores",
  ]);

  const user = data.user;
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );
  const allProjects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );
  const allTasks = useMemo(
    () => (Array.isArray(data.tasks) ? data.tasks.filter((t) => !t.deleted) : []),
    [data.tasks]
  );
  const attendance = useMemo(
    () => (Array.isArray(data.attendance) ? data.attendance : []),
    [data.attendance]
  );
  const reports = useMemo(
    () => (Array.isArray(data.reports) ? data.reports : []),
    [data.reports]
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

  const managedProjects = useMemo(
    () => getManagedProjects(allProjects, user),
    [allProjects, user]
  );
  const managedSquad = useMemo(
    () => getManagedSquad(employees, managedProjects, user),
    [employees, managedProjects, user]
  );

  const baseTeam = useMemo(() => {
    if (scope === "all") {
      return employees.filter((e) => e?.designation?.name !== "Administrator");
    }
    return managedSquad;
  }, [scope, employees, managedSquad]);

  const filteredTeam = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseTeam.filter((e) =>
      !q
        ? true
        : `${e.name || ""} ${e.empid || ""} ${e.role || ""} ${e.department || ""}`
            .toLowerCase()
            .includes(q)
    );
  }, [baseTeam, search]);

  const todayKey = getTodayKey();
  const teamIds = useMemo(
    () => new Set(baseTeam.map((e) => normalizeId(e))),
    [baseTeam]
  );

  const scopedReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...reports]
      .filter((r) => scope === "all" || teamIds.has(normalizeId(r.user)))
      .filter((r) => {
        if (!q) return true;
        const emp = employees.find((e) => normalizeId(e) === normalizeId(r.user));
        return `${emp?.name || ""} ${r.summary || ""}`.toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  }, [reports, scope, teamIds, search, employees]);

  const scopedRedFlags = useMemo(
    () =>
      redflags.filter((rf) => scope === "all" || teamIds.has(normalizeId(rf.user))),
    [redflags, scope, teamIds]
  );

  const kpis = useMemo(() => {
    const presentCount = baseTeam.filter((emp) =>
      attendance.some(
        (a) =>
          normalizeId(a.user) === normalizeId(emp) &&
          getDateKey(a.date) === todayKey &&
          a.status === "Present"
      )
    ).length;

    const standupToday = new Set(
      reports
        .filter(
          (r) =>
            getDateKey(r.date) === todayKey &&
            (scope === "all" || teamIds.has(normalizeId(r.user)))
        )
        .map((r) => normalizeId(r.user))
    ).size;

    const reviewedCount = new Set(
      reviews
        .filter((rv) => scope === "all" || teamIds.has(normalizeId(rv.user)))
        .map((rv) => normalizeId(rv.user))
    ).size;

    return {
      totalMembers: baseTeam.length,
      presentCount,
      standupToday,
      reviewedCount,
    };
  }, [baseTeam, attendance, reports, reviews, todayKey, scope, teamIds]);

  const openReviewModal = (member) => {
    const existing = reviews.find(
      (rv) => normalizeId(rv.user) === normalizeId(member)
    );
    setReviewTarget(member);
    setRating(existing?.managerRating ?? 12);
    setComment(existing?.managerComment || "");
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget?._id) return;
    try {
      setSavingReview(true);
      const res = await apiClient.post("manager/review", {
        userId: reviewTarget._id,
        managerRating: Number(rating),
        managerComment: comment.trim(),
      });
      const saved = extractResponsePayload(res, "data");
      if (saved?._id) {
        upsertResourceItem("reviews", saved, { prepend: true });
      } else {
        refresh();
      }
      notifySuccess(`Saved performance review for ${reviewTarget.name}`);
      setReviewTarget(null);
    } catch (err) {
      notifyError(err, "Failed to submit performance review");
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Squad, Standups &amp; Reviews</h1>
            <p>
              Monitor daily attendance, verify standup reports, and submit team ratings.
            </p>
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
                <span>Team Size</span>
                <strong>{kpis.totalMembers}</strong>
                <small><Users size={13} /> Active contributors</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Present Today</span>
                <strong>{kpis.presentCount}</strong>
                <small><CheckCircle2 size={13} /> Attendance logged</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Standups Today</span>
                <strong>{kpis.standupToday}</strong>
                <small><FileText size={13} /> Daily reports</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Reviewed Members</span>
                <strong>{kpis.reviewedCount}</strong>
                <small><Award size={13} /> Manager evaluations</small>
              </div>
            </section>

            <section className={styles.toolbar}>
              <div className={styles.tabs}>
                {[
                  { key: "squad", label: `Squad (${filteredTeam.length})` },
                  { key: "standups", label: `Standups (${scopedReports.length})` },
                  { key: "flags", label: `Red Flags (${scopedRedFlags.length})` },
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

              <div className={styles.filterGroup}>
                <div className={styles.searchBox}>
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search member or summary..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className={styles.scopeWrap}>
                  <AdminSelect
                    size="sm"
                    value={scope}
                    onChange={setScope}
                    options={[
                      { value: "mine", label: "My Managed Squad" },
                      { value: "all", label: "All Employees" },
                    ]}
                  />
                </div>
              </div>
            </section>

            {tab === "squad" && (
              filteredTeam.length === 0 ? (
                <div className={styles.emptyCard}>
                  <Users size={32} />
                  <h3>No squad members in this scope</h3>
                  <p>Assign team members to a project or switch scope to All Employees.</p>
                </div>
              ) : (
                <div className={styles.grid}>
                  {filteredTeam.map((emp) => {
                    const av = getUserAvatar(emp);
                    const empTasks = allTasks.filter(
                      (t) => normalizeId(t.assignedto) === normalizeId(emp)
                    );
                    const done = empTasks.filter((t) => t.status === "Completed").length;
                    const inReview = empTasks.filter((t) => t.status === "In Review").length;
                    const present = attendance.some(
                      (a) =>
                        normalizeId(a.user) === normalizeId(emp) &&
                        getDateKey(a.date) === todayKey &&
                        a.status === "Present"
                    );
                    const sentStandup = reports.some(
                      (r) =>
                        normalizeId(r.user) === normalizeId(emp) &&
                        getDateKey(r.date) === todayKey
                    );
                    const latestReview = reviews.find(
                      (rv) => normalizeId(rv.user) === normalizeId(emp)
                    );
                    const empScore = scores.find(
                      (sc) => normalizeId(sc.user) === normalizeId(emp)
                    );

                    return (
                      <article key={emp._id} className={styles.memberCard}>
                        <div className={styles.memberTop}>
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
                          <div className={styles.memberInfo}>
                            <h3>{emp.name}</h3>
                            <span>
                              {emp.role || emp?.designation?.name || "Member"} ·{" "}
                              {emp.department || "General"}
                            </span>
                            <small>{getUserEmail(emp)}</small>
                          </div>
                        </div>

                        <div className={styles.badges}>
                          <span
                            className={`${styles.pill} ${
                              present ? styles.pillGood : styles.pillMuted
                            }`}
                          >
                            {present ? "Present Today" : "Not Punched In"}
                          </span>
                          <span
                            className={`${styles.pill} ${
                              sentStandup ? styles.pillGood : styles.pillWarn
                            }`}
                          >
                            {sentStandup ? "Standup Sent" : "Standup Pending"}
                          </span>
                        </div>

                        <div className={styles.statRow}>
                          <div>
                            <span>Tasks</span>
                            <strong>
                              {done}/{empTasks.length}
                            </strong>
                          </div>
                          <div>
                            <span>In Review</span>
                            <strong>{inReview}</strong>
                          </div>
                          <div>
                            <span>Rating</span>
                            <strong>
                              {latestReview?.managerRating !== undefined
                                ? `${latestReview.managerRating}/15`
                                : empScore?.totalScore !== undefined
                                ? `${empScore.totalScore}`
                                : "—"}
                            </strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={styles.reviewBtn}
                          onClick={() => openReviewModal(emp)}
                        >
                          <Star size={14} />{" "}
                          {latestReview ? "Update Review" : "Rate & Review"}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )
            )}

            {tab === "standups" && (
              scopedReports.length === 0 ? (
                <div className={styles.emptyCard}>
                  <FileText size={32} />
                  <h3>No standup reports found</h3>
                </div>
              ) : (
                <div className={styles.listStack}>
                  {scopedReports.slice(0, 25).map((rep) => {
                    const emp = employees.find(
                      (e) => normalizeId(e) === normalizeId(rep.user)
                    );
                    const av = getUserAvatar(emp);
                    return (
                      <div key={rep._id} className={styles.standupCard}>
                        <div className={styles.standupHead}>
                          <div className={styles.standupUser}>
                            <div className={styles.avatarSm}>
                              {av ? (
                                <img
                                  src={buildFileUrl(av)}
                                  alt={emp?.name || "Member"}
                                  className={styles.avatarSmImg}
                                />
                              ) : (
                                getInitials(emp?.name || "M")
                              )}
                            </div>
                            <div>
                              <strong>{emp?.name || "Team Member"}</strong>
                              <span>{emp?.role || emp?.department || "Employee"}</span>
                            </div>
                          </div>
                          <span className={styles.datePill}>
                            {formatDateShort(rep.date || rep.createdAt)}
                          </span>
                        </div>
                        <p className={styles.standupBody}>
                          {rep.summary || "Completed scheduled tasks."}
                        </p>
                        {Array.isArray(rep.subtasks) && rep.subtasks.length > 0 && (
                          <div className={styles.notesRow}>
                            {rep.subtasks.map((s, idx) => (
                              <span key={idx} className={styles.noteChip}>
                                {s.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {tab === "flags" && (
              scopedRedFlags.length === 0 ? (
                <div className={styles.emptyCard}>
                  <CheckCircle2 size={32} />
                  <h3>Zero active red flags</h3>
                  <p>Everyone in this scope is on track.</p>
                </div>
              ) : (
                <div className={styles.listStack}>
                  {scopedRedFlags.map((rf) => {
                    const emp = employees.find(
                      (e) => normalizeId(e) === normalizeId(rf.user)
                    );
                    return (
                      <div key={rf._id} className={styles.flagCard}>
                        <AlertTriangle size={18} className={styles.flagIcon} />
                        <div className={styles.flagBody}>
                          <strong>{rf.title || rf.reason || "Compliance Flag"}</strong>
                          <span>
                            {emp?.name || "Member"} · {rf.severity || "Alert"} ·{" "}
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

        {/* REVIEW MODAL */}
        {reviewTarget && (
          <div className={styles.overlay} onClick={() => setReviewTarget(null)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveReview}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Performance Review</h2>
                  <p>Evaluate {reviewTarget.name} (Manager score: 0 – 15)</p>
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
                  <label>Manager Rating</label>
                  <strong>{rating} / 15</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="0.5"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                />
              </div>

              <div className={styles.field}>
                <label>Feedback &amp; Coaching Notes</label>
                <textarea
                  rows={4}
                  placeholder="Delivery highlights, ownership quality, and next sprint focus..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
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
                  {savingReview ? "Saving..." : "Save Review"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
