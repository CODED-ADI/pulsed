import { Queue } from "bullmq";

// BullMQ v5 bundles its own ioredis — pass the URL string directly
// so there is no version mismatch between the two ioredis copies.
export const redisConnection = {
  url: process.env.REDIS_URL!,
  enableReadyCheck: false,
  maxRetriesPerRequest: null as null,
};

export const monitorQueue = new Queue("monitors", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 2,
    backoff: { type: "fixed", delay: 5000 },
  },
});
