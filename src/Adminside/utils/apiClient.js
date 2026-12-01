import axios from "axios";
import { toast } from "react-toastify";
import { API_URL } from "../../config";

export const getApiBaseUrl = () => {
  const raw = (API_URL || process.env.REACT_APP_API_URL || "/api/v1/").trim();
  return raw.endsWith("/") ? raw : `${raw}/`;
};

export const getBackendOrigin = () => {
  const base = getApiBaseUrl();
  return base.replace(/\/api\/v1\/?$/i, "").replace(/\/+$/, "");
};

export const buildFileUrl = (fileUrl) => {
  if (!fileUrl) return "";
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const origin = getBackendOrigin();
  const normalized = fileUrl.startsWith("/") ? fileUrl : `/${fileUrl}`;
  return origin ? `${origin}${normalized}` : normalized;
};

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  timeout: 25000,
});

export const getErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    (Array.isArray(error?.response?.data?.errors) && error.response.data.errors[0]) ||
    (error?.code === "ECONNABORTED" ? "Request timed out. Please retry." : null) ||
    (error?.message === "Network Error" ? "Cannot reach server. Check your connection." : null) ||
    error?.message ||
    fallback
  );
};

export const extractResponsePayload = (response, key = "message") => {
  const body = response?.data;
  if (body && typeof body === "object" && key in body && body[key] !== undefined) {
    return body[key];
  }
  if (body && typeof body === "object") {
    return body.data ?? body.message ?? body;
  }
  return body;
};

export const notifySuccess = (message, toastId) =>
  toast.success(message, {
    theme: "dark",
    ...(toastId ? { toastId } : {}),
  });

export const notifyError = (errorOrMessage, fallback, toastId) => {
  const msg = getErrorMessage(errorOrMessage, fallback);
  return toast.error(msg, {
    theme: "dark",
    ...(toastId ? { toastId } : {}),
  });
};

export const notifyInfo = (message, toastId) =>
  toast.info(message, {
    theme: "dark",
    ...(toastId ? { toastId } : {}),
  });

export const notifyWarn = (message, toastId) =>
  toast.warn(message, {
    theme: "dark",
    ...(toastId ? { toastId } : {}),
  });

export const getUserEmail = (user) =>
  user?.Emails?.email || user?.email || "—";

export const getUserRoleLabel = (user) =>
  user?.designation?.name || user?.role || "Employee";

export const getUserAvatar = (user) =>
  user?.profilepicture || user?.avatar || "";

export const getInitials = (name = "?") => {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const formatHours = (hours) => {
  const n = Number(hours);
  if (!Number.isFinite(n) || n <= 0) return "0h";
  if (n < 1) return `${Math.round(n * 60)}m`;
  return `${n.toFixed(1).replace(/\.0$/, "")}h`;
};

export const safePercent = (numerator, denominator) => {
  if (!denominator || denominator <= 0) return 0;
  const pct = Math.round((numerator / denominator) * 100);
  return Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
};

export const formatDateShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatDateTimeShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};
