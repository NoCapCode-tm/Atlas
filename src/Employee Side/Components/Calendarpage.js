import React, { useMemo, useState } from "react";
import styles from "../CSS/Calendarpage.module.css";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { ChartCardSkeleton, KpiRowSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../Adminside/context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

const toLocalKey = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const LEVEL_COLORS = {
  strong: "#10b981",
  good: "#6366f1",
  needs: "#f59e0b",
  missed: "#ef4444",
  future: "transparent",
};

export default function Calendarpage() {
  const today = new Date();
  const todayKey = toLocalKey(today);

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: "",
    category: "Meeting",
    date: todayKey,
    time: "10:00",
    description: "",
  });

  const { setResourceData } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "tasks",
    "attendance",
    "reports",
    "events",
  ]);

  const user = data.user || null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allAttendance = Array.isArray(data.attendance) ? data.attendance : [];
  const allReports = Array.isArray(data.reports) ? data.reports : [];
  const events = Array.isArray(data.events) ? data.events : [];

  const myTasks = useMemo(
    () => allTasks.filter((t) => String(t.assignedto) === String(user?._id)),
    [allTasks, user?._id]
  );

  const myAttendance = useMemo(
    () => allAttendance.filter((a) => String(a.user) === String(user?._id)),
    [allAttendance, user?._id]
  );

  const myReports = useMemo(
    () => allReports.filter((r) => String(r.user?._id || r.user) === String(user?._id)),
    [allReports, user?._id]
  );

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const monthLabel = new Date(currentYear, currentMonth).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const isCurrentOrFutureMonth =
    currentYear > today.getFullYear() ||
    (currentYear === today.getFullYear() && currentMonth >= today.getMonth());

  const calendarDays = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateObj = new Date(currentYear, currentMonth, day);
      const dateKey = toLocalKey(dateObj);
      const isFuture = dateKey > todayKey;

      const dayEvents = events.filter((ev) => toLocalKey(ev.date) === dateKey);
      const dayTasks = myTasks.filter((t) => t.dueAt && toLocalKey(t.dueAt) === dateKey);
      const report = myReports.find((r) => toLocalKey(r.createdAt || r.date) === dateKey);
      const hasAttendance = myAttendance.some((a) => a.date && toLocalKey(a.date) === dateKey);

      let level = "future";
      if (!isFuture) {
        if (!hasAttendance && !report) level = "missed";
        else if (!report) level = "needs";
        else if (dayTasks.length === 0 || dayTasks.every((t) => t.status === "Completed")) {
          level = "strong";
        } else {
          level = "good";
        }
      }

      return {
        day,
        dateKey,
        level,
        hasAttendance,
        report,
        dayEvents,
        dayTasks,
      };
    });
  }, [daysInMonth, currentYear, currentMonth, todayKey, events, myTasks, myReports, myAttendance]);

  const selectedDayInfo = useMemo(
    () =>
      calendarDays.find((d) => d.dateKey === selectedDateKey) || {
        dateKey: selectedDateKey,
        dayEvents: events.filter((ev) => toLocalKey(ev.date) === selectedDateKey),
        dayTasks: myTasks.filter((t) => t.dueAt && toLocalKey(t.dueAt) === selectedDateKey),
        report: myReports.find((r) => toLocalKey(r.createdAt || r.date) === selectedDateKey),
        hasAttendance: myAttendance.some((a) => a.date && toLocalKey(a.date) === selectedDateKey),
      },
    [calendarDays, selectedDateKey, events, myTasks, myReports, myAttendance]
  );

  const upcomingItems = useMemo(() => {
    const futureEvents = events
      .filter((ev) => toLocalKey(ev.date) >= todayKey && !ev.completed)
      .map((ev) => ({
        id: `ev-${ev._id}`,
        title: ev.title,
        meta: `${ev.category || "Event"}${ev.time ? ` · ${ev.time}` : ""}`,
        dateKey: toLocalKey(ev.date),
        type: "event",
      }));

    const upcomingTasks = myTasks
      .filter((t) => t.status !== "Completed" && t.dueAt && toLocalKey(t.dueAt) >= todayKey)
      .map((t) => ({
        id: `tk-${t._id}`,
        title: t.title,
        meta: `${t.priority || "Medium"} Task Due`,
        dateKey: toLocalKey(t.dueAt),
        type: "task",
      }));

    return [...futureEvents, ...upcomingTasks]
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(0, 6);
  }, [events, myTasks, todayKey]);

  const goPrevMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const goNextMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  const openScheduleModal = (dateKey = selectedDateKey) => {
    setEventForm({
      title: "",
      category: "Meeting",
      date: dateKey || todayKey,
      time: "10:00",
      description: "",
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!eventForm.title.trim() || !eventForm.date) {
      notifyError("Title and date are required");
      return;
    }
    try {
      setSavingEvent(true);
      const res = await apiClient.post("employee/events", {
        ...eventForm,
        title: eventForm.title.trim(),
      });
      const created = extractResponsePayload(res, "data");
      if (created) {
        setResourceData("events", (prev) => [...(Array.isArray(prev) ? prev : []), created]);
      }
      notifySuccess("Event added to your calendar");
      setEventModalOpen(false);
    } catch (err) {
      notifyError(err, "Failed to schedule event");
    } finally {
      setSavingEvent(false);
    }
  };

  const handleToggleEvent = async (ev) => {
    try {
      const nextDone = !ev.completed;
      setResourceData("events", (prev) =>
        (Array.isArray(prev) ? prev : []).map((item) =>
          String(item._id) === String(ev._id) ? { ...item, completed: nextDone } : item
        )
      );
      await apiClient.patch(`employee/events/${ev._id}`, { completed: nextDone });
    } catch (err) {
      notifyError(err, "Could not update event");
    }
  };

  const handleDeleteEvent = async (evId) => {
    try {
      setResourceData("events", (prev) =>
        (Array.isArray(prev) ? prev : []).filter((item) => String(item._id) !== String(evId))
      );
      await apiClient.delete(`employee/events/${evId}`);
      notifySuccess("Event removed");
    } catch (err) {
      notifyError(err, "Could not remove event");
    }
  };

  const monthStats = useMemo(() => {
    const strong = calendarDays.filter((d) => d.level === "strong").length;
    const reportsCount = calendarDays.filter((d) => Boolean(d.report)).length;
    const tasksCount = myTasks.filter(
      (t) =>
        t.dueAt &&
        new Date(t.dueAt).getMonth() === currentMonth &&
        new Date(t.dueAt).getFullYear() === currentYear
    ).length;
    const eventsCount = events.filter(
      (ev) =>
        ev.date &&
        new Date(ev.date).getMonth() === currentMonth &&
        new Date(ev.date).getFullYear() === currentYear
    ).length;
    return { strong, reportsCount, tasksCount, eventsCount };
  }, [calendarDays, myTasks, events, currentMonth, currentYear]);

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {/* HEADER */}
        <div className={styles.header}>
          <div>
            <h1>Work Calendar &amp; Schedule</h1>
            <p className={styles.subtitle}>
              Track daily standup streaks, task deadlines, and scheduled meetings
            </p>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.refreshBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              <span className={styles.hideMobile}>
                {isRefreshing ? "Syncing..." : "Refresh"}
              </span>
            </button>
            <button
              type="button"
              className={styles.addEventBtn}
              onClick={() => openScheduleModal(selectedDateKey)}
            >
              <Plus size={16} /> Add Event
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <div className={styles.layout}>
              <ChartCardSkeleton height={360} />
              <ChartCardSkeleton height={360} />
            </div>
          </div>
        ) : (
          <>
            {/* KPI SUMMARY */}
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Strong Days ({monthLabel.split(" ")[0]})</span>
                <strong style={{ color: "#34d399" }}>{monthStats.strong}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Standups Logged</span>
                <strong style={{ color: "#818cf8" }}>{monthStats.reportsCount}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Tasks Due This Month</span>
                <strong style={{ color: "#fbbf24" }}>{monthStats.tasksCount}</strong>
              </div>
              <div className={styles.kpiCard}>
                <span>Scheduled Events</span>
                <strong>{monthStats.eventsCount}</strong>
              </div>
            </div>

            <div className={styles.layout}>
              {/* CALENDAR GRID */}
              <div className={styles.calendarCard}>
                <div className={styles.calendarHeader}>
                  <h2>{monthLabel}</h2>
                  <div className={styles.navBtns}>
                    <button type="button" onClick={goPrevMonth} aria-label="Previous Month">
                      <ChevronLeft size={18} />
                    </button>
                    <button type="button" onClick={goNextMonth} aria-label="Next Month">
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>

                <div className={styles.weekdays}>
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <div className={styles.grid}>
                  {[...Array(firstDay)].map((_, idx) => (
                    <div key={`empty-${idx}`} className={styles.emptyCell} />
                  ))}
                  {calendarDays.map((d) => {
                    const isSelected = d.dateKey === selectedDateKey;
                    const isToday = d.dateKey === todayKey;
                    return (
                      <button
                        type="button"
                        key={d.dateKey}
                        className={`${styles.dayCell} ${isSelected ? styles.daySelected : ""} ${
                          isToday ? styles.dayToday : ""
                        }`}
                        onClick={() => setSelectedDateKey(d.dateKey)}
                      >
                        <span className={styles.dayNum}>{d.day}</span>
                        <div className={styles.dayIndicators}>
                          {d.level !== "future" && (
                            <span
                              className={styles.statusDot}
                              style={{ background: LEVEL_COLORS[d.level] }}
                              title={`Day score: ${d.level}`}
                            />
                          )}
                          {(d.dayEvents.length > 0 || d.dayTasks.length > 0) && (
                            <span className={styles.eventCountBadge}>
                              {d.dayEvents.length + d.dayTasks.length}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.legend}>
                  <div>
                    <span style={{ background: LEVEL_COLORS.strong }} /> Strong Day
                  </div>
                  <div>
                    <span style={{ background: LEVEL_COLORS.good }} /> Good Progress
                  </div>
                  <div>
                    <span style={{ background: LEVEL_COLORS.needs }} /> Missing Standup
                  </div>
                  <div>
                    <span style={{ background: LEVEL_COLORS.missed }} /> Missed
                  </div>
                </div>
              </div>

              {/* SIDE AGENDA PANEL */}
              <div className={styles.side}>
                <div className={styles.sideCard}>
                  <div className={styles.sideHeader}>
                    <div>
                      <h3>Agenda · {formatDateShort(selectedDateKey)}</h3>
                      <span>
                        {selectedDayInfo.hasAttendance ? "Attendance Punched" : "No Punch Record"}
                        {selectedDayInfo.report ? " · Report Logged ✓" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.addMiniBtn}
                      onClick={() => openScheduleModal(selectedDateKey)}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>

                  {selectedDayInfo.report && (
                    <div className={styles.reportSnapshot}>
                      <strong>Daily Report Summary</strong>
                      <p>{selectedDayInfo.report.summary}</p>
                    </div>
                  )}

                  <div className={styles.agendaList}>
                    {selectedDayInfo.dayEvents.map((ev) => (
                      <div key={ev._id} className={styles.agendaItem}>
                        <button
                          type="button"
                          className={`${styles.checkToggle} ${
                            ev.completed ? styles.checkedToggle : ""
                          }`}
                          onClick={() => handleToggleEvent(ev)}
                          aria-label="Toggle event"
                        >
                          {ev.completed && <CheckCircle2 size={14} />}
                        </button>
                        <div className={styles.agendaInfo}>
                          <strong className={ev.completed ? styles.strikeText : ""}>
                            {ev.title}
                          </strong>
                          <span>
                            {ev.category} {ev.time ? `· ${ev.time}` : ""}
                          </span>
                          {ev.description && <p>{ev.description}</p>}
                        </div>
                        <button
                          type="button"
                          className={styles.deleteEvBtn}
                          onClick={() => handleDeleteEvent(ev._id)}
                          aria-label="Delete event"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}

                    {selectedDayInfo.dayTasks.map((t) => (
                      <div key={t._id} className={styles.agendaTaskRow}>
                        <span className={styles.taskDot} />
                        <div className={styles.agendaInfo}>
                          <strong>{t.title}</strong>
                          <span>
                            Task · {t.status} · {t.priority || "Medium"}
                          </span>
                        </div>
                      </div>
                    ))}

                    {selectedDayInfo.dayEvents.length === 0 &&
                      selectedDayInfo.dayTasks.length === 0 && (
                        <p className={styles.emptyAgenda}>
                          Nothing scheduled for {formatDateShort(selectedDateKey)}. Click
                          &ldquo;Add&rdquo; to schedule a meeting or focus block.
                        </p>
                      )}
                  </div>
                </div>

                <div className={styles.sideCard}>
                  <div className={styles.sideHeader}>
                    <h3>Upcoming Schedule</h3>
                    {isCurrentOrFutureMonth && <Clock size={16} color="#818cf8" />}
                  </div>
                  {upcomingItems.length === 0 ? (
                    <p className={styles.emptyAgenda}>No upcoming items on your horizon.</p>
                  ) : (
                    <div className={styles.upcomingList}>
                      {upcomingItems.map((item) => (
                        <div
                          key={item.id}
                          className={styles.upcomingRow}
                          onClick={() => setSelectedDateKey(item.dateKey)}
                        >
                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.meta}</span>
                          </div>
                          <small>{formatDateShort(item.dateKey)}</small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* SCHEDULE EVENT OVERLAY */}
      {eventModalOpen && (
        <div
          className={styles.overlay}
          onClick={() => !savingEvent && setEventModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEvent}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <CalendarIcon size={18} />
                </div>
                <div>
                  <h3>Schedule Event</h3>
                  <p>Save a meeting, focus session, or reminder to your workspace calendar</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !savingEvent && setEventModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Event Title *</label>
              <input
                type="text"
                placeholder="e.g. Sprint Planning / Architecture Sync"
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                required
              />
            </div>

            <div className={styles.threeCol}>
              <div className={styles.field}>
                <label>Category</label>
                <AdminSelect
                  value={eventForm.category}
                  onChange={(val) => setEventForm({ ...eventForm, category: val })}
                  options={["Meeting", "Focus", "Deadline", "Reminder", "Personal", "Other"]}
                />
              </div>

              <div className={styles.field}>
                <label>Date *</label>
                <input
                  type="date"
                  value={eventForm.date}
                  onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Time</label>
                <input
                  type="time"
                  value={eventForm.time}
                  onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Notes</label>
              <textarea
                rows={3}
                placeholder="Agenda items, links, or preparation checklist..."
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setEventModalOpen(false)}
                disabled={savingEvent}
              >
                Cancel
              </button>
              <button type="submit" className={styles.submitBtn} disabled={savingEvent}>
                {savingEvent ? "Saving..." : "Save Event"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
