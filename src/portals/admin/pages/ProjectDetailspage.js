import React, { useEffect, useMemo, useState } from "react";
import styles from "../styles/ProjectDetailspage.module.css";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Clock,
  File,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  CheckCircle2,
  Users,
  X,
} from "lucide-react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import Createtaskmodal from "../components/Createtaskmodal";
import AdminSelect from "../../../components/ui/AdminSelect";
import PageMeta from "../../../components/routing/PageMeta";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  buildFileUrl,
  extractResponsePayload,
  formatDateShort,
  formatDateTimeShort,
  getInitials,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { DetailPageSkeleton } from "../../../components/ui/AdminSkeleton";

ChartJS.register(ArcElement, Tooltip, Legend);

function TaskStatusDonut({ completed, inProgress, todo }) {
  const hasData = completed + inProgress + todo > 0;
  const data = {
    labels: ["Completed", "In Progress", "To Do / Pending"],
    datasets: [
      {
        data: hasData ? [completed, inProgress, todo] : [1],
        backgroundColor: hasData
          ? ["#10B981", "#6D5BD0", "#475569"]
          : ["rgba(255,255,255,0.08)"],
        borderWidth: 0,
        cutout: "72%",
      },
    ],
  };

  return (
    <div style={{ width: 200, height: 200 }}>
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { enabled: hasData } },
        }}
      />
    </div>
  );
}

const ROLE_OPTIONS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "UI/UX Designer",
  "QA Tester",
  "DevOps",
  "Product Manager",
];

