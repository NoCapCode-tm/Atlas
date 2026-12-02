export const normalizeId = (val) => {
  if (!val) return "";
  if (typeof val === "object") return String(val._id || val.id || "");
  return String(val);
};

export const getTodayKey = () => new Date().toISOString().split("T")[0];

export const getDateKey = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
};

export const getManagedProjects = (projects = [], user) => {
  const uid = normalizeId(user);
  const safeProjects = Array.isArray(projects) ? projects : [];
  if (!uid) return [];
  return safeProjects.filter((p) => normalizeId(p.manager) === uid);
};

export const getManagedSquad = (employees = [], managedProjects = [], user) => {
  const uid = normalizeId(user);
  const safeEmployees = Array.isArray(employees) ? employees : [];
  if (!uid) return [];

  const memberIds = new Set();
  managedProjects.forEach((p) => {
    (p?.team?.assignedMembers || []).forEach((m) => {
      const mid = normalizeId(m?.userId);
      if (mid) memberIds.add(mid);
    });
  });

  return safeEmployees.filter((emp) => {
    const eid = normalizeId(emp);
    if (!eid || eid === uid) return false;
    return (
      normalizeId(emp.managerAssigned) === uid || memberIds.has(eid)
    );
  });
};

export const getTaskProgressPercent = (project, tasks = []) => {
  const explicit = Number(project?.progress?.percent);
  if (Number.isFinite(explicit) && explicit > 0) {
    return Math.min(100, Math.max(0, explicit));
  }
  const projTasks = tasks.filter(
    (t) => !t.deleted && normalizeId(t.projectId) === normalizeId(project)
  );
  if (projTasks.length === 0) {
    if (project?.progress?.status === "Completed") return 100;
    return 0;
  }
  const done = projTasks.filter((t) => t.status === "Completed").length;
  return Math.round((done / projTasks.length) * 100);
};
