import React, { useMemo, useState } from "react";
import styles from "../CSS/EmployeeAnnouncementpage.module.css";
import { Check, CheckCircle2, Megaphone, RefreshCw, Search } from "lucide-react";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { CardGridSkeleton, KpiRowSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../Adminside/context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

export default function EmployeeAnnouncementpage() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [ackBusyId, setAckBusyId] = useState(null);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "announcements",
  ]);

  const user = data.user || null;
  const allAnnouncements = Array.isArray(data.announcements) ? data.announcements : [];

  const visibleAnnouncements = useMemo(() => {
    if (!user?._id) return [];
    return allAnnouncements.filter((a) => {
      const targetedAll = a?.audience?.name === "All Employees";
      const inUsers =
        Array.isArray(a?.audience?.includeUsers) &&
        a.audience.includeUsers.some((uid) => String(uid) === String(user._id));
      return targetedAll || inUsers;
    });
  }, [allAnnouncements, user?._id]);

  const isAcknowledged = (a) =>
    Boolean(
      a?.acknowledged?.some(
        (x) => String(x.userid) === String(user?._id) && x.status === true
      )
    );

  const unreadAnnouncements = useMemo(
    () => visibleAnnouncements.filter((a) => !isAcknowledged(a)),
    [visibleAnnouncements, user?._id]
  );

  const filteredAnnouncements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleAnnouncements.filter((a) => {
      const matchTab =
        activeFilter === "all" ||
        (activeFilter === "unread" && !isAcknowledged(a)) ||
        (activeFilter === "dashboard" &&
          a?.channels?.includes("Dashboard Banner")) ||
        (activeFilter === "email" &&
          a?.channels?.includes("Email Notification"));

      const matchPriority =
        priorityFilter === "All" || a?.priority === priorityFilter;

      const matchSearch =
        !q ||
        a?.title?.toLowerCase().includes(q) ||
        a?.details?.toLowerCase().includes(q) ||
        a?.scheduledby?.toLowerCase().includes(q);

      return matchTab && matchPriority && matchSearch;
    });
  }, [visibleAnnouncements, activeFilter, priorityFilter, search, user?._id]);

  const handleAcknowledge = async (announceItem) => {
    if (!user?._id || !announceItem?._id || isAcknowledged(announceItem)) return;
    try {
      setAckBusyId(announceItem._id);
      const res = await apiClient.post("employee/acknowledged", {
        user: user._id,
        id: announceItem._id,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("announcements", updated);
      } else {
        upsertResourceItem("announcements", {
          ...announceItem,
          readby: Number(announceItem.readby || 0) + 1,
          acknowledged: [
            ...(announceItem.acknowledged || []),
            { userid: user._id, status: true },
          ],
        });
      }
      notifySuccess("Announcement acknowledged");
    } catch (err) {
      notifyError(err, "Could not acknowledge announcement");
    } finally {
      setAckBusyId(null);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <div className={styles.header}>
          <div>
            <div className={styles.titleLine}>
              <h1>Announcements</h1>
              <span className={styles.unreadBadge}>
                {unreadAnnouncements.length} Unread
              </span>
            </div>
            <p className={styles.subtitle}>
              Company-wide notices, team updates, and policy acknowledgements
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
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={3} />
            <CardGridSkeleton count={4} />
          </div>
        ) : (
          <>
            {/* CONTROLS */}
            <div className={styles.controlsBar}>
              <div className={styles.tabsRow}>
                {[
                  { id: "all", label: `All (${visibleAnnouncements.length})` },
                  { id: "unread", label: `Unread (${unreadAnnouncements.length})` },
                  { id: "dashboard", label: "Dashboard Banner" },
                  { id: "email", label: "Email" },
                ].map((tabItem) => (
                  <button
                    type="button"
                    key={tabItem.id}
                    className={`${styles.filterBtn} ${
                      activeFilter === tabItem.id ? styles.active : ""
                    }`}
                    onClick={() => setActiveFilter(tabItem.id)}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>

              <div className={styles.rightFilters}>
                <div className={styles.searchBox}>
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search title, sender, message..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className={styles.priorityFilterWrap}>
                  <AdminSelect
                    size="sm"
                    value={priorityFilter}
                    onChange={setPriorityFilter}
                    options={[
                      { label: "All Priorities", value: "All" },
                      "Critical",
                      "High",
                      "Medium",
                      "Low",
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* FEED */}
            {filteredAnnouncements.length === 0 ? (
              <div className={styles.emptyState}>
                <Megaphone size={36} color="#64748b" />
                <h3>No matching announcements</h3>
                <p>Switch filters or check back later for new company broadcasts.</p>
              </div>
            ) : (
              <div className={styles.cardsStack}>
                {filteredAnnouncements.map((a) => {
                  const acked = isAcknowledged(a);
                  const prio = (a?.priority || "Medium").toLowerCase();
                  return (
                    <div
                      key={a._id}
                      className={`${styles.card} ${!acked ? styles.unreadCard : ""}`}
                    >
                      <div className={styles.iconWrap}>
                        <Megaphone size={20} />
                      </div>

                      <div className={styles.content}>
                        <div className={styles.topRow}>
                          <h3>{a?.title}</h3>
                          <span className={`${styles.prioPill} ${styles[prio] || ""}`}>
                            {a?.priority || "Normal"}
                          </span>
                          {a?.type && <span className={styles.typeChip}>{a.type}</span>}
                          <span className={styles.date}>
                            {formatDateShort(a?.createdon || a?.createdAt)}
                          </span>
                        </div>

                        <div className={styles.meta}>
                          <span className={styles.orgTag}>
                            {a?.audience?.name || "All Employees"}
                          </span>
                          <span className={styles.by}>
                            by {a?.scheduledby || "Workspace Admin"}
                          </span>
                        </div>

                        <p className={styles.message}>{a?.details}</p>

                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={`${styles.primaryBtn} ${
                              acked ? styles.acknowledgedBtn : ""
                            }`}
                            onClick={() => handleAcknowledge(a)}
                            disabled={acked || ackBusyId === a._id}
                          >
                            {acked ? (
                              <>
                                <CheckCircle2 size={15} /> Acknowledged
                              </>
                            ) : ackBusyId === a._id ? (
                              "Acknowledging..."
                            ) : (
                              <>
                                <Check size={15} /> Acknowledge
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
