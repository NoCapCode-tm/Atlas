import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { ChartCardSkeleton, KpiRowSkeleton } from "../ui/AdminSkeleton";

export function RouteSkeletonFallback({ fullScreen = false }) {
  return (
    <div
      style={{
        minHeight: fullScreen ? "100vh" : "calc(100vh - 70px)",
        width: "100%",
        background: "#070b14",
        padding: "clamp(16px, 2.5vw, 36px) clamp(14px, 3vw, 48px)",
        boxSizing: "border-box",
      }}
      aria-busy="true"
      aria-label="Loading workspace view"
    >
      <div style={{ maxWidth: 1920, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <KpiRowSkeleton count={4} />
        <ChartCardSkeleton height={260} />
      </div>
    </div>
  );
}

export default class RouteBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    const msg = String(error?.message || error || "").toLowerCase();
    const isChunkError =
      msg.includes("loading chunk") ||
      msg.includes("dynamically imported module") ||
      error?.name === "ChunkLoadError";
    return { hasError: true, isChunkError };
  }

  handleReset = () => {
    this.setState({ hasError: false, isChunkError: false });
  };

  handleHardRefresh = () => {
    if (typeof window !== "undefined") {
      window.location.assign(window.location.href);
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: "calc(100vh - 70px)",
          width: "100%",
          background: "#070b14",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          boxSizing: "border-box",
          color: "#f8fafc",
        }}
      >
        <div
          style={{
            maxWidth: 460,
            width: "100%",
            background: "rgba(16, 18, 25, 0.94)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            borderRadius: 18,
            padding: 28,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              margin: "0 auto 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(245, 158, 11, 0.16)",
              color: "#fbbf24",
            }}
          >
            <AlertTriangle size={22} />
          </div>
          <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>
            {this.state.isChunkError ? "New App Update Available" : "Something Went Wrong"}
          </h2>
          <p style={{ margin: "0 0 20px", fontSize: 13.5, color: "#94a3b8", lineHeight: 1.6 }}>
            {this.state.isChunkError
              ? "A newer version of Aτλας was deployed while this tab was open. Reload once to fetch the latest view."
              : "This view ran into an unexpected rendering issue."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={this.handleReset}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: "1px solid rgba(148, 163, 184, 0.25)",
                background: "rgba(255,255,255,0.05)",
                color: "#f8fafc",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleHardRefresh}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 18px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, #0050b8, #2563eb)",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <RefreshCw size={14} /> Refresh View
            </button>
          </div>
        </div>
      </div>
    );
  }
}
