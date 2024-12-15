/**
 * API client — wraps fetch with auth token injection and error handling.
 * All methods throw on non-2xx responses.
 */
import type { AuthTokens, Patient, Encounter, ClinicalNote, Alert, AIReport, User } from "@/types";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8003/api/v1";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  // Skip Content-Type for FormData — browser sets it with the boundary automatically
  const headers = new Headers(options.body instanceof FormData ? {} : { "Content-Type": "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API}${endpoint}`, { ...options, headers });

  if (res.status === 401) {
    // Clear stale token and redirect to login
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(err.detail ?? "Request failed");
  }

  return res.json();
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    request<AuthTokens>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>("/auth/me"),
  refresh: (refresh_token: string) =>
    request<AuthTokens>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
    }),
};

// ── Patients ──────────────────────────────────────────────────────────────────
export const patientsApi = {
  getAll: (skip = 0, limit = 50) =>
    request<Patient[]>(`/patients/?skip=${skip}&limit=${limit}`),
  getById: (id: number) => request<Patient>(`/patients/${id}`),
  create: (data: Partial<Patient>) =>
    request<Patient>("/patients/", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Patient>) =>
    request<Patient>(`/patients/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/patients/${id}`, { method: "DELETE" }),
};

// ── Encounters ────────────────────────────────────────────────────────────────
export const encountersApi = {
  getByPatient: (patientId: number) =>
    request<Encounter[]>(`/encounters/patient/${patientId}`),
  create: (data: Partial<Encounter>) =>
    request<Encounter>("/encounters/", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Encounter>) =>
    request<Encounter>(`/encounters/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
};

// ── Clinical Notes ────────────────────────────────────────────────────────────
export const notesApi = {
  getByPatient: (patientId: number) =>
    request<ClinicalNote[]>(`/notes/patient/${patientId}`),
  create: (data: { patient_id: number; title: string; content: string; note_type?: string }) =>
    request<ClinicalNote>("/notes/", { method: "POST", body: JSON.stringify(data) }),
};

// ── AI ────────────────────────────────────────────────────────────────────────
export const aiApi = {
  getSummary: (patientId: number) =>
    request<{ summary: string; patient_id: number }>(`/ai/summary/${patientId}`, { method: "POST" }),
  chat: (patientId: number, query: string) =>
    request<{ response: string; sources: string[] }>("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ patient_id: patientId, message: query }),
    }),
  assessRisk: (patientId: number) =>
    request<{ risk_level: string; risk_score: number; factors: string[] }>(`/ai/risk/${patientId}`, { method: "POST" }),
  getAlerts: (acknowledged = false) => request<Alert[]>(`/ai/alerts?acknowledged=${acknowledged}`),
  acknowledgeAlert: (alertId: number) =>
    request<{ message: string }>(`/ai/alerts/${alertId}/acknowledge`, { method: "POST" }),
  getReports: (patientId: number) =>
    request<AIReport[]>(`/ai/reports/${patientId}`),
  ingest: (data: { patient_id: number; text: string; title: string; doc_type?: string }) =>
    request<{ status: string; chunk_count: number }>("/ai/ingest", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  uploadReport: (patientId: number, file: File, title: string, docType: string) => {
    const fd = new FormData();
    fd.append("patient_id", String(patientId));
    fd.append("title", title);
    fd.append("doc_type", docType);
    fd.append("file", file);
    return request<{ insights: string; summary: string; chunk_count: number; status: string; patient_id: number }>(
      "/ai/upload-report",
      { method: "POST", body: fd }
    );
  },
};

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminApi = {
  getUsers: () => request<User[]>("/admin/users"),
  getStats: () => request<{ total_patients: number; total_users: number; unacknowledged_alerts: number; ai_enabled: boolean }>("/admin/stats"),
  getAuditLogs: (skip = 0, limit = 50) =>
    request<{ id: number; user_id: number; action: string; resource_type: string; ip_address: string; created_at: string }[]>(
      `/admin/audit-logs?skip=${skip}&limit=${limit}`
    ),
};
