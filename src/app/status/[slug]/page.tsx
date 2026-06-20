import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { redis, CACHE_KEYS, CACHE_TTL } from "@/lib/redis";
import { StatusBadge } from "@/components/features/monitor/status-badge";
import { formatMs, uptimePercent } from "@/lib/utils";
import type { Metadata } from "next";

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const monitor = await prisma.monitor.findUnique({ where: { statusPageSlug: slug }, select: { name: true } });
  return { title: `${monitor?.name ?? "Status"} — Pulsed` };
}

export default async function StatusPage({ params }: Props) {
  const { slug } = await params;

  // Try cache first
  const cacheKey = CACHE_KEYS.statusPage(slug);
  let pageData: { monitor: unknown; checks: unknown[]; uptimePct: string | null; avgResponse: number | null } | null = null;

  try {
    pageData = await redis.get(cacheKey);
  } catch { /* Redis unavailable — fall through to DB */ }

  if (!pageData) {
    const monitor = await prisma.monitor.findUnique({
      where: { statusPageSlug: slug, isPublic: true },
      include: {
        incidents: { orderBy: { startedAt: "desc" }, take: 5 },
      },
    });

    if (!monitor) notFound();

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const checks = await prisma.check.findMany({
      where: { monitorId: monitor.id, checkedAt: { gte: since } },
      orderBy: { checkedAt: "desc" },
      select: { isUp: true, responseTime: true, checkedAt: true, statusCode: true },
      take: 200,
    });

    const up = checks.filter(c => c.isUp).length;
    const avgResponse = checks.filter(c => c.responseTime).length > 0
      ? Math.round(checks.filter(c => c.responseTime).reduce((s, c) => s + (c.responseTime ?? 0), 0) / checks.filter(c => c.responseTime).length)
      : null;

    pageData = { monitor, checks, uptimePct: uptimePercent(up, checks.length), avgResponse };

    try {
      await redis.set(cacheKey, pageData, { ex: CACHE_TTL.statusPage });
    } catch { /* Cache write failed — non-fatal */ }
  }

  const { monitor, checks, uptimePct, avgResponse } = pageData as {
    monitor: { name: string; url: string; status: string; lastCheckedAt: string | null; incidents: { id: string; isResolved: boolean; startedAt: string; resolvedAt: string | null }[] };
    checks: { isUp: boolean; responseTime: number | null; checkedAt: string; statusCode: number | null }[];
    uptimePct: string | null;
    avgResponse: number | null;
  };

  const openIncidents = monitor.incidents.filter(i => !i.isResolved);

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-2xl px-6 py-16">
        {/* Header */}
        <div className="mb-10 text-center">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-lg font-bold text-white">P</div>
          <h1 className="text-2xl font-bold text-white">{monitor.name}</h1>
          <a href={monitor.url} target="_blank" rel="noopener noreferrer"
            className="mt-1 text-sm text-slate-400 hover:text-slate-200">{monitor.url}</a>
        </div>

        {/* Current status */}
        <div className="mb-6 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div>
            <p className="text-sm text-slate-400">Current status</p>
            <StatusBadge status={monitor.status as "UP" | "DOWN" | "DEGRADED" | "PENDING"} size="lg" />
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-white">{uptimePct ?? "—"}</p>
            <p className="text-xs text-slate-500">uptime last 24h</p>
          </div>
          {avgResponse && (
            <div className="text-right">
              <p className="text-2xl font-bold text-white">{formatMs(avgResponse)}</p>
              <p className="text-xs text-slate-500">avg response</p>
            </div>
          )}
        </div>

        {/* Active incident */}
        {openIncidents.length > 0 && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
            <p className="font-medium text-red-300">🔴 Active Incident</p>
            <p className="mt-1 text-sm text-red-400">
              This service has been down since {new Date(openIncidents[0].startedAt).toUTCString()}
            </p>
          </div>
        )}

        {/* 24h check timeline — coloured bars */}
        <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-300">Last 24 hours</h2>
            <span className="text-xs text-slate-500">{checks.length} checks</span>
          </div>
          <div className="flex h-8 gap-0.5">
            {(checks as { isUp: boolean }[]).slice().reverse().slice(0, 96).map((c, i) => (
              <div key={i} title={c.isUp ? "Up" : "Down"}
                className={`flex-1 rounded-sm ${c.isUp ? "bg-emerald-500" : "bg-red-500"}`} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-slate-600">
            <span>24h ago</span><span>now</span>
          </div>
        </div>

        {/* Incident history */}
        {monitor.incidents.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-300">Recent Incidents</h2>
            </div>
            {monitor.incidents.map(inc => (
              <div key={inc.id} className="flex items-center gap-4 border-b border-slate-800/50 px-5 py-3 last:border-0">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${inc.isResolved ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                  {inc.isResolved ? "Resolved" : "Ongoing"}
                </span>
                <span className="text-xs text-slate-400">{new Date(inc.startedAt).toLocaleDateString()}</span>
                {inc.resolvedAt && (
                  <span className="text-xs text-slate-500">
                    {Math.round((new Date(inc.resolvedAt).getTime() - new Date(inc.startedAt).getTime()) / 60000)}m
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-slate-600">
          Powered by <a href="/" className="text-slate-500 hover:text-slate-300">Pulsed</a>
        </p>
      </div>
    </div>
  );
}