export default function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tabs, setTabs] = useState("overview");
  const [taskFilter, setTaskFilter] = useState("All");
  const [modal, setModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [selectedRisk, setSelectedRisk] = useState(null);

  const [fetchedProject, setFetchedProject] = useState(null);
  const [singleLoading, setSingleLoading] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [managerId, setManagerId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [team, setTeam] = useState([]);
  const [savingProject, setSavingProject] = useState(false);

  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [issueCategory, setIssueCategory] = useState("Technical");
  const [issueSeverity, setIssueSeverity] = useState("Medium");
  const [savingIssue, setSavingIssue] = useState(false);
  const [resolvingRiskId, setResolvingRiskId] = useState("");

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading } = useAdminResources([
    "projects",
    "tasks",
    "employees",
  ]);

  const projects = Array.isArray(data.projects) ? data.projects : [];
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allUsers = Array.isArray(data.employees) ? data.employees : [];

  const cachedProject = useMemo(
    () => projects.find((p) => String(p._id) === String(id)) || null,
    [projects, id]
  );

  const project = cachedProject || fetchedProject;

  useEffect(() => {
    if (cachedProject || !id) return;
    let active = true;
    setSingleLoading(true);
    apiClient
      .get(`admin/getprojectdetails/${id}`)
      .then((res) => {
        if (!active) return;
        setFetchedProject(extractResponsePayload(res, "message"));
      })
      .catch((err) => {
        if (active) notifyError(err, "Failed to load project workspace");
      })
      .finally(() => {
        if (active) setSingleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cachedProject, id]);

  useEffect(() => {
    if (!showEditModal || !project) return;
    setProjectName(project.projectname || "");
    setDescription(project.description || "");
    setManagerId(project.manager || "");
    setStartDate(
      project.timeline?.startDate
        ? new Date(project.timeline.startDate).toISOString().split("T")[0]
        : ""
    );
    setEndDate(
      project.timeline?.endDate
        ? new Date(project.timeline.endDate).toISOString().split("T")[0]
        : ""
    );
    setTeam(
      (project.team?.assignedMembers || []).map((member) => ({
        userId: member.userId || member._id,
        role: member.role || "Developer",
      }))
    );
  }, [showEditModal, project]);

  const projectTasks = useMemo(
    () => allTasks.filter((t) => String(t.projectId) === String(project?._id)),
    [allTasks, project?._id]
  );

  const filteredTasks = useMemo(
    () =>
      taskFilter === "All"
        ? projectTasks
        : projectTasks.filter((t) => t.status === taskFilter),
    [projectTasks, taskFilter]
  );

  const completedCount = useMemo(
    () => projectTasks.filter((t) => t.status === "Completed").length,
    [projectTasks]
  );
  const inProgressCount = useMemo(
    () =>
      projectTasks.filter(
        (t) => t.status === "In Progress" || t.status === "In Review"
      ).length,
    [projectTasks]
  );
  const todoCount = useMemo(
    () =>
      projectTasks.filter((t) => t.status === "To Do" || t.status === "Pending")
        .length,
    [projectTasks]
  );

  const progress = useMemo(() => {
    if (!projectTasks.length) return Number(project?.progress?.percent || 0);
    return Math.round((completedCount / projectTasks.length) * 100);
  }, [projectTasks, completedCount, project?.progress?.percent]);

  const hoursSpent = useMemo(() => {
    const totalMs = projectTasks.reduce((sum, task) => {
      if (task.status === "Completed" && task.completedAt && task.createdAt) {
        return (
          sum + Math.max(new Date(task.completedAt) - new Date(task.createdAt), 0)
        );
      }
      return sum;
    }, 0);
    return Math.round(totalMs / (1000 * 60 * 60));
  }, [projectTasks]);

  const files = useMemo(() => {
    const out = [];
    projectTasks.forEach((t) => {
      const uploader = allUsers.find((u) => String(u._id) === String(t.assignedto));
      (t.dependencies?.files || []).forEach((f) => {
        const rawUrl = typeof f === "string" ? f : f?.img || "";
        if (!rawUrl) return;
        const cleanName = decodeURIComponent(
          rawUrl.split("/").pop().split("?")[0] || "Attachment"
        );
        const ext = cleanName.split(".").pop().toLowerCase();
        const kind =
          ext === "pdf"
            ? "pdf"
            : ["xls", "xlsx", "csv"].includes(ext)
            ? "excel"
            : ["jpg", "jpeg", "png", "webp"].includes(ext)
            ? "image"
            : "file";
        out.push({
          url: buildFileUrl(rawUrl),
          name: cleanName,
          kind,
          taskTitle: t.title,
          uploaderName: uploader?.name || "Team Member",
        });
      });
    });
    return out;
  }, [projectTasks, allUsers]);

  const projectManager = useMemo(
    () =>
      allUsers.find((u) => String(u._id) === String(project?.manager)) || null,
    [allUsers, project?.manager]
  );

  const managers = useMemo(
    () =>
      allUsers.filter(
        (u) =>
          u?.designation?.name === "Manager" ||
          u?.designation?.name === "Administrator"
      ),
    [allUsers]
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

  const memberOptions = useMemo(
    () =>
      allUsers.map((u) => ({
        value: u._id,
        label: u.name,
        description: u.role || u?.designation?.name || "Employee",
      })),
    [allUsers]
  );

  const teamMembersResolved = useMemo(() => {
    return (project?.team?.assignedMembers || []).map((m) => {
      const u = allUsers.find((usr) => String(usr._id) === String(m.userId));
      return {
        id: m.userId,
        name: u?.name || "Member",
        avatar: u?.profilepicture || "",
        role: m.role || u?.role || "Contributor",
      };
    });
  }, [project, allUsers]);

  const addPair = () => {
    if (!selectedMember || !selectedRole) return;
    if (team.some((t) => String(t.userId) === String(selectedMember))) {
      notifyError("Member already in team");
      return;
    }
    setTeam((prev) => [...prev, { userId: selectedMember, role: selectedRole }]);
    setSelectedMember("");
    setSelectedRole("");
  };

  const removePair = (uid) => {
    setTeam((prev) => prev.filter((t) => String(t.userId) !== String(uid)));
  };

  const handleUpdateProject = async () => {
    if (
      !projectName.trim() ||
      !managerId ||
      !startDate ||
      !endDate ||
      !description.trim()
    ) {
      notifyError("Fill all required project fields");
      return;
    }
    if (team.length === 0) {
      notifyError("Project must include at least one team member");
      return;
    }
    try {
      setSavingProject(true);
      const res = await apiClient.put("admin/updateproject", {
        projectId: project._id,
        projectname: projectName.trim(),
        description: description.trim(),
        startdate: startDate,
        enddate: endDate,
        manager: managerId,
        team,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("projects", updated);
        setFetchedProject(updated);
      }
      notifySuccess("Project updated successfully");
      setShowEditModal(false);
    } catch (err) {
      notifyError(err, "Failed to update project");
    } finally {
      setSavingProject(false);
    }
  };

  const handleRaiseIssue = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim() || !issueDescription.trim()) {
      notifyError("Risk title and details are required");
      return;
    }
    try {
      setSavingIssue(true);
      const res = await apiClient.post("admin/createissue", {
        id: project._id,
        title: issueTitle.trim(),
        details: issueDescription.trim(),
        category: issueCategory,
        severity: issueSeverity,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("projects", updated);
        setFetchedProject(updated);
      }
      notifySuccess("Project risk raised");
      setIssueTitle("");
      setIssueDescription("");
      setShowIssueModal(false);
    } catch (err) {
      notifyError(err, "Could not raise issue");
    } finally {
      setSavingIssue(false);
    }
  };

  const handleResolveRisk = async (riskId, nextStatus = "Resolved") => {
    try {
      setResolvingRiskId(riskId);
      const res = await apiClient.put("admin/resolveissue", {
        projectId: project._id,
        riskId,
        status: nextStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("projects", updated);
        setFetchedProject(updated);
        if (selectedRisk && String(selectedRisk._id) === String(riskId)) {
          const freshRisk = (updated.risks || []).find(
            (r) => String(r._id) === String(riskId)
          );
          setSelectedRisk(freshRisk || null);
        }
      }
      notifySuccess(`Risk marked as ${nextStatus}`);
    } catch (err) {
      notifyError(err, "Failed to update risk status");
    } finally {
      setResolvingRiskId("");
    }
  };

  if ((isLoading || singleLoading) && !project) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <DetailPageSkeleton />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyCard}>
            <h2>Project Not Found</h2>
            <p>This project may have been removed or the link is invalid.</p>
            <button
              type="button"
              className={styles.addTaskBtn}
              onClick={() => navigate("/projects")}
            >
              Back to Projects
            </button>
          </div>
        </div>
      </div>
    );
  }

  const risks = Array.isArray(project.risks) ? project.risks : [];
  const openRisks = risks.filter((r) => r.status !== "Resolved").length;

  return (
    <div className={styles.page}>
      <PageMeta
        title={project.projectname ? `${project.projectname} — Project` : "Project Details"}
        description={
          project.description ||
          `Workspace overview, tasks, and squad contributors for ${project.projectname || "project"}.`
        }
        path={`/projects/${id}`}
        noIndex
      />
      <div className={styles.container}>
        <button
          type="button"
          className={styles.backBtn}
          onClick={() => navigate("/projects")}
        >
          <ArrowLeft size={16} /> Back to Projects
        </button>

        {/* Project Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.titleLine}>
              <h1>{project.projectname}</h1>
              <span className={styles.projectStatusTag}>
                {project?.progress?.status || "Ongoing"}
              </span>
            </div>
            <p className={styles.projectDescText}>{project.description}</p>
            <div className={styles.meta}>
              <span>
                Manager: <strong>{projectManager?.name || "Unassigned"}</strong>
              </span>
              <span>
                Timeline: {formatDateShort(project?.timeline?.startDate)} →{" "}
                {formatDateShort(project?.timeline?.endDate)}
              </span>
              <span>Team: {teamMembersResolved.length} members</span>
            </div>

            <div className={styles.avatarsRow}>
              <div className={styles.avatars}>
                {teamMembersResolved.map((mem, i) =>
                  mem.avatar ? (
                    <img
                      key={mem.id || i}
                      src={mem.avatar}
                      alt={mem.name}
                      title={`${mem.name} · ${mem.role}`}
                      className={styles.headerAvatarImg}
                    />
                  ) : (
                    <div
                      key={mem.id || i}
                      className={styles.headerAvatarFallback}
                      title={`${mem.name} · ${mem.role}`}
                    >
                      {getInitials(mem.name)}
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          <div className={styles.headerRight}>
            <div className={styles.buttons}>
              <button
                type="button"
                className={styles.addTaskBtn}
                onClick={() => setModal(true)}
              >
                <Plus size={15} /> Add Task
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setShowEditModal(true)}
              >
                <Pencil size={14} /> Edit Project
              </button>
              <button
                type="button"
                className={styles.riskBtn}
                onClick={() => setShowIssueModal(true)}
              >
                <ShieldAlert size={15} /> Raise Risk
              </button>
            </div>

            <div className={styles.progressInfo}>
              <span className={styles.progressLabel}>Completion</span>
              <span className={styles.progressValue}>{progress}%</span>
            </div>
            <div className={styles.progressBar}>
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          {[
            { id: "overview", label: "Overview" },
            { id: "team", label: `Team (${teamMembersResolved.length})` },
            { id: "tasks", label: `Tasks (${projectTasks.length})` },
            { id: "risks", label: `Risks (${risks.length})` },
            { id: "files", label: `Files (${files.length})` },
            { id: "milestone", label: "Milestones" },
          ].map((t) => (
            <button
              type="button"
              key={t.id}
              className={tabs === t.id ? styles.activeTab : styles.tab}
              onClick={() => setTabs(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tabs === "overview" && (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <CircleCheck size={22} color="#6366f1" />
                </div>
                <h2>{projectTasks.length}</h2>
                <p>Total Tasks</p>
                <span className={styles.statHint}>{completedCount} completed</span>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <Clock size={22} color="#38bdf8" />
                </div>
                <h2>{hoursSpent}h</h2>
                <p>Completed Task Lead Time</p>
                <span className={styles.statHint}>Tracked across closed tickets</span>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <CircleAlert size={22} color="#f59e0b" />
                </div>
                <h2>{projectTasks.length - completedCount}</h2>
                <p>Open Tasks</p>
                <span className={styles.statHint}>
                  {openRisks} open project risk{openRisks === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className={styles.bottomGrid}>
              <div className={styles.activityCard}>
                <h3>Recent Activity</h3>
                <div className={styles.activityList}>
                  {!project?.recentActivity?.length ? (
                    <p className={styles.emptyText}>No recent project activity logged.</p>
                  ) : (
                    [...project.recentActivity]
                      .reverse()
                      .slice(0, 12)
                      .map((act, index) => (
                        <div key={index} className={styles.activityItem}>
                          <span className={styles.activityDot} />
                          <div className={styles.activityContent}>
                            <p>
                              <b>{act?.user || "System"}</b> · {act?.title}
                            </p>
                          </div>
                          <small className={styles.activityTime}>
                            {formatDateTimeShort(act?.time)}
                          </small>
                        </div>
                      ))
                  )}
                </div>
              </div>

              <div className={styles.donutCard}>
                <h3>Task Distribution</h3>
                <div className={styles.donutWrap}>
                  <TaskStatusDonut
                    completed={completedCount}
                    inProgress={inProgressCount}
                    todo={todoCount}
                  />
                </div>
                <div className={styles.legend}>
                  <div className={styles.legendItem}>
                    <span className={styles.legendDot} style={{ background: "#10B981" }} />
                    <span>Completed ({completedCount})</span>
                  </div>
                  <div className={styles.legendItem}>
                    <span className={styles.legendDot} style={{ background: "#6D5BD0" }} />
                    <span>In Progress / Review ({inProgressCount})</span>
                  </div>
                  <div className={styles.legendItem}>
                    <span className={styles.legendDot} style={{ background: "#475569" }} />
                    <span>To Do ({todoCount})</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {tabs === "team" && (
          <div className={styles.risksPanel}>
            <div className={styles.risksTop}>
              <h3>
                <Users size={18} /> Project Squad ({teamMembersResolved.length})
              </h3>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setShowEditModal(true)}
              >
                <Pencil size={14} /> Manage Squad
              </button>
            </div>
            {!teamMembersResolved.length ? (
              <p className={styles.emptyText}>No members mapped to this project yet.</p>
            ) : (
              <div className={styles.teamRosterGrid}>
                {teamMembersResolved.map((mem) => (
                  <div
                    key={mem.id}
                    className={styles.teamRosterCard}
                    onClick={() => navigate(`/employees/${mem.id}`)}
                  >
                    {mem.avatar ? (
                      <img src={mem.avatar} alt={mem.name} className={styles.rosterAvatarImg} />
                    ) : (
                      <div className={styles.rosterAvatarFallback}>
                        {getInitials(mem.name)}
                      </div>
                    )}
                    <div>
                      <h4>{mem.name}</h4>
                      <p>{mem.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tabs === "tasks" && (
          <div className={styles.tasksSection}>
            <div className={styles.taskFilters}>
              {["All", "To Do", "Pending", "In Progress", "In Review", "Completed"].map(
                (tab) => (
                  <button
                    type="button"
                    key={tab}
                    className={`${styles.filterTab} ${
                      taskFilter === tab ? styles.activeFilter : ""
                    }`}
                    onClick={() => setTaskFilter(tab)}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>

            {filteredTasks.length === 0 ? (
              <p className={styles.emptyText}>No tasks match this status filter.</p>
            ) : (
              <div className={styles.taskListCards}>
                {filteredTasks.map((task) => {
                  const assignee = allUsers.find(
                    (u) => String(u._id) === String(task.assignedto)
                  );
                  return (
                    <div key={task._id} className={styles.taskItemCard}>
                      <div>
                        <h4>{task.title}</h4>
                        <p>
                          Assignee: {assignee?.name || "Unassigned"} · Due{" "}
                          {formatDateShort(task.dueAt)}
                        </p>
                      </div>
                      <div className={styles.taskItemBadges}>
                        <span className={styles.badgePill}>{task.priority}</span>
                        <span className={styles.badgePill}>{task.status}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tabs === "risks" && (
          <div className={styles.risksPanel}>
            <div className={styles.risksTop}>
              <h3>Project Risks &amp; Escalations</h3>
              <button
                type="button"
                className={styles.riskBtn}
                onClick={() => setShowIssueModal(true)}
              >
                <Plus size={14} /> Log New Risk
              </button>
            </div>

            {risks.length === 0 ? (
              <p className={styles.emptyText}>No project risks raised.</p>
            ) : (
              <div className={styles.risksGrid}>
                {risks.map((risk) => {
                  const isResolved = risk.status === "Resolved";
                  return (
                    <div
                      key={risk._id}
                      className={styles.riskCard}
                      onClick={() => setSelectedRisk(risk)}
                    >
                      <div className={styles.riskCardTop}>
                        <span
                          className={`${styles.severityTag} ${
                            styles[risk.severity?.toLowerCase()] || ""
                          }`}
                        >
                          {risk.severity || "Medium"}
                        </span>
                        <span
                          className={isResolved ? styles.resolvedPill : styles.raisedPill}
                        >
                          {risk.status || "Raised"}
                        </span>
                      </div>
                      <h4>{risk.title}</h4>
                      <p>{risk.details}</p>
                      <div className={styles.riskCardBottom}>
                        <span>{risk.category || "General"}</span>
                        {!isResolved && (
                          <button
                            type="button"
                            className={styles.resolveBtn}
                            disabled={resolvingRiskId === risk._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveRisk(risk._id, "Resolved");
                            }}
                          >
                            <CheckCircle2 size={14} />{" "}
                            {resolvingRiskId === risk._id
                              ? "Updating..."
                              : "Mark Resolved"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tabs === "files" && (
          <div className={styles.filesGrid}>
            {files.length === 0 ? (
              <p className={styles.emptyText}>
                No task files uploaded for this project yet.
              </p>
            ) : (
              files.map((f, i) => (
                <a
                  key={i}
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.fileCard}
                >
                  <div className={styles.fileIcon}>
                    {f.kind === "image" ? (
                      <ImageIcon size={28} />
                    ) : f.kind === "pdf" ? (
                      <FileText size={28} />
                    ) : f.kind === "excel" ? (
                      <FileSpreadsheet size={28} />
                    ) : (
                      <File size={28} />
                    )}
                  </div>
                  <div className={styles.fileInfo}>
                    <p className={styles.fileName}>{f.name}</p>
                    <span className={styles.fileMeta}>
                      Task: {f.taskTitle} · {f.uploaderName}
                    </span>
                  </div>
                </a>
              ))
            )}
          </div>
        )}

        {tabs === "milestone" && (
          <div className={styles.milestonesSection}>
            <div className={styles.milestoneItem}>
              <div className={`${styles.milestoneIcon} ${styles.completed}`}>✓</div>
              <div className={styles.milestoneContent}>
                <h4>Project Kickoff</h4>
                <p>Planned start: {formatDateShort(project?.timeline?.startDate)}</p>
              </div>
            </div>
            <div className={styles.milestoneItem}>
              <div className={`${styles.milestoneIcon} ${styles.inProgress}`}>
                <Clock size={18} />
              </div>
              <div className={styles.milestoneContent}>
                <h4>Execution &amp; Sprint Delivery</h4>
                <p>
                  {completedCount} of {projectTasks.length} tasks completed ({progress}%)
                </p>
              </div>
            </div>
            <div className={styles.milestoneItem}>
              <div className={`${styles.milestoneIcon} ${styles.upcoming}`}>→</div>
              <div className={styles.milestoneContent}>
                <h4>Target Delivery Date</h4>
                <p>Target end: {formatDateShort(project?.timeline?.endDate)}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CREATE TASK MODAL */}
      {modal && (
        <Createtaskmodal
          modal={modal}
          setModal={setModal}
          projects={projects}
          users={allUsers}
          defaultProjectId={project._id}
        />
      )}

      {/* EDIT PROJECT OVERLAY */}
      {showEditModal && (
        <div
          className={styles.overlay}
          onClick={() => !savingProject && setShowEditModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modalWrap} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeaderBar}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className={styles.formTitle}>Edit Project</h3>
                  <p className={styles.modalSubTitle}>
                    Update ownership, timeline window, and assigned squad members
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !savingProject && setShowEditModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalColumns}>
              <div className={styles.left2}>
                <div className={styles.fieldGroup}>
                  <label className={styles.label}>Project Name *</label>
                  <input
                    className={styles.input}
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <AdminSelect
                    label="Project Manager"
                    required
                    searchable
                    value={managerId}
                    options={managerOptions}
                    onChange={setManagerId}
                    placeholder="Select Manager"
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
                  <label className={styles.label}>Add Member &amp; Role</label>
                  <div className={styles.pairRow}>
                    <AdminSelect
                      searchable
                      value={selectedMember}
                      options={memberOptions}
                      onChange={setSelectedMember}
                      placeholder="Select Member"
                    />
                    <AdminSelect
                      value={selectedRole}
                      options={ROLE_OPTIONS}
                      onChange={setSelectedRole}
                      placeholder="Select Role"
                    />
                    <button
                      type="button"
                      className={styles.addBtn}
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
                  />
                </div>

                {team.length > 0 && (
                  <div className={styles.selectedWrap}>
                    {team.map((t) => {
                      const emp = allUsers.find((e) => String(e._id) === String(t.userId));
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
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.right2}>
                <h4 className={styles.dirTitle}>Team Directory</h4>
                <div className={styles.dirSearchWrap}>
                  <Search size={15} />
                  <input
                    className={styles.dirSearchInput}
                    placeholder="Search employees..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </div>
                <div className={styles.employeesList}>
                  {allUsers
                    .filter(
                      (emp) =>
                        !memberSearch.trim() ||
                        emp.name?.toLowerCase().includes(memberSearch.toLowerCase())
                    )
                    .map((emp) => {
                      const alreadyIn = team.some(
                        (t) => String(t.userId) === String(emp._id)
                      );
                      return (
                        <div
                          key={emp._id}
                          className={`${styles.empCard} ${alreadyIn ? styles.disabled : ""}`}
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
                            <div className={styles.chipAvatarFallback}>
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
                onClick={() => !savingProject && setShowEditModal(false)}
                disabled={savingProject}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.createBtn}
                onClick={handleUpdateProject}
                disabled={savingProject}
              >
                {savingProject ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RAISE ISSUE OVERLAY */}
      {showIssueModal && (
        <div
          className={styles.overlay}
          onClick={() => !savingIssue && setShowIssueModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.riskModal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleRaiseIssue}
          >
            <div className={styles.modalTopHead}>
              <div className={styles.modalTitleGroup}>
                <div className={`${styles.modalIconBadge} ${styles.riskIconBadge}`}>
                  <ShieldAlert size={18} />
                </div>
                <h3 className={styles.formTitle}>Raise Project Risk</h3>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => !savingIssue && setShowIssueModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Risk Title *</label>
              <input
                className={styles.input}
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="API gateway rate-limit blocker"
                required
              />
            </div>

            <div className={styles.row}>
              <AdminSelect
                label="Category"
                required
                value={issueCategory}
                options={["Technical", "Timeline", "Resource", "Security", "Scope"]}
                onChange={setIssueCategory}
              />
              <AdminSelect
                label="Severity"
                required
                value={issueSeverity}
                options={["Low", "Medium", "High", "Critical"]}
                onChange={setIssueSeverity}
              />
            </div>

            <div className={styles.fieldGroup} style={{ marginTop: 12 }}>
              <label className={styles.label}>Details *</label>
              <textarea
                rows={4}
                className={styles.textarea}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="Impact, mitigation plan, and owners..."
                required
              />
            </div>

            <div className={styles.modalActionsSimple}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setShowIssueModal(false)}
                disabled={savingIssue}
              >
                Cancel
              </button>
              <button type="submit" className={styles.createBtn} disabled={savingIssue}>
                {savingIssue ? "Submitting..." : "Raise Risk"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RISK DETAIL OVERLAY */}
      {selectedRisk && (
        <div className={styles.overlay} onClick={() => setSelectedRisk(null)}>
          <div className={styles.riskModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalTopHead}>
              <h3 className={styles.formTitle}>{selectedRisk.title}</h3>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setSelectedRisk(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className={styles.riskModalMeta}>
              Category: {selectedRisk.category} · Severity: {selectedRisk.severity} ·
              Status: {selectedRisk.status}
            </p>
            <p className={styles.riskModalDesc}>{selectedRisk.details}</p>
            <div className={styles.modalActionsSimple}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setSelectedRisk(null)}
              >
                Close
              </button>
              {selectedRisk.status !== "Resolved" && (
                <button
                  type="button"
                  className={styles.createBtn}
                  onClick={() => handleResolveRisk(selectedRisk._id, "Resolved")}
                  disabled={resolvingRiskId === selectedRisk._id}
                >
                  {resolvingRiskId === selectedRisk._id
                    ? "Resolving..."
                    : "Mark as Resolved"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
