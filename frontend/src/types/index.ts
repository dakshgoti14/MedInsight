// ── Domain types matching the backend Pydantic schemas ───────────────────────

export type Role = "admin" | "doctor" | "analyst";
export type Gender = "male" | "female" | "other";
export type RiskLevel = "low" | "medium" | "high" | "critical";
export type AlertSeverity = "info" | "warning" | "critical";
export type EncounterStatus = "planned" | "in_progress" | "completed" | "cancelled";
export type NoteType = "soap" | "progress" | "discharge" | "radiology" | "lab_result" | "referral" | "procedure" | "other";

export interface User {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: Role;
  is_active: boolean;
  created_at?: string;
}

export interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: Gender;
  phone_number?: string;
  address?: string;
  email?: string;
  blood_type?: string;
  allergies?: string;
  chronic_conditions?: string;
  primary_physician?: string;
  ai_summary?: string;
  risk_level?: RiskLevel;
  risk_score?: number;
  created_at?: string;
}

export interface Encounter {
  id: number;
  patient_id: number;
  doctor_id?: number;
  encounter_type: string;
  status: EncounterStatus;
  start_time: string;
  end_time?: string;
  chief_complaint?: string;
  clinical_notes?: string;
  diagnosis_codes?: string;
  treatment_plan?: string;
  discharge_summary?: string;
  created_at?: string;
}

export interface ClinicalNote {
  id: number;
  patient_id: number;
  encounter_id?: number;
  author_id?: number;
  note_type: NoteType;
  title: string;
  content: string;
  is_indexed: boolean;
  created_at?: string;
}

export interface Alert {
  id: number;
  patient_id?: number;
  alert_type: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  is_acknowledged: boolean;
  created_at?: string;
}

export interface AIReport {
  id: number;
  patient_id: number;
  report_type: string;
  title: string;
  content: string;
  confidence_score?: number;
  model_used?: string;
  is_reviewed: boolean;
  created_at?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}
