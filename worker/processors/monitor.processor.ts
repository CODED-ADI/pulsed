import type { Job } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Resend } from "resend";

// Worker runs as a standalone Node.js process — it has its own Prisma client
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });
const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.ALERT_FROM_EMAIL ?? "alerts@pulsed.app";

export interface MonitorJobData {
  monitorId: string;
  url: string;
}

export async function processMonitor(job: Job<MonitorJobData>) {
  const { monitorId, url } = job.data;

  const start = Date.now();
  let isUp = false;
  let statusCode: number | undefined;
  let error: string | undefined;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000); // 10s timeout

    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: { "User-Agent": "Pulsed-Monitor/1.0" },
      redirect: "follow",
    });

    clearTimeout(timeout);
    statusCode = res.status;
    isUp = res.status >= 200 && res.status < 400;
  } catch (err: unknown) {
    isUp = false;
    error = err instanceof Error ? err.message : "Request failed";
    if (error.includes("aborted")) error = "Request timed out after 10s";
  }

  const responseTime = Date.now() - start;

  // Fetch previous status before writing
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    select: {
      status: true,
      name: true,
      url: true,
      alerts: { include: { user: { select: { email: true } } } },
      incidents: {
        where: { isResolved: false },
        orderBy: { startedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!monitor) return;

  const wasUp = monitor.status === "UP";
  const newStatus = isUp ? "UP" : "DOWN";

  // Write the check result
  await prisma.check.create({
    data: { monitorId, statusCode, responseTime, isUp, error },
  });

  // Update monitor's denormalised status
  await prisma.monitor.update({
    where: { id: monitorId },
    data: {
      status: newStatus,
      lastCheckedAt: new Date(),
      lastStatusCode: statusCode,
      lastResponseTime: responseTime,
    },
  });

  // ── Incident management ────────────────────────────────────────

  if (!isUp && wasUp) {
    // Site just went DOWN — open an incident
    await prisma.incident.create({
      data: { monitorId, startedAt: new Date() },
    });

    // Fire DOWN alerts
    for (const alert of monitor.alerts.filter((a) => a.isActive)) {
      if (alert.type === "EMAIL" && alert.user?.email) {
        await resend.emails.send({
          from: FROM,
          to: alert.user.email,
          subject: `🔴 [Pulsed] ${monitor.name} is DOWN`,
          html: buildDownEmail(monitor.name, url, error),
        }).catch(() => {});
      }
    }
  }

  if (isUp && !wasUp && monitor.incidents.length > 0) {
    // Site just RECOVERED — close the open incident
    const incident = monitor.incidents[0];
    const downtimeMs = Date.now() - incident.startedAt.getTime();
    const downtimeMinutes = Math.round(downtimeMs / 60000);

    await prisma.incident.update({
      where: { id: incident.id },
      data: { resolvedAt: new Date(), isResolved: true },
    });

    // Fire recovery alerts
    for (const alert of monitor.alerts.filter((a) => a.isActive)) {
      if (alert.type === "EMAIL" && alert.user?.email) {
        await resend.emails.send({
          from: FROM,
          to: alert.user.email,
          subject: `✅ [Pulsed] ${monitor.name} is back UP`,
          html: buildRecoveryEmail(monitor.name, url, downtimeMinutes),
        }).catch(() => {});
      }
    }
  }
}

function buildDownEmail(name: string, url: string, error?: string) {
  return `
    <div style="font-family:sans-serif;max-width:480px">
      <h2 style="color:#ef4444">🔴 Monitor Down: ${name}</h2>
      <p><a href="${url}">${url}</a> is not responding.</p>
      ${error ? `<p style="color:#ef4444">Error: ${error}</p>` : ""}
      <p style="color:#6b7280;font-size:12px">Pulsed — ${new Date().toUTCString()}</p>
    </div>`;
}

function buildRecoveryEmail(name: string, url: string, downtime: number) {
  return `
    <div style="font-family:sans-serif;max-width:480px">
      <h2 style="color:#22c55e">✅ Recovered: ${name}</h2>
      <p><a href="${url}">${url}</a> is back online after ${downtime} minute${downtime !== 1 ? "s" : ""} of downtime.</p>
      <p style="color:#6b7280;font-size:12px">Pulsed — ${new Date().toUTCString()}</p>
    </div>`;
}
