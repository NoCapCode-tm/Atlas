import React, { useState } from "react";
import styles from "../CSS/CreateTask.module.css";
import { CheckSquare, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAdminData } from "../../Adminside/context/AdminDataContext";
import AdminSelect from "../../Adminside/Components/AdminSelect";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

const Createtask = ({
  modal,
  setModal,
  user,
  projects = [],
  defaultProjectId = "",
  onCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { upsertResourceItem, fetchResource } = useAdminData();

  const [form, setForm] = useState({
    title: "",
    linkedproject: defaultProjectId || "",
    description: "",
    priority: "Medium",
    dueAt: "",
  });

  if (!modal) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!form.title.trim()) {
      notifyError("Title is required");
      return;
    }
    if (!form.description.trim()) {
      notifyError("Description is required");
      return;
    }
    if (!form.priority) {
      notifyError("Priority is required");
      return;
    }
    if (!form.dueAt) {
      notifyError("Due date is required");
      return;
    }
    if (!user?._id) {
      notifyError("Session still syncing — please wait a moment");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post("admin/assigntask", {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        dueAt: form.dueAt,
        employeeid: user._id,
        linkedproject: form.linkedproject || "",
        projectId: form.linkedproject || "",
      });

      const createdTask = extractResponsePayload(res, "message");
      if (createdTask && createdTask._id) {
        upsertResourceItem("tasks", createdTask, { prepend: true });
      }
      fetchResource("projects", { force: true, silent: true }).catch(() => {});
      notifySuccess("Task created successfully");
      setModal(false);
      if (typeof onCreated === "function") {
        onCreated(createdTask);
      } else {
        navigate("/employees/tasks");
      }
    } catch (err) {
      notifyError(err, "Failed to create task");
    } finally {
      setLoading(false);
    }
  };

  const avatar = getUserAvatar(user);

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
              <CheckSquare size={18} />
            </div>
            <div>
              <h2>Create Personal Task</h2>
              <p>Add a tracked deliverable with priority and due date</p>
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

        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label className={styles.labelu}>
              Title <span>*</span>
            </label>
            <input
              name="title"
              placeholder="e.g. Ship checkout validation"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.labelu}>Linked Project</label>
            <AdminSelect
              searchable
              value={form.linkedproject}
              onChange={(val) => setForm({ ...form, linkedproject: val })}
              placeholder="Standalone Task"
              options={[
                { label: "Standalone Task", value: "" },
                ...(Array.isArray(projects) ? projects : []).map((p) => ({
                  label: p.projectname,
                  value: p._id,
                })),
              ]}
            />
          </div>

          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label className={styles.labelu}>
              Description <span>*</span>
            </label>
            <textarea
              rows={4}
              name="description"
              placeholder="Describe deliverables, scope, and acceptance criteria..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.labelu}>
              Priority <span>*</span>
            </label>
            <AdminSelect
              value={form.priority}
              onChange={(val) => setForm({ ...form, priority: val })}
              placeholder="Select priority"
              options={["Low", "Medium", "High", "Urgent"]}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.labelu}>
              Due Date <span>*</span>
            </label>
            <input
              name="dueAt"
              type="date"
              value={form.dueAt}
              onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
              required
            />
          </div>
        </div>

        {user?._id && (
          <div className={styles.assigneeBar}>
            {avatar ? (
              <img
                src={buildFileUrl(avatar)}
                alt={user?.name || "Assignee"}
                className={styles.assigneeImg}
              />
            ) : (
              <div className={styles.assigneeFallback}>{getInitials(user?.name)}</div>
            )}
            <div className={styles.namedesig}>
              <b>{user?.name}</b>
              <span>{user?.role || user?.designation?.name || "Assignee"}</span>
            </div>
            <span className={styles.selfBadge}>Self Assigned</span>
          </div>
        )}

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
            {loading ? "Creating..." : "Create Task"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Createtask;
