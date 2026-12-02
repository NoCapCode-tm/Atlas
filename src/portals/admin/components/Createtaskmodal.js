import React, { useMemo, useState } from "react";
import styles from "../styles/CreateTaskModal.module.css";
import { ClipboardPlus, X } from "lucide-react";
import { useAdminData } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import AdminSelect from "../../../components/ui/AdminSelect";

const Createtaskmodal = ({
  setModal,
  projects = [],
  users = [],
  defaultProjectId = "",
  onCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const { upsertResourceItem } = useAdminData();

  const employeeOptions = useMemo(
    () =>
      users
        .filter((u) => u?.designation?.name !== "Administrator")
        .map((u) => ({
          value: u._id,
          label: u.name,
          description: u.role || u?.designation?.name || "Employee",
        })),
    [users]
  );

  const projectOptions = useMemo(
    () => [
      { value: "", label: "Standalone Task" },
      ...projects.map((p) => ({
        value: p._id,
        label: p.projectname,
      })),
    ],
    [projects]
  );

  const [form, setForm] = useState({
    title: "",
    linkedproject: defaultProjectId || "",
    description: "",
    priority: "Medium",
    employeeid: "",
    dueAt: "",
  });

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.employeeid ||
      !form.dueAt
    ) {
      notifyError("Title, brief description, assignee, and due date are required");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post("admin/assigntask", {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("tasks", created, { prepend: true });
        onCreated?.(created);
      }
      notifySuccess("Task assigned successfully");
      setModal(false);
    } catch (err) {
      notifyError(err, "Could not assign task");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onClick={() => !loading && setModal(false)}
      role="dialog"
      aria-modal="true"
    >
      <form
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.headerBar}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <ClipboardPlus size={19} />
            </div>
            <div>
              <h2>Create &amp; Assign Task</h2>
              <p>Define deliverable scope, priority tier, and deadline</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => !loading && setModal(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.fullField}>
            <label>
              Task Title <span>*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Finalize billing API webhooks"
              required
            />
          </div>

          <div className={styles.fullField}>
            <label>
              Task Brief <span>*</span>
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Deliverables and acceptance expectations"
              required
            />
          </div>

          <div className={styles.row}>
            <AdminSelect
              label="Linked Project"
              searchable
              value={form.linkedproject}
              options={projectOptions}
              onChange={(val) => setForm({ ...form, linkedproject: val })}
              placeholder="Standalone Task"
            />
            <AdminSelect
              label="Priority"
              required
              value={form.priority}
              options={["Low", "Medium", "High", "Urgent"]}
              onChange={(val) => setForm({ ...form, priority: val })}
            />
          </div>

          <div className={styles.row}>
            <AdminSelect
              label="Assign To"
              required
              searchable
              value={form.employeeid}
              options={employeeOptions}
              onChange={(val) => setForm({ ...form, employeeid: val })}
              placeholder="Select Assignee"
            />
            <div className={styles.field}>
              <label>
                Due Date <span>*</span>
              </label>
              <input
                type="date"
                value={form.dueAt}
                onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                required
              />
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <span className={styles.reqNote}>
            <span>*</span> Required fields
          </span>
          <div className={styles.footerBtns}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => !loading && setModal(false)}
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className={styles.addBtn} disabled={loading}>
              {loading ? "Assigning..." : "Create Task"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Createtaskmodal;
