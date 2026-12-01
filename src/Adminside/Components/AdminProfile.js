import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Phone,
  Shield,
  Building2,
  Briefcase,
  RefreshCw,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { useAdminData, useAdminResources } from "../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  getInitials,
  getUserAvatar,
  getUserEmail,
  getUserRoleLabel,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";
import { DetailPageSkeleton } from "./AdminSkeleton";
import styles from "../CSS/AdminProfile.module.css";

const AdminProfile = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isSettings = location.pathname === "/setting";

  const { setResourceData, clearAll, fetchResource } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources(["user"]);
  const user = data.user;

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
    workmode: "Onsite",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || "",
      email: getUserEmail(user) === "—" ? "" : getUserEmail(user),
      phone: user.phone || "",
      department: user.department || "",
      workmode: user.workdetails?.mode || "Onsite",
    });
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    if (!form.name.trim()) {
      notifyError("Name cannot be empty");
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.put("admin/updateemployee", {
        id: user._id,
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim(),
        department: form.department.trim(),
        workmode: form.workmode,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        setResourceData("user", updated);
      } else {
        await fetchResource("user", { force: true });
      }
      notifySuccess("Administrator profile updated");
    } catch (err) {
      notifyError(err, "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleResetCache = async () => {
    clearAll();
    try {
      await fetchResource("user", { force: true });
      notifySuccess("Admin data cache cleared and synced");
    } catch (err) {
      notifyError(err, "Could not sync account");
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.topBar}>
          <div>
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => navigate("/dashboard")}
            >
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
            <h1 className={styles.title}>
              {isSettings ? "Workspace Settings & Preferences" : "Administrator Profile"}
            </h1>
            <p className={styles.subtitle}>
              Manage your administrator identity, contact channels, and portal cache
            </p>
          </div>
          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={refresh}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
              {isRefreshing ? "Syncing..." : "Sync Account"}
            </button>
          </div>
        </div>

        {isLoading && !user ? (
          <DetailPageSkeleton />
        ) : !user ? (
          <div className={styles.emptyCard}>
            <Shield size={36} />
            <h3>No active session found</h3>
            <p>Sign in with your administrator credentials to view account details.</p>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => navigate("/login")}
            >
              Go to Admin Login
            </button>
          </div>
        ) : (
          <div className={styles.grid}>
            {/* Left summary card */}
            <div className={styles.profileCard}>
              <div className={styles.avatarWrap}>
                {getUserAvatar(user) ? (
                  <img src={getUserAvatar(user)} alt={user.name} className={styles.avatarImg} />
                ) : (
                  <div className={styles.avatarFallback}>{getInitials(user.name)}</div>
                )}
                <div>
                  <h2 className={styles.userName}>{user.name}</h2>
                  <span className={styles.roleBadge}>
                    <Shield size={13} /> {getUserRoleLabel(user)}
                  </span>
                </div>
              </div>

              <div className={styles.metaList}>
                <div className={styles.metaItem}>
                  <User size={16} />
                  <div>
                    <span className={styles.metaLabel}>Employee ID</span>
                    <span className={styles.metaValue}>{user.empid || "—"}</span>
                  </div>
                </div>
                <div className={styles.metaItem}>
                  <Mail size={16} />
                  <div>
                    <span className={styles.metaLabel}>Primary Email</span>
                    <span className={styles.metaValue}>{getUserEmail(user)}</span>
                  </div>
                </div>
                <div className={styles.metaItem}>
                  <Phone size={16} />
                  <div>
                    <span className={styles.metaLabel}>Phone</span>
                    <span className={styles.metaValue}>{user.phone || "Not set"}</span>
                  </div>
                </div>
                <div className={styles.metaItem}>
                  <Building2 size={16} />
                  <div>
                    <span className={styles.metaLabel}>Department</span>
                    <span className={styles.metaValue}>{user.department || "Administration"}</span>
                  </div>
                </div>
                <div className={styles.metaItem}>
                  <Briefcase size={16} />
                  <div>
                    <span className={styles.metaLabel}>Work Mode</span>
                    <span className={styles.metaValue}>{user.workdetails?.mode || "Onsite"}</span>
                  </div>
                </div>
                <div className={styles.metaItem}>
                  <CheckCircle2 size={16} />
                  <div>
                    <span className={styles.metaLabel}>Status</span>
                    <span className={styles.statusPill}>{user.status || "Active"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right edit + portal controls */}
            <div className={styles.rightCol}>
              <form className={styles.formCard} onSubmit={handleSave}>
                <div className={styles.cardHead}>
                  <h3>Account Details</h3>
                  <span className={styles.cardBadge}>Live Synced</span>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>Full Name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Administrator Name"
                      required
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Work Email</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="admin@company.com"
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Phone Number</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Department</label>
                    <input
                      type="text"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      placeholder="Engineering / Executive"
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Work Mode</label>
                    <select
                      value={form.workmode}
                      onChange={(e) => setForm({ ...form, workmode: e.target.value })}
                    >
                      <option value="Onsite">Onsite</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formFooter}>
                  <button type="submit" className={styles.primaryBtn} disabled={saving}>
                    {saving ? "Saving Changes..." : "Save Profile"}
                  </button>
                </div>
              </form>

              <div className={styles.formCard}>
                <div className={styles.cardHead}>
                  <h3>Portal Performance & Data Cache</h3>
                  <KeyRound size={18} color="#6D78FF" />
                </div>
                <p className={styles.cacheDesc}>
                  Atlas caches Admin workspace queries (employees, projects, tasks, KPIs) for fast
                  zero-reload navigation. Use this if you need an immediate clean state refresh across
                  all modules.
                </p>
                <div className={styles.formFooter}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={handleResetCache}
                  >
                    <RefreshCw size={15} /> Clear Cache & Re-sync All Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminProfile;
