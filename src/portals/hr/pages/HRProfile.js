import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Camera,
  Check,
  Lock,
  LogOut,
  Mail,
  Phone,
  Shield,
  User,
  X,
} from "lucide-react";
import styles from "../styles/HRProfile.module.css";
import {
  useAdminData,
  useAdminResources,
} from "../../../context/AdminDataContext";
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
import { DetailPageSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";

const DEPARTMENT_OPTIONS = [
  { value: "Human Resource", label: "Human Resource" },
  { value: "Engineering", label: "Engineering" },
  { value: "Designing", label: "Designing" },
  { value: "Marketing", label: "Marketing" },
  { value: "Sales", label: "Sales" },
  { value: "Operations", label: "Operations" },
  { value: "Finance", label: "Finance" },
  { value: "Other", label: "Other" },
];

export default function HRProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState("profile");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    phone: "",
    alternatePhone: "",
    department: "Human Resource",
    workmode: "OnSite",
  });

  const [notifForm, setNotifForm] = useState({
    emailAlerts: true,
    pushAlerts: true,
    digestAlerts: true,
    preferredLanguage: "en-IN",
  });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const { setResourceData, clearAll } = useAdminData();
  const { data, isLoading } = useAdminResources(["user"]);
  const user = data.user;

  useEffect(() => {
    if (!user) return;
    setAvatarFailed(false);
    setProfileForm({
      name: user.name || "",
      email: getUserEmail(user) === "—" ? "" : getUserEmail(user),
      phone: user?.phone?.permanent ? String(user.phone.permanent) : "",
      alternatePhone: user?.phone?.alternate
        ? String(user.phone.alternate)
        : "",
      department: user.department || "Human Resource",
      workmode:
        user?.workdetails?.mode === "Onsite"
          ? "OnSite"
          : user?.workdetails?.mode || "OnSite",
    });
    setNotifForm({
      emailAlerts: user?.notificationprefs?.emailAlerts ?? true,
      pushAlerts: user?.notificationprefs?.pushAlerts ?? true,
      digestAlerts: user?.notificationprefs?.standupReminders ?? true,
      preferredLanguage: user?.preferredLanguage || "en-IN",
    });
  }, [user]);

  useEffect(() => {
    if (!passwordOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setPasswordOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [passwordOpen]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      notifyError("Full name is required");
      return;
    }
    try {
      setSaving(true);
      const res = await apiClient.put("employee/updateuser", {
        id: user?._id,
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        alternatePhone: profileForm.alternatePhone.trim(),
        department: profileForm.department,
        workmode: profileForm.workmode,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated?._id) setResourceData("user", updated);
      notifySuccess("HR profile updated");
    } catch (err) {
      notifyError(err, "Failed to update HR profile");
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiClient.post("employee/upload-avatar", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const payload =
        extractResponsePayload(res, "data") ||
        extractResponsePayload(res, "message");
      if (payload?.user?._id) {
        setResourceData("user", payload.user);
      } else if (payload?.profilepicture && user) {
        setResourceData("user", {
          ...user,
          profilepicture: payload.profilepicture,
        });
      }
      setAvatarFailed(false);
      notifySuccess("Profile photo updated");
    } catch (err) {
      notifyError(err, "Avatar upload failed");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSavePrefs = async () => {
    try {
      setSaving(true);
      const res = await apiClient.put("employee/updateuser", {
        id: user?._id,
        notificationprefs: {
          emailAlerts: notifForm.emailAlerts,
          pushAlerts: notifForm.pushAlerts,
          standupReminders: notifForm.digestAlerts,
        },
        preferredLanguage: notifForm.preferredLanguage,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated?._id) setResourceData("user", updated);
      notifySuccess("Notification preferences saved");
    } catch (err) {
      notifyError(err, "Could not save preferences");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword || pwdForm.newPassword.length < 6) {
      notifyError("Current password and 6+ character new password are required");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      notifyError("New password and confirmation do not match");
      return;
    }
    try {
      setSavingPassword(true);
      await apiClient.put("employee/updateuser", {
        id: user?._id,
        currentPassword: pwdForm.currentPassword,
        password: pwdForm.newPassword,
      });
      notifySuccess("Password updated successfully");
      setPasswordOpen(false);
      setPwdForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      notifyError(err, "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.get("admin/logout");
      clearAll();
      notifySuccess("Logged out of HR Portal");
      navigate("/");
    } catch (err) {
      notifyError(err, "Logout failed");
    }
  };

  const avatar = getUserAvatar(user);

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        {isLoading && !user ? (
          <DetailPageSkeleton />
        ) : (
          <>
            <section className={styles.heroCard}>
              <div className={styles.avatarWrap}>
                <div className={styles.avatar}>
                  {avatar && !avatarFailed ? (
                    <img
                      src={buildFileUrl(avatar)}
                      alt={user?.name || "HR Officer"}
                      className={styles.avatarImg}
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    getInitials(user?.name || "HR")
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handlePhotoUpload}
                />
                <button
                  type="button"
                  className={styles.cameraBtn}
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Change avatar"
                >
                  <Camera size={14} />
                </button>
              </div>

              <div className={styles.heroInfo}>
                <span className={styles.rolePill}>
                  {user?.designation?.name || "Human Resource"} ·{" "}
                  {user?.empid || "HR"}
                </span>
                <h1>{user?.name || "HR Portal Account"}</h1>
                <div className={styles.metaRow}>
                  <span>
                    <Mail size={14} /> {getUserEmail(user)}
                  </span>
                  <span>
                    <Phone size={14} /> {user?.phone?.permanent || "Not set"}
                  </span>
                  <span>
                    <Building2 size={14} />{" "}
                    {user?.department || "Human Resource"} ·{" "}
                    {user?.workdetails?.mode || "OnSite"}
                  </span>
                  <span>
                    Joined{" "}
                    {formatDateShort(
                      user?.workdetails?.joiningdate || user?.createdAt
                    )}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className={styles.logoutBtn}
                onClick={handleLogout}
              >
                <LogOut size={15} /> Log Out
              </button>
            </section>

            <div className={styles.tabs}>
              {[
                {
                  key: "profile",
                  label: "Account Details",
                  icon: <User size={14} />,
                },
                {
                  key: "security",
                  label: "Preferences & Security",
                  icon: <Shield size={14} />,
                },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`${styles.tabBtn} ${
                    tab === t.key ? styles.activeTab : ""
                  }`}
                  onClick={() => setTab(t.key)}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>

            {tab === "profile" && (
              <form className={styles.panelCard} onSubmit={handleSaveProfile}>
                <h3>HR Profile Details</h3>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>Full Name</label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Work Email</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          email: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Primary Phone</label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          phone: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Emergency / Alternate Phone</label>
                    <input
                      type="text"
                      value={profileForm.alternatePhone}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          alternatePhone: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Department</label>
                    <AdminSelect
                      value={profileForm.department}
                      onChange={(val) =>
                        setProfileForm((p) => ({ ...p, department: val }))
                      }
                      options={DEPARTMENT_OPTIONS}
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Work Mode</label>
                    <AdminSelect
                      value={profileForm.workmode}
                      onChange={(val) =>
                        setProfileForm((p) => ({ ...p, workmode: val }))
                      }
                      options={[
                        { value: "OnSite", label: "On-Site" },
                        { value: "Remote", label: "Remote" },
                        { value: "Hybrid", label: "Hybrid" },
                      ]}
                    />
                  </div>
                </div>

                <div className={styles.formFoot}>
                  <button
                    type="submit"
                    className={styles.primaryBtn}
                    disabled={saving}
                  >
                    <Check size={15} /> {saving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            )}

            {tab === "security" && (
              <div className={styles.securityGrid}>
                <div className={styles.panelCard}>
                  <h3>Notification Preferences</h3>
                  <div className={styles.toggleList}>
                    <label className={styles.toggleItem}>
                      <span>Email Notifications</span>
                      <input
                        type="checkbox"
                        checked={notifForm.emailAlerts}
                        onChange={(e) =>
                          setNotifForm((p) => ({
                            ...p,
                            emailAlerts: e.target.checked,
                          }))
                        }
                      />
                    </label>
                    <label className={styles.toggleItem}>
                      <span>In-App HR &amp; Red-Flag Alerts</span>
                      <input
                        type="checkbox"
                        checked={notifForm.pushAlerts}
                        onChange={(e) =>
                          setNotifForm((p) => ({
                            ...p,
                            pushAlerts: e.target.checked,
                          }))
                        }
                      />
                    </label>
                    <label className={styles.toggleItem}>
                      <span>Daily Onboarding &amp; Attendance Digests</span>
                      <input
                        type="checkbox"
                        checked={notifForm.digestAlerts}
                        onChange={(e) =>
                          setNotifForm((p) => ({
                            ...p,
                            digestAlerts: e.target.checked,
                          }))
                        }
                      />
                    </label>
                  </div>

                  <div className={styles.localeField}>
                    <div className={styles.field}>
                      <label>Preferred Locale</label>
                      <AdminSelect
                        value={notifForm.preferredLanguage}
                        onChange={(val) =>
                          setNotifForm((p) => ({
                            ...p,
                            preferredLanguage: val,
                          }))
                        }
                        options={[
                          { value: "en-IN", label: "English (India)" },
                          { value: "en-US", label: "English (US)" },
                          { value: "en-GB", label: "English (UK)" },
                        ]}
                      />
                    </div>
                  </div>

                  <div className={styles.formFoot}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={saving}
                      onClick={handleSavePrefs}
                    >
                      {saving ? "Saving..." : "Save Preferences"}
                    </button>
                  </div>
                </div>

                <div className={styles.panelCard}>
                  <h3>Account Security</h3>
                  <p className={styles.securityDesc}>
                    Rotate your HR Console password regularly to protect payroll batches, employee documents, and confidential reviews.
                  </p>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setPasswordOpen(true)}
                  >
                    <Lock size={15} /> Change Password
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {passwordOpen && (
          <div
            className={styles.overlay}
            onClick={() => setPasswordOpen(false)}
          >
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handlePasswordSubmit}
            >
              <div className={styles.modalHeader}>
                <h2>Update HR Password</h2>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setPasswordOpen(false)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Current Password</label>
                <input
                  type="password"
                  value={pwdForm.currentPassword}
                  onChange={(e) =>
                    setPwdForm((p) => ({
                      ...p,
                      currentPassword: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className={styles.field}>
                <label>New Password (min 6 characters)</label>
                <input
                  type="password"
                  value={pwdForm.newPassword}
                  onChange={(e) =>
                    setPwdForm((p) => ({
                      ...p,
                      newPassword: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className={styles.field}>
                <label>Confirm New Password</label>
                <input
                  type="password"
                  value={pwdForm.confirmPassword}
                  onChange={(e) =>
                    setPwdForm((p) => ({
                      ...p,
                      confirmPassword: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setPasswordOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={savingPassword}
                >
                  {savingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
