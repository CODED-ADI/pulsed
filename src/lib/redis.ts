import { Redis } from "@upstash/redis";

// Upstash Redis — used for caching public status pages
export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export const CACHE_KEYS = {
  statusPage: (slug: string) => `pulsed:status:${slug}`,
  monitorStats: (monitorId: string) => `pulsed:stats:${monitorId}`,
} as const;

export const CACHE_TTL = {
  statusPage: 30,    // 30 seconds — near real-time
  monitorStats: 60,  // 1 minute
} as const;
