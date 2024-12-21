"use client";
import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { patientsApi, notesApi, aiApi, encountersApi } from "@/lib/api";
import type { Patient, ClinicalNote, Encounter, ChatMessage, AIReport } from "@/types";

const NOTE_COLORS: Record<string, string> = {
  soap: "bg-blue-100 text-blue-700", progress: "bg-green-100 text-green-700",
  lab_result: "bg-purple-100 text-purple-700", radiology: "bg-yellow-100 text-yellow-700",
  discharge: "bg-slate-100 text-slate-700", referral: "bg-orange-100 text-orange-700",
  procedure: "bg-pink-100 text-pink-700", other: "bg-gray-100 text-gray-700",
};
const RISK_COLORS: Record<string, string> = {
  low: "text-green-600 bg-green-50", medium: "text-yellow-600 bg-yellow-50",
  high: "text-orange-600 bg-orange-50", critical: "text-red-600 bg-red-50",
};

export default function PatientDetailPage() {
  const { id } = useParams();
  const patientId = Number(id);
  const router = useRouter();
  const { user, loading } = useAuth();
  const chatBottom = useRef<HTMLDivElement>(null);

  const [patient, setPatient] = useState<Patient | null>(null);
  const [notes, setNotes] = useState<ClinicalNote[]>([]);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [reports, setReports] = useState<AIReport[]>([]);
  const [activeTab, setActiveTab] = useState<"timeline"|"notes"|"reports"|"upload">("timeline");

  // AI Chat
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "Hello! I'm the MedInsight AI assistant. Ask me anything about this patient's records." }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [thinking, setThinking] = useState(false);

  // Summary
  const [summary, setSummary] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Note form
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: "", content: "", note_type: "progress" });
  const [addingNote, setAddingNote] = useState(false);

  // Risk
  const [riskLoading, setRiskLoading] = useState(false);

  // Upload report
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState({ title: "", doc_type: "lab_result" });
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadInsights, setUploadInsights] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => { if (!loading && !user) router.push("/login"); }, [user, loading, router]);

  useEffect(() => {
    if (!user || !patientId) return;
    patientsApi.getById(patientId).then(setPatient).catch(console.error);
    notesApi.getByPatient(patientId).then(setNotes).catch(console.error);
    encountersApi.getByPatient(patientId).then(setEncounters).catch(console.error);
    aiApi.getReports(patientId).then(setReports).catch(console.error);
  }, [user, patientId]);

  useEffect(() => { chatBottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, thinking]);

  const generateSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await aiApi.getSummary(patientId);
      setSummary(res.summary);
      setPatient(p => p ? { ...p, ai_summary: res.summary } : p);
    } catch { setSummary("Failed to generate summary."); }
    finally { setSummaryLoading(false); }
  };

  const assessRisk = async () => {
    setRiskLoading(true);
    try {
      const res = await aiApi.assessRisk(patientId);
      setPatient(p => p ? { ...p, risk_level: res.risk_level as Patient["risk_level"], risk_score: res.risk_score } : p);
    } catch { alert("Risk assessment failed"); }
    finally { setRiskLoading(false); }
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const q = chatInput;
    setChatInput("");
    setMessages(m => [...m, { role: "user", content: q }]);
    setThinking(true);
    try {
      const res = await aiApi.chat(patientId, q);
      setMessages(m => [...m, { role: "assistant", content: res.response }]);
    } catch {
      setMessages(m => [...m, { role: "assistant", content: "Error processing request. Please try again." }]);
    } finally { setThinking(false); }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploadLoading(true);
    setUploadInsights("");
    setUploadError("");
    try {
      const res = await aiApi.uploadReport(patientId, uploadFile, uploadForm.title, uploadForm.doc_type);
      setUploadInsights(res.insights);
      setPatient(p => p ? { ...p, ai_summary: res.summary } : p);
      aiApi.getReports(patientId).then(setReports).catch(console.error);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed. Please try again.";
      setUploadError(msg);
    }
    finally { setUploadLoading(false); }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingNote(true);
    try {
      const n = await notesApi.create({ patient_id: patientId, ...noteForm });
      setNotes(prev => [n, ...prev]);
      setShowNoteForm(false);
      setNoteForm({ title: "", content: "", note_type: "progress" });
    } catch { alert("Failed to add note"); }
    finally { setAddingNote(false); }
  };

  if (loading || !patient) return <div className="flex items-center justify-center min-h-screen text-slate-500">Loading…</div>;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 flex overflow-hidden">
        {/* Patient Panel */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-slate-200">
          {/* Header */}
          <div className="bg-white border-b border-slate-200 px-8 py-5 flex items-center gap-5 shadow-sm shrink-0">
            <Link href="/patients" className="text-slate-400 hover:text-slate-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            </Link>
            <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-lg">
              {patient.first_name[0]}{patient.last_name[0]}
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-slate-800">{patient.first_name} {patient.last_name}</h1>
              <p className="text-sm text-slate-500">P-{patient.id} · DOB {patient.date_of_birth} · {patient.gender}</p>
            </div>
            <div className="flex gap-2">
              {patient.risk_level && (
                <span className={`text-xs font-semibold px-3 py-1.5 rounded-full capitalize ${RISK_COLORS[patient.risk_level]}`}>
                  {patient.risk_level} risk {patient.risk_score != null && `(${(patient.risk_score * 100).toFixed(0)}%)`}
                </span>
              )}
              <button onClick={assessRisk} disabled={riskLoading} className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium disabled:opacity-50">
                {riskLoading ? "Assessing…" : "Assess Risk"}
              </button>
              <button onClick={() => setShowNoteForm(true)} className="text-xs px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">
                + Add Note
              </button>
            </div>
          </div>

          {/* Patient info + AI summary */}
          <div className="p-6 shrink-0 space-y-4">
            {/* Info grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                ["Blood Type", patient.blood_type ?? "—"],
                ["Phone", patient.phone_number ?? "—"],
                ["Allergies", patient.allergies ?? "None documented"],
                ["Physician", patient.primary_physician ?? "—"],
              ].map(([label, value]) => (
                <div key={label} className="bg-white rounded-lg border border-slate-100 px-4 py-3">
                  <p className="text-slate-400 font-medium mb-1">{label}</p>
                  <p className="text-slate-700 font-semibold truncate">{value}</p>
                </div>
              ))}
            </div>

            {/* Chronic conditions */}
            {patient.chronic_conditions && (
              <div className="bg-orange-50 border border-orange-100 rounded-lg px-4 py-3 text-sm">
                <span className="text-orange-700 font-semibold">Chronic Conditions: </span>
                <span className="text-orange-600">{patient.chronic_conditions}</span>
              </div>
            )}

            {/* AI Summary */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  <h2 className="font-semibold text-indigo-900 text-sm">AI Clinical Summary</h2>
                </div>
                <button onClick={generateSummary} disabled={summaryLoading} className="text-xs text-indigo-600 hover:text-indigo-800 font-medium disabled:opacity-50">
                  {summaryLoading ? "Generating…" : summary ? "Regenerate" : "Generate"}
                </button>
              </div>
              {summary || patient.ai_summary ? (
                <p className="text-slate-700 text-sm leading-relaxed">{summary || patient.ai_summary}</p>
              ) : (
                <p className="text-indigo-400 text-sm italic">Click "Generate" to create an AI clinical summary from indexed records.</p>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="px-6 border-b border-slate-200 bg-white flex gap-1 shrink-0">
            {(["timeline", "notes", "reports", "upload"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-3 text-sm font-medium capitalize border-b-2 transition-colors ${activeTab === tab ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
                {tab === "upload" ? "Upload Report" : tab} {tab === "notes" && `(${notes.length})`} {tab === "reports" && `(${reports.length})`}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-auto p-6">
            {activeTab === "timeline" && (
              <div className="space-y-4">
                {encounters.length === 0 ? (
                  <p className="text-slate-400 text-sm">No encounters recorded.</p>
                ) : encounters.map(enc => (
                  <div key={enc.id} className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold text-slate-800 text-sm capitalize">{enc.encounter_type.replace("_", " ")} — {enc.chief_complaint ?? "No chief complaint"}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{new Date(enc.start_time).toLocaleDateString("en-US", { dateStyle: "medium" })}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${enc.status === "completed" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>{enc.status.replace("_", " ")}</span>
                    </div>
                    {enc.clinical_notes && <p className="text-sm text-slate-600 mt-2 leading-relaxed">{enc.clinical_notes}</p>}
                    {enc.diagnosis_codes && <p className="text-xs text-slate-400 mt-2">ICD-10: {enc.diagnosis_codes}</p>}
                  </div>
                ))}
              </div>
            )}

            {activeTab === "notes" && (
              <div className="space-y-4">
                {notes.length === 0 ? (
                  <p className="text-slate-400 text-sm">No clinical notes yet.</p>
                ) : notes.map(n => (
                  <div key={n.id} className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-slate-800 text-sm">{n.title}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{n.created_at ? new Date(n.created_at).toLocaleDateString() : "—"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${NOTE_COLORS[n.note_type] ?? "bg-gray-100 text-gray-700"}`}>{n.note_type.replace("_", " ")}</span>
                        {n.is_indexed && <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">Indexed</span>}
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{n.content}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "reports" && (
              <div className="space-y-4">
                {reports.length === 0 ? (
                  <p className="text-slate-400 text-sm">No AI reports generated yet.</p>
                ) : reports.map(r => (
                  <div key={r.id} className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-slate-800 text-sm">{r.title}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"} · {r.model_used}</p>
                      </div>
                      {r.confidence_score != null && (
                        <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full font-medium">{(r.confidence_score * 100).toFixed(0)}% confidence</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{r.content}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "upload" && (
              <div className="max-w-xl space-y-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-800 mb-1">Upload Medical Report</h2>
                  <p className="text-xs text-slate-500">Upload a PDF, DOCX, or TXT report. The AI will index it and generate an updated patient progress summary.</p>
                </div>

                <form onSubmit={handleUpload} className="space-y-4">
                  {/* Drop zone */}
                  <div
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={e => {
                      e.preventDefault();
                      setDragOver(false);
                      const f = e.dataTransfer.files[0];
                      if (f) { setUploadFile(f); setUploadInsights(""); setUploadError(""); setUploadForm(prev => ({ ...prev, title: prev.title || f.name.replace(/\.[^.]+$/, "") })); }
                    }}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${dragOver ? "border-indigo-400 bg-indigo-50" : "border-slate-200 bg-slate-50 hover:border-indigo-300"}`}
                    onClick={() => document.getElementById("report-file-input")?.click()}
                  >
                    <input
                      id="report-file-input"
                      type="file"
                      accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) { setUploadFile(f); setUploadInsights(""); setUploadError(""); setUploadForm(prev => ({ ...prev, title: prev.title || f.name.replace(/\.[^.]+$/, "") })); }
                      }}
                    />
                    {uploadFile ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-indigo-700">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        <span className="font-medium">{uploadFile.name}</span>
                        <span className="text-slate-400 text-xs">({(uploadFile.size / 1024).toFixed(0)} KB)</span>
                      </div>
                    ) : (
                      <>
                        <svg className="w-8 h-8 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                        <p className="text-sm text-slate-500">Drop your report here or <span className="text-indigo-600 font-medium">browse</span></p>
                        <p className="text-xs text-slate-400 mt-1">PDF, DOCX, TXT supported</p>
                      </>
                    )}
                  </div>

                  {/* Title */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Report Title *</label>
                    <input
                      required
                      value={uploadForm.title}
                      onChange={e => setUploadForm(f => ({ ...f, title: e.target.value }))}
                      placeholder="e.g. Blood Panel Q1 2026"
                      className="input-field"
                    />
                  </div>

                  {/* Doc type */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Report Type</label>
                    <select
                      value={uploadForm.doc_type}
                      onChange={e => setUploadForm(f => ({ ...f, doc_type: e.target.value }))}
                      className="input-field"
                    >
                      {["lab_result","radiology","discharge","referral","procedure","progress","soap","other"].map(t => (
                        <option key={t} value={t}>{t.replace("_", " ")}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={uploadLoading || !uploadFile}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {uploadLoading ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" /></svg>
                        Analyzing report…
                      </>
                    ) : "Upload & Summarize"}
                  </button>
                </form>

                {/* Error message */}
                {uploadError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
                    <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                    <div>
                      <p className="text-sm font-semibold text-red-700">Upload Failed</p>
                      <p className="text-sm text-red-600 mt-0.5">{uploadError}</p>
                    </div>
                  </div>
                )}

                {/* Document insights result */}
                {uploadInsights && (
                  <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <h3 className="font-semibold text-emerald-900 text-sm">Clinical Insights from Report</h3>
                    </div>
                    <pre className="text-slate-700 text-xs leading-relaxed whitespace-pre-wrap font-sans">{uploadInsights}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* AI Chat Panel */}
        <div className="w-96 bg-white flex flex-col border-l border-slate-200 shrink-0">
          <div className="h-14 px-5 border-b border-slate-200 flex items-center gap-2 shrink-0">
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <h2 className="font-semibold text-slate-800 text-sm">AI Clinical Assistant</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${msg.role === "assistant" ? "bg-indigo-100 text-indigo-600" : "bg-slate-700 text-white"}`}>
                  {msg.role === "assistant" ? "AI" : user?.first_name?.[0] ?? "U"}
                </div>
                <div className={`px-3 py-2.5 rounded-2xl max-w-[85%] text-xs leading-relaxed ${msg.role === "assistant" ? "bg-slate-50 border border-slate-100 text-slate-700 rounded-tl-none" : "bg-indigo-600 text-white rounded-tr-none"}`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold">AI</div>
                <div className="px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-1 rounded-tl-none">
                  {[0, 0.15, 0.3].map((d, i) => (
                    <span key={i} className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: `${d}s` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={chatBottom} />
          </div>

          <div className="p-4 border-t border-slate-200 shrink-0">
            <form onSubmit={sendChat} className="relative">
              <input
                value={chatInput} onChange={e => setChatInput(e.target.value)}
                placeholder={`Ask about ${patient.first_name}…`}
                disabled={thinking}
                className="w-full bg-slate-50 border border-slate-200 rounded-full pl-4 pr-12 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-50"
              />
              <button type="submit" disabled={thinking || !chatInput.trim()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center disabled:opacity-50 transition-colors">
                <svg className="w-3.5 h-3.5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </form>
            <p className="text-[10px] text-slate-400 text-center mt-2">AI may make mistakes. Always verify critical information.</p>
          </div>
        </div>
      </main>

      {/* Add Note Modal */}
      {showNoteForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-semibold text-slate-800">New Clinical Note</h2>
              <button onClick={() => setShowNoteForm(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={addNote} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Note Type</label>
                <select value={noteForm.note_type} onChange={e => setNoteForm(f => ({...f, note_type: e.target.value}))} className="input-field">
                  {["soap","progress","lab_result","radiology","discharge","referral","procedure","other"].map(t => (
                    <option key={t} value={t}>{t.replace("_", " ")}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
                <input value={noteForm.title} onChange={e => setNoteForm(f => ({...f, title: e.target.value}))} required className="input-field" placeholder="Note title…" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Content *</label>
                <textarea value={noteForm.content} onChange={e => setNoteForm(f => ({...f, content: e.target.value}))} required rows={6} className="input-field resize-none" placeholder="Clinical note content…" />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowNoteForm(false)} className="flex-1 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={addingNote} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-60">
                  {addingNote ? "Saving…" : "Save Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
