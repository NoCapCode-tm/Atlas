import React, { useMemo, useState } from "react";
import styles from "../styles/Rolepage.module.css";
import { Search, Pencil, Users, ShieldCheck, Trash2, RefreshCw, X } from "lucide-react";
import BulkAssignModal from "../components/BulkAssignModal";
import { InfoTooltip } from "../../../components/ui/InfoTooltip";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

const Rolepage = () => {
  const [showModal, setShowModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [bulkModal, setBulkModal] = useState(false);

  const [roleName, setRoleName] = useState("");
  const [details, setDetails] = useState("");

  const [roleid, setRoleid] = useState("");
  const [eroleName, setEroleName] = useState("");
  const [edetails, setEdetails] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmRole, setConfirmRole] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { upsertResourceItem, removeResourceItem, invalidate, fetchMany } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "roles",
    "employees",
  ]);

  const roles = Array.isArray(data.roles) ? data.roles : [];
  const users = Array.isArray(data.employees) ? data.employees : [];

  const handleCreate = async (e) => {
    e?.preventDefault?.();
    if (!roleName.trim() || !details.trim()) {
      notifyError("Role name and description are required");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient.post("admin/createrole", {
        rolename: roleName.trim(),
        details: details.trim(),
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("roles", created, { prepend: true });
      }
      notifySuccess("Role created successfully");
      setRoleName("");
      setDetails("");
      setShowModal(false);
    } catch (err) {
      notifyError(err, "Could not create role");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (role) => {
    setRoleid(role._id);
    setEroleName(role.rolename || "");
    setEdetails(role.details || "");
    setUserSearch("");
    const assigned = users
      .filter((u) => String(u.roleid) === String(role._id))
      .map((u) => String(u._id));
    setSelectedUsers(assigned);
    setEditModal(true);
  };

  const handleUpdate = async (e) => {
    e?.preventDefault?.();
    if (!eroleName.trim()) {
      notifyError("Role name is required");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient.put("admin/updaterole", {
        roleid,
        rolename: eroleName.trim(),
        details: edetails.trim(),
        users: selectedUsers,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("roles", updated);
      }
      invalidate("employees");
      fetchMany(["employees"], { force: true }).catch(() => {});
      notifySuccess("Role updated successfully");
      setEditModal(false);
    } catch (err) {
      notifyError(err, "Update failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmRole?._id) return;
    try {
      setDeleting(true);
      await apiClient.delete(`admin/deleterole/${confirmRole._id}`);
      removeResourceItem("roles", confirmRole._id);
      invalidate("employees");
      fetchMany(["employees"], { force: true }).catch(() => {});
      notifySuccess(`Role "${confirmRole.rolename}" deleted`);
      setConfirmRole(null);
      setEditModal(false);
    } catch (err) {
      notifyError(err, "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const toggleUser = (id) => {
    const strId = String(id);
    setSelectedUsers((prev) =>
      prev.includes(strId) ? prev.filter((x) => x !== strId) : [...prev, strId]
    );
  };

  const filteredRoles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return roles.filter(
      (r) =>
        !q ||
        r.rolename?.toLowerCase().includes(q) ||
        r.details?.toLowerCase().includes(q)
    );
  }, [roles, searchTerm]);

  const editableUsersList = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users
      .filter(
        (u) =>
          !q ||
          u.name?.toLowerCase().includes(q) ||
          u.role?.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aSel = selectedUsers.includes(String(a._id)) ? 0 : 1;
        const bSel = selectedUsers.includes(String(b._id)) ? 0 : 1;
        return aSel - bSel;
      });
  }, [users, userSearch, selectedUsers]);

  const totalMembersAssigned = users.filter((u) => Boolean(u.roleid)).length;

  return (
    <div className={styles.container}>
      <div className={styles.inner}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Roles &amp; Access Control</h1>
            <p className={styles.subtitle}>
              Configure organization roles, permissions, and bulk member mapping
            </p>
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

        <div className={styles.topActionsBar}>
          <div className={styles.searchWrapper}>
            <Search size={18} />
            <input
              type="text"
              placeholder="Search roles by name or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className={styles.buttonRow}>
            <button
              type="button"
              className={styles.topBtn}
              onClick={() => setBulkModal(true)}
            >
              Bulk Role Assign
            </button>
            <button
              type="button"
              className={styles.createBtn}
              onClick={() => setShowModal(true)}
            >
              + Create New Role
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={2} />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <>
            <div className={styles.cardRow}>
              <div className={styles.card}>
                <div>
                  <span className={styles.cardLabel}>Total Roles</span>
                  <h2 className={styles.cardValue}>{roles.length}</h2>
                </div>
                <ShieldCheck size={34} color="#6D78FF" />
              </div>

              <div className={styles.card}>
                <div>
                  <span className={styles.cardLabel}>
                    Users Mapped to Roles{" "}
                    <InfoTooltip text="Employees currently assigned to a custom permission role" />
                  </span>
                  <h2 className={styles.cardValue}>
                    {totalMembersAssigned} / {users.length}
                  </h2>
                </div>
                <Users size={34} color="#34D399" />
              </div>
            </div>

            {filteredRoles.length === 0 ? (
              <div className={styles.emptyState}>
                <h3>No roles found</h3>
                <p>Create a new role to start organizing permissions across your team.</p>
              </div>
            ) : (
              <div className={styles.grid}>
                {filteredRoles.map((role) => {
                  const assignedCount = users.filter(
                    (u) => String(u.roleid) === String(role._id)
                  ).length;

                  return (
                    <div className={styles.card1} key={role._id}>
                      <div className={styles.cardTop}>
                        <h3>{role.rolename}</h3>
                        <div className={styles.roleActions}>
                          <Pencil
                            className={styles.editIcon}
                            size={17}
                            onClick={() => handleOpenEdit(role)}
                            title="Edit Role"
                          />
                          <Trash2
                            className={styles.deleteIcon}
                            size={17}
                            onClick={() => setConfirmRole(role)}
                            title="Delete Role"
                          />
                        </div>
                      </div>

                      <p className={styles.roleDesc}>{role.details}</p>

                      <div className={styles.cardBottom}>
                        <span>{assignedCount} Assigned User(s)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* CREATE ROLE MODAL */}
      {showModal && (
        <div
          className={styles.overlay}
          onClick={() => !submitting && setShowModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h2>Create New Role</h2>
                  <p className={styles.modalSub}>Define team permissions and scope</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !submitting && setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <label className={styles.label}>Role Name *</label>
            <input
              className={styles.roleinputFull}
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. Engineering Lead"
              required
            />

            <label className={styles.label}>Description &amp; Scope *</label>
            <textarea
              className={styles.textarea}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Responsibilities and access scope for this role..."
              required
            />

            <div className={styles.btnRow}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setShowModal(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.createBtn1}
                disabled={submitting}
              >
                {submitting ? "Creating..." : "Create Role"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT ROLE MODAL */}
      {editModal && (
        <div
          className={styles.overlay}
          onClick={() => !submitting && setEditModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.updateModal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleUpdate}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Pencil size={18} />
                </div>
                <div>
                  <h2>Update Role</h2>
                  <p className={styles.modalSub}>Modify role scope and team assignments</p>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className={styles.deleteBtn}
                  onClick={() =>
                    setConfirmRole({ _id: roleid, rolename: eroleName || "this role" })
                  }
                >
                  <Trash2 size={14} /> Delete
                </button>
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={() => !submitting && setEditModal(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <label className={styles.label}>Role Name *</label>
            <input
              className={styles.roleinputFull}
              value={eroleName}
              onChange={(e) => setEroleName(e.target.value)}
              required
            />

            <label className={styles.label}>Description</label>
            <textarea
              className={styles.textarea}
              value={edetails}
              onChange={(e) => setEdetails(e.target.value)}
            />

            <div className={styles.userListHead}>
              <label className={styles.label}>
                Assign Team Members ({selectedUsers.length} selected)
              </label>
              <input
                type="text"
                className={styles.miniSearch}
                placeholder="Filter employees..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            <div className={styles.userList}>
              {editableUsersList.map((u) => {
                const checked = selectedUsers.includes(String(u._id));
                return (
                  <label className={styles.userCard} key={u._id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleUser(u._id)}
                    />
                    <div>
                      <strong>{u.name}</strong>
                      <p>{u.role || u?.designation?.name || "Employee"}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className={styles.btnRow}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setEditModal(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.createBtn1}
                disabled={submitting}
              >
                {submitting ? "Updating..." : "Update Role"}
              </button>
            </div>
          </form>
        </div>
      )}

      {bulkModal && (
        <BulkAssignModal
          modal={bulkModal}
          setModal={setBulkModal}
          roles={roles}
        />
      )}

      <ConfirmModal
        open={Boolean(confirmRole)}
        title="Delete Role"
        message={`Delete role "${confirmRole?.rolename}"? Assigned employees will have their role unlinked.`}
        confirmLabel="Delete Role"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setConfirmRole(null)}
      />
    </div>
  );
};

export default Rolepage;
