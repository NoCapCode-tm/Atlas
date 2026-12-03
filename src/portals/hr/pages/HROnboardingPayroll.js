import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import styles from "../styles/HROnboardingPayroll.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import ConfirmModal from "../../../components/ui/ConfirmModal";

export default function HROnboardingPayroll() {
  const [tab, setTab] = useState("onboarding");
  const [search, setSearch] = useState("");
  const [onboardingFilter, setOnboardingFilter] = useState("ALL");
  const [payrollFilter, setPayrollFilter] = useState("ALL");

  const [selectedPayIds, setSelectedPayIds] = useState([]);
  const [processingBatch, setProcessingBatch] = useState(false);

  const [editEmp, setEditEmp] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    onboardingstatus: "Incomplete",
    status: "Full Time",
    salary: "",
    paymentstatus: "Pending",
    policyhandbook: false,
  });

  const [addOpen, setAddOpen] = useState(false);
  const [addingHire, setAddingHire] = useState(false);
  const [addForm, setAddForm] = useState({
    name: "",
    email: "",
    password: "",
    designation: "Employee",
    department: "Engineering",
    role: "Full Stack Developer",
    dob: "",
    gender: "Prefer Not to Say",
  });

  const [offboardTarget, setOffboardTarget] = useState(null);
  const [offboarding, setOffboarding] = useState(false);

  const { upsertResourceItem, removeResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources(["employees"]);

  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  const stats = useMemo(() => {
    const completedOnboarding = employees.filter(
      (e) => e?.onboarding?.status === "Completed"
    ).length;
    const verifiedDocs = employees.filter(
      (e) =>
        Boolean(e?.documents?.govid1?.image) ||
        Boolean(e?.documents?.govid2?.image) ||
        Boolean(e?.documents?.passportimage)
    ).length;
    const pendingPayroll = employees.filter(
      (e) => !["Completed", "Paid"].includes(e?.salary?.paymentstatus)
    ).length;
    const totalPayroll = employees.reduce(
      (sum, e) => sum + (Number(e?.salary?.amount) || 0),
      0
    );
    return {
      completedOnboarding,
      verifiedDocs,
      pendingPayroll,
      totalPayroll,
    };
  }, [employees]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (tab === "onboarding" && onboardingFilter !== "ALL") {
        const st = e?.onboarding?.status || "Incomplete";
        if (st !== onboardingFilter) return false;
      }
      if (tab === "payroll" && payrollFilter !== "ALL") {
        const ps = e?.salary?.paymentstatus || "Pending";
        const normalized = ps === "Paid" ? "Completed" : ps;
        if (normalized !== payrollFilter) return false;
      }
      if (
        q &&
        !`${e.name || ""} ${e.empid || ""} ${getUserEmail(e)} ${e.department || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [employees, tab, onboardingFilter, payrollFilter, search]);

  const openEditModal = (emp) => {
    setEditEmp(emp);
    setEditForm({
      onboardingstatus: emp?.onboarding?.status || "Incomplete",
      status: emp?.status || "Onboarding",
      salary: emp?.salary?.amount ?? "",
      paymentstatus: emp?.salary?.paymentstatus || "Pending",
      policyhandbook: Boolean(emp?.policyhandbook),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editEmp?._id) return;
    try {
      setSavingEdit(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: editEmp._id,
        onboardingstatus: editForm.onboardingstatus,
        status: editForm.status,
        salary: editForm.salary === "" ? undefined : Number(editForm.salary),
        paymentstatus: editForm.paymentstatus,
        policyhandbook: editForm.policyhandbook,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated?._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess(`Updated compliance & payroll for ${editEmp.name}`);
      setEditEmp(null);
    } catch (err) {
      notifyError(err, "Failed to update employee HR status");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddHire = async (e) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.email.trim() || addForm.password.length < 6) {
      notifyError("Name, valid email, and 6+ character password are required");
      return;
    }
    try {
      setAddingHire(true);
      const res = await apiClient.post("admin/addemployee", {
        ...addForm,
        name: addForm.name.trim(),
        email: addForm.email.trim().toLowerCase(),
      });
      const created = extractResponsePayload(res, "data") || extractResponsePayload(res, "message");
      if (created?._id) {
        upsertResourceItem("employees", created, { prepend: true });
      } else {
        refresh();
      }
      notifySuccess(`Onboarded ${addForm.name.trim()}`);
      setAddOpen(false);
      setAddForm({
        name: "",
        email: "",
        password: "",
        designation: "Employee",
        department: "Engineering",
        role: "Full Stack Developer",
        dob: "",
        gender: "Prefer Not to Say",
      });
    } catch (err) {
      notifyError(err, "Failed to onboard new hire");
    } finally {
      setAddingHire(false);
    }
  };

  const handleBatchPayroll = async () => {
    try {
      setProcessingBatch(true);
      const res = await apiClient.post("hr/payroll/process", {
        employeeIds: selectedPayIds,
        paymentstatus: "Completed",
      });
      const payload = extractResponsePayload(res, "data");
      const updatedList = Array.isArray(payload?.employees) ? payload.employees : [];
      updatedList.forEach((emp) => upsertResourceItem("employees", emp));
      setSelectedPayIds([]);
      notifySuccess(
        `Processed payroll batch (${updatedList.length || payload?.modifiedCount || 0} employees)`
      );
    } catch (err) {
      notifyError(err, "Payroll batch update failed");
    } finally {
      setProcessingBatch(false);
    }
  };

  const handleOffboard = async () => {
    if (!offboardTarget?._id) return;
    try {
      setOffboarding(true);
      await apiClient.delete(`admin/deleteemp/${offboardTarget._id}`);
      removeResourceItem("employees", offboardTarget._id);
      notifySuccess(`Offboarded ${offboardTarget.name}`);
      setOffboardTarget(null);
    } catch (err) {
      notifyError(err, "Failed to offboard employee");
    } finally {
      setOffboarding(false);
    }
  };

  const togglePaySelection = (empId) => {
    setSelectedPayIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Onboarding, Compliance &amp; Payroll</h1>
            <p>Manage new hires, verify KYC docs, process salary batches, and handle exits.</p>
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
              onClick={() => setAddOpen(true)}
            >
              <UserPlus size={15} /> Onboard Hire
            </button>
          </div>
        </header>

        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <TableSkeleton rows={6} />
          </>
        ) : (
          <>
            <section className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Onboarding Completed</span>
                <strong>{stats.completedOnboarding}</strong>
                <small><UserCheck size={13} /> of {employees.length} hires</small>
              </div>
              <div className={styles.kpiCard}>
                <span>KYC Docs Uploaded</span>
                <strong>{stats.verifiedDocs}</strong>
                <small><CheckCircle2 size={13} /> Verified ID / Passport</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Pending Payroll Staff</span>
                <strong>{stats.pendingPayroll}</strong>
                <small><CreditCard size={13} /> Unpaid / In Progress</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Monthly Salary Pool</span>
                <strong>₹{stats.totalPayroll.toLocaleString("en-IN")}</strong>
                <small><CreditCard size={13} /> Total base payroll</small>
              </div>
            </section>

            <section className={styles.toolbar}>
              <div className={styles.tabs}>
                {[
                  { key: "onboarding", label: "Onboarding & Docs" },
                  { key: "payroll", label: "Payroll Batch" },
                  { key: "exits", label: "Exits & Offboarding" },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`${styles.tabBtn} ${
                      tab === item.key ? styles.activeTab : ""
                    }`}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className={styles.filters}>
                <div className={styles.searchBox}>
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search employee name, ID, email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                {tab === "onboarding" && (
                  <div className={styles.filterWrap}>
                    <AdminSelect
                      size="sm"
                      value={onboardingFilter}
                      onChange={setOnboardingFilter}
                      options={[
                        { value: "ALL", label: "All Onboarding" },
                        { value: "Completed", label: "Completed" },
                        { value: "In Progress", label: "In Progress" },
                        { value: "Incomplete", label: "Incomplete" },
                      ]}
                    />
                  </div>
                )}
                {tab === "payroll" && (
                  <>
                    <div className={styles.filterWrap}>
                      <AdminSelect
                        size="sm"
                        value={payrollFilter}
                        onChange={setPayrollFilter}
                        options={[
                          { value: "ALL", label: "All Payroll" },
                          { value: "Pending", label: "Pending" },
                          { value: "In Progress", label: "In Progress" },
                          { value: "Completed", label: "Completed" },
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={processingBatch}
                      onClick={handleBatchPayroll}
                    >
                      <CheckCircle2 size={15} />{" "}
                      {processingBatch
                        ? "Processing..."
                        : selectedPayIds.length > 0
                        ? `Mark ${selectedPayIds.length} Completed`
                        : "Process All Pending"}
                    </button>
                  </>
                )}
              </div>
            </section>

            <div className={styles.tableCard}>
              <div className={styles.desktopWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {tab === "payroll" && <th style={{ width: 38 }} />}
                      <th>Employee</th>
                      <th>Role / Dept</th>
                      {tab === "onboarding" && (
                        <>
                          <th>Onboarding</th>
                          <th>KYC Docs</th>
                          <th>Handbook</th>
                        </>
                      )}
                      {tab === "payroll" && (
                        <>
                          <th>Monthly Salary</th>
                          <th>Payment Status</th>
                          <th>Bank Info</th>
                        </>
                      )}
                      {tab === "exits" && (
                        <>
                          <th>Employment Status</th>
                          <th>Joined Date</th>
                        </>
                      )}
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredList.map((emp) => {
                      const docUrl =
                        emp?.documents?.govid1?.image ||
                        emp?.documents?.govid2?.image ||
                        emp?.documents?.passportimage;
                      const payStatus = emp?.salary?.paymentstatus || "Pending";
                      const isPaid = payStatus === "Completed" || payStatus === "Paid";
                      const hasBank =
                        Boolean(emp?.bankdetails?.Indian?.accountno) ||
                        Boolean(emp?.bankdetails?.International?.accountno);

                      return (
                        <tr key={emp._id}>
                          {tab === "payroll" && (
                            <td>
                              <input
                                type="checkbox"
                                checked={selectedPayIds.includes(emp._id)}
                                onChange={() => togglePaySelection(emp._id)}
                              />
                            </td>
                          )}
                          <td>
                            <strong>{emp.name}</strong>
                            <span className={styles.subText}>
                              {emp.empid || "—"} · {getUserEmail(emp)}
                            </span>
                          </td>
                          <td>
                            {emp.role || emp?.designation?.name || "Employee"}
                            <span className={styles.subText}>
                              {emp.department || "General"}
                            </span>
                          </td>

                          {tab === "onboarding" && (
                            <>
                              <td>
                                <span
                                  className={
                                    emp?.onboarding?.status === "Completed"
                                      ? styles.pillGood
                                      : styles.pillWarn
                                  }
                                >
                                  {emp?.onboarding?.status || "Incomplete"}
                                </span>
                              </td>
                              <td>
                                {docUrl ? (
                                  <a
                                    href={buildFileUrl(docUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={styles.docLink}
                                  >
                                    <ExternalLink size={12} /> View Doc
                                  </a>
                                ) : (
                                  <span className={styles.pillMuted}>Missing</span>
                                )}
                              </td>
                              <td>
                                <span
                                  className={
                                    emp.policyhandbook ? styles.pillGood : styles.pillMuted
                                  }
                                >
                                  {emp.policyhandbook ? "Signed" : "Pending"}
                                </span>
                              </td>
                            </>
                          )}

                          {tab === "payroll" && (
                            <>
                              <td>
                                <strong>
                                  ₹{Number(emp?.salary?.amount || 0).toLocaleString("en-IN")}
                                </strong>
                              </td>
                              <td>
                                <span
                                  className={isPaid ? styles.pillGood : styles.pillWarn}
                                >
                                  {payStatus}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={hasBank ? styles.pillGood : styles.pillMuted}
                                >
                                  {hasBank ? "On File" : "Not Added"}
                                </span>
                              </td>
                            </>
                          )}

                          {tab === "exits" && (
                            <>
                              <td>
                                <span
                                  className={
                                    emp.status === "Terminated"
                                      ? styles.pillDanger
                                      : styles.pillBlue
                                  }
                                >
                                  {emp.status || "Onboarding"}
                                </span>
                              </td>
                              <td>{formatDateShort(emp.createdAt || emp.startedAt)}</td>
                            </>
                          )}

                          <td>
                            <div className={styles.actionRow}>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                onClick={() => openEditModal(emp)}
                                title="Edit HR & Payroll"
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              {tab === "exits" && (
                                <button
                                  type="button"
                                  className={styles.dangerBtn}
                                  onClick={() => setOffboardTarget(emp)}
                                >
                                  <Trash2 size={14} /> Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* EDIT COMPLIANCE & PAYROLL MODAL */}
        {editEmp && (
          <div className={styles.overlay} onClick={() => setEditEmp(null)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveEdit}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Update HR Record</h2>
                  <p>{editEmp.name}</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setEditEmp(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Onboarding Status</label>
                  <AdminSelect
                    value={editForm.onboardingstatus}
                    onChange={(v) =>
                      setEditForm((p) => ({ ...p, onboardingstatus: v }))
                    }
                    options={[
                      { value: "Incomplete", label: "Incomplete" },
                      { value: "In Progress", label: "In Progress" },
                      { value: "Completed", label: "Completed" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Employment Status</label>
                  <AdminSelect
                    value={editForm.status}
                    onChange={(v) => setEditForm((p) => ({ ...p, status: v }))}
                    options={[
                      { value: "Onboarding", label: "Onboarding" },
                      { value: "Full Time", label: "Full Time" },
                      { value: "Contractual", label: "Contractual" },
                      { value: "Active & Paid", label: "Active & Paid" },
                      { value: "Active & Unpaid", label: "Active & Unpaid" },
                      { value: "Terminated", label: "Terminated" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Monthly Salary (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.salary}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, salary: e.target.value }))
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label>Payroll Status</label>
                  <AdminSelect
                    value={editForm.paymentstatus}
                    onChange={(v) =>
                      setEditForm((p) => ({ ...p, paymentstatus: v }))
                    }
                    options={[
                      { value: "Pending", label: "Pending" },
                      { value: "In Progress", label: "In Progress" },
                      { value: "Completed", label: "Completed" },
                    ]}
                  />
                </div>
              </div>

              <label className={styles.checkboxLine}>
                <input
                  type="checkbox"
                  checked={editForm.policyhandbook}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, policyhandbook: e.target.checked }))
                  }
                />{" "}
                Policy Handbook &amp; Compliance Agreement Signed
              </label>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setEditEmp(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={savingEdit}
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ONBOARD NEW HIRE MODAL */}
        {addOpen && (
          <div className={styles.overlay} onClick={() => setAddOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddHire}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Onboard New Employee</h2>
                  <p>Provision access credentials and trigger onboarding flow</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setAddOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Full Name *</label>
                  <input
                    type="text"
                    value={addForm.name}
                    onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Work / Personal Email *</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Temporary Password * (6+ chars)</label>
                  <input
                    type="password"
                    value={addForm.password}
                    onChange={(e) =>
                      setAddForm((p) => ({ ...p, password: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Job Role Title</label>
                  <input
                    type="text"
                    value={addForm.role}
                    onChange={(e) => setAddForm((p) => ({ ...p, role: e.target.value }))}
                  />
                </div>
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Portal Designation</label>
                  <AdminSelect
                    value={addForm.designation}
                    onChange={(v) => setAddForm((p) => ({ ...p, designation: v }))}
                    options={[
                      { value: "Employee", label: "Employee" },
                      { value: "Intern", label: "Intern" },
                      { value: "Manager", label: "Manager" },
                      { value: "Human Resource", label: "Human Resource" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Department</label>
                  <AdminSelect
                    value={addForm.department}
                    onChange={(v) => setAddForm((p) => ({ ...p, department: v }))}
                    options={[
                      { value: "Engineering", label: "Engineering" },
                      { value: "Designing", label: "Designing" },
                      { value: "Human Resource", label: "Human Resource" },
                      { value: "Marketing", label: "Marketing" },
                      { value: "Sales", label: "Sales" },
                      { value: "Operations", label: "Operations" },
                      { value: "Finance", label: "Finance" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setAddOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={addingHire}
                >
                  {addingHire ? "Provisioning..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        )}

        {offboardTarget && (
          <ConfirmModal
            title="Offboard Team Member?"
            message={`Remove ${offboardTarget.name} from active Atlas access?`}
            confirmText="Confirm Offboard"
            danger
            loading={offboarding}
            onConfirm={handleOffboard}
            onCancel={() => setOffboardTarget(null)}
          />
        )}
      </div>
    </div>
  );
}
