import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Briefcase,
  ChevronDown,
  ClipboardCheck,
  Headphones,
  House,
  LogOut,
  Megaphone,
  Settings,
  ShieldAlert,
  Ticket,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import styles from "../styles/HRNavbar.module.css";
import { useAdminData } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { SkeletonBlock } from "../../../components/ui/AdminSkeleton";

export default function HRNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const profileDropdownRef = useRef(null);
  const notifDropdownRef = useRef(null);

  const { store, loadingMap, fetchResource, fetchMany, clearAll } = useAdminData();
  const user = store.user;
  const userLoading = Boolean(loadingMap.user) && !user;

  useEffect(() => {
    let active = true;
    fetchResource("user").catch((err) => {
      if (!active) return;
      notifyError(err, "Session expired. Please sign in again.", "hr-auth-session");
      navigate("/hrlogin");
    });
    return () => {
      active = false;
    };
  }, [fetchResource, navigate]);

  useEffect(() => {
    if (!user?._id) return;
    fetchMany(["employees", "tickets", "redflags"]).catch(() => {});
  }, [user?._id, fetchMany]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
      if (
        notifDropdownRef.current &&
        !notifDropdownRef.current.contains(event.target)
      ) {
        setNotifOpen(false);
      }
    };

    const handleEsc = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const alerts = useMemo(() => {
    const out = [];
    const employees = Array.isArray(store.employees) ? store.employees : [];
    const tickets = Array.isArray(store.tickets) ? store.tickets : [];
    const flags = Array.isArray(store.redflags) ? store.redflags : [];

    employees
      .filter((e) => (e?.onboarding?.status || "Incomplete") !== "Completed")
      .slice(0, 3)
      .forEach((e) => {
        out.push({
          id: `ob-${e._id}`,
          kind: "onboarding",
          title: `Onboarding incomplete: ${e.name}`,
          meta: e?.onboarding?.status || "Incomplete",
          route: "/hr/onboarding",
        });
      });

    tickets
      .filter((t) => t.status === "Open" || t.category === "HR & Policy")
      .slice(0, 3)
      .forEach((t) => {
        out.push({
          id: `tk-${t._id}`,
          kind: "ticket",
          title: t.title || "Open HR Ticket",
          meta: `${t.priority || "Medium"} · ${t.status || "Open"}`,
          route: "/hr/support",
        });
      });

    flags.slice(0, 3).forEach((rf) => {
      out.push({
        id: `rf-${rf._id}`,
        kind: "redflag",
        title: rf.title || rf.reason || "Compliance Flag",
        meta: rf.severity || "Alert",
        route: "/hr/people",
      });
    });

    return out.slice(0, 9);
  }, [store.employees, store.tickets, store.redflags]);

  const navigateAndClose = (path) => {
    navigate(path);
    setMenuOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
  };

  const handleLogout = async () => {
    try {
      await apiClient.get("admin/logout");
      clearAll();
      notifySuccess("Logged out successfully");
      navigate("/");
    } catch (err) {
      notifyError(err, "Logout failed");
    }
  };

  const getActive = (paths) => {
    const arr = Array.isArray(paths) ? paths : [paths];
    return arr.includes(location.pathname.toLowerCase());
  };

  const avatar = getUserAvatar(user);

  const navItems = [
    { path: "/hr/dashboard", match: ["/hr/dashboard"], label: "HR Command Home", icon: <House size={18} /> },
    { path: "/hr/people", match: ["/hr/people", "/hr/employees"], label: "Workforce & Reviews", icon: <Users size={18} /> },
    { path: "/hr/hiring", match: ["/hr/hiring"], label: "Hiring & Openings", icon: <Briefcase size={18} /> },
    { path: "/hr/onboarding", match: ["/hr/onboarding", "/hr/payroll"], label: "Onboarding & Payroll", icon: <ClipboardCheck size={18} /> },
    { path: "/hr/announcements", match: ["/hr/announcements"], label: "Announcements", icon: <Megaphone size={18} /> },
  ];

  const footerItems = [
    { path: "/hr/support", match: ["/hr/support"], label: "HR Support & Tickets", icon: <Headphones size={18} /> },
    { path: "/hr/profile", match: ["/hr/profile", "/hr/settings"], label: "Profile & Settings", icon: <UserCircle size={18} /> },
  ];

  return (
    <>
      <header className={styles.container}>
        <div
          className={`${styles.logo} ${menuOpen ? styles.logoActive : ""}`}
          onClick={() => setMenuOpen((prev) => !prev)}
          role="button"
          tabIndex={0}
          aria-label="Toggle HR workspace navigation"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") setMenuOpen((prev) => !prev);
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
          <div className={styles.notifWrapper} ref={notifDropdownRef}>
            <button
              type="button"
              className={styles.notification}
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="HR alerts and notifications"
            >
              <Bell size={20} />
              {alerts.length > 0 && (
                <span className={styles.notifBadge}>
                  {alerts.length > 9 ? "9+" : alerts.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className={styles.notifPopover}>
                <div className={styles.notifHeader}>
                  <div>
                    <strong>HR Action Alerts</strong>
                    <span>{alerts.length} open items</span>
                  </div>
                  <button
                    type="button"
                    className={styles.notifCloseBtn}
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close alerts"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className={styles.notifList}>
                  {alerts.length === 0 ? (
                    <div className={styles.notifEmpty}>
                      All clear — no urgent HR compliance items.
                    </div>
                  ) : (
                    alerts.map((a) => (
                      <button
                        type="button"
                        key={a.id}
                        className={styles.notifItem}
                        onClick={() => navigateAndClose(a.route)}
                      >
                        <div className={`${styles.notifIcon} ${styles[a.kind] || ""}`}>
                          {a.kind === "redflag" ? (
                            <ShieldAlert size={15} />
                          ) : a.kind === "ticket" ? (
                            <Ticket size={15} />
                          ) : (
                            <ClipboardCheck size={15} />
                          )}
                        </div>
                        <div className={styles.notifText}>
                          <p>{a.title}</p>
                          <span>{a.meta}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className={styles.profile}
            ref={profileDropdownRef}
            onClick={() => setProfileOpen((prev) => !prev)}
          >
            {userLoading ? (
              <div className={styles.profileSkeleton}>
                <SkeletonBlock width="34px" height="34px" radius="50%" />
                <SkeletonBlock width="64px" height="14px" />
              </div>
            ) : (
              <>
                <div className={styles.profilepic}>
                  {avatar ? (
                    <img
                      src={buildFileUrl(avatar)}
                      alt={user?.name || "HR"}
                      className={styles.profileImg}
                    />
                  ) : (
                    getInitials(user?.name || "HR")
                  )}
                </div>
                <span className={styles.profileName}>
                  {user?.name?.split(" ")[0] || "HR"}
                </span>
                <ChevronDown
                  size={14}
                  className={styles.profileChevron}
                  style={{ transform: profileOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                />
              </>
            )}

            {profileOpen && (
              <div className={styles.info} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={styles.options}
                  onClick={() => navigateAndClose("/hr/profile")}
                >
                  <UserCircle size={17} color="#6d64fa" /> Profile
                </button>
                <button
                  type="button"
                  className={styles.options}
                  onClick={() => navigateAndClose("/hr/settings")}
                >
                  <Settings size={17} color="#6d64fa" /> Settings
                </button>
                <button
                  type="button"
                  className={styles.options}
                  onClick={handleLogout}
                >
                  <LogOut size={17} color="#f87171" /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {menuOpen && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className={styles.mobilemenu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.logomenu}>
              <div className={styles.logohumanity}>
                <svg
                  width="34"
                  height="34"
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
                <span className={styles.drawerBrand}>ATLAS HR</span>
              </div>

              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.menuScroll}>
              {navItems.map((item) => (
                <button
                  type="button"
                  key={item.path}
                  className={
                    getActive(item.match)
                      ? styles.dashboardmenucolor
                      : styles.dashboardmenu
                  }
                  onClick={() => navigateAndClose(item.path)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            <div className={styles.menuFooter}>
              {footerItems.map((item) => (
                <button
                  type="button"
                  key={item.path}
                  className={
                    getActive(item.match)
                      ? styles.dashboardmenucolor
                      : styles.dashboardmenu
                  }
                  onClick={() => navigateAndClose(item.path)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
