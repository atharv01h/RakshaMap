"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Flag, LocateFixed } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";

function ReportFormContent() {
  const sp = useSearchParams();
  const [reportType, setReportType] = useState("broken_streetlight");
  const [lat, setLat] = useState(sp.get("lat") || "28.6139");
  const [lng, setLng] = useState(sp.get("lng") || "77.2090");
  const [locationLabel, setLocationLabel] = useState("");
  const [description, setDescription] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const approvedQuery = useQuery<{
    approvedObservations: Array<{
      id: string;
      report_type: string;
      description: string;
      location_label: string | null;
      created_at: string;
    }>;
  }>({
    queryKey: ["approved-reports"],
    queryFn: async () => {
      const res = await fetch("/api/reports");
      return res.json();
    },
  });

  const handleUseGps = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude.toFixed(5));
      setLng(pos.coords.longitude.toFixed(5));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType,
          lat: Number(lat),
          lng: Number(lng),
          locationLabel: locationLabel || undefined,
          description,
          isAnonymous,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: json.error || "Submission rejected." });
      } else {
        setFeedback({ ok: true, msg: json.message });
        setDescription("");
      }
    } catch {
      setFeedback({ ok: false, msg: "Network error submitting report." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Flag className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          Community Safety &amp; Infrastructure Reporting
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Submit infrastructure issues, safety concerns, or map/data corrections. Submissions undergo moderator review and never directly alter official crime statistics. Do not include personal names, phone numbers, or accusations against identifiable individuals.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-type" className="text-xs font-semibold">
              Observation Category
            </label>
            <select
              id="report-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            >
              <option value="broken_streetlight">Broken / Missing Streetlights</option>
              <option value="poor_pedestrian_infra">Poor Pedestrian Infrastructure / Footpath</option>
              <option value="harassment_concern">Public Harassment Concern (No PII)</option>
              <option value="unsafe_road_condition">Unsafe Road / Blind Corner</option>
              <option value="incorrect_map_info">Incorrect Map Information</option>
              <option value="incorrect_safety_classification">Request Safety Classification Correction</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>
            <div className="flex items-end">
              <Button type="button" variant="secondary" className="w-full" onClick={handleUseGps}>
                <LocateFixed className="h-4 w-4" /> Use GPS
              </Button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Locality / Landmark (Optional)</label>
            <input
              type="text"
              maxLength={160}
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="e.g., Near Central Bus Stand outer road"
              className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">
              Observation Details (min 12 chars, no PII or individual accusations)
            </label>
            <textarea
              required
              minLength={12}
              maxLength={1000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the street lighting, pedestrian infrastructure, or correction needed..."
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs min-h-[36px]">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
            />
            Submit anonymously (recommended)
          </label>

          {feedback && (
            <div
              className={`rounded-xl border p-3 text-xs ${
                feedback.ok
                  ? "border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : "border-red-500/40 bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-200"
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <Button type="submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Observation for Moderation"}
          </Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-teal-700" />
          Recently Approved Community Observations
        </h2>
        {(approvedQuery.data?.approvedObservations ?? []).length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No community observations have been approved yet.
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {approvedQuery.data!.approvedObservations.map((obs) => (
              <li key={obs.id} className="rounded-xl bg-[var(--surface-muted)] p-3">
                <p className="font-semibold capitalize">
                  {obs.report_type.replaceAll("_", " ")}
                  {obs.location_label ? ` — ${obs.location_label}` : ""}
                </p>
                <p className="mt-1 text-[var(--text-muted)]">{obs.description}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function ReportPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-8 text-sm">Loading reporting form...</div>}>
        <ReportFormContent />
      </Suspense>
    </AppShell>
  );
}

