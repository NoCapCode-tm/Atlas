import React, { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import styles from "../styles/ManagerAnnouncements.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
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
import { getManagedProjects, normalizeId } from "../utils/managerScope";

export default function ManagerAnnouncements() {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [ackedIds, setAckedIds] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    message: "",
    priority: "Normal",
    type: "General Announcement",
    audience: "All Employees",
    selectedTeams: [],
    banner: true,
    push: true,
    email: false,
  });

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "announcements",
    "projects",
    "employees",
  ]);

  const user = data.user;
  const announcements = useMemo(
    () => (Array.isArray(data.announcements) ? data.announcements : []),
    [data.announcements]
  );
  const projects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  const managedProjects = useMemo(
    () => getManagedProjects(projects, user),
    [projects, user]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((a) => {
      if (priorityFilter !== "ALL" && a.priority !== priorityFilter) return false;
      if (
        q &&
        !`${a.title || ""} ${a.details || ""} ${a.scheduledby || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [announcements, priorityFilter, search]);

  const handleAcknowledge = async (ann) => {
    try {
      await apiClient.post("employee/acknowledged", {
        announcementId: ann._id,
        userId: user?._id,
      });
      setAckedIds((p) => (p.includes(ann._id) ? p : [...p, ann._id]));
      notifySuccess("Acknowledged broadcast");
    } catch (err) {
      notifyError(err, "Could not acknowledge");
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      notifyError("Title and broadcast message are required");
      return;
    }
    if (form.audience === "Specific Teams" && form.selectedTeams.length === 0) {
      notifyError("Select at least one team / project");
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
      notifySuccess("Announcement published to selected audience");
      setCreateOpen(false);
      setForm({
        title: "",
        message: "",
        priority: "Normal",
        type: "General Announcement",
        audience: "All Employees",
        selectedTeams: [],
        banner: true,
        push: true,
        email: false,
      });
    } catch (err) {
      notifyError(err, "Failed to publish announcement");
    } finally {
      setSubmitting(false);
    }
  };

  const availableTeams = managedProjects.length ? managedProjects : projects;

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Team Announcements</h1>
            <p>Broadcast sprint updates to your squads and read company notices.</p>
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
              <Plus size={16} /> Publish Update
            </button>
          </div>
        </header>

        <section className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Search size={15} />
            <input
              type="text"
              placeholder="Search announcements..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className={styles.filterWrap}>
            <AdminSelect
              size="sm"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={[
                { value: "ALL", label: "All Priorities" },
                { value: "Critical", label: "Critical" },
                { value: "High", label: "High" },
                { value: "Normal", label: "Normal" },
              ]}
            />
          </div>
        </section>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <SkeletonBlock width="100%" height="120px" radius="16px" />
            <SkeletonBlock width="100%" height="120px" radius="16px" />
            <SkeletonBlock width="100%" height="120px" radius="16px" />
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyCard}>
            <Megaphone size={34} />
            <h3>No announcements found</h3>
            <p>Publish your first update for your squad above.</p>
          </div>
        ) : (
          <div className={styles.list}>
            {filtered.map((a) => {
              const sender = employees.find((e) => e.name === a.scheduledby);
              const av = getUserAvatar(sender);
              const acked = ackedIds.includes(a._id);
              return (
                <article key={a._id} className={styles.card}>
                  <div className={styles.avatar}>
                    {av ? (
                      <img
                        src={buildFileUrl(av)}
                        alt={a.scheduledby || "Sender"}
                        className={styles.avatarImg}
                      />
                    ) : (
                      getInitials(a.scheduledby || "W")
                    )}
                  </div>

                  <div className={styles.body}>
                    <div className={styles.cardTop}>
                      <div className={styles.badges}>
                        <span
                          className={`${styles.prioPill} ${
                            styles[(a.priority || "normal").toLowerCase()] || ""
                          }`}
                        >
                          {a.priority || "Normal"}
                        </span>
                        <span className={styles.typePill}>
                          {a.type || "Announcement"}
                        </span>
                        <span className={styles.audPill}>
                          {a?.audience?.name || "All Employees"}
                        </span>
                      </div>
                      <span className={styles.date}>
                        {formatDateTimeShort(a.createdon || a.createdAt)}
                      </span>
                    </div>

                    <h3>{a.title}</h3>
                    <p>{a.details}</p>

                    <div className={styles.cardFoot}>
                      <span className={styles.by}>
                        By <strong>{a.scheduledby || "Workspace Admin"}</strong> ·{" "}
                        {a.readby || 0} acknowledged
                      </span>
                      <button
                        type="button"
                        className={`${styles.ackBtn} ${
                          acked ? styles.acked : ""
                        }`}
                        disabled={acked}
                        onClick={() => handleAcknowledge(a)}
                      >
                        <CheckCircle2 size={14} />{" "}
                        {acked ? "Acknowledged" : "Acknowledge"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {createOpen && (
          <div className={styles.overlay} onClick={() => setCreateOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handlePublish}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Publish Team Announcement</h2>
                  <p>Notify teams via banner, push, or email.</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Headline *</label>
                <input
                  type="text"
                  placeholder="e.g. Sprint 14 Freeze & QA Checklist"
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
                      { value: "Normal", label: "Normal" },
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
                      { value: "General Announcement", label: "General Update" },
                      { value: "Recognition", label: "Recognition" },
                      { value: "Warning/Inquiry", label: "Action Required" },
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
                      { value: "Specific Teams", label: "Specific Projects" },
                    ]}
                  />
                </div>
              </div>

              {form.audience === "Specific Teams" && (
                <div className={styles.field}>
                  <label>Select Target Projects ({form.selectedTeams.length})</label>
                  <div className={styles.teamChips}>
                    {availableTeams.map((proj) => {
                      const pid = normalizeId(proj);
                      const active = form.selectedTeams.includes(pid);
                      return (
                        <button
                          type="button"
                          key={pid}
                          className={`${styles.teamChip} ${
                            active ? styles.teamChipActive : ""
                          }`}
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              selectedTeams: active
                                ? p.selectedTeams.filter((i) => i !== pid)
                                : [...p.selectedTeams, pid],
                            }))
                          }
                        >
                          {proj.projectname} {active && <Check size={12} />}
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
                  placeholder="Write your announcement clearly..."
                  value={form.message}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, message: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.channels}>
                <label>
                  <input
                    type="checkbox"
                    checked={form.banner}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, banner: e.target.checked }))
                    }
                  />{" "}
                  Dashboard Banner
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.push}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, push: e.target.checked }))
                    }
                  />{" "}
                  In-App Feed
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.email}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, email: e.target.checked }))
                    }
                  />{" "}
                  Email Alert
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
