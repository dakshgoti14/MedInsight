"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import { useWebSocket } from "@/components/WebSocketProvider";
import { useAuth } from "@/hooks/useAuth";
import { patientsApi, aiApi } from "@/lib/api";
import type { Patient, Alert } from "@/types";

const RISK_BADGE: Record<string, string> = {
  low: "bg-green-100 text-green-700",
  medium: "bg-yellow-100 text-yellow-700",
  high: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};
const SEVERITY_ICON: Record<string, string> = {
  info: "text-blue-500",
  warning: "text-yellow-500",
  critical: "text-red-500",
};

export default function Dashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { messages, isConnected } = useWebSocket();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stats, setStats] = useState({ total: 0, highRisk: 0, criticalAlerts: 0 });

  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    patientsApi.getAll(0, 10).then((data) => {
      setPatients(data);
      const highRisk = data.filter(p => p.risk_level === "high" || p.risk_level === "critical").length;
      setStats(s => ({ ...s, total: data.length, highRisk }));
    }).catch(console.error);

    aiApi.getAlerts().then((a) => {
      setAlerts(a.slice(0, 5));
      setStats(s => ({ ...s, criticalAlerts: a.filter(x => x.severity === "critical").length }));
    }).catch(console.error);
  }, [user]);

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-500">Loading…</div>;
  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm shrink-0">
          <div>
            <h1 className="text-lg font-bold text-slate-800">Clinical Overview</h1>
            <p className="text-xs text-slate-500">Welcome back, {user.first_name ?? user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${isConnected ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? "bg-green-500 animate-pulse" : "bg-slate-400"}`} />
              {isConnected ? "Live" : "Offline"}
            </span>
            <Link href="/patients" className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm px-4 py-2 rounded-lg font-medium shadow-sm transition-all">
              + New Patient
            </Link>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8 space-y-8">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { label: "Active Patients", value: stats.total, sub: "Registered in system", color: "bg-blue-50 text-blue-600", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
              { label: "High Risk", value: stats.highRisk, sub: "Require attention", color: "bg-orange-50 text-orange-600", icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" },
              { label: "Critical Alerts", value: stats.criticalAlerts, sub: "Unacknowledged", color: "bg-red-50 text-red-600", icon: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${kpi.color}`}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={kpi.icon} />
                  </svg>
                </div>
                <div>
                  <p className="text-3xl font-bold text-slate-800">{kpi.value}</p>
                  <p className="text-sm font-medium text-slate-700">{kpi.label}</p>
                  <p className="text-xs text-slate-400">{kpi.sub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Recent Patients */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-semibold text-slate-800">Recent Patients</h2>
                <Link href="/patients" className="text-xs text-indigo-600 font-medium hover:underline">View all →</Link>
              </div>
              <div className="divide-y divide-slate-50">
                {patients.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-sm">No patients yet. <Link href="/patients" className="text-indigo-600 underline">Add one</Link></div>
                ) : patients.slice(0, 8).map((p) => (
                  <Link href={`/patients/${p.id}`} key={p.id}>
                    <div className="flex items-center px-6 py-3.5 hover:bg-slate-50 transition-colors group cursor-pointer">
                      <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs mr-3 shrink-0">
                        {p.first_name[0]}{p.last_name[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 text-sm group-hover:text-indigo-600 transition-colors">{p.first_name} {p.last_name}</p>
                        <p className="text-xs text-slate-400">P-{p.id} · DOB {p.date_of_birth}</p>
                      </div>
                      {p.risk_level && (
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${RISK_BADGE[p.risk_level]}`}>{p.risk_level}</span>
                      )}
                      <svg className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 ml-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Right column */}
            <div className="space-y-6">
              {/* Alerts */}
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-800 text-sm">Active Alerts</h2>
                  <Link href="/insights" className="text-xs text-indigo-600 font-medium hover:underline">Manage →</Link>
                </div>
                <div className="divide-y divide-slate-50 max-h-52 overflow-y-auto">
                  {alerts.length === 0 ? (
                    <p className="text-xs text-slate-400 p-4 text-center">No active alerts</p>
                  ) : alerts.map((a) => (
                    <div key={a.id} className="px-5 py-3 flex items-start gap-3">
                      <svg className={`w-4 h-4 mt-0.5 shrink-0 ${SEVERITY_ICON[a.severity]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{a.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{a.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Feed */}
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                  <h2 className="font-semibold text-slate-800 text-sm">AI Feed</h2>
                  {isConnected && <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
                </div>
                <div className="p-4 space-y-3 max-h-48 overflow-y-auto">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Waiting for events…</p>
                  ) : messages.slice().reverse().slice(0, 10).map((msg, i) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                      <p className="text-slate-600 leading-snug">{msg}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
