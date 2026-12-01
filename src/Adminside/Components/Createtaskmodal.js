import React, { useState } from "react";
import styles from "../CSS/CreateTaskModal.module.css";
import { X } from "lucide-react";
import { useAdminData } from "../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../utils/apiClient";

const Createtaskmodal = ({
  setModal,
  projects = [],
  users = [],
  defaultProjectId = "",
  onCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const { upsertResourceItem } = useAdminData();

  const employeeUsers = users.filter(
    (u) => u?.designation?.name !== "Administrator"
  );

  const [form, setForm] = useState({
    title: "",
    linkedproject: defaultProjectId || "",
    description: "",
    priority: "Medium",
    employeeid: "",
    dueAt: "",
  });

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!form.title.trim() || !form.description.trim() || !form.employeeid || !form.dueAt) {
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
        <button
          type="button"
          className={styles.closeBtn}
          onClick={() => !loading && setModal(false)}
        >
          <X size={24} strokeWidth={2} />
        </button>

        <div className={styles.header1}>
          <h2>Create &amp; Assign Task</h2>
          <p>Fill in task scope, deadline, and assignee below</p>
        </div>

        <div className={styles.fullField}>
          <label>
            TASK NAME <span>*</span>
          </label>
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="e.g. Finalize billing API webhooks"
            required
          />
        </div>

        <div className={styles.fullField}>
          <label>
            TASK BRIEF <span>*</span>
          </label>
          <input
            type="text"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Deliverables and acceptance expectations"
            required
          />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>LINKED PROJECT</label>
            <select
              name="linkedproject"
              value={form.linkedproject}
              onChange={handleChange}
            >
              <option value="">Standalone Task</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.projectname}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label>
              PRIORITY <span>*</span>
            </label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className={styles.rowBottom}>
          <div className={styles.field}>
            <label>
              ASSIGN TO <span>*</span>
            </label>
            <select
              name="employeeid"
              value={form.employeeid}
              onChange={handleChange}
              required
            >
              <option value="">Select Employee</option>
              {employeeUsers.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label>
              DUE DATE <span>*</span>
            </label>
            <input
              type="date"
              name="dueAt"
              value={form.dueAt}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className={styles.footer}>
          <p>
            <span>*</span> Required fields
          </p>
          <button type="submit" className={styles.addBtn} disabled={loading}>
            {loading ? "Assigning..." : "Create Task"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Createtaskmodal;
