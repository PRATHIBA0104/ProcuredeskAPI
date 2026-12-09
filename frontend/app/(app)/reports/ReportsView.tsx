"use client";

import { useState } from "react";
import { useApi } from "@/hooks/useApi";
import { downloadFile, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { Report } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { CONTROL, TH, THEAD } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/Spinner";

const TYPES = [
  { id: "vendors", name: "Vendors", about: "Every vendor with its active contracts and annual value." },
  { id: "contracts", name: "Contracts", about: "All contracts with dates, notice deadlines and values." },
  { id: "renewals", name: "Renewals", about: "Live contracts, soonest notice deadline first." },
  { id: "negotiations", name: "Negotiations", about: "Status, target and agreed value of each negotiation." },
  { id: "spend", name: "Spend", about: "Monthly spend for a year against the year before." },
  { id: "savings", name: "Savings", about: "Potential, proposed and realised savings per negotiation." },
] as const;

const isMoney = (label: string) => label.includes("INR");

export function ReportsView() {
  const thisYear = new Date().getFullYear();
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("contracts");
  const [year, setYear] = useState(thisYear);
  const [dlError, setDlError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const { data, error, loading } = useApi<Report>(`/analytics/reports/${type}`, { year });
  const current = TYPES.find((t) => t.id === type)!;

  async function download() {
    setDownloading(true);
    setDlError("");
    try {
      await downloadFile(`/analytics/reports/${type}?format=csv&year=${year}`, `procuredesk-${type}.csv`);
    } catch (err) {
      setDlError(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader title="Reports" description="Preview a report here, then download it as a CSV file that opens in Excel." />
      <div className="grid gap-6 lg:grid-cols-4">
        <nav aria-label="Report type" className="space-y-1 lg:col-span-1">
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === type}
              onClick={() => setType(t.id)}
              className={`block w-full rounded-lg px-3 py-2.5 text-left ${t.id === type ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200" : "text-slate-700 hover:bg-slate-100"}`}
            >
              <span className="block text-sm font-medium">{t.name}</span>
              <span className="block text-xs text-slate-500">{t.about}</span>
            </button>
          ))}
        </nav>

        <Card className="min-w-0 lg:col-span-3">
          <CardHeader
            title={data?.title ?? `${current.name} report`}
            description={data ? `${data.rows.length} ${data.rows.length === 1 ? "row" : "rows"}` : undefined}
            action={
              <div className="flex items-center gap-2">
                {type === "spend" && (
                  <select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className={CONTROL}>
                    {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                )}
                <Button loading={downloading} onClick={download}>
                  Download CSV
                </Button>
              </div>
            }
          />
          {(error || dlError) && <div className="p-4"><Alert>{error || dlError}</Alert></div>}
          {!data ? (
            loading && (
              <div className="flex justify-center py-16 text-teal-700">
                <Spinner className="h-7 w-7" />
              </div>
            )
          ) : data.rows.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">Nothing to report yet. Add data and it will show up here.</p>
          ) : (
            <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className={THEAD}>
                  <tr>
                    {data.columns.map((c) => (
                      <th key={c.key} scope="col" className={`${TH} whitespace-nowrap ${isMoney(c.label) ? "text-right" : ""}`}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rows.slice(0, 50).map((row, i) => (
                    <tr key={i}>
                      {data.columns.map((c) => (
                        <td key={c.key} className={`px-5 py-3 text-slate-700 ${isMoney(c.label) ? "text-right tabular-nums" : ""}`}>
                          {isMoney(c.label) && typeof row[c.key] === "number" ? formatINR(row[c.key] as number) : (row[c.key] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.rows.length > 50 && <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Showing the first 50 rows. The CSV has all {data.rows.length}.</p>}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
