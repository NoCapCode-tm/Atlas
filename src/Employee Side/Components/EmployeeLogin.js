import React, { useState } from "react";
import styles from "../CSS/EmployeeLogin.module.css";
import { useNavigate } from "react-router-dom";
import { User, Lock, ArrowRight, Eye, EyeOff, ArrowLeft, ShieldAlert, X } from "lucide-react";
import { useAdminData } from "../../Adminside/context/AdminDataContext";
import { apiClient, notifyError, notifySuccess } from "../../Adminside/utils/apiClient";

const EmployeeLogin = () => {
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
      notifyError("Please enter your Employee ID / Email and password");
      return;
    }

    try {
      setLoading(true);
      clearAll();
      await apiClient.post("employee/login", {
        userid: userid.trim(),
        password,
      });
      await fetchResource("user", { force: true, silent: true }).catch(() => {});
      notifySuccess("Welcome back to Atlas Workspace");
      navigate("/employee/dashboard");
    } catch (error) {
      notifyError(error, "Invalid credentials or account not activated");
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
                src={require("../../Adminside/Components/atlas.png")}
                alt="Atlas Workspace Logo"
              />
              <span>Aτλας</span>
            </div>

            <div className={styles.formHeader}>
              <span className={styles.rolePill}>Employee &amp; Intern Portal</span>
              <h2>Employee Access</h2>
              <p>Sign in with your Employee ID or registered work email</p>
            </div>

            <form onSubmit={handleLogin} className={styles.loginForm}>
              <div className={styles.formGroup}>
                <label className={styles.inputLabel}>Employee ID or Email</label>
                <div className={styles.inputWrapper}>
                  <User size={18} className={styles.inputIcon} />
                  <input
                    type="text"
                    placeholder="e.g. NCC-104 or name@company.com"
                    value={userid}
                    onChange={(e) => setUserid(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.inputLabel}>Password</label>
                <div className={styles.inputWrapper}>
                  <Lock size={18} className={styles.inputIcon} />
                  <input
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

              <button type="submit" className={styles.signInBtn} disabled={loading}>
                <span>{loading ? "Signing In..." : "Sign In to Workspace"}</span>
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
          role="dialog"
          aria-modal="true"
        >
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div className={styles.modalIcon}>
                <ShieldAlert size={18} />
              </div>
              <div>
                <h3>Password Recovery</h3>
                <p>Account security notice</p>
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
            <p className={styles.modalBody}>
              Employee credentials are managed by your Workspace Administrator or HR
              Department. Please contact your Admin or open a Support ticket after signing
              in with a temporary password reset issued by HR.
            </p>
            <button
              type="button"
              className={styles.modalConfirmBtn}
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

export default EmployeeLogin;
