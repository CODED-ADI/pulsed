import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/monitors/[monitorId]/checks?period=24h|7d|30d
export async function GET(
  request: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { monitorId } = await params;
  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") ?? "24h";

  const hours = period === "7d" ? 168 : period === "30d" ? 720 : 24;
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const [checks, total, up] = await Promise.all([
    prisma.check.findMany({
      where: { monitorId, checkedAt: { gte: since } },
      orderBy: { checkedAt: "asc" },
      select: {
        id: true, isUp: true, statusCode: true,
        responseTime: true, checkedAt: true, error: true,
      },
    }),
    prisma.check.count({ where: { monitorId, checkedAt: { gte: since } } }),
    prisma.check.count({ where: { monitorId, checkedAt: { gte: since }, isUp: true } }),
  ]);

  const uptimePct = total > 0 ? ((up / total) * 100).toFixed(2) : null;
  const avgResponse = checks.length > 0
    ? Math.round(checks.filter(c => c.responseTime).reduce((s, c) => s + (c.responseTime ?? 0), 0) / checks.filter(c => c.responseTime).length)
    : null;

  return NextResponse.json({ checks, uptimePct, avgResponse, total, up });
}
