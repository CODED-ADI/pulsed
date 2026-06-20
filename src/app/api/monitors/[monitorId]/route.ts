import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getMonitorForUser(monitorId: string, userId: string) {
  return prisma.monitor.findFirst({ where: { id: monitorId, userId } });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { monitorId } = await params;
  const monitor = await prisma.monitor.findFirst({
    where: { id: monitorId, userId: session.user.id },
    include: {
      incidents: { orderBy: { startedAt: "desc" }, take: 10 },
      alerts: true,
      _count: { select: { checks: true } },
    },
  });

  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(monitor);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { monitorId } = await params;
  const monitor = await getMonitorForUser(monitorId, session.user.id);
  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const updated = await prisma.monitor.update({
    where: { id: monitorId },
    data: {
      ...(body.name && { name: body.name }),
      ...(body.url && { url: body.url }),
      ...(body.interval && { interval: Math.max(30, Math.min(3600, body.interval)) }),
      ...(body.isPublic !== undefined && { isPublic: body.isPublic }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { monitorId } = await params;
  const monitor = await getMonitorForUser(monitorId, session.user.id);
  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.monitor.delete({ where: { id: monitorId } });
  return NextResponse.json({ success: true });
}
