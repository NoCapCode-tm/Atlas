import React, { useMemo, useState } from "react";
import styles from "../CSS/DailyReportModal.module.css";
import { FileText, Plus, Send, X } from "lucide-react";
import { useAdminData } from "../../Adminside/context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../../Adminside/utils/apiClient";

export default function DailyReportModal({
  open,
  onClose,
  user,
  tasks = [],
  allTasks = [],
  onSubmitted,
}) {
  const [summary, setSummary] = useState("");
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [extraNoteInput, setExtraNoteInput] = useState("");
  const [extraNotes, setExtraNotes] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const { upsertResourceItem, fetchResource } = useAdminData();

  const mergedChecklist = useMemo(() => {
    const map = new Map();
    (Array.isArray(tasks) ? tasks : []).forEach((t) => {
      const id = String(t.id || t._id || "");
      if (id) {
        map.set(id, {
          id,
          text: t.text || t.title || "Untitled Task",
          done: Boolean(t.done || t.status === "Completed"),
          status: t.status || (t.done ? "Completed" : "In Progress"),
        });
      }
    });
    (Array.isArray(allTasks) ? allTasks : []).forEach((t) => {
      const id = String(t._id || t.id || "");
      if (id && !map.has(id)) {
        map.set(id, {
          id,
          text: t.title || t.name || "Untitled Task",
          done: t.status === "Completed",
          status: t.status || "To Do",
        });
      }
    });
    return Array.from(map.values());
  }, [tasks, allTasks]);

  if (!open) return null;

  const doneCount = mergedChecklist.filter((t) => t.done).length;
  const totalSelectedCount = doneCount + selectedTaskIds.length + extraNotes.length;

  const toggleTaskId = (id) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddExtraNote = () => {
    const trimmed = extraNoteInput.trim();
    if (!trimmed) return;
    setExtraNotes((prev) => [...prev, trimmed]);
    setExtraNoteInput("");
  };

  const handleSubmitReport = async (e) => {
    e?.preventDefault?.();
    if (!user?._id) {
      notifyError("Employee session not loaded yet");
      return;
    }
    if (!summary.trim()) {
      notifyError("Please write a brief summary of your day");
      return;
    }

    const doneIds = mergedChecklist.filter((t) => t.done).map((t) => t.id);
    const allRelatedIds = Array.from(new Set([...doneIds, ...selectedTaskIds]));

    try {
      setSubmitting(true);
      const res = await apiClient.post("employee/submitreport", {
        user: user._id,
        summary: summary.trim(),
        relatedtasks: allRelatedIds,
        subtasks: extraNotes,
      });

      const createdReport = extractResponsePayload(res, "message");
      if (createdReport && createdReport._id) {
        upsertResourceItem("reports", createdReport, { prepend: true });
      }
      fetchResource("user", { force: true, silent: true }).catch(() => {});
      notifySuccess("Daily report submitted successfully");
      setSummary("");
      setSelectedTaskIds([]);
      setExtraNotes([]);
      onClose?.();
      onSubmitted?.(createdReport);
    } catch (err) {
      notifyError(err, "Failed to submit daily report");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onClick={() => !submitting && onClose?.()}
      role="dialog"
      aria-modal="true"
    >
      <form
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmitReport}
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBadge}>
              <FileText size={18} />
            </div>
            <div>
              <h2>Submit Daily Standup</h2>
              <p>
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => !submitting && onClose?.()}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h3>Tasks Worked On</h3>
            <span className={styles.countBadge}>{totalSelectedCount} Included</span>
          </div>

          <div className={styles.taskBox}>
            {mergedChecklist.length === 0 ? (
              <p className={styles.emptyChecklist}>
                No assigned tasks found for today. You can still log extra accomplishments below.
              </p>
            ) : (
              mergedChecklist.map((t) => {
                const checked = t.done || selectedTaskIds.includes(t.id);
                return (
                  <label key={t.id} className={styles.taskItem}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={t.done}
                      onChange={() => !t.done && toggleTaskId(t.id)}
                    />
                    <span className={t.done ? styles.doneText : ""}>{t.text}</span>
                    <small className={styles.taskStateTag}>
                      {t.done ? "Completed" : t.status}
                    </small>
                  </label>
                );
              })
            )}

            {extraNotes.map((note, idx) => (
              <div key={idx} className={styles.extraNoteRow}>
                <span>• {note}</span>
                <button
                  type="button"
                  onClick={() =>
                    setExtraNotes((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove item"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className={styles.extraInputRow}>
            <input
              type="text"
              placeholder="Add an extra accomplishment or ad-hoc task..."
              value={extraNoteInput}
              onChange={(e) => setExtraNoteInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddExtraNote();
                }
              }}
            />
            <button type="button" onClick={handleAddExtraNote}>
              <Plus size={15} /> Add
            </button>
          </div>
        </div>

        <div className={styles.section}>
          <label className={styles.fieldLabel}>
            Work Summary &amp; Blockers <span>*</span>
          </label>
          <textarea
            rows={4}
            placeholder="Summarize completed deliverables, blockers, and plan for next shift..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            required
          />
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className={styles.submitBtn} disabled={submitting}>
            <Send size={15} />
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
        </div>
      </form>
    </div>
  );
}
