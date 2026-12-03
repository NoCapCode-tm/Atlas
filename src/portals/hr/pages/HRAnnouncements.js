import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import styles from "../styles/HRAnnouncements.module.css";
import {
  useAdminData,
  useAdminResources,
} from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateTimeShort,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { SkeletonBlock } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";

const normalizeId = (val) => {
  if (!val) return "";
  if (typeof val === "string") return val;
  return String(val._id || val.id || "");
};

const INITIAL_FORM = {
  title: "",
  message: "",
  priority: "Medium",
  type: "General Announcement",
  audience: "All Employees",
  selectedTeams: [],
  selectedPeople: [],
  banner: true,
  push: true,
  email: false,
};

export default function HRAnnouncements() {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [ackedIds, setAckedIds] = useState([]);
  const [ackingId, setAckingId] = useState(null);
  const [failedAvatars, setFailedAvatars] = useState({});
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "announcements",
    "employees",
    "roles",
    "projects",
  ]);

  const user = data.user;
  const uid = normalizeId(user);

  const announcements = useMemo(
    () => (Array.isArray(data.announcements) ? data.announcements : []),
    [data.announcements]
  );
  const employees = useMemo(
    () =>
      (Array.isArray(data.employees) ? data.employees : []).filter(
        (e) => !e.deleted
      ),
    [data.employees]
  );
  const roles = useMemo(
    () => (Array.isArray(data.roles) ? data.roles : []),
    [data.roles]
  );
  const projects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );

  useEffect(() => {
    if (!createOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setCreateOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen]);

  const isAnnouncementAcked = (ann) => {
    if (ackedIds.includes(ann._id)) return true;
    if (!uid || !Array.isArray(ann.acknowledged)) return false;
    return ann.acknowledged.some(
      (entry) =>
        normalizeId(entry?.userid || entry?.user || entry) === uid &&
        entry?.status !== false
    );
  };

  const kpis = useMemo(() => {
    const highCritical = announcements.filter(
      (a) => a.priority === "High" || a.priority === "Critical"
    ).length;
    const ackedCount = announcements.filter((a) =>
      isAnnouncementAcked(a)
    ).length;
    const totalReads = announcements.reduce(
      (sum, a) =>
        sum +
        Math.max(
          Number(a.readby || 0),
          Array.isArray(a.acknowledged) ? a.acknowledged.length : 0
        ),
      0
    );
    return {
      total: announcements.length,
      highCritical,
      ackedCount,
      totalReads,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcements, ackedIds, uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((a) => {
      if (priorityFilter !== "ALL" && a.priority !== priorityFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && a.type !== typeFilter) {
        return false;
      }
      if (
        q &&
        !`${a.title || ""} ${a.details || ""} ${a.scheduledby || ""} ${
          a.type || ""
        }`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [announcements, priorityFilter, typeFilter, search]);

  const handleAcknowledge = async (ann) => {
    if (ackingId === ann._id || isAnnouncementAcked(ann)) return;
    try {
      setAckingId(ann._id);
      const res = await apiClient.post("employee/acknowledged", {
        announcementId: ann._id,
        userId: user?._id,
      });
      const updated = extractResponsePayload(res, "message");
      setAckedIds((prev) => (prev.includes(ann._id) ? prev : [...prev, ann._id]));
      if (updated?._id) {
        upsertResourceItem("announcements", updated);
      } else {
        upsertResourceItem("announcements", {
          ...ann,
          readby: Number(ann.readby || 0) + 1,
          acknowledged: [
            ...(Array.isArray(ann.acknowledged) ? ann.acknowledged : []),
            { userid: user?._id, status: true },
          ],
        });
      }
      notifySuccess("Policy broadcast acknowledged");
    } catch (err) {
      notifyError(err, "Could not acknowledge announcement");
    } finally {
      setAckingId(null);
    }
  };

  const toggleSelection = (field, id) => {
    setForm((prev) => {
      const active = prev[field].includes(id);
      return {
        ...prev,
        [field]: active
          ? prev[field].filter((item) => item !== id)
          : [...prev[field], id],
      };
    });
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      notifyError("Broadcast headline and message are required");
      return;
    }
    if (form.audience === "Specific Teams" && form.selectedTeams.length === 0) {
      notifyError("Select at least one role group or project team");
      return;
    }
    if (
      form.audience === "Individual Recipients" &&
      form.selectedPeople.length === 0
    ) {
      notifyError("Select at least one recipient");
      return;
    }
    if (!form.banner && !form.push && !form.email) {
      notifyError("Enable at least one delivery channel");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient.post("admin/announcement", {
        title: form.title.trim(),
        message: form.message.trim(),
        priority: form.priority,
        type: form.type,
        audience: form.audience,
        selectedTeams:
          form.audience === "Specific Teams" ? form.selectedTeams : [],
        selectedPeople:
          form.audience === "Individual Recipients" ? form.selectedPeople : [],
        channels: {
          banner: form.banner,
          push: form.push,
          email: form.email,
        },
      });
      const created = extractResponsePayload(res, "message");
      if (created?._id) {
        upsertResourceItem("announcements", created, { prepend: true });
      }
      notifySuccess("HR broadcast published");
      setCreateOpen(false);
      setForm(INITIAL_FORM);
    } catch (err) {
      notifyError(err, "Failed to publish HR broadcast");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>HR Policy &amp; Broadcasts</h1>
            <p>
              Publish company-wide policies, compliance reminders, and role-targeted notices.
            </p>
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
              className={styles.primaryBtn}
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={16} /> Publish Broadcast
            </button>
          </div>
        </header>

        <section className={styles.kpiRow}>
          <div className={styles.kpiCard}>
            <span>Total Broadcasts</span>
            <strong>{isLoading ? "—" : kpis.total}</strong>
            <small>Active workspace notices</small>
          </div>
          <div className={styles.kpiCard}>
            <span>High / Critical</span>
            <strong>{isLoading ? "—" : kpis.highCritical}</strong>
            <small>Urgent compliance or alerts</small>
          </div>
          <div className={styles.kpiCard}>
            <span>Your Acknowledged</span>
            <strong>
              {isLoading ? "—" : `${kpis.ackedCount}/${kpis.total || 0}`}
            </strong>
            <small>Signed off on policy feed</small>
          </div>
          <div className={styles.kpiCard}>
            <span>Total Acknowledgments</span>
            <strong>{isLoading ? "—" : kpis.totalReads}</strong>
            <small>Cumulative staff read receipts</small>
          </div>
        </section>

        <section className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Search size={15} />
            <input
              type="text"
              placeholder="Search policy title, author, or details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className={styles.filterGroup}>
            <div className={styles.filterWrap}>
              <AdminSelect
                size="sm"
                value={priorityFilter}
                onChange={setPriorityFilter}
                options={[
                  { value: "ALL", label: "All Priorities" },
                  { value: "Critical", label: "Critical" },
                  { value: "High", label: "High" },
                  { value: "Medium", label: "Medium" },
                  { value: "Low", label: "Low" },
                ]}
              />
            </div>
            <div className={styles.filterWrap}>
              <AdminSelect
                size="sm"
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: "ALL", label: "All Categories" },
                  { value: "General Announcement", label: "General Announcement" },
                  { value: "Important Update", label: "Important Update" },
                  { value: "Warning/Inquiry", label: "Warning / Inquiry" },
                  { value: "Motivational", label: "Recognition" },
                  { value: "Reminder", label: "Policy Reminder" },
                  { value: "Emergency", label: "Emergency" },
                ]}
              />
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <SkeletonBlock width="100%" height="132px" radius="16px" />
            <SkeletonBlock width="100%" height="132px" radius="16px" />
            <SkeletonBlock width="100%" height="132px" radius="16px" />
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyCard}>
            <Megaphone size={34} />
            <h3>No broadcasts match your filter</h3>
            <p>
              Publish a new HR policy notice or clear the search filters to view existing broadcasts.
            </p>
          </div>
        ) : (
          <div className={styles.list}>
            {filtered.map((ann) => {
              const sender = employees.find((e) => e.name === ann.scheduledby);
              const av = getUserAvatar(sender);
              const imgFailed = Boolean(failedAvatars[ann._id]);
              const acked = isAnnouncementAcked(ann);
              const ackCount = Math.max(
                Number(ann.readby || 0),
                Array.isArray(ann.acknowledged) ? ann.acknowledged.length : 0
              );
              const prioKey = (ann.priority || "medium").toLowerCase();

              return (
                <article key={ann._id} className={styles.card}>
                  <div className={styles.avatar}>
                    {av && !imgFailed ? (
                      <img
                        src={buildFileUrl(av)}
                        alt={ann.scheduledby || "Sender"}
                        className={styles.avatarImg}
                        onError={() =>
                          setFailedAvatars((prev) => ({
                            ...prev,
                            [ann._id]: true,
                          }))
                        }
                      />
                    ) : (
                      getInitials(ann.scheduledby || "HR")
                    )}
                  </div>

                  <div className={styles.body}>
                    <div className={styles.cardTop}>
                      <div className={styles.badges}>
                        <span
                          className={`${styles.prioPill} ${
                            styles[prioKey] || styles.medium
                          }`}
                        >
                          {ann.priority || "Medium"}
                        </span>
                        <span className={styles.typePill}>
                          {ann.type || "General Announcement"}
                        </span>
                        <span className={styles.audPill}>
                          <Users size={11} />{" "}
                          {ann?.audience?.name || "All Employees"}
                        </span>
                      </div>
                      <span className={styles.date}>
                        {formatDateTimeShort(ann.createdon || ann.createdAt)}
                      </span>
                    </div>

                    <h3>{ann.title}</h3>
                    <p className={styles.details}>{ann.details}</p>

                    {Array.isArray(ann.channels) && ann.channels.length > 0 && (
                      <div className={styles.channelPills}>
                        {ann.channels.map((ch) => (
                          <span key={ch} className={styles.channelTag}>
                            {ch}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className={styles.cardFoot}>
                      <span className={styles.by}>
                        Published by{" "}
                        <strong>{ann.scheduledby || "HR Operations"}</strong> ·{" "}
                        {ackCount} acknowledged
                      </span>
                      <button
                        type="button"
                        className={`${styles.ackBtn} ${
                          acked ? styles.acked : ""
                        }`}
                        disabled={acked || ackingId === ann._id}
                        onClick={() => handleAcknowledge(ann)}
                      >
                        <CheckCircle2 size={14} />{" "}
                        {acked
                          ? "Acknowledged"
                          : ackingId === ann._id
                          ? "Saving..."
                          : "Acknowledge"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {createOpen && (
          <div
            className={styles.overlay}
            onClick={() => setCreateOpen(false)}
          >
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handlePublish}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Publish HR Broadcast</h2>
                  <p>
                    Deliver organization notices via dashboard banner, push feed, or email.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setCreateOpen(false)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Headline *</label>
                <input
                  type="text"
                  placeholder="e.g. Updated Leave Policy & Holiday Calendar"
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, title: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.row3}>
                <div className={styles.field}>
                  <label>Priority</label>
                  <AdminSelect
                    value={form.priority}
                    onChange={(v) => setForm((p) => ({ ...p, priority: v }))}
                    options={[
                      { value: "Low", label: "Low" },
                      { value: "Medium", label: "Medium" },
                      { value: "High", label: "High" },
                      { value: "Critical", label: "Critical" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Category</label>
                  <AdminSelect
                    value={form.type}
                    onChange={(v) => setForm((p) => ({ ...p, type: v }))}
                    options={[
                      {
                        value: "General Announcement",
                        label: "General Announcement",
                      },
                      { value: "Important Update", label: "Important Update" },
                      { value: "Warning/Inquiry", label: "Warning / Inquiry" },
                      { value: "Motivational", label: "Recognition" },
                      { value: "Reminder", label: "Policy Reminder" },
                      { value: "Emergency", label: "Emergency" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Audience</label>
                  <AdminSelect
                    value={form.audience}
                    onChange={(v) => setForm((p) => ({ ...p, audience: v }))}
                    options={[
                      { value: "All Employees", label: "All Employees" },
                      { value: "Specific Teams", label: "Specific Teams / Roles" },
                      {
                        value: "Individual Recipients",
                        label: "Individual Recipients",
                      },
                    ]}
                  />
                </div>
              </div>

              {form.audience === "Specific Teams" && (
                <div className={styles.field}>
                  <label>
                    Select Target Roles &amp; Project Teams (
                    {form.selectedTeams.length})
                  </label>
                  <div className={styles.teamChips}>
                    {roles.map((r) => {
                      const rid = normalizeId(r);
                      const active = form.selectedTeams.includes(rid);
                      return (
                        <button
                          type="button"
                          key={`role-${rid}`}
                          className={`${styles.teamChip} ${
                            active ? styles.teamChipActive : ""
                          }`}
                          onClick={() => toggleSelection("selectedTeams", rid)}
                        >
                          {r.rolename || "Role"} {active && <Check size={12} />}
                        </button>
                      );
                    })}
                    {projects.map((proj) => {
                      const pid = normalizeId(proj);
                      const active = form.selectedTeams.includes(pid);
                      return (
                        <button
                          type="button"
                          key={`proj-${pid}`}
                          className={`${styles.teamChip} ${
                            active ? styles.teamChipActive : ""
                          }`}
                          onClick={() => toggleSelection("selectedTeams", pid)}
                        >
                          {proj.projectname || "Team"}{" "}
                          {active && <Check size={12} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {form.audience === "Individual Recipients" && (
                <div className={styles.field}>
                  <label>
                    Select Employees ({form.selectedPeople.length})
                  </label>
                  <div className={styles.teamChips}>
                    {employees.map((emp) => {
                      const eid = normalizeId(emp);
                      const active = form.selectedPeople.includes(eid);
                      return (
                        <button
                          type="button"
                          key={eid}
                          className={`${styles.teamChip} ${
                            active ? styles.teamChipActive : ""
                          }`}
                          onClick={() => toggleSelection("selectedPeople", eid)}
                        >
                          {emp.name} ({emp.empid || "Staff"}){" "}
                          {active && <Check size={12} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={styles.field}>
                <label>Message *</label>
                <textarea
                  rows={4}
                  placeholder="Write clear policy details, deadlines, and points of contact..."
                  value={form.message}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, message: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.channels}>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.banner}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, banner: e.target.checked }))
                    }
                  />
                  <span>Dashboard Banner</span>
                </label>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.push}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, push: e.target.checked }))
                    }
                  />
                  <span>In-App Push Feed</span>
                </label>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.email}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, email: e.target.checked }))
                    }
                  />
                  <span>Email Notification</span>
                </label>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={submitting}
                >
                  <Bell size={14} />{" "}
                  {submitting ? "Publishing..." : "Publish Broadcast"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
