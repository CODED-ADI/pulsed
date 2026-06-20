import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MonitorDetail } from "@/components/features/monitor/monitor-detail";
import type { Metadata } from "next";

interface Props { params: Promise<{ monitorId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { monitorId } = await params;
  const m = await prisma.monitor.findUnique({ where: { id: monitorId }, select: { name: true } });
  return { title: m?.name ?? "Monitor" };
}

export default async function MonitorPage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { monitorId } = await params;

  const monitor = await prisma.monitor.findFirst({
    where: { id: monitorId, userId: session.user.id },
    include: {
      incidents: { orderBy: { startedAt: "desc" }, take: 10 },
      alerts: true,
    },
  });

  if (!monitor) notFound();

  // Fetch last 24h checks for initial render
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const checks = await prisma.check.findMany({
    where: { monitorId, checkedAt: { gte: since } },
    orderBy: { checkedAt: "asc" },
    select: { id: true, isUp: true, statusCode: true, responseTime: true, checkedAt: true, error: true },
    take: 500,
  });

  const total = checks.length;
  const up = checks.filter(c => c.isUp).length;
  const uptimePct = total > 0 ? ((up / total) * 100).toFixed(2) : null;
  const avgResponse = checks.filter(c => c.responseTime).length > 0
    ? Math.round(checks.filter(c => c.responseTime).reduce((s, c) => s + (c.responseTime ?? 0), 0) / checks.filter(c => c.responseTime).length)
    : null;

  return (
    <MonitorDetail
      monitor={monitor}
      initialChecks={checks}
      uptimePct={uptimePct}
      avgResponse={avgResponse}
    />
  );
}
