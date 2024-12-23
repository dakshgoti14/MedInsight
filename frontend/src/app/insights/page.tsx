"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { aiApi } from "@/lib/api";
import type { Alert } from "@/types";

const SEV_STYLES: Record<string, { badge: string; dot: string }> = {
  info:     { badge: "bg-blue-100 text-blue-700",    dot: "bg-blue-500"   },
  warning:  { badge: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  critical: { badge: "bg-red-100 text-red-700",      dot: "bg-red-500"    },
};

export default function InsightsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [tab, setTab] = useState<"active"|"acknowledged">("active");
  const [ackLoading, setAckLoading] = useState<number | null>(null);

  useEffect(() => { if (!loading && !user) router.push("/login"); }, [user, loading, router]);

  const fetchAlerts = (acknowledged: boolean) =>
    aiApi.getAlerts(acknowledged).then(setAlerts).catch(console.error);

  useEffect(() => { if (user) fetchAlerts(tab === "acknowledged"); }, [user, tab]);

  const acknowledge = async (id: number) => {
    setAckLoading(id);
    try {
      await aiApi.acknowledgeAlert(id);
      setAlerts(prev => prev.filter(a => a.id !== id));
    } catch { alert("Failed to acknowledge"); }
    finally { setAckLoading(null); }
  };

  if (loading) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-8 shadow-sm shrink-0">
          <div>
            <h1 className="text-lg font-bold text-slate-800">AI Insights & Alerts</h1>
            <p className="text-xs text-slate-500">Real-time clinical intelligence powered by MedInsight AI</p>
          </div>
        </header>

        <div className="flex-1 p-8">
          {/* Tabs */}
          <div className="flex gap-1 mb-6 border-b border-slate-200">
            {(["active", "acknowledged"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-5 py-3 text-sm font-medium capitalize border-b-2 transition-colors ${tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
                {t}
              </button>
            ))}
          </div>

          {/* Alert list */}
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-100 p-12 text-center">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="font-semibold text-slate-800 mb-1">All clear</p>
                <p className="text-sm text-slate-400">{tab === "active" ? "No active alerts at this time." : "No acknowledged alerts."}</p>
              </div>
            ) : alerts.map(a => {
              const s = SEV_STYLES[a.severity] ?? SEV_STYLES.info;
              return (
                <div key={a.id} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 flex items-start gap-4">
                  <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${s.dot}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-slate-800 text-sm">{a.title}</h3>
                        <p className="text-sm text-slate-600 mt-1 leading-relaxed">{a.message}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${s.badge}`}>{a.severity}</span>
                          <span className="text-xs text-slate-400 capitalize">{a.alert_type.replace(/_/g, " ")}</span>
                          {a.patient_id && <span className="text-xs text-slate-400">· Patient {a.patient_id}</span>}
                          <span className="text-xs text-slate-400">· {a.created_at ? new Date(a.created_at).toLocaleDateString() : "—"}</span>
                        </div>
                      </div>
                      {tab === "active" && (
                        <button onClick={() => acknowledge(a.id)} disabled={ackLoading === a.id}
                          className="shrink-0 text-xs px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium disabled:opacity-50">
                          {ackLoading === a.id ? "…" : "Acknowledge"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
