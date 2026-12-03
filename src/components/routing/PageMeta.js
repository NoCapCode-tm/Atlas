import React from "react";
import { Helmet } from "react-helmet-async";

const SITE_ORIGIN = "https://atlas.nocapcode.cloud";
const SITE_BRAND = "Aτλας";
const DEFAULT_IMAGE = `${SITE_ORIGIN}/favicon/web-app-manifest-512x512.png`;
const DEFAULT_DESCRIPTION =
  "Aτλας Workspace by NoCapCode — unified enterprise operations portal for administrators, employees, HR, and managers.";

const ROUTE_META_MAP = [
  {
    path: "/",
    title: "Select Portal",
    description:
      "Choose your functional Aτλας portal: Employee, Manager, Human Resource, or Administrator.",
    noIndex: false,
  },
  {
    path: "/login",
    title: "Administrator Login",
    description:
      "Sign in to the Aτλας Administrator console to manage teams, projects, SLAs, and analytics.",
    noIndex: false,
  },
  {
    path: "/employeelogin",
    title: "Employee Login",
    description:
      "Sign in to the Aτλας Employee workspace to track tasks, projects, standups, and attendance.",
    noIndex: false,
  },
  {
    path: "/managerlogin",
    title: "Manager Login",
    description:
      "Sign in to the Aτλας Manager console to oversee team deliverables and approvals.",
    noIndex: false,
  },
  {
    path: "/hrlogin",
    title: "HR Login",
    description:
      "Sign in to the Aτλας Human Resource hub for policies, leave workflows, and people ops.",
    noIndex: false,
  },
  {
    path: "/dashboard",
    title: "Admin Dashboard",
    description: "Organization-wide KPIs, sprint velocity, and real-time operational health.",
    noIndex: true,
  },
  {
    path: "/profile",
    title: "Admin Profile & Preferences",
    description: "Manage administrator account profile, credentials, and security settings.",
    noIndex: true,
  },
  {
    path: "/setting",
    title: "Workspace Settings",
    description: "Configure administrator workspace profile and operational preferences.",
    noIndex: true,
  },
  {
    path: "/people/employees",
    title: "Employees Directory",
    description: "Browse, onboard, and manage active employees across departments.",
    noIndex: true,
  },
  {
    path: "/people/managers",
    title: "Managers Directory",
    description: "Oversee team leads, project managers, and departmental ownership.",
    noIndex: true,
  },
  {
    path: "/people/analytics",
    title: "People Activity & Analytics",
    description: "Monitor workspace activity telemetry, attendance streaks, and engagement.",
    noIndex: true,
  },
  {
    path: "/projects",
    title: "Projects Portfolio",
    description: "Track project timelines, milestones, squads, and completion metrics.",
    noIndex: true,
  },
  {
    path: "/tasks",
    title: "Task Management",
    description: "Organize sprints, assign deliverables, review submissions, and monitor Kanban flow.",
    noIndex: true,
  },
  {
    path: "/role",
    title: "Roles & Access Control",
    description: "Define designations, permissions, and team assignments.",
    noIndex: true,
  },
  {
    path: "/support",
    title: "Support Tickets",
    description: "Triage, assign, and resolve employee and IT support requests.",
    noIndex: true,
  },
  {
    path: "/announcement",
    title: "Announcements",
    description: "Publish and track targeted organization-wide announcements.",
    noIndex: true,
  },
  {
    path: "/hr",
    title: "HR Hub",
    description: "Centralized leave management, attendance oversight, and policy operations.",
    noIndex: true,
  },
  {
    path: "/performance",
    title: "Performance Overview",
    description: "Evaluate team output, completion velocity, and individual performance.",
    noIndex: true,
  },
  {
    path: "/reports1",
    title: "Productivity Report",
    description: "Analyze focused hours, sprint throughput, and task completion ratios.",
    noIndex: true,
  },
  {
    path: "/daily-report-submission",
    title: "Daily Report Submissions",
    description: "Review daily standup submissions and blocker reports across teams.",
    noIndex: true,
  },
  {
    path: "/heatmap",
    title: "Performance Heatmap",
    description: "Visualize daily check-ins, focus intensity, and weekly throughput patterns.",
    noIndex: true,
  },
  {
    path: "/redreport",
    title: "Red Flag Reports",
    description: "Identify overdue tasks, missed standups, and delivery risks early.",
    noIndex: true,
  },
  {
    path: "/project-success",
    title: "Project Success Reports",
    description: "Compare planned budgets, deadlines, and actual delivery outcomes.",
    noIndex: true,
  },
  {
    path: "/task-analytics",
    title: "SLA Compliance Dashboard",
    description: "Monitor support and task SLA resolution times and escalations.",
    noIndex: true,
  },
  {
    path: "/data-export",
    title: "Data Export Center",
    description: "Generate and download Excel and PDF operational reports.",
    noIndex: true,
  },
  {
    path: "/employee/dashboard",
    title: "Employee Dashboard",
    description: "Personal overview of active tasks, shift timer, streaks, and team updates.",
    noIndex: true,
  },
  {
    path: "/employees/tasks",
    title: "My Tasks Board",
    description: "Manage assigned Kanban tasks, subtasks, attachments, and review requests.",
    noIndex: true,
  },
  {
    path: "/employee/reports",
    title: "Daily Standup Reports",
    description: "Submit and review daily work logs before the end-of-day cutoff.",
    noIndex: true,
  },
  {
    path: "/employee/calendar",
    title: "My Calendar & Schedule",
    description: "Track project deadlines, task due dates, and personal workspace events.",
    noIndex: true,
  },
  {
    path: "/employee/announcement",
    title: "Workspace Announcements",
    description: "Read broadcasts and acknowledge important company updates.",
    noIndex: true,
  },
  {
    path: "/employee/support",
    title: "Employee Support Desk",
    description: "Raise support tickets, reply to coordinators, and track resolution status.",
    noIndex: true,
  },
  {
    path: "/employee/projects",
    title: "My Projects",
    description: "Explore assigned projects, team squads, and delivery progress.",
    noIndex: true,
  },
  {
    path: "/employee/profile",
    title: "My Profile & Preferences",
    description: "Update personal profile details, avatar photo, security, and notifications.",
    noIndex: true,
  },
  {
    path: "/hr/dashboard",
    title: "HR Command Dashboard",
    description: "Workforce metrics, onboarding health, payroll status, and HR escalations.",
    noIndex: true,
  },
  {
    path: "/hr/people",
    title: "Workforce, Attendance & HR Reviews",
    description: "Manage active staff, attendance logs, red flags, and HR performance evaluations.",
    noIndex: true,
  },
  {
    path: "/hr/hiring",
    title: "Hiring & Job Openings",
    description: "Manage open requisitions, hiring departments, and applicant pipelines.",
    noIndex: true,
  },
  {
    path: "/hr/onboarding",
    title: "Onboarding, Compliance & Payroll",
    description: "Verify employee documents, complete onboarding, run payroll batches, and offboard.",
    noIndex: true,
  },
  {
    path: "/hr/announcements",
    title: "HR Broadcasts & Announcements",
    description: "Publish policy broadcasts and acknowledge organization-wide updates.",
    noIndex: true,
  },
  {
    path: "/hr/support",
    title: "HR Support & Grievances",
    description: "Respond to employee grievances, compliance requests, and payroll tickets.",
    noIndex: true,
  },
  {
    path: "/hr/profile",
    title: "HR Profile & Settings",
    description: "Manage your HR account profile, preferences, and security credentials.",
    noIndex: true,
  },
  {
    path: "/manager/dashboard",
    title: "Manager Dashboard",
    description: "Team delivery overview, project health, review approvals, and standups.",
    noIndex: true,
  },
  {
    path: "/manager/projects",
    title: "Managed Projects",
    description: "Oversee project timelines, milestones, squads, budgets, and risk mitigation.",
    noIndex: true,
  },
  {
    path: "/manager/tasks",
    title: "Team Tasks & Approvals",
    description: "Assign tasks, approve In Review submissions, and monitor Kanban flow.",
    noIndex: true,
  },
  {
    path: "/manager/team",
    title: "Squad & Performance",
    description: "Monitor team attendance, daily standups, red flags, and performance reviews.",
    noIndex: true,
  },
  {
    path: "/manager/announcements",
    title: "Manager Announcements",
    description: "Publish team updates and acknowledge organization broadcasts.",
    noIndex: true,
  },
  {
    path: "/manager/support",
    title: "Manager Support Desk",
    description: "Manage support tickets, escalations, and cross-team requests.",
    noIndex: true,
  },
  {
    path: "/manager/profile",
    title: "Manager Profile & Preferences",
    description: "Update manager account profile, security, and notifications.",
    noIndex: true,
  },
];

