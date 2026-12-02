import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "../CSS/EmployeeProfile.module.css";
import {
  Camera,
  Check,
  Edit,
  Eye,
  FileText,
  Landmark,
  Lock,
  Settings,
  Shield,
  Ticket,
  User,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import { DetailPageSkeleton } from "../../Adminside/Components/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../Adminside/context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  getInitials,
  getUserAvatar,
  getUserEmail,
  notifyError,
  notifyInfo,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

const DEPARTMENT_OPTIONS = [
  "Engineering",
  "Designing",
  "Human Resource",
  "Marketing",
  "Sales",
  "Operations",
  "Finance",
  "Other",
];

export default function EmployeeProfile() {
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("profile");
  const [editMode, setEditMode] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    alternatePhone: "",
    department: "",
    workmode: "Remote",
    city: "",
    state: "",
    permanentAddress: "",
    emergencyName: "",
    emergencyNumber: "",
    emergencyRelation: "",
  });

  const [notifPrefs, setNotifPrefs] = useState({
    dailyProductivity: true,
    newTask: true,
    mobilePush: true,
    desktop: true,
    email: false,
  });
  const [language, setLanguage] = useState("English");
  const [savingSettings, setSavingSettings] = useState(false);

  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const { setResourceData } = useAdminData();
  const { data, isLoading } = useAdminResources(["user", "employees"]);

  const user = data.user || null;
  const employees = Array.isArray(data.employees) ? data.employees : [];

  useEffect(() => {
    if (!user) return;
    setEditForm({
      name: user.name || "",
      email: getUserEmail(user) === "—" ? "" : getUserEmail(user),
      phone: user?.phone?.permanent ? String(user.phone.permanent) : "",
      alternatePhone: user?.phone?.alternate ? String(user.phone.alternate) : "",
      department: user.department || "",
      workmode: user?.workdetails?.mode || "Remote",
      city: user?.address?.city || "",
      state: user?.address?.state || "",
      permanentAddress: user?.address?.permanent || "",
      emergencyName: user?.emergency?.contactname || "",
      emergencyNumber: user?.emergency?.contactnumber
        ? String(user.emergency.contactnumber)
        : "",
      emergencyRelation: user?.emergency?.contactrelation || "",
    });
    if (user.notificationprefs) {
      setNotifPrefs({
        dailyProductivity: Boolean(user.notificationprefs.dailyProductivity ?? true),
        newTask: Boolean(user.notificationprefs.newTask ?? true),
        mobilePush: Boolean(user.notificationprefs.mobilePush ?? true),
        desktop: Boolean(user.notificationprefs.desktop ?? true),
        email: Boolean(user.notificationprefs.email ?? false),
      });
    }
    if (user.preferredLanguage) {
      setLanguage(user.preferredLanguage);
    }
  }, [user]);

  const managerName = useMemo(() => {
    if (!user?.managerAssigned) return "Unassigned";
    const mgr = employees.find(
      (e) => String(e._id) === String(user.managerAssigned)
    );
    return mgr?.name || "Assigned Manager";
  }, [user?.managerAssigned, employees]);

  const handleSaveProfile = async () => {
    if (!user?._id) return;
    if (!editForm.name.trim()) {
      notifyError("Full name is required");
      return;
    }

    try {
      setSavingProfile(true);
      const res = await apiClient.put("employee/updateuser", {
        id: user._id,
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone,
        alternatePhone: editForm.alternatePhone,
        department: editForm.department || undefined,
        workmode: editForm.workmode,
        address: {
          city: editForm.city,
          state: editForm.state,
          permanent: editForm.permanentAddress,
        },
        emergency: {
          contactname: editForm.emergencyName,
          contactnumber: editForm.emergencyNumber
            ? Number(editForm.emergencyNumber.replace(/\D/g, ""))
            : undefined,
          contactrelation: editForm.emergencyRelation,
        },
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        setResourceData("user", updated);
      }
      setEditMode(false);
      notifySuccess("Profile updated successfully");
    } catch (err) {
      notifyError(err, "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      setUploadingAvatar(true);
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiClient.post("employee/upload-avatar", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const payload = extractResponsePayload(res, "message");
      if (payload?.user) {
        setResourceData("user", payload.user);
      } else if (payload?.profilepicture) {
        setResourceData("user", (prev) => ({
          ...(prev || {}),
          profilepicture: payload.profilepicture,
        }));
      }
      notifySuccess("Profile picture updated");
    } catch (err) {
      notifyError(err, "Could not update profile picture");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveSettings = async (overridePrefs = notifPrefs, overrideLang = language) => {
    if (!user?._id) return;
    try {
      setSavingSettings(true);
      const res = await apiClient.put("employee/updateuser", {
        id: user._id,
        notificationprefs: overridePrefs,
        preferredLanguage: overrideLang,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        setResourceData("user", updated);
      }
      notifySuccess("Preferences saved");
    } catch (err) {
      notifyError(err, "Failed to save preferences");
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      notifyError("Please fill all password fields");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      notifyError("New password must be at least 6 characters");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      notifyError("New passwords do not match");
      return;
    }

    try {
      setChangingPassword(true);
      await apiClient.put("employee/updateuser", {
        id: user._id,
        currentPassword: passwordForm.currentPassword,
        password: passwordForm.newPassword,
      });
      notifySuccess("Password updated successfully");
      setIsPasswordModalOpen(false);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      notifyError(err, "Failed to update password");
    } finally {
      setChangingPassword(false);
    }
  };

  const openDocumentUrl = (url, label) => {
    if (!url) {
      notifyInfo(`${label} is not uploaded yet`);
      return;
    }
    window.open(buildFileUrl(url), "_blank", "noopener,noreferrer");
  };

  const avatar = getUserAvatar(user);
  const govidImg = user?.documents?.govid1?.image || user?.documents?.govid2?.image || "";
  const bankDetails = user?.bankdetails?.Indian || {};
  const hasBankInfo = Boolean(bankDetails.upi || bankDetails.accountno || bankDetails.ifsc);

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <div className={styles.header}>
          <div>
            <h1>My Account &amp; Preferences</h1>
            <p className={styles.subtitle}>
              Manage your workspace profile, documents, credentials, and notification settings
            </p>
          </div>
        </div>

        {isLoading ? (
          <DetailPageSkeleton />
        ) : (
          <div className={styles.container}>
            {/* SIDEBAR TABS */}
            <aside className={styles.sidebar}>
              {[
                { key: "profile", label: "My Profile", icon: User },
                { key: "documents", label: "Documents", icon: FileText },
                { key: "credentials", label: "Credentials", icon: Shield },
                { key: "settings", label: "Settings", icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    key={item.key}
                    className={`${styles.sidebarBtn} ${
                      activeTab === item.key ? styles.activeSidebarBtn : ""
                    }`}
                    onClick={() => setActiveTab(item.key)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </aside>

            {/* MAIN PANEL */}
            <div className={styles.content}>
              {activeTab === "profile" && (
                <>
                  <div className={styles.profileCard}>
                    <div className={styles.profileHeader}>
                      <div className={styles.avatarSection}>
                        <div className={styles.avatarBox}>
                          {avatar ? (
                            <img
                              src={buildFileUrl(avatar)}
                              alt={user?.name}
                              className={styles.avatarImg}
                            />
                          ) : (
                            <div className={styles.avatarFallback}>
                              {getInitials(user?.name)}
                            </div>
                          )}
                          <button
                            type="button"
                            className={styles.cameraBtn}
                            onClick={() => avatarInputRef.current?.click()}
                            disabled={uploadingAvatar}
                            title="Upload Profile Photo"
                          >
                            <Camera size={14} />
                          </button>
                          <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={handleAvatarUpload}
                          />
                        </div>

                        <div className={styles.profileInfo}>
                          <div className={styles.nameLine}>
                            <h2>{user?.name}</h2>
                            <span className={styles.empCodeBadge}>
                              {user?.empid || "ATLAS-USER"}
                            </span>
                          </div>
                          <p>
                            {user?.role || "Team Member"} ·{" "}
                            {user?.designation?.name || "Employee"}
                          </p>
                        </div>
                      </div>

                      <div className={styles.profileBtns}>
                        {editMode ? (
                          <>
                            <button
                              type="button"
                              className={styles.cancelBtn}
                              onClick={() => setEditMode(false)}
                              disabled={savingProfile}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className={styles.saveBtn}
                              onClick={handleSaveProfile}
                              disabled={savingProfile}
                            >
                              <Check size={15} />{" "}
                              {savingProfile ? "Saving..." : "Save Changes"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={styles.editBtn}
                            onClick={() => setEditMode(true)}
                          >
                            <Edit size={15} /> Edit Profile
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={styles.infoCard}>
                    <h3>Personal &amp; Work Details</h3>
                    <div className={styles.infoGrid}>
                      <div className={styles.infoItem}>
                        <label>Full Name</label>
                        {editMode ? (
                          <input
                            type="text"
                            value={editForm.name}
                            onChange={(e) =>
                              setEditForm({ ...editForm, name: e.target.value })
                            }
                          />
                        ) : (
                          <p>{user?.name || "—"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Email</label>
                        {editMode ? (
                          <input
                            type="email"
                            value={editForm.email}
                            onChange={(e) =>
                              setEditForm({ ...editForm, email: e.target.value })
                            }
                          />
                        ) : (
                          <p>{getUserEmail(user)}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Primary Phone</label>
                        {editMode ? (
                          <input
                            type="tel"
                            placeholder="+91 9876543210"
                            value={editForm.phone}
                            onChange={(e) =>
                              setEditForm({ ...editForm, phone: e.target.value })
                            }
                          />
                        ) : (
                          <p>{user?.phone?.permanent || "Not provided"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Department</label>
                        {editMode ? (
                          <AdminSelect
                            size="sm"
                            value={editForm.department}
                            onChange={(val) =>
                              setEditForm({ ...editForm, department: val })
                            }
                            placeholder="Select department"
                            options={DEPARTMENT_OPTIONS}
                          />
                        ) : (
                          <p>{user?.department || user?.role || "Unassigned"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Work Mode</label>
                        {editMode ? (
                          <AdminSelect
                            size="sm"
                            value={editForm.workmode}
                            onChange={(val) =>
                              setEditForm({ ...editForm, workmode: val })
                            }
                            options={["Remote", "OnSite", "Hybrid"]}
                          />
                        ) : (
                          <p>{user?.workdetails?.mode || "Remote"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Reporting Manager</label>
                        <p>{managerName}</p>
                      </div>

                      <div className={styles.infoItem}>
                        <label>Joining Date</label>
                        <p>
                          {formatDateShort(
                            user?.startedAt ||
                              user?.onboarding?.completedAt ||
                              user?.createdAt
                          )}
                        </p>
                      </div>

                      <div className={styles.infoItem}>
                        <label>Location / City</label>
                        {editMode ? (
                          <input
                            type="text"
                            placeholder="City, State"
                            value={editForm.city}
                            onChange={(e) =>
                              setEditForm({ ...editForm, city: e.target.value })
                            }
                          />
                        ) : (
                          <p>
                            {[user?.address?.city, user?.address?.state]
                              .filter(Boolean)
                              .join(", ") || "Not added"}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={styles.infoCard}>
                    <h3>Emergency Contact</h3>
                    <div className={styles.infoGrid}>
                      <div className={styles.infoItem}>
                        <label>Contact Name</label>
                        {editMode ? (
                          <input
                            type="text"
                            placeholder="Parent / Spouse / Guardian"
                            value={editForm.emergencyName}
                            onChange={(e) =>
                              setEditForm({ ...editForm, emergencyName: e.target.value })
                            }
                          />
                        ) : (
                          <p>{user?.emergency?.contactname || "Not added"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Emergency Number</label>
                        {editMode ? (
                          <input
                            type="tel"
                            placeholder="+91 9876543210"
                            value={editForm.emergencyNumber}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                emergencyNumber: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <p>{user?.emergency?.contactnumber || "Not added"}</p>
                        )}
                      </div>

                      <div className={styles.infoItem}>
                        <label>Relationship</label>
                        {editMode ? (
                          <input
                            type="text"
                            placeholder="Relation"
                            value={editForm.emergencyRelation}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                emergencyRelation: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <p>{user?.emergency?.contactrelation || "Not added"}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "documents" && (
                <>
                  <div className={styles.infoCard}>
                    <h3>Company-Issued Agreements</h3>
                    <div className={styles.docList}>
                      {[
                        {
                          title: "Offer Letter & Employment Agreement",
                          status: "Signed",
                          url: "https://dox.nocapcode.cloud/legal-agreements",
                        },
                        {
                          title: "Non-Disclosure Agreement (NDA)",
                          status: "Signed",
                          url: "https://dox.nocapcode.cloud/legal-agreements",
                        },
                        {
                          title: "Company Policy Handbook",
                          status: user?.policyhandbook ? "Acknowledged" : "Active",
                          url: "https://dox.nocapcode.cloud/company-docs",
                        },
                      ].map((doc, idx) => (
                        <div key={idx} className={styles.docRow}>
                          <div>
                            <strong>{doc.title}</strong>
                            <span className={styles.statusGood}>{doc.status}</span>
                          </div>
                          <button
                            type="button"
                            className={styles.docBtn}
                            onClick={() => openDocumentUrl(doc.url, doc.title)}
                          >
                            <Eye size={14} /> Open Portal
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={styles.infoCard}>
                    <h3>Personal Verification &amp; Banking</h3>
                    <div className={styles.docList}>
                      <div className={styles.docRow}>
                        <div>
                          <strong>Government ID (Aadhaar / PAN)</strong>
                          <span
                            className={govidImg ? styles.statusGood : styles.statusPending}
                          >
                            {govidImg ? "Uploaded" : "Pending Verification"}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={styles.docBtn}
                          onClick={() => openDocumentUrl(govidImg, "Government ID")}
                        >
                          <Eye size={14} /> View File
                        </button>
                      </div>

                      <div className={styles.docRow}>
                        <div>
                          <strong>Banking &amp; Payout Details</strong>
                          <span
                            className={
                              hasBankInfo ? styles.statusGood : styles.statusPending
                            }
                          >
                            {hasBankInfo ? "On File" : "Pending Setup"}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={styles.docBtn}
                          onClick={() => setBankModalOpen(true)}
                        >
                          <Landmark size={14} /> Inspect Details
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "credentials" && (
                <>
                  <div className={styles.infoCard}>
                    <h3>Workspace Access &amp; Identity</h3>
                    <div className={styles.infoGrid}>
                      <div className={styles.infoItem}>
                        <label>Registered Login ID</label>
                        <p>{user?.empid || "—"}</p>
                      </div>
                      <div className={styles.infoItem}>
                        <label>Workspace Email</label>
                        <p>{getUserEmail(user)}</p>
                      </div>
                      <div className={styles.infoItem}>
                        <label>Portal Access Role</label>
                        <p>{user?.designation?.name || "Employee"}</p>
                      </div>
                      <div className={styles.infoItem}>
                        <label>Onboarding Status</label>
                        <p>{user?.onboarding?.status || "Active"}</p>
                      </div>
                    </div>
                  </div>

                  <div className={styles.infoCard}>
                    <div className={styles.toolsHeader}>
                      <div>
                        <h3>Organization Tool Access</h3>
                        <p>
                          Need elevated repository, Figma, cloud, or software access? Raise an
                          access ticket directly with IT &amp; HR.
                        </p>
                      </div>
                      <button
                        type="button"
                        className={styles.saveBtn}
                        onClick={() => navigate("/employee/support")}
                      >
                        <Ticket size={15} /> Request Access Ticket
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "settings" && (
                <>
                  <div className={styles.infoCard}>
                    <h3>Notification Preferences</h3>
                    <div className={styles.prefList}>
                      {[
                        {
                          key: "dailyProductivity",
                          title: "Daily Productivity Summary",
                          desc: "Receive evening reminder before standup cutoff",
                        },
                        {
                          key: "newTask",
                          title: "Task Assignment Alerts",
                          desc: "Alert when a manager assigns a new task or deadline",
                        },
                        {
                          key: "desktop",
                          title: "Browser Toast Notifications",
                          desc: "Instant live toasts during portal actions",
                        },
                        {
                          key: "email",
                          title: "Email Digest Updates",
                          desc: "Send critical announcements to your registered email",
                        },
                      ].map((pref) => (
                        <label key={pref.key} className={styles.prefRow}>
                          <div>
                            <strong>{pref.title}</strong>
                            <span>{pref.desc}</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(notifPrefs[pref.key])}
                            onChange={(e) => {
                              const next = {
                                ...notifPrefs,
                                [pref.key]: e.target.checked,
                              };
                              setNotifPrefs(next);
                              handleSaveSettings(next, language);
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className={styles.infoCard}>
                    <h3>Localization &amp; Security</h3>
                    <div className={styles.settingRows}>
                      <div className={styles.settingRow}>
                        <div>
                          <strong>Display Language</strong>
                          <span>Preferred workspace display locale</span>
                        </div>
                        <div className={styles.langSelectWrap}>
                          <AdminSelect
                            size="sm"
                            disabled={savingSettings}
                            value={language}
                            onChange={(val) => {
                              setLanguage(val);
                              handleSaveSettings(notifPrefs, val);
                            }}
                            options={["English", "Hindi", "Spanish"]}
                          />
                        </div>
                      </div>

                      <div className={styles.settingRow}>
                        <div>
                          <strong>Account Password</strong>
                          <span>Update your portal login password regularly</span>
                        </div>
                        <button
                          type="button"
                          className={styles.editBtn}
                          onClick={() => setIsPasswordModalOpen(true)}
                        >
                          <Lock size={14} /> Change Password
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* BANK DETAILS MODAL */}
      {bankModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setBankModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Landmark size={18} />
                </div>
                <div>
                  <h3>Payroll &amp; Bank Information</h3>
                  <p>Read-only snapshot verified by Finance / HR</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setBankModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.bankGrid}>
              <div>
                <span>Account Holder</span>
                <strong>{bankDetails.acholdername || user?.name || "—"}</strong>
              </div>
              <div>
                <span>Bank Name</span>
                <strong>{bankDetails.bankname || "Not provided"}</strong>
              </div>
              <div>
                <span>Account Number</span>
                <strong>{bankDetails.accountno || "Not provided"}</strong>
              </div>
              <div>
                <span>IFSC Code</span>
                <strong>{bankDetails.ifsc || "Not provided"}</strong>
              </div>
              <div>
                <span>UPI ID</span>
                <strong>{bankDetails.upi || "Not provided"}</strong>
              </div>
              <div>
                <span>Payment Status</span>
                <strong>{user?.salary?.paymentstatus || "Pending"}</strong>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => {
                  setBankModalOpen(false);
                  navigate("/employee/support");
                }}
              >
                Request Correction
              </button>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={() => setBankModalOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PASSWORD MODAL */}
      {isPasswordModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => !changingPassword && setIsPasswordModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePasswordSubmit}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Lock size={18} />
                </div>
                <div>
                  <h3>Change Account Password</h3>
                  <p>Enter your current password and confirm your new credentials</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !changingPassword && setIsPasswordModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Current Password *</label>
              <input
                type="password"
                required
                placeholder="Enter current password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
              />
            </div>

            <div className={styles.field}>
              <label>New Password *</label>
              <input
                type="password"
                required
                placeholder="Minimum 6 characters"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
              />
            </div>

            <div className={styles.field}>
              <label>Confirm New Password *</label>
              <input
                type="password"
                required
                placeholder="Re-enter new password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setIsPasswordModalOpen(false)}
                disabled={changingPassword}
              >
                Cancel
              </button>
              <button type="submit" className={styles.saveBtn} disabled={changingPassword}>
                {changingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
