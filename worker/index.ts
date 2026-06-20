/**
 * Pulsed Background Worker
 *
 * This is a standalone Node.js process — separate from the Next.js web server.
 * It uses BullMQ to schedule and process URL health checks.
 *
 * Run with: npm run worker
 * Deploy to: Railway (separate service from the Next.js Vercel deployment)
 */

import "dotenv/config";
import { Worker, Queue } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { processMonitor, type MonitorJobData } from "./processors/monitor.processor";

// BullMQ v5: pass Redis URL as string — no external ioredis instance needed
const redisConnection = {
  url: process.env.REDIS_URL!,
  enableReadyCheck: false,
  maxRetriesPerRequest: null as null,
};

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const monitorQueue = new Queue<MonitorJobData>("monitors", { connection: redisConnection });

// ── Seed recurring jobs for all active monitors on startup ──────────────────

async function seedJobs() {
  const monitors = await prisma.monitor.findMany({
    where: { isActive: true, isPaused: false },
    select: { id: true, url: true, interval: true },
  });

  for (const monitor of monitors) {
    const jobId = `monitor:${monitor.id}`;

    // Remove existing repeatable job if interval changed
    await monitorQueue.removeRepeatable("check", {
      every: monitor.interval * 1000,
      jobId,
    }).catch(() => {});

    await monitorQueue.add(
      "check",
      { monitorId: monitor.id, url: monitor.url },
      {
        jobId,
        repeat: { every: monitor.interval * 1000 },
      }
    );
  }

  console.log(`[worker] Seeded ${monitors.length} monitor jobs`);
}

// ── Worker ──────────────────────────────────────────────────────────────────

const worker = new Worker<MonitorJobData>(
  "monitors",
  async (job) => {
    await processMonitor(job);
  },
  {
    connection: redisConnection,
    concurrency: 10,
  }
);

worker.on("completed", (job) => {
  console.log(`[worker] ✓ ${job.data.url} checked`);
});

worker.on("failed", (job, err) => {
  console.error(`[worker] ✗ ${job?.data?.url} failed:`, err.message);
});

// ── Graceful shutdown ───────────────────────────────────────────────────────

process.on("SIGTERM", async () => {
  console.log("[worker] Shutting down gracefully...");
  await worker.close();
  process.exit(0);
});

// Boot
seedJobs().catch(console.error);
console.log("[worker] Pulsed monitor worker started");
