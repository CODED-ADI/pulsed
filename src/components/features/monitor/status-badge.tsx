import { cn } from "@/lib/utils";
import type { MonitorStatus } from "@prisma/client";

const CONFIG: Record<MonitorStatus, { label: string; dot: string; text: string; bg: string }> = {
  UP:      { label: "Up",      dot: "bg-emerald-400 animate-pulse", text: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  DOWN:    { label: "Down",    dot: "bg-red-400",                   text: "text-red-400",     bg: "bg-red-500/10 border-red-500/20" },
  DEGRADED:{ label: "Degraded",dot: "bg-amber-400",                 text: "text-amber-400",   bg: "bg-amber-500/10 border-amber-500/20" },
  PENDING: { label: "Pending", dot: "bg-slate-400",                 text: "text-slate-400",   bg: "bg-slate-700/50 border-slate-600" },
};

export function StatusBadge({ status, size = "sm" }: { status: MonitorStatus; size?: "sm" | "lg" }) {
  const c = CONFIG[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium", c.bg, c.text, size === "lg" ? "text-sm" : "text-xs")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
      {c.label}
    </span>
  );
}
