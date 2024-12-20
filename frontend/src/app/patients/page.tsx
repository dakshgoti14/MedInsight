"use client";
import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { patientsApi } from "@/lib/api";
import type { Patient } from "@/types";

// ── constants ─────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "all",           label: "All Patients",  icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
  { id: "Cardiology",    label: "Cardiology",    icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" },
  { id: "Neurology",     label: "Neurology",     icon: "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" },
  { id: "Endocrinology", label: "Endocrinology", icon: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" },
  { id: "Pulmonology",   label: "Pulmonology",   icon: "M12 6v6m0 0v6m0-6h6m-6 0H6" },
  { id: "Oncology",      label: "Oncology",      icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
] as const;

type CategoryId = typeof CATEGORIES[number]["id"];

const RISK_BADGE: Record<string, string> = {
  low:      "bg-emerald-100 text-emerald-700 border border-emerald-200",
  medium:   "bg-amber-100   text-amber-700   border border-amber-200",
  high:     "bg-orange-100  text-orange-700  border border-orange-200",
  critical: "bg-red-100     text-red-700     border border-red-200",
};

const RISK_DOT: Record<string, string> = {
  low: "bg-emerald-500", medium: "bg-amber-500", high: "bg-orange-500", critical: "bg-red-500",
};

const CATEGORY_COLORS: Record<string, string> = {
  Cardiology:    "bg-rose-50    text-rose-700    border-rose-200",
  Neurology:     "bg-violet-50  text-violet-700  border-violet-200",
  Endocrinology: "bg-sky-50     text-sky-700     border-sky-200",
  Pulmonology:   "bg-cyan-50    text-cyan-700    border-cyan-200",
  Oncology:      "bg-purple-50  text-purple-700  border-purple-200",
};

function getCategoryFromConditions(conditions?: string | null): string {
  if (!conditions) return "";
  const c = conditions.toLowerCase();
  if (c.includes("coronary") || c.includes("heart") || c.includes("atrial") || c.includes("cardiac") || c.includes("hypertension") || c.includes("angina") || c.includes("hfp")) return "Cardiology";
  if (c.includes("parkinson") || c.includes("dementia") || c.includes("epilepsy") || c.includes("seizure") || c.includes("migraine") || c.includes("cognitive")) return "Neurology";
  if (c.includes("diabetes") || c.includes("thyroid") || c.includes("insulin") || c.includes("hashimoto") || c.includes("hypercalc") || c.includes("endocrin")) return "Endocrinology";
  if (c.includes("copd") || c.includes("asthma") || c.includes("pulmon") || c.includes("respiratory") || c.includes("lung")) return "Pulmonology";
  if (c.includes("cancer") || c.includes("carcinoma") || c.includes("lymph") || c.includes("tumor") || c.includes("prostate") || c.includes("chemo")) return "Oncology";
  return "";
}

// ── Patient Card (mobile + grid view) ────────────────────────────────────────

function PatientCard({ p, category }: { p: Patient & { _category: string }; category: string }) {
  const catColor = CATEGORY_COLORS[category] ?? "bg-slate-50 text-slate-600 border-slate-200";
  return (
    <Link href={`/patients/${p.id}`}>
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 hover:shadow-md hover:border-indigo-200 transition-all active:scale-[0.99] cursor-pointer">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
              {p.first_name[0]}{p.last_name[0]}
            </div>
            <div>
              <p className="font-semibold text-slate-800 text-sm leading-tight">{p.first_name} {p.last_name}</p>
              <p className="text-xs text-slate-400">P-{String(p.id).padStart(4, "0")}</p>
            </div>
          </div>
          {p.risk_level && (
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize shrink-0 ${RISK_BADGE[p.risk_level]}`}>
              {p.risk_level}
            </span>
          )}
        </div>
        <div className="space-y-1 text-xs text-slate-500">
          <div className="flex justify-between">
            <span>DOB</span><span className="font-medium text-slate-700">{p.date_of_birth}</span>
          </div>
          <div className="flex justify-between">
            <span>Gender</span><span className="text-slate-700 capitalize">{p.gender}</span>
          </div>
          {p.blood_type && (
            <div className="flex justify-between">
              <span>Blood</span><span className="font-medium text-slate-700">{p.blood_type}</span>
            </div>
          )}
          {p.chronic_conditions && (
            <p className="pt-1.5 border-t border-slate-50 truncate text-slate-500" title={p.chronic_conditions}>
              {p.chronic_conditions}
            </p>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between">
          {category ? (
            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${catColor}`}>{category}</span>
          ) : <span />}
          <span className="text-xs text-indigo-600 font-semibold">View →</span>
        </div>
      </div>
    </Link>
  );
}

// ── Add Patient Modal ─────────────────────────────────────────────────────────

function AddPatientModal({ onClose, onCreated }: { onClose: () => void; onCreated: (p: Patient) => void }) {
  const [form, setForm] = useState({
    first_name: "", last_name: "", date_of_birth: "", gender: "male" as const,
    phone_number: "", email: "", blood_type: "", allergies: "", chronic_conditions: "",
  });
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const p = await patientsApi.create(form);
      onCreated(p);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create patient");
    } finally {
      setCreating(false);
    }
  };

  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-lg max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">New Patient</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">First Name *</label>
              <input value={form.first_name} onChange={f("first_name")} required className="input-field" placeholder="Jane" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Last Name *</label>
              <input value={form.last_name} onChange={f("last_name")} required className="input-field" placeholder="Doe" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth *</label>
              <input type="date" value={form.date_of_birth} onChange={f("date_of_birth")} required className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gender *</label>
              <select value={form.gender} onChange={f("gender")} className="input-field">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input value={form.phone_number} onChange={f("phone_number")} className="input-field" placeholder="+1 555-0100" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Blood Type</label>
              <select value={form.blood_type} onChange={f("blood_type")} className="input-field">
                <option value="">Unknown</option>
                {["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(bt => <option key={bt} value={bt}>{bt}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Chronic Conditions</label>
            <input value={form.chronic_conditions} onChange={f("chronic_conditions")} className="input-field" placeholder="e.g. Hypertension, Coronary Artery Disease…" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Allergies</label>
            <input value={form.allergies} onChange={f("allergies")} className="input-field" placeholder="Penicillin, Sulfa…" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
            <button type="submit" disabled={creating} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-60 transition-colors">
              {creating ? "Creating…" : "Create Patient"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function PatientsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch]     = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [view, setView]         = useState<"table" | "grid">("table");

  useEffect(() => { if (!loading && !user) router.push("/login"); }, [user, loading, router]);
  useEffect(() => {
    if (user) patientsApi.getAll(0, 200).then(setPatients).catch(console.error);
  }, [user]);

  const enriched = useMemo(() =>
    patients.map(p => ({ ...p, _category: getCategoryFromConditions(p.chronic_conditions) })),
    [patients]
  );

  const filtered = useMemo(() =>
    enriched.filter(p => {
      const q = search.toLowerCase();
      const matchSearch = !q ||
        `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) ||
        String(p.id).includes(q) ||
        (p.chronic_conditions ?? "").toLowerCase().includes(q);
      const matchCat  = category === "all" || p._category === category;
      const matchRisk = riskFilter === "all" || p.risk_level === riskFilter;
      return matchSearch && matchCat && matchRisk;
    }),
    [enriched, search, category, riskFilter]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: enriched.length };
    for (const p of enriched) if (p._category) counts[p._category] = (counts[p._category] ?? 0) + 1;
    return counts;
  }, [enriched]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-7 h-7 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* ── Header ── */}
        <header className="h-14 sm:h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 shadow-sm shrink-0">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-800">Patients</h1>
            <p className="text-xs text-slate-400 hidden sm:block">{enriched.length} registered · {filtered.length} shown</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Table / Grid toggle — desktop only */}
            <div className="hidden md:flex items-center border border-slate-200 rounded-lg overflow-hidden">
              {(["table", "grid"] as const).map(v => (
                <button key={v} onClick={() => setView(v)}
                  title={v === "table" ? "Table view" : "Grid view"}
                  className={`px-2.5 py-1.5 transition-colors ${view === v ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-50"}`}>
                  {v === "table"
                    ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg>
                    : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
                  }
                </button>
              ))}
            </div>

            <button onClick={() => setShowForm(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm px-3 sm:px-4 py-2 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              <span className="hidden sm:inline">Add Patient</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">

          {/* ── Category tabs ── */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
            {CATEGORIES.map(cat => {
              const count = categoryCounts[cat.id] ?? 0;
              const active = category === cat.id;
              return (
                <button key={cat.id} onClick={() => setCategory(cat.id)}
                  className={`flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all shrink-0 border ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100"
                      : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700"
                  }`}>
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={cat.icon} />
                  </svg>
                  <span>{cat.label}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-500"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Specialty summary strip (only on "All" view) ── */}
          {category === "all" && enriched.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
              {CATEGORIES.slice(1).map(cat => {
                const catPts = enriched.filter(p => p._category === cat.id);
                const critHigh = catPts.filter(p => p.risk_level === "critical" || p.risk_level === "high").length;
                const coloring = CATEGORY_COLORS[cat.id] ?? "bg-slate-50 text-slate-600 border-slate-200";
                return (
                  <button key={cat.id} onClick={() => setCategory(cat.id)}
                    className={`text-left p-3 sm:p-4 rounded-xl border font-sans transition-all hover:shadow-md hover:scale-[1.02] ${coloring}`}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={cat.icon} />
                      </svg>
                      <p className="text-xs font-semibold truncate">{cat.label}</p>
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold">{catPts.length}</p>
                    <p className="text-xs opacity-70 mt-0.5">
                      {critHigh > 0 ? `${critHigh} high/critical` : "All stable"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* ── Search + Risk filter ── */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, ID or condition…"
                className="pl-9 pr-9 py-2.5 w-full border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white shadow-sm" />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm leading-none">✕</button>
              )}
            </div>
            <select value={riskFilter} onChange={e => setRiskFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-600 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none min-w-[150px]">
              <option value="all">All Risk Levels</option>
              <option value="low">🟢 Low</option>
              <option value="medium">🟡 Medium</option>
              <option value="high">🟠 High</option>
              <option value="critical">🔴 Critical</option>
            </select>
          </div>

          {/* ── Results ── */}
          {filtered.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-100 p-12 text-center shadow-sm">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <p className="font-semibold text-slate-700 mb-1">No patients found</p>
              <p className="text-sm text-slate-400">Try adjusting your search or filters</p>
              <button onClick={() => { setSearch(""); setCategory("all"); setRiskFilter("all"); }}
                className="mt-4 text-xs text-indigo-600 hover:underline font-medium">Clear all filters</button>
            </div>
          ) : (
            <>
              {/* Mobile — always card grid */}
              <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filtered.map(p => <PatientCard key={p.id} p={p as Patient & { _category: string }} category={(p as Patient & { _category: string })._category} />)}
              </div>

              {/* Desktop — table or grid */}
              <div className="hidden md:block">
                {view === "grid" ? (
                  <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filtered.map(p => <PatientCard key={p.id} p={p as Patient & { _category: string }} category={(p as Patient & { _category: string })._category} />)}
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[700px]">
                        <thead>
                          <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100">
                            <th className="px-5 py-3.5 font-semibold">Patient</th>
                            <th className="px-4 py-3.5 font-semibold">Specialty</th>
                            <th className="px-4 py-3.5 font-semibold">DOB / Gender</th>
                            <th className="px-4 py-3.5 font-semibold">Conditions</th>
                            <th className="px-4 py-3.5 font-semibold hidden xl:table-cell">Blood</th>
                            <th className="px-4 py-3.5 font-semibold">Risk</th>
                            <th className="px-4 py-3.5"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {filtered.map(p => {
                            const cat = (p as Patient & { _category: string })._category;
                            const catColor = CATEGORY_COLORS[cat] ?? "bg-slate-50 text-slate-500 border-slate-100";
                            return (
                              <tr key={p.id} className="hover:bg-indigo-50/30 transition-colors group">
                                <td className="px-5 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                                      {p.first_name[0]}{p.last_name[0]}
                                    </div>
                                    <div>
                                      <p className="font-semibold text-slate-800 group-hover:text-indigo-700 transition-colors text-sm">{p.first_name} {p.last_name}</p>
                                      <p className="text-xs text-slate-400">P-{String(p.id).padStart(4, "0")}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5">
                                  {cat
                                    ? <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${catColor}`}>{cat}</span>
                                    : <span className="text-slate-300 text-xs">—</span>}
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="text-slate-600 text-xs">{p.date_of_birth}</p>
                                  <p className="text-slate-400 text-xs capitalize">{p.gender}</p>
                                </td>
                                <td className="px-4 py-3.5 max-w-[200px]">
                                  <p className="text-slate-600 text-xs truncate" title={p.chronic_conditions ?? ""}>{p.chronic_conditions ?? "—"}</p>
                                </td>
                                <td className="px-4 py-3.5 hidden xl:table-cell">
                                  <span className="text-slate-600 text-xs font-medium">{p.blood_type ?? "—"}</span>
                                </td>
                                <td className="px-4 py-3.5">
                                  {p.risk_level ? (
                                    <div className="flex items-center gap-1.5">
                                      <span className={`w-2 h-2 rounded-full shrink-0 ${RISK_DOT[p.risk_level]}`} />
                                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${RISK_BADGE[p.risk_level]}`}>{p.risk_level}</span>
                                    </div>
                                  ) : <span className="text-slate-300 text-xs">—</span>}
                                </td>
                                <td className="px-4 py-3.5">
                                  <Link href={`/patients/${p.id}`} className="text-xs text-indigo-600 font-semibold hover:underline">View →</Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-5 py-3 border-t border-slate-50 text-xs text-slate-400">
                      Showing {filtered.length} of {enriched.length} patients
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {showForm && (
        <AddPatientModal
          onClose={() => setShowForm(false)}
          onCreated={p => { setPatients(prev => [p, ...prev]); setShowForm(false); }}
        />
      )}
    </div>
  );
}
