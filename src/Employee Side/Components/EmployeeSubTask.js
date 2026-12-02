import React, { useState } from "react";
import styles from "../CSS/EmployeeSubTask.module.css";
import { GitBranchPlus, X } from "lucide-react";
import { useAdminData } from "../../Adminside/context/AdminDataContext";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

const ECreatetaskmodal = ({
  modal,
  setModal,
  tasks,
  allTasks = [],
  onCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const { upsertResourceItem, fetchResource } = useAdminData();

  const [form, setForm] = useState({
    title: "",
    relatedtask: tasks?._id || "",
    description: "",
  });

  if (!modal) return null;

  const selectedParent =
    tasks && tasks._id
      ? tasks
      : allTasks.find((t) => String(t._id) === String(form.relatedtask));

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!form.title.trim() || !form.description.trim() || !form.relatedtask) {
      notifyError("Title, parent task, and description are required");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post("employee/addsubtask", {
        title: form.title.trim(),
        relatedtask: form.relatedtask,
        description: form.description.trim(),
      });
      const createdSub = extractResponsePayload(res, "message");
      if (createdSub && createdSub._id) {
        upsertResourceItem("subtasks", createdSub, { prepend: false });
      }
      fetchResource("tasks", { force: true, silent: true }).catch(() => {});
      notifySuccess("Sub-task added successfully");
      setModal(false);
      onCreated?.(createdSub);
    } catch (err) {
      notifyError(err, "Failed to create sub-task");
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
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <GitBranchPlus size={18} />
            </div>
            <div>
              <h2>Add Sub-Task</h2>
              <p>Break this deliverable into actionable milestones</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => !loading && setModal(false)}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.formBody}>
          <div className={styles.field}>
            <label>
              Sub-Task Title <span>*</span>
            </label>
            <input
              name="title"
              placeholder="e.g. Write integration unit specs"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>

          <div className={styles.field}>
            <label>Parent Task</label>
            {tasks?._id ? (
              <div className={styles.lockedParent}>
                <span>{selectedParent?.title || "Selected Task"}</span>
              </div>
            ) : (
              <AdminSelect
                searchable
                value={form.relatedtask}
                onChange={(val) => setForm({ ...form, relatedtask: val })}
                placeholder="Select parent task..."
                options={allTasks.map((t) => ({
                  label: t.title,
                  value: t._id,
                }))}
              />
            )}
          </div>

          <div className={styles.field}>
            <label>
              Details &amp; Acceptance Criteria <span>*</span>
            </label>
            <textarea
              rows={4}
              name="description"
              placeholder="Outline objective, notes, or verification criteria..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={() => setModal(false)}
            disabled={loading}
          >
            Cancel
          </button>
          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {loading ? "Adding..." : "Add Sub-Task"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ECreatetaskmodal;
