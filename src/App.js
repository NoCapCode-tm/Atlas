import React, { Suspense, lazy, useEffect } from "react";
import "./App.css";
import "./Adminside/CSS/adminLayout.css";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  matchPath,
} from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AdminDataProvider } from "./Adminside/context/AdminDataContext";
import { SidebarProvider } from "./hrside/Components/SidebarContext";
import SelectPosition from "./Adminside/Components/Entrypage";
import PageMeta, { getRouteMeta } from "./Adminside/Components/PageMeta";
import RouteBoundary, {
  RouteSkeletonFallback,
} from "./Adminside/Components/RouteBoundary";

// Route-level code splitting across Admin, Employee, HR & Manager portals
const Navbar = lazy(() => import("./Adminside/Components/Navbar"));
const HRNavbar = lazy(() => import("./hrside/Components/HRNavbar"));
const NotFoundPage = lazy(() => import("./Adminside/Components/NotFoundPage"));

// Auth & public login entry points
const Login = lazy(() => import("./Adminside/Components/Login"));
const EmployeeLogin = lazy(() =>
  import("./Employee Side/Components/EmployeeLogin")
);
const ManagerLogin = lazy(() => import("./Managerside/components/ManagerLogin"));
const HRLogin = lazy(() => import("./hrside/Components/HRLogin"));

// Adminside routes
const Admindashboard = lazy(() =>
  import("./Adminside/Components/Admindashboard")
);
const AdminProfile = lazy(() => import("./Adminside/Components/AdminProfile"));
const EmployeeDetails = lazy(() =>
  import("./Adminside/Components/EmployeeDetailspage")
);
const EmployeePage = lazy(() => import("./Adminside/Components/EmployeePage"));
const Projects = lazy(() => import("./Adminside/Components/Projects"));
const ProjectDetailspage = lazy(() =>
  import("./Adminside/Components/ProjectDetailspage")
);
const Taskpage = lazy(() => import("./Adminside/Components/Taskpage"));
const Rolepage = lazy(() => import("./Adminside/Components/Rolepage"));
const Ticketpage = lazy(() => import("./Adminside/Components/Ticketpage"));
const Announcementpage = lazy(() =>
  import("./Adminside/Components/Announcementpage")
);
const HRhubpage = lazy(() => import("./Adminside/Components/HRhubpage"));
const Performance = lazy(() => import("./Adminside/Components/Performance"));
const ProductivityReport = lazy(() =>
  import("./Adminside/Components/ProductivityReport")
);
const DailyReport = lazy(() => import("./Adminside/Components/DailyReport"));
const PerformanceHeatmap = lazy(() =>
  import("./Adminside/Components/Performanceheatmap")
);
const RedFlagsReport = lazy(() =>
  import("./Adminside/Components/RedFlagReports")
);
const ProjectSuccessReports = lazy(() =>
  import("./Adminside/Components/ProjectSuccessReports")
);
const SLAComplianceDashboard = lazy(() =>
  import("./Adminside/Components/SLApage")
);
const Reports = lazy(() => import("./Adminside/Components/Reports"));
const Manager = lazy(() => import("./Adminside/Components/Manager"));
const Activity = lazy(() => import("./Adminside/Components/Activity"));

// Employee Side routes
const EmployeeDashboard = lazy(() =>
  import("./Employee Side/Components/EmployeeDashboard")
);
const EmployeeTaskpage = lazy(() =>
  import("./Employee Side/Components/EmployeeTaskpage")
);
const DailyReports = lazy(() =>
  import("./Employee Side/Components/EmployeeReports")
);
const Calendarpage = lazy(() =>
  import("./Employee Side/Components/Calendarpage")
);
const EmployeeAnnouncementpage = lazy(() =>
  import("./Employee Side/Components/EmployeeAnnouncementpage")
);
const EmployeeSupport = lazy(() =>
  import("./Employee Side/Components/EmployeeSupport")
);
const EmployeesProjectpage = lazy(() =>
  import("./Employee Side/Components/EmployeesProjectpage")
);
const ProjectWorkspace = lazy(() =>
  import("./Employee Side/Components/ProjectWorkspace")
);
const EmployeeProfile = lazy(() =>
  import("./Employee Side/Components/EmployeeProfile")
);

// HR & Manager routes
const HRDashboard = lazy(() => import("./hrside/Components/HRDashboard"));
const ManagerDashboard = lazy(() =>
  import("./Managerside/pages/ManagerDashboard")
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
  "/manager/dashboard",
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

              {/* hr */}
              <Route path="/hrlogin" element={<HRLogin />} />
              <Route path="/hr/dashboard" element={<HRDashboard />} />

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
