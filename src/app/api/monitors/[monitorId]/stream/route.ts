import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Server-Sent Events stream for real-time monitor status updates.
 * The client connects once and receives push events whenever a new
 * check result is written (polled every 15s from this endpoint).
 *
 * GET /api/monitors/[monitorId]/stream
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ monitorId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { monitorId } = await params;

  // Verify ownership
  const monitor = await prisma.monitor.findFirst({
    where: { id: monitorId, userId: session.user.id },
    select: { id: true },
  });

  if (!monitor) return new Response("Not found", { status: 404 });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let lastCheckId: string | null = null;
      let alive = true;

      const send = (data: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          alive = false;
        }
      };

      // Send initial state immediately
      const current = await prisma.monitor.findUnique({
        where: { id: monitorId },
        select: { status: true, lastCheckedAt: true, lastResponseTime: true, lastStatusCode: true },
      });
      send({ type: "connected", monitor: current });

      // Poll for new checks every 15 seconds
      const interval = setInterval(async () => {
        if (!alive) { clearInterval(interval); return; }

        try {
          const latest = await prisma.check.findFirst({
            where: { monitorId },
            orderBy: { checkedAt: "desc" },
            select: { id: true, isUp: true, statusCode: true, responseTime: true, checkedAt: true },
          });

          if (latest && latest.id !== lastCheckId) {
            lastCheckId = latest.id;

            const updatedMonitor = await prisma.monitor.findUnique({
              where: { id: monitorId },
              select: { status: true, lastCheckedAt: true, lastResponseTime: true, lastStatusCode: true },
            });

            send({ type: "check", check: latest, monitor: updatedMonitor });
          }

          // Heartbeat to keep connection alive
          send({ type: "ping" });
        } catch {
          clearInterval(interval);
          alive = false;
        }
      }, 15_000);

      // Clean up when client disconnects
      return () => {
        alive = false;
        clearInterval(interval);
      };
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // disable Nginx buffering
    },
  });
}