export const getRouteMeta = (pathname = "/") => {
  const clean = String(pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";

  const exact = ROUTE_META_MAP.find((r) => r.path === clean);
  if (exact) return exact;

  if (clean.startsWith("/projects/")) {
    return {
      title: "Project Details",
      description: "Inspect project milestones, squad contributors, and active deliverables.",
      noIndex: true,
    };
  }
  if (clean.startsWith("/manager/projects/")) {
    return {
      title: "Managed Project Workspace",
      description: "Track project deliverables, team members, milestones, and active risks.",
      noIndex: true,
    };
  }
  if (clean.startsWith("/employees/")) {
    return {
      title: "Employee Profile Overview",
      description: "Review employee metrics, assigned tasks, attendance, and deliverables.",
      noIndex: true,
    };
  }
  if (clean.startsWith("/employee/projects/")) {
    return {
      title: "Project Workspace",
      description: "Collaborate on project deliverables, files, milestones, and team members.",
      noIndex: true,
    };
  }

  return {
    title: "Page Not Found",
    description: "The requested Aτλας workspace page could not be found.",
    noIndex: true,
  };
};

export default function PageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "/",
  noIndex = false,
  image = DEFAULT_IMAGE,
}) {
  const normalizedPath =
    !path || path === "/" ? "/" : `/${String(path).replace(/^\/+/, "")}`;
  const canonicalUrl = `${SITE_ORIGIN}${normalizedPath === "/" ? "/" : normalizedPath}`;
  const fullTitle = title
    ? title.includes(SITE_BRAND)
      ? title
      : `${title} — ${SITE_BRAND}`
    : `${SITE_BRAND} — Unified Operations Workspace`;

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta
        name="robots"
        content={noIndex ? "noindex, nofollow" : "index, follow"}
      />
      <link rel="canonical" href={canonicalUrl} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={image} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
    </Helmet>
  );
}
