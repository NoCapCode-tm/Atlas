import React, { useMemo, useState } from "react";
import styles from "../styles/Projects.module.css";
import {
  Plus,
  X,
  BellRing,
  FileText,
  Files,
  Users,
  Search,
  RefreshCw,
  FolderPlus,
  Calendar,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { CardGridSkeleton, KpiRowSkeleton } from "../../../components/ui/AdminSkeleton";
import AdminSelect from "../../../components/ui/AdminSelect";

const parseDate = (v) => {
  if (!v) return null;
  const raw = typeof v === "string" ? v : v?.$date ?? v;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return null;
  dt.setHours(0, 0, 0, 0);
  return dt;
};

const ROLE_TAGS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "UI/UX Designer",
  "QA Tester",
  "DevOps",
  "Product Manager",
];

const Projects = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [managerId, setManagerId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [team, setTeam] = useState([]);

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading, isRefreshing, refresh } = useAdminResources([
    "projects",
    "employees",
    "tasks",
  ]);

  const projects = Array.isArray(data.projects) ? data.projects : [];
  const employees = Array.isArray(data.employees) ? data.employees : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];

  const managers = useMemo(
    () =>
      employees.filter(
        (e) =>
          e?.designation?.name === "Manager" ||
          e?.designation?.name === "Administrator"
      ),
    [employees]
  );

  const managerOptions = useMemo(
    () =>
      managers.map((m) => ({
        value: m._id,
        label: m.name,
        description: m.role || m?.designation?.name || "Manager",
      })),
    [managers]
  );

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e._id,
        label: e.name,
        description: e.role || e?.designation?.name || "Employee",
      })),
    [employees]
  );

  const categorized = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const active = [];
    const upcoming = [];
    const overdue = [];
    const completed = [];

    for (const p of projects) {
      const status = String(p.progress?.status || "").toLowerCase();
      const start = parseDate(p.timeline?.startDate);
      const end = parseDate(p.timeline?.endDate);

      if (status === "completed") {
        completed.push(p);
      } else if (end && end < today) {
        overdue.push(p);
      } else if (start && start > today) {
        upcoming.push(p);
      } else {
        active.push(p);
      }
    }
    return { active, upcoming, overdue, completed };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const q = search.trim().toLowerCase();

    return projects.filter((p) => {
      const mgr = employees.find((e) => String(e._id) === String(p.manager));
      const matchesSearch =
        !q ||
        p.projectname?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        mgr?.name?.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === "All") return true;

      const status = String(p.progress?.status || "").toLowerCase();
      const end = parseDate(p.timeline?.endDate);
      const start = parseDate(p.timeline?.startDate);

      if (statusFilter === "Completed") return status === "completed";
      if (statusFilter === "Overdue") return status !== "completed" && end && end < today;
      if (statusFilter === "Upcoming") return status !== "completed" && start && start > today;
      if (statusFilter === "Ongoing") {
        return status !== "completed" && !(end && end < today) && !(start && start > today);
      }
      return true;
    });
  }, [projects, employees, search, statusFilter]);

  const total = Math.max(projects.length, 1);

  const stats = [
    {
      title: "Total Projects",
      value: projects.length,
      icon: <Files size={18} color="#818cf8" />,
      progress: 100,
      color: "#6366f1",
    },
    {
      title: "Active / In Progress",
      value: categorized.active.length,
      icon: <FileText size={18} color="#34d399" />,
      progress: (categorized.active.length / total) * 100,
      color: "#10b981",
    },
    {
      title: "Overdue Attention",
      value: categorized.overdue.length,
      icon: <BellRing size={18} color="#f87171" />,
      progress: (categorized.overdue.length / total) * 100,
      color: "#ef4444",
    },
    {
      title: "Completed",
      value: categorized.completed.length,
      icon: <Users size={18} color="#38bdf8" />,
      progress: (categorized.completed.length / total) * 100,
      color: "#0ea5e9",
    },
  ];

  const getProjectPercent = (p) => {
    const pTasks = tasks.filter((t) => String(t.projectId) === String(p._id));
    if (pTasks.length === 0) return Number(p.progress?.percent || 0);
    const done = pTasks.filter((t) => t.status === "Completed").length;
    return Math.round((done / pTasks.length) * 100);
  };

  const formatRange = (p) => {
    const s = parseDate(p.timeline?.startDate);
    const e = parseDate(p.timeline?.endDate);
    if (!s || !e) return "Timeline unset";
    const opt = { month: "short", day: "numeric", year: "numeric" };
    return `${s.toLocaleDateString(undefined, opt)} – ${e.toLocaleDateString(undefined, opt)}`;
  };

  const resetModalForm = () => {
    setProjectName("");
    setManagerId("");
    setStartDate("");
    setEndDate("");
    setDescription("");
    setSelectedMember("");
    setSelectedRole("");
    setMemberSearch("");
    setTeam([]);
  };

  const addPair = () => {
    if (!selectedMember || !selectedRole) return;
    if (team.some((t) => String(t.userId) === String(selectedMember))) {
      notifyError("This team member is already added");
      return;
    }
    setTeam((prev) => [...prev, { userId: selectedMember, role: selectedRole }]);
    setSelectedMember("");
    setSelectedRole("");
  };

  const removePair = (userId) => {
    setTeam((prev) => prev.filter((t) => String(t.userId) !== String(userId)));
  };

  const handleCreateProject = async (e) => {
    e?.preventDefault?.();
    if (!projectName.trim() || !managerId || !startDate || !endDate || !description.trim()) {
      notifyError("Project name, manager, timeline dates, and description are required");
      return;
    }
    if (team.length === 0) {
      notifyError("Assign at least one team member to the project");
      return;
    }

    try {
      setSaving(true);
      const res = await apiClient.post("admin/addproject", {
        projectname: projectName.trim(),
        description: description.trim(),
        manager: managerId,
        startdate: startDate,
        enddate: endDate,
        team,
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("projects", created, { prepend: true });
      }
      notifySuccess("Project created successfully");
      resetModalForm();
      setShowModal(false);
    } catch (error) {
      notifyError(error, "Could not create project");
    } finally {
      setSaving(false);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return employees.filter(
      (e) =>
        !q ||
        e.name?.toLowerCase().includes(q) ||
        e.role?.toLowerCase().includes(q)
    );
  }, [employees, memberSearch]);

  return (
    <div className={styles.adminprojects}>
      <div className={styles.pageInner}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>Projects</h1>
            <span className={styles.subtext}>
              Track initiatives, sprint progress, project risks, and team ownership
            </span>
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
              className={styles.addBtn}
              onClick={() => setShowModal(true)}
            >
              <Plus size={15} /> Add Project
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.skeletonStack}>
            <KpiRowSkeleton count={4} />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <>
            <div className={styles.statsContainer}>
              {stats.map((card, index) => (
                <div className={styles.statCard} key={index}>
                  <div className={styles.statTop}>
                    <span className={styles.statTitle}>{card.title}</span>
                    <div className={styles.statIcon}>{card.icon}</div>
                  </div>
                  <h2 className={styles.statValue}>{card.value}</h2>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{
                        width: `${Math.min(100, card.progress)}%`,
                        background: card.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.filterToolbar}>
              <div className={styles.searchBox}>
                <Search size={17} />
                <input
                  type="text"
                  placeholder="Search projects by name, description, or manager..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.statusPills}>
                {["All", "Ongoing", "Upcoming", "Completed", "Overdue"].map((st) => (
                  <button
                    type="button"
                    key={st}
                    className={`${styles.pillBtn} ${
                      statusFilter === st ? styles.pillActive : ""
                    }`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className={styles.emptyState}>
                <h3>No projects match the selected view</h3>
                <p>Adjust your search filters or create a new project to begin tracking.</p>
              </div>
            ) : (
              <div className={styles.projectGrid}>
                {filteredProjects.map((p) => {
                  const percent = getProjectPercent(p);
                  const mgr = employees.find(
                    (e) => String(e._id) === String(p.manager)
                  );
                  const members = p.team?.assignedMembers || [];
                  const statusLabel = p.progress?.status || "Ongoing";

                  return (
                    <div
                      key={p._id}
                      className={styles.projectCard}
                      onClick={() => navigate(`/projects/${p._id}`)}
                    >
                      <div>
                        <div className={styles.cardHeader}>
                          <div className={styles.cardTitleBlock}>
                            <h3 className={styles.projectTitle}>{p.projectname}</h3>
                            <span className={styles.dateRange}>
                              <Calendar size={12} /> {formatRange(p)}
                            </span>
                          </div>
                          <span className={styles.statusChip}>{statusLabel}</span>
                        </div>

                        <p className={styles.description}>{p.description}</p>
                      </div>

                      <div>
                        <div className={styles.managerLine}>
                          <span>
                            Lead: <strong>{mgr?.name || "Unassigned"}</strong>
                          </span>
                          <span>
                            Risks: <strong>{p.risks?.length || 0}</strong>
                          </span>
                        </div>

                        <div className={styles.teamStack}>
                          {members.slice(0, 5).map((member, i) => {
                            const userId = member?.userId ?? member;
                            const u = employees.find(
                              (emp) => String(emp._id) === String(userId)
                            );
                            return u?.profilepicture ? (
                              <img
                                key={i}
                                src={u.profilepicture}
                                alt={u.name}
                                title={u.name}
                                className={styles.avatarImg}
                                style={{ marginLeft: i > 0 ? -10 : 0 }}
                              />
                            ) : (
                              <div
                                key={i}
                                className={styles.avatarFallback}
                                style={{ marginLeft: i > 0 ? -10 : 0 }}
                                title={u?.name || "Member"}
                              >
                                {getInitials(u?.name || "M")}
                              </div>
                            );
                          })}
                          {members.length > 5 && (
                            <span className={styles.extraCount}>
                              +{members.length - 5}
                            </span>
                          )}
                        </div>

                        <div className={styles.cardFooter}>
                          <div className={styles.progressHeaderRow}>
                            <span className={styles.progressLabel}>Completion</span>
                            <span className={styles.progressText}>{percent}%</span>
                          </div>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressFill}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* CREATE PROJECT OVERLAY */}
      {showModal && (
        <div
          className={styles.overlay}
          onClick={() => !saving && setShowModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modalWrap} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeaderBar}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <FolderPlus size={19} />
                </div>
                <div>
                  <h3 className={styles.formTitle}>Create New Project</h3>
                  <p className={styles.modalSubTitle}>
                    Define timeline, project manager, and assemble your execution squad
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !saving && setShowModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalColumns}>
              <div className={styles.left}>
                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Project Name *</label>
                  <input
                    className={styles.input}
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Atlas Q4 Platform Upgrade"
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <AdminSelect
                    label="Project Manager"
                    required
                    searchable
                    placeholder="Select Project Manager"
                    value={managerId}
                    options={managerOptions}
                    onChange={setManagerId}
                  />
                </div>

                <div className={styles.row}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>Start Date *</label>
                    <input
                      type="date"
                      className={styles.input}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>End Date *</label>
                    <input
                      type="date"
                      className={styles.input}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Assign Team Member &amp; Role *</label>
                  <div className={styles.pairRow}>
                    <AdminSelect
                      searchable
                      placeholder="Select Member"
                      value={selectedMember}
                      options={employeeOptions}
                      onChange={setSelectedMember}
                    />
                    <AdminSelect
                      placeholder="Select Role"
                      value={selectedRole}
                      options={ROLE_TAGS}
                      onChange={setSelectedRole}
                    />
                    <button
                      type="button"
                      className={styles.pairAddBtn}
                      onClick={addPair}
                      disabled={!selectedMember || !selectedRole}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Description *</label>
                  <textarea
                    rows={3}
                    className={styles.textarea}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Scope, key milestones, and expected outcomes..."
                  />
                </div>

                {team.length > 0 && (
                  <div className={styles.selectedWrap}>
                    {team.map((t) => {
                      const emp = employees.find(
                        (e) => String(e._id) === String(t.userId)
                      );
                      return (
                        <div key={t.userId} className={styles.chip}>
                          {emp?.profilepicture ? (
                            <img
                              src={emp.profilepicture}
                              alt={emp.name}
                              className={styles.chipAvatarImg}
                            />
                          ) : (
                            <div className={styles.chipAvatarFallback}>
                              {getInitials(emp?.name)}
                            </div>
                          )}
                          <div className={styles.chipText}>
                            <div className={styles.chipName}>{emp?.name || "Member"}</div>
                            <div className={styles.chipRole}>{t.role}</div>
                          </div>
                          <button
                            type="button"
                            className={styles.chipRemove}
                            onClick={() => removePair(t.userId)}
                            aria-label="Remove member"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.right}>
                <h4 className={styles.dirTitle}>Quick Directory ({filteredDirectory.length})</h4>
                <div className={styles.dirSearchWrap}>
                  <Search size={15} />
                  <input
                    className={styles.dirSearchInput}
                    placeholder="Filter team members..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </div>
                <div className={styles.employeesList}>
                  {filteredDirectory.map((emp) => {
                    const alreadyIn = team.some(
                      (t) => String(t.userId) === String(emp._id)
                    );
                    return (
                      <div
                        key={emp._id}
                        className={`${styles.empCard} ${
                          alreadyIn ? styles.disabled : ""
                        }`}
                        onClick={() => {
                          if (!alreadyIn) setSelectedMember(emp._id);
                        }}
                      >
                        {emp.profilepicture ? (
                          <img
                            src={emp.profilepicture}
                            alt={emp.name}
                            className={styles.empAvatarImg}
                          />
                        ) : (
                          <div className={styles.empAvatarFallback}>
                            {getInitials(emp.name)}
                          </div>
                        )}
                        <div className={styles.empInfo}>
                          <div className={styles.empName}>{emp.name}</div>
                          <div className={styles.empRoleSmall}>
                            {emp.role || emp?.designation?.name || "Employee"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className={styles.formFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => !saving && setShowModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.createBtn}
                onClick={handleCreateProject}
                disabled={saving}
              >
                {saving ? "Creating..." : "Create Project"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Projects;
