"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { ArrowLeft, Pause, Play, ExternalLink, AlertCircle } from "lucide-react";
import { StatusBadge } from "@/components/features/monitor/status-badge";
import { formatMs, relativeTime, uptimePercent } from "@/lib/utils";
import type { Monitor, Incident, Alert, MonitorStatus } from "@prisma/client";

type Check = {
  id: string; isUp: boolean; statusCode: number | null;
  responseTime: number | null; checkedAt: Date | string; error: string | null;
};

interface MonitorDetailProps {
  monitor: Monitor & { incidents: Incident[]; alerts: Alert[] };
  initialChecks: Check[];
  uptimePct: string | null;
  avgResponse: number | null;
}

export function MonitorDetail({ monitor, initialChecks, uptimePct, avgResponse }: MonitorDetailProps) {
  const router = useRouter();
  const [liveStatus, setLiveStatus] = useState<MonitorStatus>(monitor.status);
  const [liveResponseTime, setLiveResponseTime] = useState(monitor.lastResponseTime);
  const [liveLastChecked, setLiveLastChecked] = useState(monitor.lastCheckedAt);
  const [checks, setChecks] = useState(initialChecks);
  const [sseConnected, setSseConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  // ── SSE connection ─────────────────────────────────────────────────────────
  useEffect(() => {
    const es = new EventSource(`/api/monitors/${monitor.id}/stream`);
    eventSourceRef.current = es;

    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "check" && data.check) {
        setChecks(prev => [...prev.slice(-499), data.check]);
        if (data.monitor) {
          setLiveStatus(data.monitor.status);
          setLiveResponseTime(data.monitor.lastResponseTime);
          setLiveLastChecked(data.monitor.lastCheckedAt);
        }
      }
    };

    return () => es.close();
  }, [monitor.id]);

  const togglePause = async () => {
    await fetch(`/api/monitors/${monitor.id}/pause`, { method: "POST" });
    router.refresh();
  };

  // Chart data — last 100 checks
  const chartData = checks.slice(-100).map(c => ({
    time: new Date(c.checkedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    responseTime: c.isUp ? (c.responseTime ?? 0) : null,
    failed: !c.isUp ? 1 : null,
  }));

  const openIncidents = monitor.incidents.filter(i => !i.isResolved);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link href="/dashboard" className="mt-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition-colors">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-white">{monitor.name}</h1>
              <StatusBadge status={liveStatus} size="lg" />
              {sseConnected && (
                <span className="flex items-center gap-1 text-[10px] text-emerald-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  live
                </span>
              )}
            </div>
            <a href={monitor.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200 mt-1">
              {monitor.url} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <button onClick={togglePause}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-300 hover:border-slate-600 transition-colors">
          {monitor.isPaused ? <><Play className="h-4 w-4" /> Resume</> : <><Pause className="h-4 w-4" /> Pause</>}
        </button>
      </div>

      {/* Active incident banner */}
      {openIncidents.length > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-400" />
          <div>
            <p className="font-medium text-red-300">Active Incident</p>
            <p className="text-sm text-red-400">
              Down since {relativeTime(openIncidents[0].startedAt)}
            </p>
          </div>
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Uptime (24h)" value={uptimePct ? `${uptimePct}%` : "—"} sub={`${checks.filter(c => c.isUp).length}/${checks.length} checks`} />
        <StatCard label="Avg Response" value={avgResponse ? formatMs(avgResponse) : "—"} />
        <StatCard label="Last Response" value={liveResponseTime ? formatMs(liveResponseTime) : "—"} />
        <StatCard label="Last Checked" value={liveLastChecked ? relativeTime(liveLastChecked) : "—"} />
      </div>

      {/* Response time chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-300">Response Time — last 100 checks</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="grad-rt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#475569" }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={false} tickFormatter={v => `${v}ms`} />
              <Tooltip
                contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px", fontSize: "12px" }}
                formatter={(v) => v != null ? [`${v}ms`, "Response"] : ["—", "Response"]}
              />
              <Area type="monotone" dataKey="responseTime" stroke="#10b981" strokeWidth={2}
                fill="url(#grad-rt)" dot={false} connectNulls={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent checks */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60">
        <div className="border-b border-slate-800 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-300">Recent Checks</h2>
        </div>
        <div className="divide-y divide-slate-800/50">
          {checks.slice().reverse().slice(0, 20).map(c => (
            <div key={c.id} className="flex items-center gap-4 px-5 py-2.5">
              <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${c.isUp ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                {c.isUp ? "UP" : "DOWN"}
              </span>
              <span className="text-xs text-slate-500">{c.statusCode ?? "—"}</span>
              <span className="text-xs text-slate-400">{c.responseTime ? formatMs(c.responseTime) : "—"}</span>
              {c.error && <span className="truncate text-xs text-red-400">{c.error}</span>}
              <span className="ml-auto text-xs text-slate-600">{relativeTime(c.checkedAt)}</span>
            </div>
          ))}
          {checks.length === 0 && (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No checks yet — worker will start soon</p>
          )}
        </div>
      </div>

      {/* Incidents */}
      {monitor.incidents.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="border-b border-slate-800 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-300">Incident History</h2>
          </div>
          <div className="divide-y divide-slate-800/50">
            {monitor.incidents.map(inc => (
              <div key={inc.id} className="flex items-center gap-4 px-5 py-3">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${inc.isResolved ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                  {inc.isResolved ? "Resolved" : "Ongoing"}
                </span>
                <span className="text-xs text-slate-400">Started {relativeTime(inc.startedAt)}</span>
                {inc.resolvedAt && (
                  <span className="text-xs text-slate-500">
                    → {Math.round((new Date(inc.resolvedAt).getTime() - new Date(inc.startedAt).getTime()) / 60000)}m downtime
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <p className="text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
      {sub && <p className="text-[10px] text-slate-600">{sub}</p>}
    </div>
  );
}
