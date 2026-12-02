import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, Home, ShieldCheck, User } from "lucide-react";
import PageMeta from "./PageMeta";
import styles from "../CSS/NotFoundPage.module.css";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <main className={styles.page}>
      <PageMeta
        title="404 Page Not Found"
        description="The requested Aτλας route does not exist or has moved."
        path={location.pathname}
        noIndex
      />

      <div className={styles.glowOne} aria-hidden="true" />
      <div className={styles.glowTwo} aria-hidden="true" />

      <section className={styles.card}>
        <div className={styles.badgeRow}>
          <span className={styles.badge}>
            <Compass size={14} /> 404 • ROUTE NOT FOUND
          </span>
        </div>

        <h1 className={styles.code}>404</h1>
        <h2 className={styles.title}>You have navigated outside Aτλας</h2>
        <p className={styles.subtitle}>
          No active workspace view matches{" "}
          <code className={styles.pathChip}>{location.pathname}</code>. Check
          the URL or return to your portal entry below.
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={15} /> Go Back
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => navigate("/")}
          >
            <Home size={15} /> Portal Home
          </button>
        </div>

        <div className={styles.quickLinks}>
          <button
            type="button"
            className={styles.portalPill}
            onClick={() => navigate("/employeelogin")}
          >
            <User size={14} /> Employee Portal
          </button>
          <button
            type="button"
            className={styles.portalPill}
            onClick={() => navigate("/login")}
          >
            <ShieldCheck size={14} /> Admin Portal
          </button>
        </div>
      </section>
    </main>
  );
}
