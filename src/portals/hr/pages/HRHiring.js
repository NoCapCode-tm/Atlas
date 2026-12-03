import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import styles from "../styles/HRHiring.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import ConfirmModal from "../../../components/ui/ConfirmModal";

export default function HRHiring() {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    department: "Engineering",
    mode: "OnSite",
    employementtype: "Full Time",
    noofapplicants: "0",
    description: "",
    responsibilities: "",
    perks: "",
    whoshouldapply: "",
  });

  const { upsertResourceItem, removeResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources(["jobs"]);

  const jobs = useMemo(() => (Array.isArray(data.jobs) ? data.jobs : []), [data.jobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (deptFilter !== "ALL" && j.department !== deptFilter) return false;
      if (modeFilter !== "ALL" && j.mode !== modeFilter) return false;
      if (
        q &&
        !`${j.title || ""} ${j.department || ""} ${j.description || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, deptFilter, modeFilter, search]);

  const stats = useMemo(() => {
    const applicants = jobs.reduce(
      (s, j) => s + (Number(j.noofapplicants) || (j.applicants?.length || 0)),
      0
    );
    const depts = new Set(jobs.map((j) => j.department).filter(Boolean)).size;
    const flexible = jobs.filter((j) => j.mode === "Remote" || j.mode === "Hybrid").length;
    return {
      total: jobs.length,
      applicants,
      depts,
      flexible,
    };
  }, [jobs]);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.responsibilities.trim()) {
      notifyError("Job title, description, and responsibilities are required");
      return;
    }

    try {
      setCreating(true);
      const res = await apiClient.post("hr/jobs", {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        responsibilities: form.responsibilities.trim(),
        noofapplicants: Number(form.noofapplicants) || 0,
      });
      const created = extractResponsePayload(res, "data");
      if (created?._id) {
        upsertResourceItem("jobs", created, { prepend: true });
      }
      notifySuccess("Job requisition published");
      setCreateOpen(false);
      setForm({
        title: "",
        department: "Engineering",
        mode: "OnSite",
        employementtype: "Full Time",
        noofapplicants: "0",
        description: "",
        responsibilities: "",
        perks: "",
        whoshouldapply: "",
      });
    } catch (err) {
      notifyError(err, "Failed to create job posting");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteJob = async () => {
    if (!deleteTarget?._id) return;
    try {
      setDeleting(true);
      await apiClient.delete(`hr/jobs/${deleteTarget._id}`);
      removeResourceItem("jobs", deleteTarget._id);
      notifySuccess("Job requisition closed");
      setDeleteTarget(null);
    } catch (err) {
      notifyError(err, "Could not delete job posting");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Hiring &amp; Open Requisitions</h1>
            <p>Manage active job descriptions, work modes, and candidate pipeline counts.</p>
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
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={16} /> New Opening
            </button>
          </div>
        </header>

        {isLoading ? (
          <>
            <KpiRowSkeleton count={4} />
            <CardGridSkeleton count={6} />
          </>
        ) : (
          <>
            <section className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span>Open Requisitions</span>
                <strong>{stats.total}</strong>
                <small><Briefcase size={13} /> Active postings</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Departments Hiring</span>
                <strong>{stats.depts}</strong>
                <small><Building2 size={13} /> Teams expanding</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Total Applicants</span>
                <strong>{stats.applicants}</strong>
                <small><Users size={13} /> Pipeline volume</small>
              </div>
              <div className={styles.kpiCard}>
                <span>Remote / Hybrid Roles</span>
                <strong>{stats.flexible}</strong>
                <small><MapPin size={13} /> Flexible positions</small>
              </div>
            </section>

            <section className={styles.toolbar}>
              <div className={styles.searchBox}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search role title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className={styles.filters}>
                <div className={styles.filterWrap}>
                  <AdminSelect
                    size="sm"
                    value={deptFilter}
                    onChange={setDeptFilter}
                    options={[
                      { value: "ALL", label: "All Departments" },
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
                <div className={styles.filterWrap}>
                  <AdminSelect
                    size="sm"
                    value={modeFilter}
                    onChange={setModeFilter}
                    options={[
                      { value: "ALL", label: "All Modes" },
                      { value: "OnSite", label: "OnSite" },
                      { value: "Remote", label: "Remote" },
                      { value: "Hybrid", label: "Hybrid" },
                    ]}
                  />
                </div>
              </div>
            </section>

            {filtered.length === 0 ? (
              <div className={styles.emptyCard}>
                <Briefcase size={34} />
                <h3>No job openings posted</h3>
                <p>Publish a requisition above to start tracking applicants.</p>
              </div>
            ) : (
              <div className={styles.grid}>
                {filtered.map((job) => (
                  <article key={job._id} className={styles.jobCard}>
                    <div className={styles.cardTop}>
                      <div className={styles.badges}>
                        <span className={styles.deptBadge}>{job.department}</span>
                        <span className={styles.modeBadge}>{job.mode}</span>
                        <span className={styles.typeBadge}>{job.employementtype}</span>
                      </div>
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => setDeleteTarget(job)}
                        aria-label="Close opening"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <h3>{job.title}</h3>
                    <p className={styles.desc}>{job.description}</p>

                    <div className={styles.respBox}>
                      <strong>Key Responsibilities</strong>
                      <p>{job.responsibilities}</p>
                    </div>

                    <div className={styles.cardFoot}>
                      <span>
                        <Users size={13} />{" "}
                        {job.noofapplicants ?? job.applicants?.length ?? 0} applicants
                      </span>
                      <small>Posted {formatDateShort(job.createdAt)}</small>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {createOpen && (
          <div className={styles.overlay} onClick={() => setCreateOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreateJob}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Post New Job Opening</h2>
                  <p>Create an active hiring requisition in Atlas</p>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.field}>
                <label>Role Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Senior React Frontend Engineer"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>

              <div className={styles.row3}>
                <div className={styles.field}>
                  <label>Department</label>
                  <AdminSelect
                    value={form.department}
                    onChange={(v) => setForm((p) => ({ ...p, department: v }))}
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
                <div className={styles.field}>
                  <label>Work Mode</label>
                  <AdminSelect
                    value={form.mode}
                    onChange={(v) => setForm((p) => ({ ...p, mode: v }))}
                    options={[
                      { value: "OnSite", label: "OnSite" },
                      { value: "Remote", label: "Remote" },
                      { value: "Hybrid", label: "Hybrid" },
                    ]}
                  />
                </div>
                <div className={styles.field}>
                  <label>Employment Type</label>
                  <AdminSelect
                    value={form.employementtype}
                    onChange={(v) =>
                      setForm((p) => ({ ...p, employementtype: v }))
                    }
                    options={[
                      { value: "Full Time", label: "Full Time" },
                      { value: "Internship", label: "Internship" },
                      { value: "Contractual", label: "Contractual" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label>Initial Applicant Count</label>
                <input
                  type="number"
                  min="0"
                  value={form.noofapplicants}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, noofapplicants: e.target.value }))
                  }
                />
              </div>

              <div className={styles.field}>
                <label>Role Description *</label>
                <textarea
                  rows={3}
                  placeholder="Overview of mission and team collaboration..."
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Key Responsibilities *</label>
                <textarea
                  rows={3}
                  placeholder="Core deliverables, architecture ownership, sprint velocity..."
                  value={form.responsibilities}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, responsibilities: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={creating}
                >
                  {creating ? "Publishing..." : "Publish Role"}
                </button>
              </div>
            </form>
          </div>
        )}

        {deleteTarget && (
          <ConfirmModal
            title="Close Job Requisition?"
            message={`Remove "${deleteTarget.title}" from active hiring openings?`}
            confirmText="Close Role"
            danger
            loading={deleting}
            onConfirm={handleDeleteJob}
            onCancel={() => setDeleteTarget(null)}
          />
        )}
      </div>
    </div>
  );
}
