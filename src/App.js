import React, { Suspense, lazy, useEffect } from "react";
import "./styles/App.css";
import "./styles/theme.css";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  matchPath,
} from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AdminDataProvider } from "./context/AdminDataContext";
import { SidebarProvider } from "./context/SidebarContext";
import SelectPosition from "./portals/entry/Entrypage";
import PageMeta, { getRouteMeta } from "./components/routing/PageMeta";
import RouteBoundary, {
  RouteSkeletonFallback,
} from "./components/routing/RouteBoundary";

// Route-level code splitting across Admin, Employee, HR & Manager portals
const Navbar = lazy(() => import("./components/layout/Navbar"));
const HRNavbar = lazy(() => import("./portals/hr/components/HRNavbar"));
const NotFoundPage = lazy(() => import("./components/routing/NotFoundPage"));

// Auth & public login entry points
const Login = lazy(() => import("./portals/admin/pages/Login"));
const EmployeeLogin = lazy(() =>
  import("./portals/employee/pages/EmployeeLogin")
);
const ManagerLogin = lazy(() => import("./portals/manager/pages/ManagerLogin"));
const HRLogin = lazy(() => import("./portals/hr/pages/HRLogin"));

// Admin portal routes
const Admindashboard = lazy(() =>
  import("./portals/admin/pages/Admindashboard")
);
const AdminProfile = lazy(() => import("./portals/admin/pages/AdminProfile"));
const EmployeeDetails = lazy(() =>
  import("./portals/admin/pages/EmployeeDetailspage")
);
const EmployeePage = lazy(() => import("./portals/admin/pages/EmployeePage"));
const Projects = lazy(() => import("./portals/admin/pages/Projects"));
const ProjectDetailspage = lazy(() =>
  import("./portals/admin/pages/ProjectDetailspage")
);
const Taskpage = lazy(() => import("./portals/admin/pages/Taskpage"));
const Rolepage = lazy(() => import("./portals/admin/pages/Rolepage"));
const Ticketpage = lazy(() => import("./portals/admin/pages/Ticketpage"));
const Announcementpage = lazy(() =>
  import("./portals/admin/pages/Announcementpage")
);
const HRhubpage = lazy(() => import("./portals/admin/pages/HRhubpage"));
const Performance = lazy(() => import("./portals/admin/pages/Performance"));
const ProductivityReport = lazy(() =>
  import("./portals/admin/pages/ProductivityReport")
);
const DailyReport = lazy(() => import("./portals/admin/pages/DailyReport"));
const PerformanceHeatmap = lazy(() =>
  import("./portals/admin/pages/Performanceheatmap")
);
const RedFlagsReport = lazy(() =>
  import("./portals/admin/pages/RedFlagReports")
);
const ProjectSuccessReports = lazy(() =>
  import("./portals/admin/pages/ProjectSuccessReports")
);
const SLAComplianceDashboard = lazy(() =>
  import("./portals/admin/pages/SLApage")
);
const Reports = lazy(() => import("./portals/admin/pages/Reports"));
const Manager = lazy(() => import("./portals/admin/pages/Manager"));
const Activity = lazy(() => import("./portals/admin/pages/Activity"));

// Employee portal routes
const EmployeeDashboard = lazy(() =>
  import("./portals/employee/pages/EmployeeDashboard")
);
const EmployeeTaskpage = lazy(() =>
  import("./portals/employee/pages/EmployeeTaskpage")
);
const DailyReports = lazy(() =>
  import("./portals/employee/pages/EmployeeReports")
);
const Calendarpage = lazy(() =>
  import("./portals/employee/pages/Calendarpage")
);
const EmployeeAnnouncementpage = lazy(() =>
  import("./portals/employee/pages/EmployeeAnnouncementpage")
);
const EmployeeSupport = lazy(() =>
  import("./portals/employee/pages/EmployeeSupport")
);
const EmployeesProjectpage = lazy(() =>
  import("./portals/employee/pages/EmployeesProjectpage")
);
const ProjectWorkspace = lazy(() =>
  import("./portals/employee/pages/ProjectWorkspace")
);
const EmployeeProfile = lazy(() =>
  import("./portals/employee/pages/EmployeeProfile")
);

