import { apiClient } from "../utils/apiClient";

export const generateReportAPI = (payload) =>
  apiClient.post("admin/export", payload);

export const fetchReportsAPI = () =>
  apiClient.get("admin/exports");
