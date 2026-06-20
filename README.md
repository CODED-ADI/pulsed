<div align="center">

<img src="https://img.shields.io/badge/Pulsed-by%20HEX-10b981?style=for-the-badge&logoColor=white" alt="Pulsed by HEX" />

# Pulsed

### Real-Time Uptime Monitoring for Developers

[![Next.js](https://img.shields.io/badge/Next.js%2016-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![BullMQ](https://img.shields.io/badge/BullMQ-red?style=flat-square)](https://bullmq.io)
[![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white)](https://upstash.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://neon.tech)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

**Built by [HEX](https://github.com/CODED-ADI)**

</div>

---

## The Problem

Small businesses and indie developers need uptime monitoring but cannot justify paying for Pingdom or BetterUptime. Pulsed is a clean, deployable alternative with a developer-first UI.

---

## Features

- Real-time dashboard via Server-Sent Events — no polling, live updates
- Background worker using BullMQ job queue — pings URLs every 30s to 1hr
- Email alerts on down and recovery via Resend
- Automatic incident tracking with downtime duration
- Public status pages at /status/[slug] with Redis caching
- Response time graph (Recharts area chart, last 100 checks)
- Pause and resume monitoring without losing history
- Multi-URL monitoring per account

---

## Architecture

Two decoupled processes:

- Next.js web app (Vercel) handles the dashboard, API, and SSE stream
- BullMQ worker (Railway) runs URL pings, writes check results, fires alerts

They communicate through PostgreSQL (check results) and Redis (job queue + status page cache).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 App Router |
| Language | TypeScript |
| Job Queue | BullMQ + ioredis |
| Database | PostgreSQL via Neon |
| Cache | Redis via Upstash |
| Email | Resend |
| Auth | NextAuth.js v5 |
| Charts | Recharts |
| Styling | Tailwind CSS + shadcn/ui |
| Web Deploy | Vercel |
| Worker Deploy | Railway |

---

## Getting Started

```bash
git clone https://github.com/CODED-ADI/pulsed.git
cd pulsed
npm install
cp .env.example .env.local
# fill in .env.local
npm run db:push
```

Run both processes:

```bash
npm run dev      # Next.js on :3000
npm run worker   # BullMQ worker
```

---

## License

MIT (c) HEX
