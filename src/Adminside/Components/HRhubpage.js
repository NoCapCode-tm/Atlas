import React, { useEffect, useMemo, useState } from "react";
import styles from "../CSS/HRhubpage.module.css";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Pencil,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { KpiRowSkeleton, TableSkeleton } from "./AdminSkeleton";
import { useAdminData, useAdminResources } from "../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  getInitials,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";

export default function HRhubpage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [active, setActive] = useState("onboarding");
  const [activeFilter, setActiveFilter] = useState("All");
  const [payrollFilter, setPayrollFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [payrollPage, setPayrollPage] = useState(1);

  const [editEmp, setEditEmp] = useState(null);
  const [editForm, setEditForm] = useState({
    onboardingstatus: "",
    status: "",
    salary: "",
    paymentstatus: "",
  });
  const [saving, setSaving] = useState(false);

  const pageSize = 10;

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources(["employees"]);
  const employees = Array.isArray(data.employees) ? data.employees : [];

  useEffect(() => {
    if (!location.state) return;
    if (location.state.tab === "onboarding" || location.state.tab === "payroll") {
      setActive(location.state.tab);
    }
    if (location.state.status) {
      setActiveFilter(location.state.status);
    }
  }, [location.state]);

  const normalizeStatus = (s = "") => {
    const v = s.toLowerCase();
    if (v === "completed") return "Completed";
    if (v === "in progress" || v === "in-progress" || v === "inprogress") return "In-Progress";
    return "Incomplete";
  };

  const calculateWorkdays = (dateVal) => {
    if (!dateVal) return 0;
    const diff = Date.now() - new Date(dateVal).getTime();
    return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
  };

  const onboardingEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const status = normalizeStatus(emp?.onboarding?.status);
      const matchesFilter = activeFilter === "All" || status === activeFilter;
      const matchesQuery =
        !q ||
        emp.name?.toLowerCase().includes(q) ||
        getUserEmail(emp).toLowerCase().includes(q) ||
        emp.role?.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [employees, activeFilter, search]);

  const payrollEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const payStatus = emp?.salary?.paymentstatus || "Pending";
      const matchesFilter = payrollFilter === "All" || payStatus === payrollFilter;
      const matchesQuery =
        !q ||
        emp.name?.toLowerCase().includes(q) ||
        getUserEmail(emp).toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [employees, payrollFilter, search]);

  const totalPages = Math.max(1, Math.ceil(onboardingEmployees.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOnboarding = onboardingEmployees.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const payrollTotalPages = Math.max(1, Math.ceil(payrollEmployees.length / pageSize));
  const safePayrollPage = Math.min(payrollPage, payrollTotalPages);
  const paginatedPayroll = payrollEmployees.slice(
    (safePayrollPage - 1) * pageSize,
    safePayrollPage * pageSize
  );

  const summary = useMemo(() => {
    const completed = employees.filter(
      (e) => normalizeStatus(e?.onboarding?.status) === "Completed"
    ).length;
    const paid = employees.filter((e) => e?.salary?.paymentstatus === "Paid").length;
    const pendingDocs = employees.filter(
      (e) => !(e?.documents?.govid1 || e?.documents?.aadhar)
    ).length;
    return { completed, paid, pendingDocs };
  }, [employees]);

  const openEditModal = (emp) => {
    setEditEmp(emp);
    setEditForm({
      onboardingstatus: emp?.onboarding?.status || "Incomplete",
      status: emp?.status || "Active",
      salary: emp?.salary?.amount || "",
      paymentstatus: emp?.salary?.paymentstatus || "Pending",
    });
  };

  const handleSaveHRUpdate = async (e) => {
    e.preventDefault();
    if (!editEmp?._id) return;
    try {
      setSaving(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: editEmp._id,
        onboardingstatus: editForm.onboardingstatus,
        status: editForm.status,
        salary: editForm.salary,
        paymentstatus: editForm.paymentstatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess(`HR & payroll updated for ${editEmp.name}`);
      setEditEmp(null);
    } catch (err) {
      notifyError(err, "Failed to update HR details");
    } finally {
      setSaving(false);
    }
  };

  const hasGovDocs = (emp) =>
    Boolean(
      emp?.documents?.govid1 ||
        emp?.documents?.govid2 ||
        (emp?.documents?.aadhar && emp?.documents?.pan)
    );

  return (
    <div className={styles.hrhub}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <div>
            <h2>HR &amp; Payroll Hub</h2>
            <p>Track onboarding compliance, identity documents, and monthly salary status</p>
          </div>
          <button
            type="button"
            className={styles.syncBtn}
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
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : (
          <>
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <div>
                  <span>Onboarded Staff</span>
                  <h3>
                    {summary.completed} / {employees.length}
                  </h3>
                </div>
                <UserCheck size={28} color="#34d399" />
              </div>
              <div className={styles.kpiCard}>
                <div>
                  <span>Payroll Completed</span>
                  <h3>
                    {summary.paid} / {employees.length}
                  </h3>
                </div>
                <CreditCard size={28} color="#6D78FF" />
              </div>
              <div className={styles.kpiCard}>
                <div>
                  <span>Pending Govt Docs</span>
                  <h3>{summary.pendingDocs}</h3>
                </div>
                <CheckCircle2 size={28} color="#fbbf24" />
              </div>
            </div>

            <div className={styles.topTabsBar}>
              <div className={styles.topTabs}>
                <button
                  type="button"
                  className={active === "onboarding" ? styles.activeTab : styles.tab}
                  onClick={() => setActive("onboarding")}
                >
                  Onboarding Status
                </button>
                <button
                  type="button"
                  className={active === "payroll" ? styles.activeTab : styles.tab}
                  onClick={() => setActive("payroll")}
                >
                  Payroll Checklist
                </button>
              </div>

              <div className={styles.searchBox}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search employee name or email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                    setPayrollPage(1);
                  }}
                />
              </div>
            </div>

            {active === "onboarding" ? (
              <div className={styles.panel}>
                <div className={styles.filterTabs}>
                  {["All", "Incomplete", "In-Progress", "Completed"].map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => {
                        setActiveFilter(f);
                        setCurrentPage(1);
                      }}
                      className={activeFilter === f ? styles.activeFilter : styles.filter}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {!onboardingEmployees.length ? (
                  <p className={styles.emptyMsg}>No onboarding records match this filter.</p>
                ) : (
                  <>
                    <div className={styles.tableWrapper}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>EMPLOYEE</th>
                            <th>STARTED / UPDATED</th>
                            <th>ONBOARDING</th>
                            <th>DOCUMENTS</th>
                            <th>ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedOnboarding.map((emp) => {
                            const status = normalizeStatus(emp?.onboarding?.status);
                            const docsOk = hasGovDocs(emp);
                            return (
                              <tr key={emp._id}>
                                <td
                                  className={styles.userCellClick}
                                  onClick={() => navigate(`/employees/${emp._id}`)}
                                >
                                  <div className={styles.userCell}>
                                    <div className={styles.avatarCircle}>
                                      {getInitials(emp.name)}
                                    </div>
                                    <div>
                                      <span>{emp.name}</span>
                                      <small>{getUserEmail(emp)}</small>
                                    </div>
                                  </div>
                                </td>
                                <td>{formatDateShort(emp.startedAt || emp.updatedAt)}</td>
                                <td>
                                  <span
                                    className={`${styles.badge} ${
                                      status === "Completed"
                                        ? styles.done
                                        : status === "In-Progress"
                                        ? styles.progress
                                        : styles.pending
                                    }`}
                                  >
                                    {status}
                                  </span>
                                </td>
                                <td>
                                  <div className={styles.docsCell}>
                                    <span className={docsOk ? styles.doneBadge : styles.pendingBadge}>
                                      {docsOk ? "Submitted" : "Missing"}
                                    </span>
                                    {emp?.documents?.govid1 && (
                                      <a
                                        href={emp.documents.govid1}
                                        target="_blank"
                                        rel="noreferrer"
                                        className={styles.docLink}
                                        title="View ID 1"
                                      >
                                        <ExternalLink size={13} /> ID1
                                      </a>
                                    )}
                                    {emp?.documents?.govid2 && (
                                      <a
                                        href={emp.documents.govid2}
                                        target="_blank"
                                        rel="noreferrer"
                                        className={styles.docLink}
                                        title="View ID 2"
                                      >
                                        <ExternalLink size={13} /> ID2
                                      </a>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className={styles.editBtn}
                                    onClick={() => openEditModal(emp)}
                                  >
                                    <Pencil size={13} /> Update
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className={styles.mobileCards}>
                      {paginatedOnboarding.map((emp) => {
                        const status = normalizeStatus(emp?.onboarding?.status);
                        return (
                          <div key={emp._id} className={styles.mobileCard}>
                            <div className={styles.mobileTop}>
                              <strong onClick={() => navigate(`/employees/${emp._id}`)}>
                                {emp.name}
                              </strong>
                              <span
                                className={`${styles.badge} ${
                                  status === "Completed" ? styles.done : styles.pending
                                }`}
                              >
                                {status}
                              </span>
                            </div>
                            <p className={styles.mobileSub}>
                              Docs: {hasGovDocs(emp) ? "Submitted" : "Missing"} ·{" "}
                              {formatDateShort(emp.startedAt || emp.updatedAt)}
                            </p>
                            <button
                              type="button"
                              className={styles.editBtn}
                              onClick={() => openEditModal(emp)}
                            >
                              <Pencil size={13} /> Manage Onboarding
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {totalPages > 1 && (
                      <div className={styles.pagination}>
                        <button
                          type="button"
                          disabled={safePage === 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        >
                          Prev
                        </button>
                        <span>
                          Page {safePage} of {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage === totalPages}
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className={styles.panel}>
                <div className={styles.filterTabs}>
                  {["All", "Paid", "Unpaid", "Pending", "In Progress"].map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => {
                        setPayrollFilter(f);
                        setPayrollPage(1);
                      }}
                      className={payrollFilter === f ? styles.activeFilter : styles.filter}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {!payrollEmployees.length ? (
                  <p className={styles.emptyMsg}>No payroll records match this filter.</p>
                ) : (
                  <>
                    <div className={styles.tableWrapper}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>EMPLOYEE</th>
                            <th>TENURE DAYS</th>
                            <th>SALARY</th>
                            <th>PAYMENT STATUS</th>
                            <th>BANK DETAILS</th>
                            <th>ACTION</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedPayroll.map((emp) => {
                            const payStatus = emp?.salary?.paymentstatus || "Pending";
                            const workdays = calculateWorkdays(
                              emp?.onboarding?.completedAt || emp.startedAt
                            );
                            return (
                              <tr key={emp._id}>
                                <td
                                  className={styles.userCellClick}
                                  onClick={() => navigate(`/employees/${emp._id}`)}
                                >
                                  <div className={styles.userCell}>
                                    <div className={styles.avatarCircle}>
                                      {getInitials(emp.name)}
                                    </div>
                                    <div>
                                      <span>{emp.name}</span>
                                      <small>{emp.status || "Active"}</small>
                                    </div>
                                  </div>
                                </td>
                                <td>{workdays} days</td>
                                <td>{emp?.salary?.amount ? `₹${emp.salary.amount}` : "Not set"}</td>
                                <td>
                                  <span
                                    className={`${styles.badge} ${
                                      payStatus === "Paid" ? styles.done : styles.pending
                                    }`}
                                  >
                                    {payStatus}
                                  </span>
                                </td>
                                <td>
                                  {emp?.bankdetails?.accountnumber
                                    ? `${emp.bankdetails.bankname || "Bank"} · ••••${String(
                                        emp.bankdetails.accountnumber
                                      ).slice(-4)}`
                                    : "Not Provided"}
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className={styles.editBtn}
                                    onClick={() => openEditModal(emp)}
                                  >
                                    <Pencil size={13} /> Edit Pay
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.mobileCards}>
                      {paginatedPayroll.map((emp) => {
                        const payStatus = emp?.salary?.paymentstatus || "Pending";
                        return (
                          <div key={emp._id} className={styles.mobileCard}>
                            <div className={styles.mobileTop}>
                              <strong>{emp.name}</strong>
                              <span
                                className={`${styles.badge} ${
                                  payStatus === "Paid" ? styles.done : styles.pending
                                }`}
                              >
                                {payStatus}
                              </span>
                            </div>
                            <p className={styles.mobileSub}>
                              Salary: {emp?.salary?.amount ? `₹${emp.salary.amount}` : "Unset"}
                            </p>
                            <button
                              type="button"
                              className={styles.editBtn}
                              onClick={() => openEditModal(emp)}
                            >
                              <Pencil size={13} /> Edit Payroll
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {payrollTotalPages > 1 && (
                      <div className={styles.pagination}>
                        <button
                          type="button"
                          disabled={safePayrollPage === 1}
                          onClick={() => setPayrollPage((p) => Math.max(1, p - 1))}
                        >
                          Prev
                        </button>
                        <span>
                          Page {safePayrollPage} of {payrollTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePayrollPage === payrollTotalPages}
                          onClick={() =>
                            setPayrollPage((p) => Math.min(payrollTotalPages, p + 1))
                          }
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* EDIT HR / PAYROLL MODAL */}
      {editEmp && (
        <div
          className={styles.modalOverlay}
          onClick={() => !saving && setEditEmp(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveHRUpdate}
          >
            <div className={styles.modalHead}>
              <h3>Manage HR &amp; Payroll: {editEmp.name}</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !saving && setEditEmp(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.formField}>
              <label>Onboarding Status</label>
              <select
                value={editForm.onboardingstatus}
                onChange={(e) =>
                  setEditForm({ ...editForm, onboardingstatus: e.target.value })
                }
              >
                <option value="Incomplete">Incomplete</option>
                <option value="In-Progress">In-Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div className={styles.formField}>
              <label>Employment Status</label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              >
                <option value="Onboarding">Onboarding</option>
                <option value="Active">Active</option>
                <option value="Active & Paid">Active &amp; Paid</option>
                <option value="Active & Unpaid">Active &amp; Unpaid</option>
                <option value="On Leave">On Leave</option>
                <option value="Terminated">Terminated</option>
              </select>
            </div>

            <div className={styles.twoCol}>
              <div className={styles.formField}>
                <label>Salary / Stipend</label>
                <input
                  type="text"
                  value={editForm.salary}
                  onChange={(e) => setEditForm({ ...editForm, salary: e.target.value })}
                  placeholder="e.g. 65000"
                />
              </div>

              <div className={styles.formField}>
                <label>Payment Status</label>
                <select
                  value={editForm.paymentstatus}
                  onChange={(e) =>
                    setEditForm({ ...editForm, paymentstatus: e.target.value })
                  }
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setEditEmp(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className={styles.saveBtn} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
