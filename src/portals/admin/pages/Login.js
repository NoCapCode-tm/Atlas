import { useState } from "react";
import styles from "../styles/Login.module.css";
import { useNavigate } from "react-router-dom";
import { User, Lock, ArrowRight, Eye, EyeOff, ArrowLeft, X, ShieldAlert } from "lucide-react";
import { useAdminData } from "../../../context/AdminDataContext";
import {
  apiClient,
  extractResponsePayload,
  notifyError,
  notifySuccess,
} from "../../../utils/apiClient";

const Login = () => {
  const [userid, setUserid] = useState("");
  const [pass, setPass] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const navigate = useNavigate();
  const { setResourceData, invalidate } = useAdminData();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!userid.trim() || !pass) {
      notifyError("Please enter both User ID and Password");
      return;
    }

    try {
      setLoading(true);
      const response = await apiClient.post("admin/adminlogin", {
        userid: userid.trim(),
        password: pass,
      });
      const loggedInUser = extractResponsePayload(response, "message");
      if (loggedInUser && typeof loggedInUser === "object") {
        setResourceData("user", loggedInUser);
      }
      invalidate([
        "employees",
        "projects",
        "tasks",
        "attendance",
        "reports",
        "metrics",
        "redflags",
        "roles",
        "tickets",
        "announcements",
        "sla",
        "scores",
      ]);
      notifySuccess(`Welcome back${loggedInUser?.name ? `, ${loggedInUser.name.split(" ")[0]}` : ""}`);
      navigate("/dashboard");
    } catch (error) {
      notifyError(error, "Invalid administrator credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginWrapper}>
      <button
        type="button"
        className={styles.backToPortal}
        onClick={() => navigate("/")}
      >
        <ArrowLeft size={16} /> Portals
      </button>

      <div className={styles.loginContainer}>
        <div className={styles.loginRight}>
          <div className={styles.loginFormContainer}>
            <div className={styles.logo}>
              <img
                src={require("../../../assets/images/atlas-logo.png")}
                alt="Atlas Workspace Logo"
              />
              <span>Aτλας</span>
            </div>

            <div className={styles.formHeader}>
              <h2>Admin Access</h2>
              <p>Please enter your credentials to sign in</p>
            </div>

            <form onSubmit={handleLogin} className={styles.loginForm}>
              <div className={styles.formGroup}>
                <div className={styles.inputWrapper}>
                  <User size={18} className={styles.inputIcon} />
                  <input
                    type="text"
                    placeholder="Admin Username / Employee ID"
                    value={userid}
                    onChange={(e) => setUserid(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <div className={styles.inputWrapper}>
                  <Lock size={18} className={styles.inputIcon} />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className={styles.signInBtn} disabled={loading}>
                {loading ? "Signing In..." : "Login"}
                <ArrowRight size={18} />
              </button>

              <div className={styles.formOptions}>
                <button
                  type="button"
                  className={styles.forgotPassword}
                  onClick={() => setForgotOpen(true)}
                >
                  Forgot Password?
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div className={styles.footerCopyright}>Powered by NoCapCode</div>

      {forgotOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setForgotOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div className={styles.modalIcon}>
                <ShieldAlert size={20} />
              </div>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setForgotOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <h3>Reset Administrator Credentials</h3>
            <p>
              Administrator passwords require verification by infrastructure support for security
              compliance. Reach out to your system owner or HR operations at{" "}
              <strong>hr@nocapcode.cloud</strong> to issue a credential reset.
            </p>
            <button
              type="button"
              className={styles.signInBtn}
              onClick={() => setForgotOpen(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
