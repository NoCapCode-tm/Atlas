import React, { useMemo, useState } from "react";
import styles from "../CSS/employees.module.css";
import {
  Search,
  ChevronDown,
  MoreVertical,
  UserPlus,
  X,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAdminData, useAdminResources } from "../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  getInitials,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";
import { KpiRowSkeleton, TableSkeleton } from "./AdminSkeleton";
import ConfirmModal from "./ConfirmModal";

const ROLE_OPTIONS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "QA",
  "UI/UX Designer",
  "Devops",
  "Manager",
  "Content Writer",
];

function CustomDropdown({ label, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((opt) => opt.value === value)?.label || label;

  return (
    <div className={styles.dropdownWrapper}>
      <div
        className={`${styles.dropdownHeader} ${open ? styles.activeDrop : ""}`}
        onClick={() => setOpen(!open)}
      >
        {selectedLabel}
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </div>
      {open && (
        <div className={styles.dropdownList}>
          {options.map((opt, i) => (
            <div
              key={i}
              className={styles.dropdownItem}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmployeePage() {
  const navigate = useNavigate();

  const [overlay, setOverlay] = useState(false);
  const [editOverlay, setEditOverlay] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [onboardingstatus, setOnboardingstatus] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [workmode, setWorkmode] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [manager, setManager] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [managerFilter, setManagerFilter] = useState("All Managers");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [showRoleDrop, setShowRoleDrop] = useState(false);
  const [showManagerDrop, setShowManagerDrop] = useState(false);
  const [showStatusDrop, setShowStatusDrop] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 8;

  const { upsertResourceItem, removeResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "projects",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const fullName = `${firstName} ${lastName}`.trim();

  const managerOptions = useMemo(
    () => [
      "All Managers",
      "Unassigned",
      ...employees
        .filter((e) => e?.designation?.name === "Manager")
        .map((e) => e.name),
    ],
    [employees]
  );

  const managerSelectOptions = useMemo(
    () => [
      { label: "Unassigned", value: "" },
      ...employees
        .filter((emp) => emp?.designation?.name === "Manager")
        .map((emp) => ({ label: emp.name, value: emp._id })),
    ],
    [employees]
  );

  const roleOptionsFormatted = ROLE_OPTIONS.map((r) => ({ label: r, value: r }));
  const onboardingOptions = [
    { label: "Incomplete", value: "Incomplete" },
    { label: "In-Progress", value: "In-Progress" },
    { label: "Completed", value: "Completed" },
  ];

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPassword("");
    setRole("");
    setDob("");
    setGender("");
    setManager("");
    setStatus("");
    setOnboardingstatus("");
    setDesignation("");
    setDepartment("");
    setWorkmode("");
    setStart("");
    setEnd("");
  };

  const handleOpenAdd = () => {
    resetForm();
    setOverlay(true);
  };

  const handleAddEmployee = async (e) => {
    e?.preventDefault?.();
    if (!firstName.trim() || !email.trim() || !password || !role) {
      notifyError("First name, role, email, and password are required");
      return;
    }

    try {
      setSaving(true);
      const res = await apiClient.post("admin/addemployee", {
        name: fullName,
        email: email.trim(),
        password,
        dob,
        gender,
        role,
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("employees", created, { prepend: true });
      }
      notifySuccess("Employee added successfully");
      setOverlay(false);
      resetForm();
    } catch (error) {
      notifyError(error, "Failed to add employee");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (emp) => {
    const names = String(emp.name || "").split(" ");
    setFirstName(names[0] || "");
    setLastName(names.slice(1).join(" ") || "");
    setEmail(getUserEmail(emp) === "—" ? "" : getUserEmail(emp));
    setRole(emp.role || "");
    setManager(emp.managerAssigned || "");
    setStatus(emp.status || "");
    setOnboardingstatus(emp?.onboarding?.status || "");
    setDesignation(emp?.designation?.name || "");
    setDepartment(emp.department || "");
    setWorkmode(emp?.workdetails?.mode || "");
    setStart(emp.startedAt ? String(emp.startedAt).slice(0, 10) : "");
    setEnd(emp.endAt ? String(emp.endAt).slice(0, 10) : "");
    setSelectedEmployee(emp);
    setOpenMenuId(null);
    setEditOverlay(true);
  };

  const handleUpdate = async (e) => {
    e?.preventDefault?.();
    if (!selectedEmployee?._id) return;

    try {
      setSaving(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: selectedEmployee._id,
        name: fullName || selectedEmployee.name,
        email: email.trim() || undefined,
        manager,
        onboardingstatus,
        role,
        status,
        workmode,
        start,
        end,
        department,
        designation,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess("Employee details updated");
      setEditOverlay(false);
    } catch (error) {
      notifyError(error, "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget?._id) return;
    try {
      setDeleting(true);
      await apiClient.delete(`admin/deleteemp/${confirmTarget._id}`);
      removeResourceItem("employees", confirmTarget._id);
      notifySuccess(`${confirmTarget.name} removed from active directory`);
      setConfirmTarget(null);
    } catch (error) {
      notifyError(error, "Failed to delete employee");
    } finally {
      setDeleting(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const empEmail = getUserEmail(emp).toLowerCase();
      const matchesSearch =
        !q ||
        emp.name?.toLowerCase().includes(q) ||
        empEmail.includes(q) ||
        emp.empid?.toLowerCase().includes(q) ||
        emp.role?.toLowerCase().includes(q);

      const matchesRole =
        roleFilter === "All Roles" || emp.role === roleFilter;

      const mgr = employees.find((m) => String(m._id) === String(emp.managerAssigned));
      const matchesManager =
        managerFilter === "All Managers" ||
        (managerFilter === "Unassigned" && !mgr) ||
        mgr?.name === managerFilter;

      const empStatus = emp?.salary?.paymentstatus || emp?.onboarding?.status || "Incomplete";
      const matchesStatus =
        statusFilter === "All Status" ||
        empStatus === statusFilter ||
        emp.status === statusFilter;

      return matchesSearch && matchesRole && matchesManager && matchesStatus;
    });
  }, [employees, search, roleFilter, managerFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = filteredEmployees.slice(
    (safePage - 1) * perPage,
    safePage * perPage
  );

  const stats = useMemo(() => {
    const active = employees.filter((e) => e.status === "Active" || e.onboarding?.status === "Completed").length;
    const paid = employees.filter((e) => e?.salary?.paymentstatus === "Paid").length;
    const onboarding = employees.filter((e) => e?.onboarding?.status !== "Completed").length;
    const managers = employees.filter((e) => e?.designation?.name === "Manager").length;
    return { active, paid, onboarding, managers };
  }, [employees]);

  return (
    <div className={styles.employeespage}>
      <div className={styles.topSection}>
        <div>
          <h1 className={styles.heading}>Employees Directory</h1>
          <p className={styles.subHeading}>
            Manage your workforce, roles, reporting managers, and onboarding lifecycle
          </p>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.syncBtn}
            onClick={refresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
          <button type="button" className={styles.addBtn} onClick={handleOpenAdd}>
            <UserPlus size={18} />
            Add Employee
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.skeletonWrap}>
          <KpiRowSkeleton count={4} />
          <TableSkeleton rows={6} cols={6} />
        </div>
      ) : (
        <>
          <div className={styles.cardsContainer}>
            <div className={styles.statCard}>
              <span>Total Employees</span>
              <h2>{employees.length}</h2>
            </div>
            <div className={styles.statCard}>
              <span>Onboarded / Active</span>
              <h2>{stats.active}</h2>
            </div>
            <div className={styles.statCard}>
              <span>In Onboarding</span>
              <h2>{stats.onboarding}</h2>
            </div>
            <div className={styles.statCard}>
              <span>Managers & Paid</span>
              <h2>{stats.managers} / {stats.paid}</h2>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <div className={styles.toolbar}>
              <div className={styles.searchBox}>
                <Search size={18} />
                <input
                  type="text"
                  placeholder="Search by name, email, ID or role..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className={styles.filterGroup}>
                <div className={styles.filterDropdownWrap}>
                  <button
                    type="button"
                    className={styles.filterBtn}
                    onClick={() => {
                      setShowRoleDrop((p) => !p);
                      setShowManagerDrop(false);
                      setShowStatusDrop(false);
                    }}
                  >
                    {roleFilter} <ChevronDown size={15} />
                  </button>
                  {showRoleDrop && (
                    <div className={styles.filterMenu}>
                      {["All Roles", ...ROLE_OPTIONS].map((r) => (
                        <button
                          type="button"
                          key={r}
                          className={roleFilter === r ? styles.filterActive : ""}
                          onClick={() => {
                            setRoleFilter(r);
                            setShowRoleDrop(false);
                            setCurrentPage(1);
                          }}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.filterDropdownWrap}>
                  <button
                    type="button"
                    className={styles.filterBtn}
                    onClick={() => {
                      setShowManagerDrop((p) => !p);
                      setShowRoleDrop(false);
                      setShowStatusDrop(false);
                    }}
                  >
                    {managerFilter} <ChevronDown size={15} />
                  </button>
                  {showManagerDrop && (
                    <div className={styles.filterMenu}>
                      {managerOptions.map((m) => (
                        <button
                          type="button"
                          key={m}
                          className={managerFilter === m ? styles.filterActive : ""}
                          onClick={() => {
                            setManagerFilter(m);
                            setShowManagerDrop(false);
                            setCurrentPage(1);
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.filterDropdownWrap}>
                  <button
                    type="button"
                    className={styles.filterBtn}
                    onClick={() => {
                      setShowStatusDrop((p) => !p);
                      setShowRoleDrop(false);
                      setShowManagerDrop(false);
                    }}
                  >
                    {statusFilter} <ChevronDown size={15} />
                  </button>
                  {showStatusDrop && (
                    <div className={styles.filterMenu}>
                      {["All Status", "Completed", "In-Progress", "Incomplete", "Paid", "Unpaid"].map(
                        (s) => (
                          <button
                            type="button"
                            key={s}
                            className={statusFilter === s ? styles.filterActive : ""}
                            onClick={() => {
                              setStatusFilter(s);
                              setShowStatusDrop(false);
                              setCurrentPage(1);
                            }}
                          >
                            {s}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {filteredEmployees.length === 0 ? (
              <div className={styles.emptyState}>
                <h3>No employees match the current filters</h3>
                <p>Try clearing search keywords or switching role/status filters.</p>
              </div>
            ) : (
              <>
                <div className={styles.desktopview}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Role &amp; Designation</th>
                        <th>Manager</th>
                        <th>Projects</th>
                        <th>Onboarding</th>
                        <th>Payment</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedEmployees.map((emp) => {
                        const mgr = employees.find(
                          (e) => String(e._id) === String(emp?.managerAssigned)
                        );
                        const empProjects = projects.filter((p) =>
                          p?.team?.assignedMembers?.some(
                            (member) => String(member.userId) === String(emp._id)
                          )
                        );
                        const payStatus = emp?.salary?.paymentstatus || "Unpaid";
                        const onboarded = emp?.onboarding?.status || "Incomplete";

                        return (
                          <tr key={emp._id}>
                            <td
                              className={styles.clickableCell}
                              onClick={() => navigate(`/employees/${emp._id}`)}
                            >
                              <div className={styles.employee}>
                                <div className={styles.avatar}>{getInitials(emp.name)}</div>
                                <div>
                                  <span className={styles.empName}>{emp.name}</span>
                                  <small className={styles.empMail}>{getUserEmail(emp)}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div>{emp.role || "—"}</div>
                              <small className={styles.empMail}>
                                {emp?.designation?.name || "Employee"}
                              </small>
                            </td>
                            <td>{mgr?.name || "Unassigned"}</td>
                            <td>{empProjects.length}</td>
                            <td>
                              <span
                                className={`${styles.badge} ${
                                  onboarded === "Completed" ? styles.paid : styles.unpaid
                                }`}
                              >
                                {onboarded}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`${styles.badge} ${
                                  payStatus === "Paid" ? styles.paid : styles.unpaid
                                }`}
                              >
                                {payStatus}
                              </span>
                            </td>
                            <td>
                              <div className={styles.actionCell}>
                                <button
                                  type="button"
                                  className={styles.iconActionBtn}
                                  title="View 360° Details"
                                  onClick={() => navigate(`/employees/${emp._id}`)}
                                >
                                  <Eye size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={styles.iconActionBtn}
                                  title="Edit Employee"
                                  onClick={() => handleEdit(emp)}
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.iconActionBtn} ${styles.dangerIconBtn}`}
                                  title="Delete Employee"
                                  onClick={() => setConfirmTarget(emp)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className={styles.mobileview}>
                  {paginatedEmployees.map((emp) => {
                    const mgr = employees.find(
                      (e) => String(e._id) === String(emp?.managerAssigned)
                    );
                    const empProjects = projects.filter((p) =>
                      p?.team?.assignedMembers?.some(
                        (member) => String(member.userId) === String(emp._id)
                      )
                    );

                    return (
                      <div key={emp._id} className={styles.mobileCard}>
                        <div className={styles.cardTopRow}>
                          <div
                            className={styles.cardTop}
                            onClick={() => navigate(`/employees/${emp._id}`)}
                          >
                            <div className={styles.avatar}>{getInitials(emp.name)}</div>
                            <div className={styles.cardUser}>
                              <h3>{emp.name}</h3>
                              <p>{getUserEmail(emp)}</p>
                            </div>
                          </div>
                          <div className={styles.mobileMenuWrap}>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() =>
                                setOpenMenuId(openMenuId === emp._id ? null : emp._id)
                              }
                            >
                              <MoreVertical size={16} />
                            </button>
                            {openMenuId === emp._id && (
                              <div className={styles.mobileActionPopover}>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/employees/${emp._id}`)}
                                >
                                  <Eye size={14} /> View Profile
                                </button>
                                <button type="button" onClick={() => handleEdit(emp)}>
                                  <Pencil size={14} /> Edit Details
                                </button>
                                <button
                                  type="button"
                                  className={styles.dangerOption}
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setConfirmTarget(emp);
                                  }}
                                >
                                  <Trash2 size={14} /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className={styles.cardDivider} />

                        <div
                          className={styles.cardGrid}
                          onClick={() => navigate(`/employees/${emp._id}`)}
                        >
                          <div>
                            <span className={styles.cardLabel}>Role</span>
                            <h4>{emp.role || emp?.designation?.name || "—"}</h4>
                          </div>
                          <div>
                            <span className={styles.cardLabel}>Manager</span>
                            <h4>{mgr?.name || "Unassigned"}</h4>
                          </div>
                          <div>
                            <span className={styles.cardLabel}>Projects</span>
                            <h4>{empProjects.length}</h4>
                          </div>
                          <div>
                            <span
                              className={`${styles.mobileStatus} ${
                                emp?.onboarding?.status === "Completed"
                                  ? styles.active
                                  : styles.inactive
                              }`}
                            >
                              {emp?.onboarding?.status || "Incomplete"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={styles.pagination}>
                  <span>
                    Showing {(safePage - 1) * perPage + 1}–
                    {Math.min(safePage * perPage, filteredEmployees.length)} of{" "}
                    {filteredEmployees.length}
                  </span>
                  <div className={styles.pagebtns1}>
                    <button
                      type="button"
                      className={styles.arrowBtn}
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .slice(
                        Math.max(0, safePage - 2),
                        Math.min(totalPages, safePage + 2)
                      )
                      .map((page) => (
                        <button
                          type="button"
                          key={page}
                          className={`${styles.pageNumber1} ${
                            safePage === page ? styles.activepage : ""
                          }`}
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </button>
                      ))}
                    <button
                      type="button"
                      className={styles.arrowBtn}
                      disabled={safePage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ADD EMPLOYEE MODAL */}
      {overlay && (
        <div
          className={styles.overlay}
          onClick={() => !saving && setOverlay(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal1}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddEmployee}
          >
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => !saving && setOverlay(false)}
            >
              <X size={24} />
            </button>
            <div className={styles.header1}>
              <h2>Add Employee</h2>
              <p>Create an account and send onboarding instructions</p>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>
                  FIRST NAME <span>*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className={styles.field}>
                <label>LAST NAME</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fullField}>
              <label>
                ROLE <span>*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              >
                <option value="">Select Role</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fullField}>
              <label>
                EMAIL <span>*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className={styles.fullField}>
              <label>
                PASSWORD <span>*</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className={styles.rowBottom}>
              <div className={styles.field}>
                <label>DATE OF BIRTH</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label>GENDER</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className={styles.footer}>
              <p>
                <span>*</span> Required fields
              </p>
              <button type="submit" className={styles.addBtn} disabled={saving}>
                {saving ? "Adding..." : "Add Employee"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT EMPLOYEE MODAL */}
      {editOverlay && (
        <div
          className={styles.overlay}
          onClick={() => !saving && setEditOverlay(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal1}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleUpdate}
          >
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => !saving && setEditOverlay(false)}
            >
              <X size={24} />
            </button>
            <div className={styles.header1}>
              <h2>Edit Employee</h2>
              <p>Update role, designation, reporting manager, and lifecycle fields</p>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>FIRST NAME *</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className={styles.field}>
                <label>LAST NAME</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>ROLE</label>
                <CustomDropdown
                  label="Select Role"
                  value={role}
                  options={roleOptionsFormatted}
                  onChange={setRole}
                />
              </div>
              <div className={styles.field}>
                <label>DESIGNATION</label>
                <select
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                >
                  <option value="Employee">Employee</option>
                  <option value="Intern">Intern</option>
                  <option value="Manager">Manager</option>
                  <option value="HR">HR</option>
                  <option value="Administrator">Administrator</option>
                </select>
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>REPORTING MANAGER</label>
                <CustomDropdown
                  label="Select Manager"
                  value={manager}
                  options={managerSelectOptions}
                  onChange={setManager}
                />
              </div>
              <div className={styles.field}>
                <label>ONBOARDING STATUS</label>
                <CustomDropdown
                  label="Select Status"
                  value={onboardingstatus}
                  options={onboardingOptions}
                  onChange={setOnboardingstatus}
                />
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>DEPARTMENT</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Engineering / Design / Growth"
                />
              </div>
              <div className={styles.field}>
                <label>WORK MODE</label>
                <select
                  value={workmode}
                  onChange={(e) => setWorkmode(e.target.value)}
                >
                  <option value="">Select Mode</option>
                  <option value="Onsite">Onsite</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label>WORK EMAIL</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label>ACCOUNT STATUS</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="Onboarding">Onboarding</option>
                  <option value="Active">Active</option>
                  <option value="Active & Paid">Active &amp; Paid</option>
                  <option value="Active & Unpaid">Active &amp; Unpaid</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Terminated">Terminated</option>
                </select>
              </div>
            </div>

            <div className={styles.rowBottom}>
              <div className={styles.field}>
                <label>JOINING DATE</label>
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label>END DATE</label>
                <input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.footer}>
              <p>
                <span>*</span> Required fields
              </p>
              <button type="submit" className={styles.addBtn} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Remove Employee"
        message={`Are you sure you want to remove "${confirmTarget?.name}" from active employees? This will disable their portal access.`}
        confirmLabel="Remove Employee"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setConfirmTarget(null)}
      />
    </div>
  );
}

export default EmployeePage;
