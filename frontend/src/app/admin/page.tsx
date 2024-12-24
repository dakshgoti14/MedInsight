"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { adminApi } from "@/lib/api";
import type { User } from "@/types";

type Stats = { total_patients: number; total_users: number; unacknowledged_alerts: number; ai_enabled: boolean };
type Log = { id: number; user_id: number; action: string; resource_type: string; ip_address: string; created_at: string };

const ROLE_BADGE: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  doctor: "bg-blue-100 text-blue-700",
  analyst: "bg-green-100 text-green-700",
};

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [tab, setTab] = useState<"overview"|"users"|"audit">("overview");

  useEffect(() => {
    if (!loading && (!user || user.role !== "admin")) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    adminApi.getStats().then(setStats).catch(console.error);
    adminApi.getUsers().then(setUsers).catch(console.error);
    adminApi.getAuditLogs().then(setLogs).catch(console.error);
  }, [user]);

  if (loading) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-8 shadow-sm shrink-0">
          <h1 className="text-lg font-bold text-slate-800">Admin Panel</h1>
        </header>

        <div className="flex-1 p-8">
          {/* Tabs */}
          <div className="flex gap-1 mb-6 border-b border-slate-200">
            {(["overview", "users", "audit"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-5 py-3 text-sm font-medium capitalize border-b-2 transition-colors ${tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
                {t === "audit" ? "Audit Logs" : t}
              </button>
            ))}
          </div>

          {/* Overview */}
          {tab === "overview" && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { label: "Total Patients", value: stats.total_patients, color: "bg-blue-50 text-blue-600" },
                  { label: "Total Users", value: stats.total_users, color: "bg-purple-50 text-purple-600" },
                  { label: "Open Alerts", value: stats.unacknowledged_alerts, color: "bg-red-50 text-red-600" },
                  { label: "AI Mode", value: stats.ai_enabled ? "Live" : "Mock", color: stats.ai_enabled ? "bg-green-50 text-green-600" : "bg-slate-50 text-slate-600" },
                ].map(kpi => (
                  <div key={kpi.label} className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm">
                    <p className="text-xs text-slate-500 font-medium mb-2">{kpi.label}</p>
                    <p className={`text-3xl font-bold ${kpi.color.split(" ")[1]}`}>{kpi.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm">
                <h2 className="font-semibold text-slate-800 mb-4 text-sm">System Configuration</h2>
                <div className="space-y-3 text-sm">
                  {[
                    ["AI Engine", stats.ai_enabled ? "OpenAI GPT-4o-mini (Live)" : "Mock Mode (No API key)"],
                    ["Vector Store", "ChromaDB (local persistent)"],
                    ["Database", "SQLite + aiosqlite (async)"],
                    ["Cache", "In-process MockRedis"],
                    ["Auth", "JWT (HS256) — 7-day access token"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                      <span className="text-slate-500">{k}</span>
                      <span className="text-slate-800 font-medium text-right">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Users */}
          {tab === "users" && (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                    <th className="px-6 py-3 font-semibold">User</th>
                    <th className="px-6 py-3 font-semibold">Role</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {users.map(u => (
                    <tr key={u.id}>
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-800">{u.first_name ? `${u.first_name} ${u.last_name}` : u.email}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${ROLE_BADGE[u.role]}`}>{u.role}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${u.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Audit Logs */}
          {tab === "audit" && (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                    <th className="px-6 py-3 font-semibold">Action</th>
                    <th className="px-6 py-3 font-semibold">Resource</th>
                    <th className="px-6 py-3 font-semibold">User ID</th>
                    <th className="px-6 py-3 font-semibold">IP</th>
                    <th className="px-6 py-3 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {logs.slice(0, 50).map(l => (
                    <tr key={l.id} className="text-xs">
                      <td className="px-6 py-3 font-mono font-medium text-slate-700">{l.action}</td>
                      <td className="px-6 py-3 text-slate-500 capitalize">{l.resource_type ?? "—"}</td>
                      <td className="px-6 py-3 text-slate-500">{l.user_id ?? "—"}</td>
                      <td className="px-6 py-3 text-slate-400 font-mono">{l.ip_address ?? "—"}</td>
                      <td className="px-6 py-3 text-slate-400">{l.created_at ? new Date(l.created_at).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
