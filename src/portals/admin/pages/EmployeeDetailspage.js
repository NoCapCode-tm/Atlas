import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import styles from "../styles/EmployeeDetailspage.module.css";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  Mail,
  Phone,
  Plus,
  Send,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import AdminSelect from "../../../components/ui/AdminSelect";
import PageMeta from "../../../components/routing/PageMeta";
import { useAdminData, useAdminResources } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  formatDateShort,
  formatHours,
  getInitials,
  getUserEmail,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";
import { DetailPageSkeleton } from "../../../components/ui/AdminSkeleton";

const EmployeeDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { upsertResourceItem } = useAdminData();
  const { data, isLoading } = useAdminResources([
    "employees",
    "tasks",
    "reports",
    "projects",
    "attendance",
    "redflags",
    "scores",
  ]);

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const allReports = Array.isArray(data.reports) ? data.reports : [];
  const allProjects = Array.isArray(data.projects) ? data.projects : [];
  const allAttendance = Array.isArray(data.attendance) ? data.attendance : [];
  const allFlags = Array.isArray(data.redflags) ? data.redflags : [];
  const allScores = Array.isArray(data.scores) ? data.scores : [];

  const cachedEmployee = useMemo(
    () => employees.find((e) => String(e._id) === String(id)) || null,
    [employees, id]
  );

  const [fetchedEmployee, setFetchedEmployee] = useState(null);
  const [singleLoading, setSingleLoading] = useState(false);

  const employee = cachedEmployee || fetchedEmployee;

  // Modals & action states
  const [taskTab, setTaskTab] = useState("active");
  const [mailOpen, setMailOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  const [empStatus, setEmpStatus] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);

  const [mailForm, setMailForm] = useState({ subject: "", message: "" });
  const [mailSending, setMailSending] = useState(false);

  const [newTask, setNewTask] = useState({
    title: "",
    linkedproject: "",
    dueAt: "",
    priority: "Medium",
    description: "",
  });
  const [taskSaving, setTaskSaving] = useState(false);

  useEffect(() => {
    if (cachedEmployee || !id) return;
    let active = true;
    setSingleLoading(true);
    apiClient
      .get(`admin/getuserdetails/${id}`)
      .then((res) => {
        if (!active) return;
        const emp = extractResponsePayload(res, "message");
        setFetchedEmployee(emp);
      })
      .catch((err) => {
        if (active) notifyError(err, "Failed to load employee details");
      })
      .finally(() => {
        if (active) setSingleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cachedEmployee, id]);

  useEffect(() => {
    if (employee?.status) {
      setEmpStatus(employee.status);
    }
  }, [employee?.status]);

  const employeeTasks = useMemo(
    () =>
      allTasks.filter(
        (t) => String(t.assignedto?._id || t.assignedto) === String(id)
      ),
    [allTasks, id]
  );

  const activeTasks = useMemo(
    () => employeeTasks.filter((t) => t.status !== "Completed"),
    [employeeTasks]
  );
  const completedTasks = useMemo(
    () => employeeTasks.filter((t) => t.status === "Completed"),
    [employeeTasks]
  );

  const employeeProjects = useMemo(
    () =>
      allProjects.filter(
        (p) =>
          String(p.manager) === String(id) ||
          p?.team?.assignedMembers?.some(
            (m) => String(m.userId) === String(id)
          )
      ),
    [allProjects, id]
  );

  const employeeReports = useMemo(
    () =>
      allReports
        .filter((r) => String(r.user?._id || r.user || r.userId) === String(id))
        .slice(0, 8),
    [allReports, id]
  );

  const employeeAttendance = useMemo(
    () => allAttendance.filter((a) => String(a.user) === String(id)),
    [allAttendance, id]
  );

  const totalHoursLogged = useMemo(() => {
    const secs = employeeAttendance.reduce(
      (sum, a) => sum + (Number(a.timespent) || 0),
      0
    );
    return formatHours(secs / 3600);
  }, [employeeAttendance]);

  const latestScore = useMemo(() => {
    const mine = allScores.filter(
      (s) => String(s.userId?._id || s.userId) === String(id)
    );
    if (!mine.length) return null;
    return mine[0];
  }, [allScores, id]);

  const myFlags = useMemo(
    () =>
      allFlags.filter((f) => String(f.userId?._id || f.userId) === String(id)),
    [allFlags, id]
  );

  const managerObj = useMemo(
    () =>
      employees.find((e) => String(e._id) === String(employee?.managerAssigned)) ||
      null,
    [employees, employee]
  );

  const handleStatusUpdate = async () => {
    if (!employee?._id || !empStatus) return;
    try {
      setStatusSaving(true);
      const res = await apiClient.put("admin/updateemployee", {
        id: employee._id,
        status: empStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("employees", updated);
        setFetchedEmployee(updated);
      }
      notifySuccess(`Status updated to ${empStatus}`);
    } catch (error) {
      notifyError(error, "Could not update employee status");
    } finally {
      setStatusSaving(false);
    }
  };

  const handleSendMail = async (e) => {
    e.preventDefault();
    const to = getUserEmail(employee);
    if (!to || to === "—") {
      notifyError("Employee has no valid email address");
      return;
    }
    if (!mailForm.subject.trim() || !mailForm.message.trim()) {
      notifyError("Subject and message are required");
      return;
    }

    try {
      setMailSending(true);
      await apiClient.post("admin/sendmail", {
        to,
        recipientName: employee.name,
        subject: mailForm.subject.trim(),
        message: mailForm.message.trim(),
      });
      notifySuccess(`Email delivered to ${employee.name}`);
      setMailForm({ subject: "", message: "" });
      setMailOpen(false);
    } catch (error) {
      notifyError(error, "Failed to send email");
    } finally {
      setMailSending(false);
    }
  };

  const handleScheduleTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim() || !newTask.dueAt || !newTask.description.trim()) {
      notifyError("Title, due date, and description are required");
      return;
    }

    try {
      setTaskSaving(true);
      const res = await apiClient.post("admin/assigntask", {
        employeeid: id,
        title: newTask.title.trim(),
        description: newTask.description.trim(),
        dueAt: newTask.dueAt,
        linkedproject: newTask.linkedproject || "",
        priority: newTask.priority,
      });
      const created = extractResponsePayload(res, "message");
      if (created && created._id) {
        upsertResourceItem("tasks", created, { prepend: true });
      }
      notifySuccess(`Task assigned to ${employee?.name || "employee"}`);
      setNewTask({
        title: "",
        linkedproject: "",
        dueAt: "",
        priority: "Medium",
        description: "",
      });
      setTaskModalOpen(false);
    } catch (error) {
      notifyError(error, "Could not schedule task");
    } finally {
      setTaskSaving(false);
    }
  };

  const handleTaskStatusChange = async (taskId, nextStatus) => {
    try {
      const res = await apiClient.put(`admin/updatetask/${taskId}`, {
        status: nextStatus,
      });
      const updated = extractResponsePayload(res, "message");
      if (updated && updated._id) {
        upsertResourceItem("tasks", updated);
        setSelectedTask(updated);
      }
      notifySuccess(`Task updated to ${nextStatus}`);
    } catch (error) {
      notifyError(error, "Could not update task status");
    }
  };

  if ((isLoading || singleLoading) && !employee) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <DetailPageSkeleton />
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyCard}>
            <h2>Employee Not Found</h2>
            <p>This employee profile may have been deleted or the ID is invalid.</p>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => navigate("/people/employees")}
            >
              Back to Employees
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayedTasks = taskTab === "active" ? activeTasks : completedTasks;

  return (
    <div className={styles.page}>
      <PageMeta
        title={employee?.name ? `${employee.name} — Profile` : "Employee Overview"}
        description={`Role metrics, assigned deliverables, and attendance summary for ${employee?.name || "team member"}.`}
        path={`/employees/${id}`}
        noIndex
      />
      <div className={styles.container}>
        <div className={styles.topNav}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => navigate("/people/employees")}
          >
            <ArrowLeft size={16} /> Back to Employees
          </button>

          <div className={styles.actionGroup}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setMailOpen(true)}
            >
              <Mail size={15} /> Send Email
            </button>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => setTaskModalOpen(true)}
            >
              <Plus size={15} /> Assign Task
            </button>
          </div>
        </div>

        {/* Hero Profile Card */}
        <div className={styles.heroCard}>
          <div className={styles.heroLeft}>
            {employee.profilepicture ? (
              <img
                src={employee.profilepicture}
                alt={employee.name}
                className={styles.heroAvatar}
              />
            ) : (
              <div className={styles.heroAvatarFallback}>
                {getInitials(employee.name)}
              </div>
            )}
            <div>
              <div className={styles.nameRow}>
                <h1>{employee.name}</h1>
                <span className={styles.statusChip}>{employee.status || "Active"}</span>
              </div>
              <p className={styles.roleLine}>
                {employee.role || employee?.designation?.name || "Employee"} ·{" "}
                {employee.department || "General"} · ID: {employee.empid || "—"}
              </p>
              <div className={styles.contactStrip}>
                <span>
                  <Mail size={14} /> {getUserEmail(employee)}
                </span>
                <span>
                  <Phone size={14} /> {employee.phone || "No phone"}
                </span>
                <span>
                  <UserCheck size={14} /> Manager: {managerObj?.name || "Unassigned"}
                </span>
              </div>
            </div>
          </div>

          <div className={styles.heroRight}>
            <label>Account Status</label>
            <div className={styles.statusControls}>
              <AdminSelect
                size="sm"
                value={empStatus}
                onChange={setEmpStatus}
                options={[
                  "Onboarding",
                  "Active",
                  "Active & Paid",
                  "Active & Unpaid",
                  "On Leave",
                  "Terminated",
                ]}
              />
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleStatusUpdate}
                disabled={statusSaving}
              >
                {statusSaving ? "Saving..." : "Update"}
              </button>
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className={styles.kpiRow}>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span>Performance Score</span>
              <TrendingUp size={17} color="#6D78FF" />
            </div>
            <h3>
              {latestScore?.score != null ? `${Math.round(latestScore.score)}%` : "—"}
            </h3>
            <small>{latestScore ? "Latest recorded cycle" : "No score logged yet"}</small>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span>Tasks Completion</span>
              <CheckCircle2 size={17} color="#10B981" />
            </div>
            <h3>
              {completedTasks.length} / {employeeTasks.length}
            </h3>
            <small>{activeTasks.length} pending or in review</small>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span>Logged Hours</span>
              <Clock size={17} color="#38BDF8" />
            </div>
            <h3>{totalHoursLogged}</h3>
            <small>{employeeAttendance.length} attendance sessions</small>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span>Red Flags &amp; Risks</span>
              <ShieldAlert size={17} color="#F87171" />
            </div>
            <h3>{myFlags.length}</h3>
            <small>{employeeReports.length} recent daily reports</small>
          </div>
        </div>

        {/* Main Two-Column Grid */}
        <div className={styles.contentGrid}>
          {/* Tasks Section */}
          <div className={styles.panel}>
            <div className={styles.panelHead}>
              <h3>Assigned Tasks</h3>
              <div className={styles.tabGroup}>
                <button
                  type="button"
                  className={taskTab === "active" ? styles.tabActive : ""}
                  onClick={() => setTaskTab("active")}
                >
                  Open ({activeTasks.length})
                </button>
                <button
                  type="button"
                  className={taskTab === "completed" ? styles.tabActive : ""}
                  onClick={() => setTaskTab("completed")}
                >
                  Completed ({completedTasks.length})
                </button>
              </div>
            </div>

            <div className={styles.list}>
              {displayedTasks.length === 0 ? (
                <p className={styles.emptyText}>No tasks in this view.</p>
              ) : (
                displayedTasks.map((t) => {
                  const proj = allProjects.find(
                    (p) => String(p._id) === String(t.projectId)
                  );
                  return (
                    <div
                      key={t._id}
                      className={styles.taskRow}
                      onClick={() => setSelectedTask(t)}
                    >
                      <div>
                        <h4>{t.title}</h4>
                        <p>
                          {proj?.projectname || "Standalone Task"} · Due{" "}
                          {formatDateShort(t.dueAt)}
                        </p>
                      </div>
                      <div className={styles.taskBadges}>
                        <span className={`${styles.pill} ${styles[t.priority?.toLowerCase()] || ""}`}>
                          {t.priority || "Medium"}
                        </span>
                        <span className={styles.statusPill}>{t.status}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Projects & Recent Daily Reports */}
          <div className={styles.rightStack}>
            <div className={styles.panel}>
              <div className={styles.panelHead}>
                <h3>
                  <FolderKanban size={17} /> Assigned Projects ({employeeProjects.length})
                </h3>
              </div>
              <div className={styles.list}>
                {employeeProjects.length === 0 ? (
                  <p className={styles.emptyText}>Not mapped to any projects yet.</p>
                ) : (
                  employeeProjects.map((proj) => (
                    <div
                      key={proj._id}
                      className={styles.taskRow}
                      onClick={() => navigate(`/projects/${proj._id}`)}
                    >
                      <div>
                        <h4>{proj.projectname}</h4>
                        <p>
                          {formatDateShort(proj?.timeline?.startDate)} →{" "}
                          {formatDateShort(proj?.timeline?.endDate)}
                        </p>
                      </div>
                      <span className={styles.statusPill}>
                        {proj?.progress?.percent || 0}% ·{" "}
                        {proj?.progress?.status || "Active"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.panelHead}>
                <h3>
                  <Calendar size={17} /> Recent Daily Reports ({employeeReports.length})
                </h3>
              </div>
              <div className={styles.list}>
                {employeeReports.length === 0 ? (
                  <p className={styles.emptyText}>No daily reports submitted yet.</p>
                ) : (
                  employeeReports.map((rep) => (
                    <div key={rep._id} className={styles.reportItem}>
                      <div className={styles.reportTop}>
                        <strong>{formatDateShort(rep.date || rep.createdAt)}</strong>
                        <span className={styles.statusPill}>Submitted</span>
                      </div>
                      <p>{rep.summary || rep.workDone || rep.description || "Daily summary logged"}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SEND MAIL MODAL */}
      {mailOpen && (
        <div
          className={styles.overlay}
          onClick={() => !mailSending && setMailOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSendMail}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Mail size={18} />
                </div>
                <div>
                  <h3>Send Email to {employee.name}</h3>
                  <p className={styles.modalSub}>To: {getUserEmail(employee)}</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !mailSending && setMailOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Subject *</label>
              <input
                type="text"
                value={mailForm.subject}
                onChange={(e) => setMailForm({ ...mailForm, subject: e.target.value })}
                placeholder="Performance review / Task check-in"
                required
              />
            </div>

            <div className={styles.field}>
              <label>Message *</label>
              <textarea
                rows={5}
                value={mailForm.message}
                onChange={(e) => setMailForm({ ...mailForm, message: e.target.value })}
                placeholder="Write your message..."
                required
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setMailOpen(false)}
                disabled={mailSending}
              >
                Cancel
              </button>
              <button type="submit" className={styles.primaryBtn} disabled={mailSending}>
                <Send size={14} /> {mailSending ? "Sending..." : "Send Mail"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ASSIGN TASK MODAL */}
      {taskModalOpen && (
        <div
          className={styles.overlay}
          onClick={() => !taskSaving && setTaskModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleScheduleTask}
          >
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <Plus size={18} />
                </div>
                <div>
                  <h3>Assign Task to {employee.name}</h3>
                  <p className={styles.modalSub}>Create a tracked deliverable with priority and due date</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => !taskSaving && setTaskModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.field}>
              <label>Task Title *</label>
              <input
                type="text"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder="Implement authentication audit"
                required
              />
            </div>

            <div className={styles.twoColField}>
              <div className={styles.field}>
                <label>Linked Project</label>
                <AdminSelect
                  searchable
                  value={newTask.linkedproject}
                  onChange={(val) =>
                    setNewTask({ ...newTask, linkedproject: val })
                  }
                  placeholder="Standalone Task"
                  options={[
                    { label: "Standalone Task", value: "" },
                    ...allProjects.map((p) => ({
                      label: p.projectname,
                      value: p._id,
                    })),
                  ]}
                />
              </div>

              <div className={styles.field}>
                <label>Priority *</label>
                <AdminSelect
                  value={newTask.priority}
                  onChange={(val) => setNewTask({ ...newTask, priority: val })}
                  options={["Low", "Medium", "High", "Critical"]}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Due Date *</label>
              <input
                type="date"
                value={newTask.dueAt}
                onChange={(e) => setNewTask({ ...newTask, dueAt: e.target.value })}
                required
              />
            </div>

            <div className={styles.field}>
              <label>Description *</label>
              <textarea
                rows={4}
                value={newTask.description}
                onChange={(e) =>
                  setNewTask({ ...newTask, description: e.target.value })
                }
                placeholder="Expected deliverables and acceptance notes"
                required
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setTaskModalOpen(false)}
                disabled={taskSaving}
              >
                Cancel
              </button>
              <button type="submit" className={styles.primaryBtn} disabled={taskSaving}>
                {taskSaving ? "Assigning..." : "Create & Assign"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TASK INSPECT MODAL */}
      {selectedTask && (
        <div
          className={styles.overlay}
          onClick={() => setSelectedTask(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIconBadge}>
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h3>{selectedTask.title}</h3>
                  <p className={styles.modalSub}>Due {formatDateShort(selectedTask.dueAt)}</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSelectedTask(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className={styles.taskDesc}>{selectedTask.description}</p>

            <div className={styles.field}>
              <label>Update Task Status</label>
              <AdminSelect
                value={selectedTask.status}
                onChange={(val) =>
                  handleTaskStatusChange(selectedTask._id, val)
                }
                options={["Pending", "In Progress", "In Review", "Completed"]}
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => setSelectedTask(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeDetails;