// HR portal routes
const HRDashboard = lazy(() => import("./portals/hr/pages/HRDashboard"));
const HRPeople = lazy(() => import("./portals/hr/pages/HRPeople"));
const HRHiring = lazy(() => import("./portals/hr/pages/HRHiring"));
const HROnboardingPayroll = lazy(() =>
  import("./portals/hr/pages/HROnboardingPayroll")
);
const HRAnnouncements = lazy(() =>
  import("./portals/hr/pages/HRAnnouncements")
);
const HRSupport = lazy(() => import("./portals/hr/pages/HRSupport"));
const HRProfile = lazy(() => import("./portals/hr/pages/HRProfile"));
// Manager portal routes
const ManagerDashboard = lazy(() =>
  import("./portals/manager/pages/ManagerDashboard")
);
const ManagerProjects = lazy(() =>
  import("./portals/manager/pages/ManagerProjects")
);
const ManagerProjectDetails = lazy(() =>
  import("./portals/manager/pages/ManagerProjectDetails")
);
const ManagerTasks = lazy(() =>
  import("./portals/manager/pages/ManagerTasks")
);
const ManagerTeam = lazy(() =>
  import("./portals/manager/pages/ManagerTeam")
);
const ManagerAnnouncements = lazy(() =>
  import("./portals/manager/pages/ManagerAnnouncements")
);
const ManagerSupport = lazy(() =>
  import("./portals/manager/pages/ManagerSupport")
);
const ManagerProfile = lazy(() =>
  import("./portals/manager/pages/ManagerProfile")
);

const NO_NAVBAR_ROUTES = [
  "/",
  "/login",
  "/employeelogin",
  "/managerlogin",
  "/hrlogin",
];

const AUTHENTICATED_ROUTE_PATTERNS = [
  "/dashboard",
  "/profile",
  "/setting",
  "/employees/:id",
  "/people/employees",
  "/projects",
  "/projects/:id",
  "/tasks",
  "/role",
  "/support",
  "/announcement",
  "/hr",
  "/performance",
  "/reports1",
  "/daily-report-submission",
  "/heatmap",
  "/redreport",
  "/project-success",
  "/task-analytics",
  "/data-export",
  "/people/managers",
  "/people/analytics",
  "/employee/dashboard",
  "/employees/tasks",
  "/employee/reports",
  "/employee/calendar",
  "/employee/announcement",
  "/employee/support",
  "/employee/projects",
  "/employee/projects/:id",
  "/employee/profile",
  "/hr/dashboard",
  "/hr/people",
  "/hr/employees",
  "/hr/hiring",
  "/hr/onboarding",
  "/hr/payroll",
  "/hr/announcements",
  "/hr/support",
  "/hr/profile",
  "/hr/settings",
  "/manager/dashboard",
  "/manager/projects",
  "/manager/projects/:id",
  "/manager/tasks",
  "/manager/team",
  "/manager/announcements",
  "/manager/support",
  "/manager/profile",
];

function Layout({ children }) {
  const location = useLocation();
  const normalizedPath = location.pathname.toLowerCase();

  const isAuthOrEntry = NO_NAVBAR_ROUTES.includes(normalizedPath);
  const isKnownAuthenticated = AUTHENTICATED_ROUTE_PATTERNS.some((pattern) =>
    Boolean(matchPath({ path: pattern, end: true }, normalizedPath))
  );

  // Suppress navbar on login/entry screens as well as unknown 404 URLs
  const showNavbar = !isAuthOrEntry && isKnownAuthenticated;
  const isHRRoute = normalizedPath.startsWith("/hr/");
  const meta = getRouteMeta(location.pathname);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [location.pathname]);

  return (
    <>
      <PageMeta
        title={meta.title}
        description={meta.description}
        path={location.pathname}
        noIndex={meta.noIndex}
      />

      {showNavbar && (
        <Suspense fallback={null}>
          {isHRRoute ? <HRNavbar /> : <Navbar />}
        </Suspense>
      )}

      <RouteBoundary>
        <Suspense fallback={<RouteSkeletonFallback fullScreen={!showNavbar} />}>
          {children}
        </Suspense>
      </RouteBoundary>
    </>
  );
}

