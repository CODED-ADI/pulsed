"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ExternalLink, Pause, Play, Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/features/monitor/status-badge";
import { AddMonitorModal } from "@/components/features/monitor/add-monitor-modal";
import { formatMs, relativeTime } from "@/lib/utils";
import type { Monitor, Incident } from "@prisma/client";

type MonitorWithRelations = Monitor & {
  incidents: Incident[];
  _count: { checks: number };
};

export function MonitorList({ initialMonitors }: { initialMonitors: MonitorWithRelations[] }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);

  const togglePause = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    await fetch(`/api/monitors/${id}/pause`, { method: "POST" });
    router.refresh();
  };

  const deleteMonitor = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    if (!confirm("Delete this monitor? All check history will be lost.")) return;
    await fetch(`/api/monitors/${id}`, { method: "DELETE" });
    router.refresh();
  };

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-white">Monitors</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
        >
          <Plus className="h-4 w-4" />
          Add Monitor
        </button>
      </div>

      {initialMonitors.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800">
            <Plus className="h-6 w-6 text-slate-400" />
          </div>
          <h2 className="text-lg font-semibold text-white">No monitors yet</h2>
          <p className="mt-1 text-sm text-slate-400">Add your first URL to start monitoring</p>
          <button onClick={() => setShowAdd(true)}
            className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600">
            Add your first monitor
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {initialMonitors.map((monitor) => (
            <Link key={monitor.id} href={`/dashboard/monitors/${monitor.id}`}
              className="group flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-slate-700 hover:bg-slate-900">

              {/* Status dot */}
              <StatusBadge status={monitor.status} />

              {/* Name + URL */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-medium text-white">{monitor.name}</p>
                  {monitor.isPaused && (
                    <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] text-slate-400">Paused</span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500">{monitor.url}</p>
              </div>

              {/* Stats */}
              <div className="hidden items-center gap-6 sm:flex">
                {monitor.lastResponseTime && (
                  <div className="text-right">
                    <p className="text-sm font-medium text-slate-200">{formatMs(monitor.lastResponseTime)}</p>
                    <p className="text-[10px] text-slate-500">response</p>
                  </div>
                )}
                {monitor.lastCheckedAt && (
                  <div className="text-right">
                    <p className="text-xs text-slate-400">{relativeTime(monitor.lastCheckedAt)}</p>
                    <p className="text-[10px] text-slate-500">last check</p>
                  </div>
                )}
                <div className="text-right">
                  <p className="text-xs text-slate-400">{monitor._count.checks.toLocaleString()}</p>
                  <p className="text-[10px] text-slate-500">checks</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                {monitor.isPublic && monitor.statusPageSlug && (
                  <a href={`/status/${monitor.statusPageSlug}`} target="_blank" rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-slate-300">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button onClick={e => togglePause(monitor.id, e)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-slate-300">
                  {monitor.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button onClick={e => deleteMonitor(monitor.id, e)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}

      <AddMonitorModal open={showAdd} onClose={() => setShowAdd(false)} />
    </>
  );
}
