import React, { useMemo, useState } from "react";
import styles from "../styles/Announcementpage.module.css";
import { Calendar, Megaphone, Plus, RefreshCw, Search, ShieldAlert, Users, X } from "lucide-react";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateTimeShort,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

export default function Announcementpage() {
  const [title, setTitle] = useState("");
  const [type, setType] = useState("General Announcement");
  const [message, setMessage] = useState("");
  const [audienceType, setAudienceType] = useState("All Employees");
  const [priority, setPriority] = useState("High");
  const [channels, setChannels] = useState({ banner: true, email: false, push: false });
  const [scheduleLater, setScheduleLater] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [overlay, setOverlay] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [teamsOverlayOpen, setTeamsOverlayOpen] = useState(false);
  const [peopleOverlayOpen, setPeopleOverlayOpen] = useState(false);
  const [selectedTeams, setSelectedTeams] = useState([]);
  const [selectedPeople, setSelectedPeople] = useState([]);
  const [teamSearch, setTeamSearch] = useState("");
  const [peopleSearch, setPeopleSearch] = useState("");

  const [historySearch, setHistorySearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "announcements",
    "projects",
    "employees",
    "redflags",
  ]);

  const announcements = Array.isArray(data.announcements) ? data.announcements : [];
  const teams = Array.isArray(data.projects) ? data.projects : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];
  const redFlags = Array.isArray(data.redflags) ? data.redflags : [];

  const toggleTeamSelect = (id) =>
    setSelectedTeams((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    );

  const togglePersonSelect = (id) =>
    setSelectedPeople((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    );

  const flaggedUserIds = useMemo(
    () =>
      [...new Set(redFlags.map((rf) => String(rf.userId?._id || rf.userId)).filter(Boolean))],
    [redFlags]
  );

  const handlePublish = async (e) => {
    e?.preventDefault?.();
    if (!title.trim() || !message.trim()) {
      notifyError("Announcement title and message are required");
      return;
    }
    if (!channels.banner && !channels.email && !channels.push) {
      notifyError("Select at least one delivery channel");
      return;
    }
    if (audienceType === "Specific Teams" && selectedTeams.length === 0) {
      notifyError("Select at least one team/project");
      return;
    }
    if (audienceType === "Individual Recipients" && selectedPeople.length === 0) {
      notifyError("Select at least one employee recipient");
      return;
    }

    try {
      setPublishing(true);
      const res = await apiClient.post("admin/announcement", {
        title: title.trim(),
        type,
        message: message.trim(),
        audience: audienceType,
        selectedTeams: audienceType === "Specific Teams" ? selectedTeams : [],
        selectedPeople: audienceType === "Individual Recipients" ? selectedPeople : [],
        priority,
        channels,
        scheduleAt: scheduleLater && scheduledAt ? scheduledAt : null,
      });

      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("announcements", created, { prepend: true });
      }
      notifySuccess("Announcement broadcast published");
      setTitle("");
      setMessage("");
      setAudienceType("All Employees");
      setSelectedTeams([]);
      setSelectedPeople([]);
      setScheduleLater(false);
      setScheduledAt("");
      setOverlay(false);
    } catch (err) {
      notifyError(err, "Could not publish announcement");
    } finally {
      setPublishing(false);
    }
  };

  const filteredAnnouncements = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return announcements.filter((a) => {
      const matchesSearch =
        !q ||
        a.title?.toLowerCase().includes(q) ||
        a.details?.toLowerCase().includes(q) ||
        a.scheduledby?.toLowerCase().includes(q);
      const matchesType = typeFilter === "All" || a.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [announcements, historySearch, typeFilter]);

  const filteredTeams = useMemo(
    () =>
      teams.filter((t) =>
        String(t?.projectname || "")
          .toLowerCase()
          .includes(teamSearch.toLowerCase())
      ),
    [teams, teamSearch]
  );

  const filteredPeople = useMemo(
    () =>
      employees.filter((u) =>
        String(u.name || "")
          .toLowerCase()
          .includes(peopleSearch.toLowerCase())
      ),
    [employees, peopleSearch]
  );

  const formatChannels = (a) => {
    if (Array.isArray(a.channels) && a.channels.length > 0) {
      return a.channels.join(", ");
    }
    return "Dashboard Banner";
  };

  return (
    <div className={styles.pageWrap}>
      <div className={styles.pageInner}>
        <div className={styles.topcontainer}>
          <div className={styles.topleft}>
            <div className={styles.topleft1}>Announcements</div>
            <div className={styles.topleft2}>
              Broadcast policy updates, operational alerts, and team-targeted reminders
            </div>
          </div>

          <div className={styles.topright}>
            <button
              type="button"
              className={styles.syncBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              {isRefreshing ? "Syncing..." : "Refresh"}
            </button>
            <button
              type="button"
              className={styles.topright1}
              onClick={() => setOverlay(true)}
            >
              <Plus size={16} /> Create Announcement
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={3} />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <>
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Total Broadcasts</span>
                <strong>{announcements.length}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Active Workforce</span>
                <strong>{employees.length}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Flagged Employees Today</span>
                <strong>{flaggedUserIds.length}</strong>
              </div>
            </div>

            <div className={styles.historyWrapper}>
              <div className={styles.historyTopBar}>
                <div>
                  <h2>Announcement History</h2>
                  <p>Delivered and scheduled broadcasts across company channels</p>
                </div>

                <div className={styles.historyControls}>
                  <div className={styles.searchWrap}>
                    <Search size={16} />
                    <input
                      type="text"
                      placeholder="Search broadcasts..."
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                    />
                  </div>
                  <div className={styles.typeFilterWrap}>
                    <AdminSelect
                      size="sm"
                      value={typeFilter}
                      onChange={setTypeFilter}
                      options={[
                        { label: "All Types", value: "All" },
                        "General Announcement",
                        "Important Update",
                        "Reminder",
                        "Warning/Inquiry",
                        "Emergency",
                      ]}
                    />
                  </div>
                </div>
              </div>

              {!filteredAnnouncements.length ? (
                <div className={styles.emptyHistory}>
                  <Megaphone size={32} />
                  <p>No announcements match your search or filter.</p>
                </div>
              ) : (
                <div className={styles.historyList}>
                  {filteredAnnouncements.map((a) => (
                    <div className={styles.historyCard1} key={a._id}>
                      <div className={styles.cardTop}>
                        <h3>{a.title}</h3>
                        <span className={`${styles.priorityPill} ${styles[a.priority?.toLowerCase()] || ""}`}>
                          {a.priority || "Normal"}
                        </span>
                      </div>
                      <span className={styles.typeTag}>{a.type}</span>
                      <p className={styles.cardMessage}>{a.details}</p>

                      <div className={styles.cardBottom}>
                        <span className={styles.channelText}>
                          <strong>Channels:</strong> {formatChannels(a)}
                        </span>
                        <span className={styles.audienceTag}>
                          <Users size={13} /> {a?.audience?.name || "All Employees"}
                        </span>
                      </div>

                      <div className={styles.dateRow}>
                        <span>By {a.scheduledby || "Admin"}</span>
                        <span>{formatDateTimeShort(a.createdon || a.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* CREATE ANNOUNCEMENT MODAL */}
      {overlay && (
        <div
          className={styles.overlay}
          onClick={() => !publishing && setOverlay(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.broadcastModal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePublish}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Megaphone size={18} />
                </div>
                <div>
                  <h2>Create Broadcast</h2>
                  <p className={styles.modalSub}>Deliver company announcements with priority targeting</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !publishing && setOverlay(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalField}>
              <label>Title *</label>
              <input
                className={styles.input}
                placeholder="Quarterly Townhall / Compliance Notice"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className={styles.doubleGrid}>
              <div className={styles.modalField}>
                <label>Type *</label>
                <AdminSelect
                  value={type}
                  onChange={setType}
                  options={[
                    "General Announcement",
                    "Important Update",
                    "Reminder",
                    "Warning/Inquiry",
                    "Emergency",
                  ]}
                />
              </div>

              <div className={styles.modalField}>
                <label>Priority *</label>
                <AdminSelect
                  value={priority}
                  onChange={setPriority}
                  options={["Low", "Medium", "High", "Critical"]}
                />
              </div>
            </div>

            <div className={styles.modalField}>
              <label>Message *</label>
              <textarea
                rows={4}
                className={styles.input}
                placeholder="Write clear broadcast instructions..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
            </div>

            <div className={styles.modalField}>
              <label>Target Audience *</label>
              <div className={styles.audienceRow}>
                {["All Employees", "Specific Teams", "Individual Recipients"].map((aud) => (
                  <button
                    type="button"
                    key={aud}
                    className={`${styles.audBtn} ${
                      audienceType === aud ? styles.audBtnActive : ""
                    }`}
                    onClick={() => setAudienceType(aud)}
                  >
                    {aud}
                  </button>
                ))}
              </div>

              {audienceType === "Specific Teams" && (
                <div
                  className={styles.selectAudienceCard}
                  onClick={() => setTeamsOverlayOpen(true)}
                >
                  <div className={styles.selectAudienceLeft}>
                    <Users size={16} /> Select Project Teams
                  </div>
                  <span className={styles.selectedCount}>
                    {selectedTeams.length} selected
                  </span>
                </div>
              )}

              {audienceType === "Individual Recipients" && (
                <div className={styles.individualRow}>
                  <div
                    className={styles.selectAudienceCard}
                    onClick={() => setPeopleOverlayOpen(true)}
                    style={{ flex: 1 }}
                  >
                    <div className={styles.selectAudienceLeft}>
                      <Users size={16} /> Select Recipients
                    </div>
                    <span className={styles.selectedCount}>
                      {selectedPeople.length} selected
                    </span>
                  </div>
                  {flaggedUserIds.length > 0 && (
                    <button
                      type="button"
                      className={styles.flaggedQuickBtn}
                      onClick={() => setSelectedPeople(flaggedUserIds)}
                    >
                      <ShieldAlert size={14} /> Select Flagged ({flaggedUserIds.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className={styles.modalField}>
              <label>Delivery Channels</label>
              <div className={styles.channelPills}>
                {[
                  { key: "banner", label: "Dashboard Banner" },
                  { key: "email", label: "Email Notification" },
                  { key: "push", label: "In-App Push Notification" },
                ].map((ch) => (
                  <label key={ch.key} className={styles.channelCheck}>
                    <input
                      type="checkbox"
                      checked={Boolean(channels[ch.key])}
                      onChange={() =>
                        setChannels((prev) => ({ ...prev, [ch.key]: !prev[ch.key] }))
                      }
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className={styles.scheduleRow}>
              <label className={styles.channelCheck}>
                <input
                  type="checkbox"
                  checked={scheduleLater}
                  onChange={(e) => setScheduleLater(e.target.checked)}
                />
                <span>
                  <Calendar size={14} /> Schedule Delivery
                </span>
              </label>
              {scheduleLater && (
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                />
              )}
            </div>

            <div className={styles.footer}>
              <button
                type="button"
                className={styles.draftBtn}
                onClick={() => !publishing && setOverlay(false)}
                disabled={publishing}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.createBtn}
                disabled={publishing}
              >
                {publishing ? "Publishing..." : "Publish Broadcast"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TEAMS PICKER */}
      {teamsOverlayOpen && (
        <div
          className={styles.overlay}
          onClick={() => setTeamsOverlayOpen(false)}
        >
          <div className={styles.pickerModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Users size={18} />
                </div>
                <div>
                  <h3>Select Project Teams</h3>
                  <p className={styles.modalSub}>{selectedTeams.length} teams selected</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setTeamsOverlayOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <input
              className={styles.input}
              placeholder="Search project teams..."
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
            />
            <div className={styles.pickerList}>
              {filteredTeams.map((t) => (
                <label key={t._id} className={styles.pickerItem}>
                  <input
                    type="checkbox"
                    checked={selectedTeams.includes(t._id)}
                    onChange={() => toggleTeamSelect(t._id)}
                  />
                  <span>{t.projectname}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              className={styles.createBtn}
              onClick={() => setTeamsOverlayOpen(false)}
            >
              Done ({selectedTeams.length})
            </button>
          </div>
        </div>
      )}

      {/* PEOPLE PICKER */}
      {peopleOverlayOpen && (
        <div
          className={styles.overlay}
          onClick={() => setPeopleOverlayOpen(false)}
        >
          <div className={styles.pickerModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Users size={18} />
                </div>
                <div>
                  <h3>Select Recipients</h3>
                  <p className={styles.modalSub}>{selectedPeople.length} members selected</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setPeopleOverlayOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <input
              className={styles.input}
              placeholder="Search employees..."
              value={peopleSearch}
              onChange={(e) => setPeopleSearch(e.target.value)}
            />
            <div className={styles.pickerList}>
              {filteredPeople.map((u) => (
                <label key={u._id} className={styles.pickerItem}>
                  <input
                    type="checkbox"
                    checked={selectedPeople.includes(u._id)}
                    onChange={() => togglePersonSelect(u._id)}
                  />
                  <span>
                    {u.name} ({u.role || u?.designation?.name || "Employee"})
                  </span>
                </label>
              ))}
            </div>
            <button
              type="button"
              className={styles.createBtn}
              onClick={() => setPeopleOverlayOpen(false)}
            >
              Done ({selectedPeople.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
