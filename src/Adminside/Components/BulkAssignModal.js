import React, { useMemo, useState } from "react";
import styles from "../CSS/BulkAssignModal.module.css";
import { X } from "lucide-react";
import { useAdminData, useAdminResources } from "../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  getInitials,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";

const BulkAssignModal = ({ setModal, roles = [] }) => {
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  const { upsertResourceItem, invalidate, fetchMany } = useAdminData();
  const { data } = useAdminResources(["employees"]);
  const users = Array.isArray(data.employees) ? data.employees : [];

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        const matchesSearch = u.name?.toLowerCase().includes(search.toLowerCase());
        const matchesDept = filterDept
          ? u.role === filterDept || u.department === filterDept
          : true;
        return matchesSearch && matchesDept;
      }),
    [users, search, filterDept]
  );

  const uniqueFilters = useMemo(
    () => [...new Set(users.map((u) => u.role || u.department).filter(Boolean))],
    [users]
  );

  const allFilteredSelected =
    filteredUsers.length > 0 &&
    filteredUsers.every((u) => selectedUsers.includes(String(u._id)));

  const toggleUser = (id) => {
    const strId = String(id);
    setSelectedUsers((prev) =>
      prev.includes(strId) ? prev.filter((u) => u !== strId) : [...prev, strId]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const visibleIds = new Set(filteredUsers.map((u) => String(u._id)));
      setSelectedUsers((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      setSelectedUsers((prev) => [
        ...new Set([...prev, ...filteredUsers.map((u) => String(u._id))]),
      ]);
    }
  };

  const assignRole = async () => {
    if (!selectedRole) {
      notifyError("Please select a target role");
      return;
    }
    if (selectedUsers.length === 0) {
      notifyError("Select at least one employee");
      return;
    }

    try {
      setSaving(true);
      const res = await apiClient.post("admin/assignrole", {
        role: selectedRole,
        users: selectedUsers,
      });
      const updatedRole = extractResponsePayload(res, "message");
      if (updatedRole && updatedRole._id) {
        upsertResourceItem("roles", updatedRole);
      }
      invalidate("employees");
      fetchMany(["employees"], { force: true }).catch(() => {});
      notifySuccess(`Assigned ${selectedUsers.length} user(s) to role`);
      setModal(false);
    } catch (err) {
      notifyError(err, "Bulk role assignment failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onClick={() => !saving && setModal(false)}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>Bulk Role Assignment</h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => !saving && setModal(false)}
          >
            <X size={20} />
          </button>
        </div>

        <p className={styles.subtitle}>
          Select a target role and check employees to update in a single operation
        </p>

        <div className={styles.topGrid}>
          <div>
            <label>Select Target Role *</label>
            <select
              className={styles.dropdown}
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="">Choose Role...</option>
              {roles.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.rolename}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>Filter by Department / Role</label>
            <select
              className={styles.dropdown}
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
            >
              <option value="">All Members</option>
              {uniqueFilters.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.searchSection}>
          <input
            className={styles.searchInput}
            placeholder="Search employee by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <label className={styles.selectAllRow}>
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAll}
          />
          <span>
            Select All Visible ({filteredUsers.length}) ·{" "}
            <strong>{selectedUsers.length} selected</strong>
          </span>
        </label>

        <div className={styles.userList}>
          {filteredUsers.map((u) => {
            const isSel = selectedUsers.includes(String(u._id));
            return (
              <div
                key={u._id}
                className={`${styles.userCard} ${isSel ? styles.selected : ""}`}
                onClick={() => toggleUser(u._id)}
              >
                <input
                  type="checkbox"
                  checked={isSel}
                  onChange={() => {}}
                />
                {u.profilepicture ? (
                  <img src={u.profilepicture} alt={u.name} className={styles.avatar} />
                ) : (
                  <div className={styles.avatarFallback}>{getInitials(u.name)}</div>
                )}
                <div className={styles.userDetails}>
                  <span className={styles.userName}>{u.name}</span>
                  <span className={styles.userRole}>
                    {u.role || u?.designation?.name || "Employee"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={() => setModal(false)}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={assignRole}
            disabled={saving}
          >
            {saving ? "Assigning..." : `Assign (${selectedUsers.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulkAssignModal;
