import { AdminEngagementStats, JobRun } from "../types";
import { apiClient } from "./apiClient";

export const getAdminStats = async (): Promise<AdminEngagementStats> => {
  return apiClient<AdminEngagementStats>("/api/admin/stats");
};

export const getAdminJobRuns = async (opts?: {
  job?: string;
  limit?: number;
}): Promise<JobRun[]> => {
  const params = new URLSearchParams();
  if (opts?.job) params.set("job", opts.job);
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const body = await apiClient<{ data?: JobRun[] }>(
    `/api/admin/job-runs${qs ? `?${qs}` : ""}`
  );
  return body.data ?? [];
};