function App() {
  return (
    <AdminDataProvider>
      <SidebarProvider>
        <Router>
          <Layout>
            <Routes>
              <Route path="/" element={<SelectPosition />} />
              <Route path="/login" element={<Login />} />
              <Route path="/dashboard" element={<Admindashboard />} />
              <Route path="/profile" element={<AdminProfile />} />
              <Route path="/setting" element={<AdminProfile />} />
              <Route path="/employees/:id" element={<EmployeeDetails />} />
              <Route path="/people/employees" element={<EmployeePage />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:id" element={<ProjectDetailspage />} />
              <Route path="/tasks" element={<Taskpage />} />
              <Route path="/role" element={<Rolepage />} />
              <Route path="/support" element={<Ticketpage />} />
              <Route path="/announcement" element={<Announcementpage />} />
              <Route path="/hr" element={<HRhubpage />} />
              <Route path="/performance" element={<Performance />} />
              <Route path="/reports1" element={<ProductivityReport />} />
              <Route path="/daily-report-submission" element={<DailyReport />} />
              <Route path="/heatmap" element={<PerformanceHeatmap />} />
              <Route path="/redreport" element={<RedFlagsReport />} />
              <Route path="/project-success" element={<ProjectSuccessReports />} />
              <Route path="/task-analytics" element={<SLAComplianceDashboard />} />
              <Route path="/data-export" element={<Reports />} />
              <Route path="/people/managers" element={<Manager />} />
              <Route path="/people/analytics" element={<Activity />} />

              {/* employees */}
              <Route path="/employeelogin" element={<EmployeeLogin />} />
              <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
              <Route path="/employees/tasks" element={<EmployeeTaskpage />} />
              <Route path="/employee/reports" element={<DailyReports />} />
              <Route path="/employee/Calendar" element={<Calendarpage />} />
              <Route path="/employee/calendar" element={<Calendarpage />} />
              <Route
                path="/employee/announcement"
                element={<EmployeeAnnouncementpage />}
              />
              <Route path="/employee/support" element={<EmployeeSupport />} />
              <Route
                path="/employee/projects"
                element={<EmployeesProjectpage />}
              />
              <Route
                path="/employee/projects/:id"
                element={<ProjectWorkspace />}
              />
              <Route path="/employee/profile" element={<EmployeeProfile />} />

              {/* manager */}
              <Route path="/managerlogin" element={<ManagerLogin />} />
              <Route path="/manager/dashboard" element={<ManagerDashboard />} />
              <Route path="/manager/projects" element={<ManagerProjects />} />
              <Route
                path="/manager/projects/:id"
                element={<ManagerProjectDetails />}
              />
              <Route path="/manager/tasks" element={<ManagerTasks />} />
              <Route path="/manager/team" element={<ManagerTeam />} />
              <Route
                path="/manager/announcements"
                element={<ManagerAnnouncements />}
              />
              <Route path="/manager/support" element={<ManagerSupport />} />
              <Route path="/manager/profile" element={<ManagerProfile />} />

              {/* hr */}
              <Route path="/hrlogin" element={<HRLogin />} />
              <Route path="/hr/dashboard" element={<HRDashboard />} />
              <Route path="/hr/people" element={<HRPeople />} />
              <Route path="/hr/employees" element={<HRPeople />} />
              <Route path="/hr/hiring" element={<HRHiring />} />
              <Route path="/hr/onboarding" element={<HROnboardingPayroll />} />
              <Route path="/hr/payroll" element={<HROnboardingPayroll />} />
              <Route path="/hr/announcements" element={<HRAnnouncements />} />
              <Route path="/hr/support" element={<HRSupport />} />
              <Route path="/hr/profile" element={<HRProfile />} />
              <Route path="/hr/settings" element={<HRProfile />} />

              {/* 404 fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Layout>
        </Router>
      </SidebarProvider>

      <ToastContainer
        position="top-right"
        autoClose={3200}
        newestOnTop
        closeOnClick
        pauseOnHover
        limit={3}
        theme="dark"
      />
    </AdminDataProvider>
  );
}

export default App;
