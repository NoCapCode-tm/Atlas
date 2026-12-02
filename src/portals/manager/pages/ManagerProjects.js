import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import styles from "../styles/ManagerProjects.module.css";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  getInitials,
  getUserAvatar,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";
import {
  getManagedProjects,
  getTaskProgressPercent,
  normalizeId,
} from "../utils/managerScope";

export default function ManagerProjects() {
  const navigate = useNavigate();
  const [scope, setScope] = useState("mine");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [memberSearch, setMemberSearch] = useState("");
  const [form, setForm] = useState({
    projectname: "",
    description: "",
    manager: "",
    startdate: "",
    enddate: "",
    budget: "",
    status: "Ongoing",
    teamIds: [],
  });

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "user",
    "projects",
    "tasks",
    "employees",
  ]);

  const user = data.user;
  const allProjects = useMemo(
    () => (Array.isArray(data.projects) ? data.projects : []),
    [data.projects]
  );
  const allTasks = useMemo(
    () => (Array.isArray(data.tasks) ? data.tasks.filter((t) => !t.deleted) : []),
    [data.tasks]
  );
  const employees = useMemo(
    () => (Array.isArray(data.employees) ? data.employees : []),
    [data.employees]
  );

  const managedProjects = useMemo(
    () => getManagedProjects(allProjects, user),
    [allProjects, user]
  );

  const baseProjects = scope === "all" ? allProjects : managedProjects;

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseProjects.filter((p) => {
      const st = p?.progress?.status || "Pending";
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (
        q &&
        !`${p.projectname || ""} ${p.description || ""} ${p.projectCode || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [baseProjects, statusFilter, search]);

  const stats = useMemo(() => {
    const ongoing = baseProjects.filter((p) => p?.progress?.status === "Ongoing").length;
    const pending = baseProjects.filter(
      (p) => !p?.progress?.status || p?.progress?.status === "Pending"
    ).length;
    const completed = baseProjects.filter((p) => p?.progress?.status === "Completed").length;
    return { total: baseProjects.length, ongoing, pending, completed };
  }, [baseProjects]);

  const leadOptions = useMemo(() => {
    const managers = employees.filter(
      (e) =>
        e?.designation?.name === "Manager" ||
        e?.designation?.name === "Administrator"
    );
    const list = managers.length ? managers : employees;
    return list.map((e) => ({
      value: e._id,
      label: e.name,
      description: e?.designation?.name || e.role || "Lead",
    }));
  }, [employees]);

  const selectableMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return employees
      .filter((e) => e?.designation?.name !== "Administrator")
      .filter((e) =>
        !q
          ? true
          : `${e.name || ""} ${e.role || ""} ${e.department || ""}`
              .toLowerCase()
              .includes(q)
      );
  }, [employees, memberSearch]);

  const openCreateModal = () => {
    setForm({
      projectname: "",
      description: "",
      manager: normalizeId(user) || "",
      startdate: new Date().toISOString().split("T")[0],
      enddate: "",
      budget: "",
      status: "Ongoing",
      teamIds: [],
    });
    setMemberSearch("");
    setCreateOpen(true);
  };

  const toggleTeamMember = (memberId) => {
    setForm((prev) => {
      const exists = prev.teamIds.includes(memberId);
      return {
        ...prev,
        teamIds: exists
          ? prev.teamIds.filter((id) => id !== memberId)
          : [...prev.teamIds, memberId],
      };
    });
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    const chosenManager = form.manager || normalizeId(user);
    if (
      !form.projectname.trim() ||
      !form.description.trim() ||
      !chosenManager ||
      !form.startdate ||
      !form.enddate ||
      form.teamIds.length === 0
    ) {
      notifyError("Name, description, dates, and at least one team member are required");
      return;
    }

    try {
      setCreating(true);
      const res = await apiClient.post("admin/addproject", {
        projectname: form.projectname.trim(),
        description: form.description.trim(),
        manager: chosenManager,
        startdate: form.startdate,
        enddate: form.enddate,
        budget: Number(form.budget) || 0,
        progress: { status: form.status, percent: 0 },
        team: form.teamIds.map((userId) => ({ userId })),
      });
      const created = extractResponsePayload(res, "message");
      if (created?._id) {
        upsertResourceItem("projects", created, { prepend: true });
      }
      notifySuccess("Project created successfully");
      setCreateOpen(false);
    } catch (err) {
      notifyError(err, "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <header className={styles.header}>
          <div>
            <h1>Managed Projects</h1>
            <p>Track milestones, budgets, squads, and delivery risks across initiatives.</p>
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
              onClick={openCreateModal}
            >
              <Plus size={16} /> New Project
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
                <span className={styles.kpiLabel}>Projects In Scope</span>
                <strong>{stats.total}</strong>
                <small><FolderKanban size={13} /> Portfolio items</small>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Ongoing</span>
                <strong>{stats.ongoing}</strong>
                <small><Sparkles size={13} /> Active sprint</small>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Pending Kickoff</span>
                <strong>{stats.pending}</strong>
                <small><Clock size={13} /> Awaiting launch</small>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Completed</span>
                <strong>{stats.completed}</strong>
                <small><CheckCircle2 size={13} /> Delivered</small>
              </div>
            </section>

            <section className={styles.toolbar}>
              <div className={styles.searchBox}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search projects by title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className={styles.filterGroup}>
                <div className={styles.filterWrap}>
                  <AdminSelect
                    size="sm"
                    value={scope}
                    onChange={setScope}
                    options={[
                      { value: "mine", label: "Led By Me" },
                      { value: "all", label: "All Workspace" },
                    ]}
                  />
                </div>
                <div className={styles.filterWrap}>
                  <AdminSelect
                    size="sm"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: "ALL", label: "All Statuses" },
                      { value: "Ongoing", label: "Ongoing" },
                      { value: "Pending", label: "Pending" },
                      { value: "Completed", label: "Completed" },
                    ]}
                  />
                </div>
              </div>
            </section>

            {filteredProjects.length === 0 ? (
              <div className={styles.emptyCard}>
                <FolderKanban size={36} />
                <h3>No matching projects found</h3>
                <p>Adjust your filters or launch a new project for your team.</p>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={openCreateModal}
                >
                  <Plus size={15} /> Create Project
                </button>
              </div>
            ) : (
              <div className={styles.grid}>
                {filteredProjects.map((proj) => {
                  const pct = getTaskProgressPercent(proj, allTasks);
                  const projTasks = allTasks.filter(
                    (t) => normalizeId(t.projectId) === normalizeId(proj)
                  );
                  const openRisks = (proj.risks || []).filter(
                    (r) => r.status !== "Resolved"
                  ).length;
                  const members = proj.team?.assignedMembers || [];
                  const lead = employees.find(
                    (e) => normalizeId(e) === normalizeId(proj.manager)
                  );
                  return (
                    <article
                      key={proj._id}
                      className={styles.projectCard}
                      onClick={() => navigate(`/manager/projects/${proj._id}`)}
                    >
                      <div className={styles.cardTop}>
                        <span
                          className={`${styles.statusBadge} ${
                            styles[(proj?.progress?.status || "pending").toLowerCase()] || ""
                          }`}
                        >
                          {proj?.progress?.status || "Pending"}
                        </span>
                        {openRisks > 0 ? (
                          <span className={styles.riskPill}>
                            <AlertTriangle size={12} /> {openRisks} open risk
                            {openRisks > 1 ? "s" : ""}
                          </span>
                        ) : (
                          <span className={styles.codePill}>
                            {proj.projectCode || projTasks.length + " tasks"}
                          </span>
                        )}
                      </div>

                      <h3>{proj.projectname}</h3>
                      <p className={styles.desc}>{proj.description}</p>

                      <div className={styles.leadLine}>
                        <span>Lead:</span>
                        <strong>{lead?.name || "Assigned Manager"}</strong>
                      </div>

                      <div className={styles.progressSection}>
                        <div className={styles.progressLabels}>
                          <span>Completion</span>
                          <strong>{pct}%</strong>
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={styles.progressFill}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className={styles.cardFoot}>
                        <div className={styles.avatarStack}>
                          {members.slice(0, 4).map((m, i) => {
                            const emp = employees.find(
                              (e) => normalizeId(e) === normalizeId(m.userId)
                            );
                            const av = getUserAvatar(emp);
                            return (
                              <div key={i} className={styles.stackAvatar} title={emp?.name}>
                                {av ? (
                                  <img
                                    src={buildFileUrl(av)}
                                    alt={emp?.name || "Member"}
                                    className={styles.stackAvatarImg}
                                  />
                                ) : (
                                  getInitials(emp?.name || "M")
                                )}
                              </div>
                            );
                          })}
                          {members.length > 4 && (
                            <span className={styles.stackExtra}>
                              +{members.length - 4}
                            </span>
                          )}
                        </div>

                        <span className={styles.dueText}>
                          <Calendar size={13} />
                          {formatDateShort(proj?.timeline?.endDate)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* CREATE PROJECT MODAL */}
        {createOpen && (
          <div className={styles.overlay} onClick={() => setCreateOpen(false)}>
            <form
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreateProject}
            >
              <div className={styles.modalHeader}>
                <div>
                  <h2>Launch New Project</h2>
                  <p>Define scope, timeline, budget, and squad contributors.</p>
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
                <label>Project Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Q4 Revenue Platform Upgrade"
                  value={form.projectname}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, projectname: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Objective / Description *</label>
                <textarea
                  rows={3}
                  placeholder="Key outcomes, scope, and success criteria..."
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  required
                />
              </div>

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label>Project Manager *</label>
                  <AdminSelect
                    searchable
                    value={form.manager}
                    onChange={(val) => setForm((p) => ({ ...p, manager: val }))}
                    options={leadOptions}
                    placeholder="Select lead"
                  />
                </div>
                <div className={styles.field}>
                  <label>Initial Status</label>
                  <AdminSelect
                    value={form.status}
                    onChange={(val) => setForm((p) => ({ ...p, status: val }))}
                    options={[
                      { value: "Ongoing", label: "Ongoing" },
                      { value: "Pending", label: "Pending" },
                    ]}
                  />
                </div>
              </div>

              <div className={styles.row3}>
                <div className={styles.field}>
                  <label>Start Date *</label>
                  <input
                    type="date"
                    value={form.startdate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, startdate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Target End Date *</label>
                  <input
                    type="date"
                    value={form.enddate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, enddate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Budget (INR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 250000"
                    value={form.budget}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, budget: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label>
                  Assign Squad Members * ({form.teamIds.length} selected)
                </label>
                <div className={styles.memberPicker}>
                  <input
                    type="text"
                    placeholder="Filter team members by name or role..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    className={styles.memberSearchInput}
                  />
                  <div className={styles.memberList}>
                    {selectableMembers.map((emp) => {
                      const selected = form.teamIds.includes(emp._id);
                      return (
                        <button
                          type="button"
                          key={emp._id}
                          className={`${styles.memberPickBtn} ${
                            selected ? styles.memberSelected : ""
                          }`}
                          onClick={() => toggleTeamMember(emp._id)}
                        >
                          <span>
                            <strong>{emp.name}</strong>
                            <small>{emp.role || emp?.designation?.name || "Member"}</small>
                          </span>
                          {selected && <Check size={14} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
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
                  {creating ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
