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
import styles from "../styles/ManagerLogin.module.css";
import { useAdminData } from "../../../context/AdminDataContext";
import { apiClient, notifyError, notifySuccess } from "../../../utils/apiClient";

const ManagerLogin = () => {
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
      notifyError("Please enter your Manager ID / Email and password");
      return;
    }

    try {
      setLoading(true);
      clearAll();
      await apiClient.post("manager/login", {
        userid: userid.trim(),
        password,
      });
      await fetchResource("user", { force: true, silent: true }).catch(() => {});
      notifySuccess("Welcome back to Atlas Manager Console");
      navigate("/manager/dashboard");
    } catch (error) {
      notifyError(error, "Invalid credentials or account lacks Manager access");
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
              <span className={styles.rolePill}>Management Console</span>
              <h2>Manager Access</h2>
              <p>Sign in with your Manager ID or work email to lead your teams</p>
            </div>

            <form onSubmit={handleLogin} className={styles.loginForm}>
              <div className={styles.formGroup}>
                <label htmlFor="mgr-userid">Manager ID or Email</label>
                <div className={styles.inputWrapper}>
                  <User size={18} className={styles.inputIcon} />
                  <input
                    id="mgr-userid"
                    type="text"
                    placeholder="e.g. EMP102 or manager@company.com"
                    value={userid}
                    onChange={(e) => setUserid(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="mgr-password">Password</label>
                <div className={styles.inputWrapper}>
                  <Lock size={18} className={styles.inputIcon} />
                  <input
                    id="mgr-password"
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
                {loading ? "Signing In..." : "Sign In to Console"}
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
              Password resets for Manager accounts are issued directly by your
              Workspace Administrator via <strong>Admin → People → Managers</strong>.
            </p>
            <p className={styles.modalSubtext}>
              Once logged in, you can rotate your password anytime under{" "}
              <strong>Profile &amp; Preferences → Security</strong>.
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

export default ManagerLogin;
