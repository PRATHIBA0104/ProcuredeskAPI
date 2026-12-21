"use client";

import { useState } from "react";
import { useApi } from "@/hooks/useApi";
import { formatDate } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import { WebsiteShell } from "./Shell";

interface Day { date: string; visitors: number; pageviews: number; registrations: number; enquiries: number; applications: number; feedback: number }
interface Report {
  days: number;
  timezone: string;
  totals: { visitors: number; pageviews: number; registrations: number; enquiries: number; applications: number; feedback: number; averageRating: number | null; errorsLast24h: number };
  conversion: { visitors: number; signedUp: number; rate: number };
  daily: Day[];
  topPages: { path: string; views: number }[];
  sources: { source: string; visitors: number; signups: number; rate: number }[];
  errors: { _id: string; source: string; message: string; route?: string; status?: number; createdAt: string }[];
  health: { api: string; database: string; uptimeSeconds: number };
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function uptime(s: number) {
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} days`;
}

function downloadCsv(r: Report) {
  const head = ["Date", "Visitors", "Page views", "New organizations", "Enquiries", "Applications", "Feedback"];
  const rows = r.daily.map((d) => [d.date, d.visitors, d.pageviews, d.registrations, d.enquiries, d.applications, d.feedback]);
  const csv = [head, ...rows].map((row) => row.join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `procuredesk-daily-report-${r.days}-days.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function AnalyticsView() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const { data, error, loading } = useApi<{ report: Report }>(user?.canEditSite ? "/cms/admin/analytics" : null, { days });
  const r = data?.report;
  const max = r ? Math.max(1, ...r.daily.map((d) => d.visitors)) : 1;

  return (
    <WebsiteShell
      title="Reports"
      description="Visitors, sign-ups, sources, errors and server status."
      actions={
        <div className="flex items-center gap-2">
          <select aria-label="Time range" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          {r && <Button variant="secondary" onClick={() => downloadCsv(r)}>Download CSV</Button>}
        </div>
      }
    >
      {error && <Alert>{error}</Alert>}
      {loading && !r ? (
        <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
      ) : (
        r && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Visitors" value={r.totals.visitors} hint={`${r.totals.pageviews} page views`} />
              <Stat label="New organizations" value={r.totals.registrations} hint="Registered in this period" />
              <Stat label="Visit to sign-up" value={`${r.conversion.rate}%`} hint={`${r.conversion.signedUp} of ${r.conversion.visitors} visitors`} />
              <Stat label="Average rating" value={r.totals.averageRating ?? "None yet"} hint={`${r.totals.feedback} feedback ${r.totals.feedback === 1 ? "answer" : "answers"}`} />
              <Stat label="Enquiries" value={r.totals.enquiries} />
              <Stat label="Job applications" value={r.totals.applications} />
              <Stat label="Errors, last 24 hours" value={r.totals.errorsLast24h} />
              <Stat label="Server status" value={r.health.database === "up" ? "Running" : "Database down"} hint={`Up for ${uptime(r.health.uptimeSeconds)}`} />
            </div>

            <Card>
              <CardHeader title="Day by day" description={`Days follow ${r.timezone} time. Bars show visitors. Newest first.`} />
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                      <th className="px-5 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Visitors</th>
                      <th className="px-3 py-2 font-medium">Page views</th>
                      <th className="px-3 py-2 font-medium">New organizations</th>
                      <th className="px-3 py-2 font-medium">Enquiries</th>
                      <th className="px-3 py-2 font-medium">Applications</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...r.daily].reverse().map((d) => (
                      <tr key={d.date} className="border-b border-slate-50">
                        <td className="whitespace-nowrap px-5 py-2">{formatDate(d.date)}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="w-8 tabular-nums">{d.visitors}</span>
                            <span className="h-2 rounded bg-teal-600" style={{ width: `${Math.round((d.visitors / max) * 120)}px` }} aria-hidden="true" />
                          </div>
                        </td>
                        <td className="px-3 py-2 tabular-nums">{d.pageviews}</td>
                        <td className="px-3 py-2 tabular-nums">{d.registrations}</td>
                        <td className="px-3 py-2 tabular-nums">{d.enquiries}</td>
                        <td className="px-3 py-2 tabular-nums">{d.applications}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title="Where visitors come from" description="By the first visit in this period. Add ?utm_source=name to your links to label them." />
                {r.sources.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">No visits yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {r.sources.map((s) => (
                      <li key={s.source} className="flex items-center justify-between px-5 py-2.5">
                        <span>{s.source}</span>
                        <span className="text-slate-600 tabular-nums">{s.visitors} visitors · {s.signups} signed up · {s.rate}%</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card>
                <CardHeader title="Most visited pages" />
                {r.topPages.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">No visits yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {r.topPages.map((p) => (
                      <li key={p.path} className="flex items-center justify-between px-5 py-2.5">
                        <span className="truncate">{p.path}</span>
                        <span className="tabular-nums text-slate-600">{p.views}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <Card>
              <CardHeader title="Recent errors" description="The last 20 errors from the server and from visitors' browsers. They are deleted after 30 days." />
              {r.errors.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No errors recorded.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {r.errors.map((e) => (
                    <li key={e._id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-2.5">
                      <div className="min-w-0">
                        <p className="break-words text-slate-800">{e.message}</p>
                        <p className="text-xs text-slate-500">{e.route || "No page"}{e.status ? ` · ${e.status}` : ""}</p>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <Badge tone={e.source === "server" ? "red" : "amber"}>{e.source === "server" ? "Server" : "Browser"}</Badge>
                        <p className="mt-1">{formatDate(e.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )
      )}
    </WebsiteShell>
  );
}
