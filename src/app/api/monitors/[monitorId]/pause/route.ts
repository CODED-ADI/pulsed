import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { monitorId } = await params;
  const monitor = await prisma.monitor.findFirst({
    where: { id: monitorId, userId: session.user.id },
  });

  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.monitor.update({
    where: { id: monitorId },
    data: { isPaused: !monitor.isPaused },
  });

  return NextResponse.json({ isPaused: updated.isPaused });
}
