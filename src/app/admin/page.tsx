"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, LogOut, Play, ShieldCheck, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";

interface AdminOverviewData {
  session: { email: string; role: string };
  health: { mode: string; connected: boolean; latencyMs: number; message: string };
  quotas: {
    dayUtc: string;
    d1: {
      estimatedRowsRead: number;
      dailyReadLimit: number;
      readUtilizationPct: number;
      estimatedRowsWritten: number;
      dailyWriteLimit: number;
      writeUtilizationPct: number;
    };
  };
  counts: {
    states: number;
    cities: number;
    stats: number;
    assessments: number;
    reports_pending: number;
  };
  ingestionJobs: Array<{
    id: string;
    adapter_name: string;
    status: string;
    records_inserted: number;
    records_deduplicated: number;
    error_message: string | null;
    started_at: string;
  }>;
  moderationQueue: Array<{
    queue_id: string;
    priority: string;
    decision: string;
    report_type: string;
    description: string;
    location_label: string | null;
    created_at: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_id: string;
    action: string;
    target_type: string;
    created_at: string;
  }>;
}

export default function AdminDashboardPage() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const authQuery = useQuery<{ authenticated: boolean; email?: string; role?: string }>({
    queryKey: ["admin-auth"],
    queryFn: async () => (await fetch("/api/admin/auth")).json(),
  });

  const overviewQuery = useQuery<AdminOverviewData>({
    queryKey: ["admin-overview"],
    enabled: Boolean(authQuery.data?.authenticated),
    queryFn: async () => {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) throw new Error("Unauthorized");
      return res.json();
    },
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      setLoginError(json.error || "Sign-in failed");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["admin-auth"] });
    await qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    await qc.invalidateQueries({ queryKey: ["admin-auth"] });
  };

  const handleTriggerIngestion = async () => {
    setActionMsg(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trigger_ingestion" }),
    });
    const json = await res.json();
    setActionMsg(res.ok ? `Ingestion completed: ${JSON.stringify(json.summary)}` : json.error);
    await qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import_csv", csvText }),
    });
    const json = await res.json();
    setActionMsg(res.ok ? `Imported: ${JSON.stringify(json.result)}` : json.error);
    if (res.ok) setCsvText("");
    await qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  const handleModeration = async (
    queueId: string,
    decision: "approved" | "rejected" | "merged_duplicate"
  ) => {
    await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queueId, decision }),
    });
    await qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  if (!authQuery.data?.authenticated) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12">
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-teal-700" />
              <h1 className="text-xl font-bold">Protected Admin Portal</h1>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Sign in with your configured administrator credentials (`ADMIN_EMAIL` &amp; `ADMIN_PASSWORD_HASH`). No default passwords exist.
            </p>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Administrator email"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
              {loginError && <p className="text-xs text-red-600">{loginError}</p>}
              <Button type="submit" className="w-full">
                Sign In
              </Button>
            </form>
          </Card>
        </div>
      </AppShell>
    );
  }

  const d = overviewQuery.data;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-teal-700" />
              RakshaMap Administration
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Signed in as {authQuery.data.email} ({authQuery.data.role})
            </p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>

        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Card>
                <p className="text-xs text-[var(--text-muted)]">Database Mode</p>
                <p className="mt-1 text-base font-bold">{d.health.mode}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{d.health.latencyMs}ms</p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--text-muted)]">Verified Crime Records</p>
                <p className="mt-1 text-2xl font-bold">{d.counts?.stats ?? 0}</p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--text-muted)]">Pending Moderation</p>
                <p className="mt-1 text-2xl font-bold">{d.counts?.reports_pending ?? 0}</p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--text-muted)]">D1 Free Read Budget</p>
                <p className="mt-1 text-base font-bold">
                  {d.quotas.d1.estimatedRowsRead.toLocaleString()} / 5M
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {d.quotas.d1.readUtilizationPct}% used today
                </p>
              </Card>
            </div>

            {actionMsg && (
              <Card className="border-teal-600/40 text-xs font-mono">{actionMsg}</Card>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Data Ingestion Controls</h2>
                  <Button size="sm" onClick={handleTriggerIngestion}>
                    <Play className="h-3.5 w-3.5" /> Run Scheduled Adapters
                  </Button>
                </div>
                <form onSubmit={handleCsvImport} className="space-y-2">
                  <label className="text-xs font-semibold block">
                    Import Verified NCRB CSV (columns: state_name,reporting_year,safety_mode,crime_category,incident_count,rate_per_lakh,source_url,publication_date)
                  </label>
                  <textarea
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder="state_name,reporting_year,safety_mode,crime_category,incident_count,rate_per_lakh,source_url,publication_date"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs font-mono"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    <Upload className="h-3.5 w-3.5" /> Validate &amp; Import CSV
                  </Button>
                </form>
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold">Community Moderation Queue</h2>
                {d.moderationQueue.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">Queue is empty.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {d.moderationQueue.map((item) => (
                      <div key={item.queue_id} className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span>{item.report_type} ({item.priority})</span>
                          <span className="uppercase">{item.decision}</span>
                        </div>
                        <p className="text-[var(--text-muted)]">{item.description}</p>
                        {item.decision === "pending" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleModeration(item.queue_id, "approved")}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => handleModeration(item.queue_id, "rejected")}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

