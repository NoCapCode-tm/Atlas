import React, { useMemo, useState } from "react";
import styles from "../styles/Manager.module.css";
import {
  Search,
  Users,
  UserRoundCog,
  FolderOpen,
  MoreVertical,
  ChevronRight,
  ChevronLeft,
  X,
  RefreshCw,
  UserMinus,
  Eye,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  getInitials,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { KpiRowSkeleton, TableSkeleton } from "../../../components/ui/AdminSkeleton";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import AdminSelect from "../../../components/ui/AdminSelect";

export default function Manager() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [overlay, setOverlay] = useState("");
  const [selectedManager, setSelectedManager] = useState(null);
  const [employeeId, setEmployeeId] = useState("");
  const [reportingManagerId, setReportingManagerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [demoteTarget, setDemoteTarget] = useState(null);
  const [demoting, setDemoting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 8;

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "employees",
    "projects",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];

  const managers = useMemo(
    () => employees.filter((f) => f?.designation?.name === "Manager"),
    [employees]
  );

  const filteredManagers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return managers;
    return managers.filter((m) => {
      const email = getUserEmail(m).toLowerCase();
      return (
        m.name?.toLowerCase().includes(q) ||
        email.includes(q) ||
        m.department?.toLowerCase().includes(q)
      );
    });
  }, [managers, search]);

  const totalPages = Math.max(1, Math.ceil(filteredManagers.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedManagers = filteredManagers.slice(
    (safePage - 1) * perPage,
    safePage * perPage
  );

  const handleAssignManager = async (e) => {
    e?.preventDefault?.();
    if (!employeeId || !reportingManagerId) {
      notifyError("Please select both an employee and a reporting manager");
      return;
    }

    try {
      setSaving(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: employeeId,
        manager: reportingManagerId,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess("Reporting manager mapped successfully");
      setEmployeeId("");
      setReportingManagerId("");
      setOverlay("");
    } catch (error) {
      notifyError(error, "Could not assign manager");
    } finally {
      setSaving(false);
    }
  };

  const handleUnassignMember = async (memberId) => {
    try {
      const res = await apiClient.put("admin/updateemployee", {
        id: memberId,
        manager: null,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess("Member removed from manager");
    } catch (error) {
      notifyError(error, "Failed to update reporting line");
    }
  };

  const handleConfirmDemote = async () => {
    if (!demoteTarget?._id) return;
    try {
      setDemoting(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: demoteTarget._id,
        designation: "Employee",
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
      }
      notifySuccess(`${demoteTarget.name} moved to Employee designation`);
      setDemoteTarget(null);
    } catch (error) {
      notifyError(error, "Failed to update manager designation");
    } finally {
      setDemoting(false);
    }
  };

  const selectedManagerMembers = useMemo(() => {
    if (!selectedManager?._id) return [];
    return employees.filter(
      (e) => String(e.managerAssigned) === String(selectedManager._id)
    );
  }, [employees, selectedManager]);

  const selectedManagerProjects = useMemo(() => {
    if (!selectedManager?._id) return [];
    return projects.filter(
      (p) => String(p.manager) === String(selectedManager._id)
    );
  }, [projects, selectedManager]);

  const mappedEmployeesCount = useMemo(
    () => employees.filter((e) => Boolean(e.managerAssigned)).length,
    [employees]
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Manager Mapping</h1>
          <p>Assign or update reporting managers and inspect team hierarchy</p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.syncBtn}
            onClick={refresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? styles.spin : ""} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
          <button
            type="button"
            className={styles.assignBtn}
            onClick={() => setOverlay("assignmanager")}
          >
            Assign Manager
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.skeletonStack}>
          <KpiRowSkeleton count={3} />
          <TableSkeleton rows={5} cols={4} />
        </div>
      ) : (
        <>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span>Total Managers</span>
                <UserRoundCog size={20} />
              </div>
              <h2>{managers.length}</h2>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span>Mapped Team Members</span>
                <Users size={20} />
              </div>
              <h2>
                {mappedEmployeesCount} / {employees.length}
              </h2>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span>Active Projects</span>
                <FolderOpen size={20} />
              </div>
              <h2>{projects.length}</h2>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <div className={styles.toolbar}>
              <div className={styles.searchBox}>
                <Search size={18} />
                <input
                  placeholder="Search managers by name, email or department..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
            </div>

            {filteredManagers.length === 0 ? (
              <div className={styles.emptyState}>
                <h3>No managers found</h3>
                <p>
                  {search
                    ? "No managers match your current search filter."
                    : "Promote any team member to Manager designation in Employees to view them here."}
                </p>
              </div>
            ) : (
              <>
                <div className={styles.desktopview}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Manager</th>
                        <th>Projects Led</th>
                        <th>Direct Reports</th>
                        <th>Department</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedManagers.map((manager) => {
                        const mgrProjects = projects.filter(
                          (p) => String(p.manager) === String(manager._id)
                        );
                        const members = employees.filter(
                          (m) => String(m.managerAssigned) === String(manager._id)
                        );

                        return (
                          <tr key={manager._id}>
                            <td>
                              <div
                                className={styles.managerCell}
                                onClick={() => {
                                  setSelectedManager(manager);
                                  setOverlay("managerdetails");
                                }}
                                style={{ cursor: "pointer" }}
                              >
                                <div className={styles.avatar}>
                                  {getInitials(manager.name)}
                                </div>
                                <div>
                                  <span>{manager.name}</span>
                                  <small className={styles.subMail}>
                                    {getUserEmail(manager)}
                                  </small>
                                </div>
                              </div>
                            </td>
                            <td>{mgrProjects.length}</td>
                            <td>{members.length}</td>
                            <td>{manager.department || "General"}</td>
                            <td>
                              <div className={styles.actionRow}>
                                <button
                                  type="button"
                                  className={styles.smallActionBtn}
                                  onClick={() => {
                                    setSelectedManager(manager);
                                    setOverlay("managerdetails");
                                  }}
                                >
                                  <Eye size={14} /> Team ({members.length})
                                </button>
                                <button
                                  type="button"
                                  className={styles.smallActionBtn}
                                  onClick={() => navigate(`/employees/${manager._id}`)}
                                >
                                  Profile
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.smallActionBtn} ${styles.dangerSmallBtn}`}
                                  onClick={() => setDemoteTarget(manager)}
                                  title="Demote Manager designation"
                                >
                                  <UserMinus size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className={styles.mobileView}>
                  {paginatedManagers.map((manager) => {
                    const mgrProjects = projects.filter(
                      (p) => String(p.manager) === String(manager._id)
                    );
                    const members = employees.filter(
                      (m) => String(m.managerAssigned) === String(manager._id)
                    );

                    return (
                      <div className={styles.employeeCard} key={manager._id}>
                        <div className={styles.mobileHead}>
                          <div className={styles.cardTop}>
                            <div className={styles.avatar}>
                              {getInitials(manager.name)}
                            </div>
                            <div className={styles.cardUser}>
                              <h3>{manager.name}</h3>
                              <p>{getUserEmail(manager)}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() =>
                              setOpenMenuId(
                                openMenuId === manager._id ? null : manager._id
                              )
                            }
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>

                        {openMenuId === manager._id && (
                          <div className={styles.mobileActionBar}>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setSelectedManager(manager);
                                setOverlay("managerdetails");
                              }}
                            >
                              Inspect Team
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/employees/${manager._id}`)}
                            >
                              View Profile
                            </button>
                            <button
                              type="button"
                              className={styles.dangerText}
                              onClick={() => {
                                setOpenMenuId(null);
                                setDemoteTarget(manager);
                              }}
                            >
                              Remove Role
                            </button>
                          </div>
                        )}

                        <div className={styles.cardDivider} />

                        <div className={styles.cardGrid}>
                          <div>
                            <span className={styles.cardLabel}>Projects</span>
                            <h4>{mgrProjects.length}</h4>
                          </div>
                          <div>
                            <span className={styles.cardLabel}>Members</span>
                            <h4>{members.length}</h4>
                          </div>
                          <div>
                            <span className={styles.cardLabel}>Department</span>
                            <h4>{manager.department || "General"}</h4>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={styles.pagination}>
                  <span>
                    Showing {(safePage - 1) * perPage + 1}–
                    {Math.min(safePage * perPage, filteredManagers.length)} of{" "}
                    {filteredManagers.length}
                  </span>
                  <div className={styles.pagebtns1}>
                    <button
                      type="button"
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={16} />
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
                          className={
                            safePage === page ? styles.activePageBtn : ""
                          }
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </button>
                      ))}
                    <button
                      type="button"
                      disabled={safePage === totalPages}
                      onClick={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ASSIGN MANAGER MODAL */}
      {overlay === "assignmanager" && (
        <div className={styles.overlay1} onClick={() => !saving && setOverlay("")}>
          <form
            className={styles.modal1}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAssignManager}
          >
            <div className={styles.modalTopHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <UserRoundCog size={20} />
                </div>
                <div className={styles.header1}>
                  <h2>Assign Manager</h2>
                  <p>Map an employee to a reporting manager</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !saving && setOverlay("")}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.fullField}>
              <label>
                Select Employee <span>*</span>
              </label>
              <AdminSelect
                searchable
                value={employeeId}
                onChange={setEmployeeId}
                placeholder="Choose an employee..."
                options={employees.map((e) => ({
                  label: e.name,
                  value: e._id,
                  description: e.role || e?.designation?.name || "Employee",
                }))}
              />
            </div>

            <div className={styles.fullField}>
              <label>
                Select Manager <span>*</span>
              </label>
              <AdminSelect
                searchable
                value={reportingManagerId}
                onChange={setReportingManagerId}
                placeholder="Choose reporting manager..."
                options={managers.map((m) => ({
                  label: m.name,
                  value: m._id,
                  description: m.role || getUserEmail(m),
                }))}
              />
            </div>

            <div className={styles.footer}>
              <p>
                <span>*</span> Required fields
              </p>
              <button type="submit" className={styles.addBtn} disabled={saving}>
                {saving ? "Saving..." : "Assign Manager"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGER TEAM DETAILS MODAL */}
      {overlay === "managerdetails" && selectedManager && (
        <div className={styles.overlay1} onClick={() => setOverlay("")}>
          <div className={styles.modal1} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalTopHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Users size={20} />
                </div>
                <div className={styles.header1}>
                  <h2>{selectedManager.name}&apos;s Team</h2>
                  <p>
                    {selectedManagerMembers.length} direct reports ·{" "}
                    {selectedManagerProjects.length} owned projects
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setOverlay("")}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.teamInspectList}>
              {selectedManagerMembers.length === 0 ? (
                <p className={styles.emptyTeamMsg}>
                  No employees currently report to {selectedManager.name}.
                </p>
              ) : (
                selectedManagerMembers.map((mem) => (
                  <div key={mem._id} className={styles.teamInspectRow}>
                    <div
                      className={styles.teamInspectUser}
                      onClick={() => navigate(`/employees/${mem._id}`)}
                    >
                      <div className={styles.avatar}>{getInitials(mem.name)}</div>
                      <div>
                        <strong>{mem.name}</strong>
                        <span>{mem.role || getUserEmail(mem)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`${styles.smallActionBtn} ${styles.dangerSmallBtn}`}
                      onClick={() => handleUnassignMember(mem._id)}
                    >
                      Unassign
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className={styles.footer}>
              <p />
              <button
                type="button"
                className={styles.addBtn}
                onClick={() => {
                  setReportingManagerId(selectedManager._id);
                  setOverlay("assignmanager");
                }}
              >
                + Add Direct Report
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(demoteTarget)}
        title="Remove Manager Role"
        message={`Change ${demoteTarget?.name}'s designation from Manager back to Employee?`}
        confirmLabel="Remove Manager Role"
        loading={demoting}
        onConfirm={handleConfirmDemote}
        onCancel={() => !demoting && setDemoteTarget(null)}
      />
    </div>
  );
}
