"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AddMonitorModalProps {
  open: boolean;
  onClose: () => void;
}

const INTERVALS = [
  { label: "30 seconds", value: 30 },
  { label: "1 minute",   value: 60 },
  { label: "5 minutes",  value: 300 },
  { label: "10 minutes", value: 600 },
  { label: "30 minutes", value: 1800 },
];

export function AddMonitorModal({ open, onClose }: AddMonitorModalProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [interval, setInterval] = useState(60);
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), url: url.trim(), interval, isPublic }),
      });

      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to create monitor");
        return;
      }

      onClose();
      router.refresh();
      setName(""); setUrl(""); setInterval(60); setIsPublic(false);
    } catch {
      setError("Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-slate-700 bg-slate-900 text-slate-100 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">Add Monitor</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-sm text-slate-300">Name <span className="text-red-400">*</span></label>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="My API" className="border-slate-600 bg-slate-800 text-slate-100 placeholder:text-slate-500" />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-slate-300">URL <span className="text-red-400">*</span></label>
            <Input value={url} onChange={e => setUrl(e.target.value)}
              placeholder="https://api.example.com/health"
              className="border-slate-600 bg-slate-800 text-slate-100 placeholder:text-slate-500" />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-slate-300">Check interval</label>
            <div className="flex flex-wrap gap-2">
              {INTERVALS.map(i => (
                <button key={i.value} type="button" onClick={() => setInterval(i.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    interval === i.value
                      ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-400"
                      : "border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-600"
                  }`}>
                  {i.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-emerald-500" />
            <div>
              <p className="text-sm text-slate-300">Public status page</p>
              <p className="text-xs text-slate-500">Share a public URL showing this monitor&apos;s status</p>
            </div>
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}
              className="text-slate-400 hover:text-slate-200">Cancel</Button>
            <Button type="submit" disabled={!name.trim() || !url.trim() || loading}
              className="bg-emerald-500 hover:bg-emerald-600 text-white">
              {loading ? "Adding..." : "Add Monitor"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
