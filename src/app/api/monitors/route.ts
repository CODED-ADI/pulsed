import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const monitors = await prisma.monitor.findMany({
    where: { userId: session.user.id },
    include: {
      _count: { select: { checks: true, incidents: true } },
      incidents: { where: { isResolved: false }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(monitors);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { name, url, interval = 60, isPublic = false } = await request.json();

  if (!name?.trim() || !url?.trim()) {
    return NextResponse.json({ error: "name and url are required" }, { status: 400 });
  }

  // Validate URL
  try { new URL(url); } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const monitor = await prisma.monitor.create({
    data: {
      name: name.trim(),
      url: url.trim(),
      interval: Math.max(30, Math.min(3600, interval)), // clamp 30s–1hr
      isPublic,
      statusPageSlug: isPublic ? slugify(name) : null,
      userId: session.user.id,
    },
  });

  // Schedule the first check immediately via BullMQ
  // (we do this via a lightweight API call to keep Next.js serverless-safe)
  try {
    const { monitorQueue } = await import("@/../worker/queue");
    await monitorQueue.add(
      `monitor:${monitor.id}`,
      { monitorId: monitor.id, url: monitor.url },
      { repeat: { every: monitor.interval * 1000 } }
    );
  } catch {
    // Worker not running locally — that's fine
  }

  return NextResponse.json(monitor, { status: 201 });
}
