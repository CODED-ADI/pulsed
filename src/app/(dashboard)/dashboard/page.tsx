import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { MonitorList } from "@/components/features/monitor/monitor-list";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const monitors = await prisma.monitor.findMany({
    where: { userId: session.user.id },
    include: {
      incidents: { where: { isResolved: false }, take: 1 },
      _count: { select: { checks: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const stats = {
    total: monitors.length,
    up: monitors.filter(m => m.status === "UP").length,
    down: monitors.filter(m => m.status === "DOWN").length,
    paused: monitors.filter(m => m.isPaused).length,
  };

  return (
    <div className="space-y-8">
      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total" value={stats.total} color="text-slate-200" />
        <StatCard label="Up" value={stats.up} color="text-emerald-400" />
        <StatCard label="Down" value={stats.down} color="text-red-400" />
        <StatCard label="Paused" value={stats.paused} color="text-slate-400" />
      </div>

      <MonitorList initialMonitors={monitors} />
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <p className={`text-3xl font-bold ${color}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}
