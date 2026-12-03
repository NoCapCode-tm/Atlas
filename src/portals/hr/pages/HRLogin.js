import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import styles from "../styles/HRLogin.module.css";
import { useAdminData } from "../../../context/AdminDataContext";
import { apiClient, notifyError, notifySuccess } from "../../../utils/apiClient";

const HRLogin = () => {
  const [userid, setUserid] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const navigate = useNavigate();
  const { clearAll, fetchResource } = useAdminData();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!userid.trim() || !password) {
      notifyError("Please enter your HR ID / Email and password");
      return;
    }

    try {
      setLoading(true);
      clearAll();
      await apiClient.post("hr/login", {
        userid: userid.trim(),
        password,
      });
      await fetchResource("user", { force: true, silent: true }).catch(() => {});
      notifySuccess("Welcome to Atlas HR Hub");
      navigate("/hr/dashboard");
    } catch (error) {
      notifyError(error, "Invalid credentials or account lacks Human Resource access");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginWrapper}>
      <button
        type="button"
        className={styles.backBtn}
        onClick={() => navigate("/")}
      >
        <ArrowLeft size={16} /> Portal Select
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
              <span className={styles.rolePill}>Human Resource Hub</span>
              <h2>HR Access</h2>
              <p>Sign in with your HR ID or work email to manage people operations</p>
            </div>

            <form onSubmit={handleLogin} className={styles.loginForm}>
              <div className={styles.formGroup}>
                <label htmlFor="hr-userid">HR ID or Email</label>
                <div className={styles.inputWrapper}>
                  <User size={18} className={styles.inputIcon} />
                  <input
                    id="hr-userid"
                    type="text"
                    placeholder="e.g. EMP105 or hr@company.com"
                    value={userid}
                    onChange={(e) => setUserid(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="hr-password">Password</label>
                <div className={styles.inputWrapper}>
                  <Lock size={18} className={styles.inputIcon} />
                  <input
                    id="hr-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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

              <button
                type="submit"
                className={styles.signInBtn}
                disabled={loading}
              >
                {loading ? "Signing In..." : "Sign In to HR Hub"}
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

      <div className={styles.footerCopyright}>
        Powered by NoCapCode Infrastructure
      </div>

      {forgotOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setForgotOpen(false)}
        >
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <ShieldAlert size={18} />
                <h3>Password Recovery</h3>
              </div>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setForgotOpen(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <p className={styles.modalText}>
              HR credential resets are issued by your Workspace Administrator via{" "}
              <strong>Admin → People → Employees</strong>.
            </p>
            <p className={styles.modalSubtext}>
              Once logged in, you can rotate your password anytime under{" "}
              <strong>Profile &amp; Settings</strong>.
            </p>
            <button
              type="button"
              className={styles.modalDoneBtn}
              onClick={() => setForgotOpen(false)}
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default HRLogin;
