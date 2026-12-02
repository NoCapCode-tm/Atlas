import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./Navbar.module.css";
import {
  Bell,
  CheckSquare,
  LayoutDashboard,
  Users,
  FolderKanban,
  Heart,
  ChartNoAxesColumnIncreasing,
  Wrench,
  KeyRound,
  UserCircle,
  Settings,
  LogOut,
  ChevronDown,
  Pause,
  Play,
  User,
  House,
  Square,
  ShieldAlert,
  Clock,
  Ticket,
  Megaphone,
  X,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAdminData } from "../../context/AdminDataContext";
import { apiClient, buildFileUrl, notifyError, notifySuccess } from "../../utils/apiClient";
import { SkeletonBlock } from "../ui/AdminSkeleton";

function Navbar() {
  const [menuopen, setMenuopen] = useState(false);
  const [empmenu, setempmenuopen] = useState(false);
  const [mgrmenu, setMgrmenuopen] = useState(false);
  const [dropdown, setdropdown] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const [info, setinfo] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [timerStatus, setTimerStatus] = useState("PUNCH_OUT");
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const timerDropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const notifDropdownRef = useRef(null);

  const { store, loadingMap, fetchResource, fetchMany, clearAll } = useAdminData();
  const user = store.user;
  const userLoading = Boolean(loadingMap.user) && !user;

  const isEmployee =
    user?.designation?.name === "Employee" ||
    user?.designation?.name === "Intern";
  const isManager = user?.designation?.name === "Manager";
  const isAdmin = user?.designation?.name === "Administrator";

  const getActive = (paths) => {
    const arr = Array.isArray(paths) ? paths : [paths];
    return arr.includes(location.pathname);
  };

  useEffect(() => {
    let active = true;
    fetchResource("user").catch((err) => {
      if (!active) return;
      notifyError(err, "Session expired. Please login again.", "auth-session");
      navigate("/");
    });
    return () => {
      active = false;
    };
  }, [fetchResource, navigate]);

  // Lazy-populate Admin / Manager notifications once user is verified
  useEffect(() => {
    if (!isAdmin && !isManager) return;
    fetchMany(["redflags", "tickets", "tasks", "projects"]).catch(() => {});
  }, [isAdmin, isManager, fetchMany]);

  // Expand active sidebar group automatically
  useEffect(() => {
    const p = location.pathname;
    if (p.startsWith("/people/")) setdropdown("people");
    else if (p === "/projects" || p.startsWith("/projects/") || p === "/tasks") setdropdown("work");
    else if (p === "/hr" || p === "/performance" || p === "/heatmap") setdropdown("operations");
    else if (
      ["/reports1", "/daily-report-submission", "/task-analytics", "/redreport", "/project-success", "/data-export"].includes(p)
    ) {
      setdropdown("reports");
    } else if (["/role", "/announcement", "/support"].includes(p)) {
      setdropdown("system");
    }
  }, [location.pathname]);

  // Close menus on Escape key and click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (timerDropdownRef.current && !timerDropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setinfo(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };

    const handleEsc = (event) => {
      if (event.key === "Escape") {
        setMenuopen(false);
        setempmenuopen(false);
        setMgrmenuopen(false);
        setNotifOpen(false);
        setinfo(false);
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  // Preserved Employee Side punch timer initialization + cross-component sync
  useEffect(() => {
    const syncFromStorage = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const status = localStorage.getItem("prism_timer_status");
      const start = localStorage.getItem("prism_timer_start");

      if (status === "PUNCH_IN" && start) {
        setTimerStatus("PUNCH_IN");
        setSeconds(Math.max(0, Math.floor((Date.now() - Number(start)) / 1000)));
        timerRef.current = setInterval(() => {
          setSeconds(Math.max(0, Math.floor((Date.now() - Number(start)) / 1000)));
        }, 1000);
      } else if (status === "BREAK") {
        setTimerStatus("BREAK");
        setSeconds(0);
      } else {
        setTimerStatus("PUNCH_OUT");
        setSeconds(0);
      }
    };

    syncFromStorage();
    window.addEventListener("atlas:timer-sync", syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      window.removeEventListener("atlas:timer-sync", syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  const notifications = useMemo(() => {
    if (!isAdmin && !isManager) return [];
    const items = [];
    const flags = Array.isArray(store.redflags) ? store.redflags : [];
    const tickets = Array.isArray(store.tickets) ? store.tickets : [];
    const tasks = Array.isArray(store.tasks) ? store.tasks : [];
    const projects = Array.isArray(store.projects) ? store.projects : [];

    if (isManager && user?._id) {
      const managedProjectIds = new Set(
        projects
          .filter((p) => String(p.manager) === String(user._id))
          .map((p) => String(p._id))
      );

      tasks
        .filter(
          (t) =>
            !t.deleted &&
            t.status === "In Review" &&
            (managedProjectIds.size === 0 || managedProjectIds.has(String(t.projectId)))
        )
        .slice(0, 4)
        .forEach((t) => {
          items.push({
            id: `rev-${t._id}`,
            kind: "overdue",
            title: `Review requested: ${t.title}`,
            meta: `${t.priority || "Medium"} · Awaiting approval`,
            route: "/manager/tasks",
          });
        });

      projects
        .filter((p) => String(p.manager) === String(user._id))
        .forEach((p) => {
          (p.risks || [])
            .filter((r) => r.status !== "Resolved")
            .slice(0, 2)
            .forEach((r) => {
              items.push({
                id: `risk-${p._id}-${r._id}`,
                kind: "redflag",
                title: `${p.projectname}: ${r.title}`,
                meta: `${r.severity || "Medium"} Risk`,
                route: `/manager/projects/${p._id}`,
              });
            });
        });

      const now = Date.now();
      tasks
        .filter(
          (t) =>
            !t.deleted &&
            t.status !== "Completed" &&
            t.dueAt &&
            new Date(t.dueAt).getTime() < now &&
            (managedProjectIds.size === 0 || managedProjectIds.has(String(t.projectId)))
        )
        .slice(0, 4)
        .forEach((t) => {
          items.push({
            id: `ov-${t._id}`,
            kind: "redflag",
            title: `Overdue: ${t.title}`,
            meta: `Due ${new Date(t.dueAt).toLocaleDateString()}`,
            route: "/manager/tasks",
          });
        });

      return items.slice(0, 10);
    }

    flags.slice(0, 4).forEach((f) => {
      items.push({
        id: `rf-${f._id}`,
        kind: "redflag",
        title: f.title || "Employee Red Flag Alert",
        meta: f.severity || "Alert",
        route: "/redreport",
      });
    });

    tickets
      .filter((t) => t.status === "Open" || t.priority === "Urgent" || t.priority === "High")
      .slice(0, 4)
      .forEach((t) => {
        items.push({
          id: `tk-${t._id}`,
          kind: "ticket",
          title: t.title || "Open Support Ticket",
          meta: `${t.priority || "Normal"} · ${t.status || "Open"}`,
          route: "/support",
        });
      });

    const now = Date.now();
    tasks
      .filter((t) => t.status !== "Completed" && t.dueAt && new Date(t.dueAt).getTime() < now)
      .slice(0, 4)
      .forEach((t) => {
        items.push({
          id: `ts-${t._id}`,
          kind: "overdue",
          title: `Overdue: ${t.title}`,
          meta: `Due ${new Date(t.dueAt).toLocaleDateString()}`,
          route: "/tasks",
        });
      });

    return items.slice(0, 10);
  }, [isAdmin, isManager, user?._id, store.redflags, store.tickets, store.tasks, store.projects]);

  const handlelogout = async () => {
    try {
      await apiClient.get("admin/logout");
      clearAll();
      notifySuccess("Logged out successfully");
      navigate("/");
    } catch (error) {
      notifyError(error, "Logout failed");
    }
  };

  const handlesidebar = () => {
    if (isAdmin) {
      setMenuopen((prev) => !prev);
    } else if (isManager) {
      setMgrmenuopen((prev) => !prev);
    } else if (isEmployee) {
      setempmenuopen((prev) => !prev);
    } else if (user) {
      setMenuopen((prev) => !prev);
    }
  };

  const formatTimer = (secs) => {
    const h = String(Math.floor(secs / 3600)).padStart(2, "0");
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  // Employee Side punch controls without hard page reload
  const punchIn = async () => {
    if (timerStatus === "PUNCH_IN" || !user?._id) return;
    try {
      await apiClient.post("employee/start-attendance", { userId: user._id });
      const startTime = Date.now();
      localStorage.setItem("prism_timer_status", "PUNCH_IN");
      localStorage.setItem("prism_timer_start", String(startTime));
      setShowDropdown(false);
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("Punched in — work timer started");
    } catch (err) {
      notifyError(err, "Failed to punch in");
    }
  };

  const takeBreak = async () => {
    if (timerStatus !== "PUNCH_IN" || !user?._id) return;
    try {
      const startTime = Number(localStorage.getItem("prism_timer_start"));
      const workedSeconds = startTime
        ? Math.max(0, Math.floor((Date.now() - startTime) / 1000))
        : 0;
      await apiClient.post("employee/save-time", {
        userId: user._id,
        seconds: workedSeconds,
      });
      localStorage.setItem("prism_timer_status", "BREAK");
      localStorage.removeItem("prism_timer_start");
      setShowDropdown(false);
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("Break started — work time saved");
    } catch (err) {
      notifyError(err, "Failed to pause for break");
    }
  };

  const punchOut = async () => {
    if (!user?._id) return;
    try {
      let workedSeconds = 0;
      const start = localStorage.getItem("prism_timer_start");
      const status = localStorage.getItem("prism_timer_status");
      if (status === "PUNCH_IN" && start) {
        workedSeconds = Math.max(0, Math.floor((Date.now() - Number(start)) / 1000));
      }
      await apiClient.post("employee/punchout", {
        userId: user._id,
        seconds: workedSeconds,
      });
      localStorage.removeItem("prism_timer_status");
      localStorage.removeItem("prism_timer_start");
      setShowDropdown(false);
      window.dispatchEvent(new Event("atlas:timer-sync"));
      fetchResource("attendance", { force: true, silent: true }).catch(() => {});
      notifySuccess("Punched out successfully");
    } catch (err) {
      notifyError(err, "Punch out failed");
    }
  };

  const navigateAndClose = (path) => {
    navigate(path);
    setMenuopen(false);
    setempmenuopen(false);
    setMgrmenuopen(false);
    setNotifOpen(false);
    setinfo(false);
  };

  const isDrawerOpen = menuopen || empmenu || mgrmenu;

  return (
    <>
      <div className={styles.container}>
        <div
          className={`${styles.logo} ${isDrawerOpen ? styles.logoActive : ""}`}
          onClick={handlesidebar}
          role="button"
          tabIndex={0}
          aria-label="Toggle workspace navigation"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") handlesidebar();
          }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 67 57"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4.24084 51.7974L32.5664 9.06055L62.2408 51.7974C40.0276 37.9745 27.3506 37.7995 4.24084 51.7974Z"
              stroke="#DDDDFF"
              strokeWidth="10.1754"
            />
          </svg>
        </div>

        <div className={styles.right}>
          {isEmployee && (
            <div className={styles.timerBoxWrapper} ref={timerDropdownRef}>
              <div
                className={styles.timerBox}
                onClick={() => setShowDropdown(!showDropdown)}
              >
                <button type="button" className={styles.playPauseBtn}>
                  {timerStatus === "PUNCH_IN" ? (
                    <Pause size={18} fill="currentColor" />
                  ) : (
                    <Play size={18} fill="currentColor" />
                  )}
                </button>

                <div className={styles.timerTextWrap}>
                  <p className={styles.timerLabel}>
                    {timerStatus === "PUNCH_IN"
                      ? "WORKING"
                      : timerStatus === "BREAK"
                      ? "ON BREAK"
                      : "PUNCH OUT"}
                  </p>
                  <b className={styles.timerValue}>{formatTimer(seconds)}</b>
                </div>

                <ChevronDown
                  size={16}
                  color="white"
                  className={styles.chevron}
                  style={{
                    transform: showDropdown ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              {showDropdown && (
                <div className={styles.timerDropdown}>
                  <button type="button" onClick={punchIn}>
                    <Play size={14} fill="currentColor" /> Punch In
                  </button>
                  <button type="button" onClick={takeBreak}>
                    <Pause size={14} fill="currentColor" /> Break
                  </button>
                  <button type="button" onClick={punchOut}>
                    <Square size={14} fill="currentColor" /> Punch Out
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Notifications */}
          <div className={styles.notifWrapper} ref={notifDropdownRef}>
            <button
              type="button"
              className={styles.notification}
              onClick={() => {
                if (isEmployee) {
                  navigate("/employee/announcement");
                  return;
                }
                setNotifOpen((prev) => !prev);
              }}
              aria-label="Notifications"
            >
              <Bell size={20} />
              {(isAdmin || isManager) && notifications.length > 0 && (
                <span className={styles.notifBadge}>
                  {notifications.length > 9 ? "9+" : notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (isAdmin || isManager) && (
              <div className={styles.notifPopover}>
                <div className={styles.notifHeader}>
                  <div>
                    <strong>{isManager ? "Team & Review Alerts" : "System Alerts"}</strong>
                    <span>{notifications.length} active items</span>
                  </div>
                  <button
                    type="button"
                    className={styles.notifCloseBtn}
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notifications"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className={styles.notifList}>
                  {notifications.length === 0 ? (
                    <div className={styles.notifEmpty}>
                      All clear — no critical alerts right now.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        className={styles.notifItem}
                        onClick={() => navigateAndClose(n.route)}
                      >
                        <div className={`${styles.notifIcon} ${styles[n.kind] || ""}`}>
                          {n.kind === "redflag" ? (
                            <ShieldAlert size={15} />
                          ) : n.kind === "ticket" ? (
                            <Ticket size={15} />
                          ) : (
                            <Clock size={15} />
                          )}
                        </div>
                        <div className={styles.notifText}>
                          <p>{n.title}</p>
                          <span>{n.meta}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile */}
          <div
            className={styles.profile}
            ref={profileDropdownRef}
            onClick={() => setinfo((prev) => !prev)}
          >
            {userLoading ? (
              <div className={styles.profileSkeleton}>
                <SkeletonBlock width="34px" height="34px" radius="50%" />
                <SkeletonBlock width="64px" height="14px" />
              </div>
            ) : (
              <>
                <div className={styles.profilepic}>
                  {user?.profilepicture ? (
                    <img
                      src={buildFileUrl(user.profilepicture)}
                      height="100%"
                      width="100%"
                      alt={user?.name || "Profile"}
                    />
                  ) : (
                    user?.name?.charAt(0).toUpperCase() || "U"
                  )}
                </div>
                <span className={styles.profileName}>
                  {user?.name?.split(" ")[0] || "Account"}
                </span>
                <ChevronDown
                  size={14}
                  className={styles.profileChevron}
                  style={{ transform: info ? "rotate(180deg)" : "rotate(0deg)" }}
                />
              </>
            )}

            {info && (
              <div className={styles.info} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={styles.options}
                  onClick={() =>
                    navigateAndClose(
                      isManager
                        ? "/manager/profile"
                        : isEmployee
                        ? "/employee/profile"
                        : "/profile"
                    )
                  }
                >
                  <UserCircle size={18} color="#6d64fa" />
                  Profile
                </button>
                <button
                  type="button"
                  className={styles.options}
                  onClick={() =>
                    navigateAndClose(
                      isManager
                        ? "/manager/profile"
                        : isEmployee
                        ? "/employee/profile"
                        : "/setting"
                    )
                  }
                >
                  <Settings size={18} color="#6d64fa" />
                  Settings
                </button>
                <button type="button" className={styles.options} onClick={handlelogout}>
                  <LogOut size={18} color="#f87171" />
                  Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ADMIN DRAWER */}
      {menuopen && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setMenuopen(false)}
        >
          <div
            className={styles.mobilemenu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.logomenu}>
              <div className={styles.logohumanity}>
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 67 57"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M4.24084 51.7974L32.5664 9.06055L62.2408 51.7974C40.0276 37.9745 27.3506 37.7995 4.24084 51.7974Z"
                    stroke="#DDDDFF"
                    strokeWidth="10.1754"
                  />
                </svg>
                <span className={styles.drawerBrand}>ATLAS ADMIN</span>
              </div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setMenuopen(false)}
                aria-label="Close navigation drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.menuScroll}>
              <div
                className={
                  getActive("/dashboard")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/dashboard")}
              >
                <House size={18} />
                Home Dashboard
              </div>

              {/* People Section */}
              <div
                className={
                  getActive([
                    "/people/employees",
                    "/people/managers",
                    "/people/analytics",
                  ])
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() =>
                  setdropdown((prev) => (prev === "people" ? "" : "people"))
                }
              >
                <Users size={18} />
                <span>People</span>
                <ChevronDown
                  size={15}
                  className={styles.drawerChevron}
                  style={{
                    transform: dropdown === "people" ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              <div
                className={`${styles.reportsDropdown} ${
                  dropdown === "people" ? styles.showDropdown : ""
                }`}
              >
                <div
                  className={
                    location.pathname === "/people/employees"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/people/employees")}
                >
                  Employees
                </div>
                <div
                  className={
                    location.pathname === "/people/managers"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/people/managers")}
                >
                  Managers
                </div>
                <div
                  className={
                    location.pathname === "/people/analytics"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/people/analytics")}
                >
                  Activity & Workforce Pulse
                </div>
              </div>

              {/* Work Section */}
              <div
                className={
                  getActive(["/projects", "/tasks"]) ||
                  location.pathname.startsWith("/projects/")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() =>
                  setdropdown((prev) => (prev === "work" ? "" : "work"))
                }
              >
                <FolderKanban size={18} />
                <span>Work</span>
                <ChevronDown
                  size={15}
                  className={styles.drawerChevron}
                  style={{
                    transform: dropdown === "work" ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              <div
                className={`${styles.reportsDropdown} ${
                  dropdown === "work" ? styles.showDropdown : ""
                }`}
              >
                <div
                  className={
                    location.pathname === "/projects" ||
                    location.pathname.startsWith("/projects/")
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/projects")}
                >
                  Projects
                </div>
                <div
                  className={
                    location.pathname === "/tasks"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/tasks")}
                >
                  Tasks Board
                </div>
              </div>

              {/* Operations Section (HR Hub, Performance, Heatmap) */}
              <div
                className={
                  getActive(["/hr", "/performance", "/heatmap"])
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() =>
                  setdropdown((prev) =>
                    prev === "operations" ? "" : "operations"
                  )
                }
              >
                <Heart size={18} />
                <span>Operations & HR</span>
                <ChevronDown
                  size={15}
                  className={styles.drawerChevron}
                  style={{
                    transform:
                      dropdown === "operations" ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              <div
                className={`${styles.reportsDropdown} ${
                  dropdown === "operations" ? styles.showDropdown : ""
                }`}
              >
                <div
                  className={
                    location.pathname === "/hr"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/hr")}
                >
                  HR & Payroll Hub
                </div>
                <div
                  className={
                    location.pathname === "/performance"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/performance")}
                >
                  Performance Center
                </div>
                <div
                  className={
                    location.pathname === "/heatmap"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/heatmap")}
                >
                  Performance Heatmap
                </div>
              </div>

              {/* Reports Section */}
              <div
                className={
                  getActive([
                    "/reports1",
                    "/daily-report-submission",
                    "/redreport",
                    "/project-success",
                    "/task-analytics",
                    "/data-export",
                  ])
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() =>
                  setdropdown((prev) => (prev === "reports" ? "" : "reports"))
                }
              >
                <ChartNoAxesColumnIncreasing size={18} />
                <span>Reports & Analytics</span>
                <ChevronDown
                  size={15}
                  className={styles.drawerChevron}
                  style={{
                    transform:
                      dropdown === "reports" ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              <div
                className={`${styles.reportsDropdown} ${
                  dropdown === "reports" ? styles.showDropdown : ""
                }`}
              >
                <div
                  className={
                    location.pathname === "/reports1"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/reports1")}
                >
                  Productivity Reports
                </div>
                <div
                  className={
                    location.pathname === "/daily-report-submission"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/daily-report-submission")}
                >
                  Daily Report Submissions
                </div>
                <div
                  className={
                    location.pathname === "/task-analytics"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/task-analytics")}
                >
                  Task Delivery & SLA
                </div>
                <div
                  className={
                    location.pathname === "/redreport"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/redreport")}
                >
                  Red Flags & Risks
                </div>
                <div
                  className={
                    location.pathname === "/project-success"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/project-success")}
                >
                  Project Success Reports
                </div>
                <div
                  className={
                    location.pathname === "/data-export"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/data-export")}
                >
                  Data Export (PDF / Excel)
                </div>
              </div>

              {/* System Section */}
              <div
                className={
                  getActive(["/role", "/announcement", "/support"])
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() =>
                  setdropdown((prev) => (prev === "system" ? "" : "system"))
                }
              >
                <KeyRound size={18} />
                <span>System</span>
                <ChevronDown
                  size={15}
                  className={styles.drawerChevron}
                  style={{
                    transform:
                      dropdown === "system" ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </div>

              <div
                className={`${styles.reportsDropdown} ${
                  dropdown === "system" ? styles.showDropdown : ""
                }`}
              >
                <div
                  className={
                    location.pathname === "/role"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/role")}
                >
                  Roles & Permissions
                </div>
                <div
                  className={
                    location.pathname === "/announcement"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/announcement")}
                >
                  Announcements
                </div>
                <div
                  className={
                    location.pathname === "/support"
                      ? styles.dashboardmenucolor
                      : styles.reportItem
                  }
                  onClick={() => navigateAndClose("/support")}
                >
                  Support Tickets
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRESERVED EMPLOYEE DRAWER */}
      {empmenu && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setempmenuopen(false)}
        >
          <div
            className={styles.mobilemenu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.logomenu}>
              <div className={styles.logohumanity}>
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 67 57"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M4.24084 51.7974L32.5664 9.06055L62.2408 51.7974C40.0276 37.9745 27.3506 37.7995 4.24084 51.7974Z"
                    stroke="#DDDDFF"
                    strokeWidth="10.1754"
                  />
                </svg>
                <span className={styles.drawerBrand}>ATLAS WORKSPACE</span>
              </div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setempmenuopen(false)}
                aria-label="Close navigation drawer"
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.menuScroll}>
              <div
                className={
                  getActive("/employee/dashboard")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/dashboard")}
              >
                <LayoutDashboard size={18} />
                Dashboard
              </div>
              <div
                className={
                  getActive("/employees/tasks")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employees/tasks")}
              >
                <CheckSquare size={18} />
                My Tasks
              </div>
              <div
                className={
                  getActive("/employee/projects") || location.pathname.startsWith("/employee/projects/")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/projects")}
              >
                <FolderKanban size={18} />
                My Projects
              </div>
              <div
                className={
                  getActive("/employee/reports")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/reports")}
              >
                <ChartNoAxesColumnIncreasing size={18} />
                Daily Reports
              </div>
              <div
                className={
                  getActive("/employee/Calendar")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/Calendar")}
              >
                <Clock size={18} />
                Calendar
              </div>
              <div
                className={
                  getActive("/employee/announcement")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/announcement")}
              >
                <Bell size={18} />
                Announcements
              </div>
              <div
                className={
                  getActive("/employee/support")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/support")}
              >
                <Ticket size={18} />
                Support / Requests
              </div>
              <div
                className={
                  getActive("/employee/profile")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/employee/profile")}
              >
                <User size={18} />
                Profile &amp; Settings
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MANAGER DRAWER */}
      {mgrmenu && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setMgrmenuopen(false)}
        >
          <div
            className={styles.mobilemenu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.logomenu}>
              <div className={styles.logohumanity}>
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 67 57"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M4.24084 51.7974L32.5664 9.06055L62.2408 51.7974C40.0276 37.9745 27.3506 37.7995 4.24084 51.7974Z"
                    stroke="#DDDDFF"
                    strokeWidth="10.1754"
                  />
                </svg>
                <span className={styles.drawerBrand}>ATLAS MANAGER</span>
              </div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setMgrmenuopen(false)}
                aria-label="Close navigation drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.menuScroll}>
              <div
                className={
                  getActive("/manager/dashboard")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/dashboard")}
              >
                <LayoutDashboard size={18} />
                Overview Dashboard
              </div>
              <div
                className={
                  getActive("/manager/projects") ||
                  location.pathname.startsWith("/manager/projects/")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/projects")}
              >
                <FolderKanban size={18} />
                Managed Projects
              </div>
              <div
                className={
                  getActive("/manager/tasks")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/tasks")}
              >
                <CheckSquare size={18} />
                Tasks &amp; Approvals
              </div>
              <div
                className={
                  getActive("/manager/team")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/team")}
              >
                <Users size={18} />
                Squad &amp; Standups
              </div>
              <div
                className={
                  getActive("/manager/announcements")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/announcements")}
              >
                <Megaphone size={18} />
                Announcements
              </div>
              <div
                className={
                  getActive("/manager/support")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/support")}
              >
                <Ticket size={18} />
                Support &amp; Escalations
              </div>
              <div
                className={
                  getActive("/manager/profile")
                    ? styles.dashboardmenucolor
                    : styles.dashboardmenu
                }
                onClick={() => navigateAndClose("/manager/profile")}
              >
                <User size={18} />
                Profile &amp; Preferences
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
