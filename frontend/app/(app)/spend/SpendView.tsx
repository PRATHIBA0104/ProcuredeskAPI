"use client";

import { useState } from "react";
import { useApi } from "@/hooks/useApi";
import { formatINR, formatINRCompact } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import type { SpendSummary } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { CONTROL, TH, TH_RIGHT, THEAD } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/Spinner";

function Bars({ s }: { s: SpendSummary }) {
  const W = 720;
  const H = 220;
  const pad = { l: 8, r: 8, t: 12, b: 24 };
  const max = Math.max(1, ...s.months.map((m) => m.total), ...s.previousYear.months);
  const slot = (W - pad.l - pad.r) / 12;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const label = `Monthly spend for ${s.year}, total ${formatINR(s.totals.total)}`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#cbd5e1" />
        {s.months.map((m, i) => {
          const x = pad.l + i * slot;
          const bw = slot * 0.5;
          const cy = y(m.contracts);
          const ty = y(m.total);
          return (
            <g key={m.month}>
              <title>{`${m.label} ${s.year}: ${formatINR(m.total)} (contracts ${formatINR(m.contracts)}, purchase orders ${formatINR(m.purchases)})`}</title>
              <rect x={x + slot * 0.25} y={cy} width={bw} height={y(0) - cy} fill="#0f766e" />
              <rect x={x + slot * 0.25} y={ty} width={bw} height={cy - ty} fill="#d97706" />
              <line x1={x + slot * 0.1} x2={x + slot * 0.9} y1={y(s.previousYear.months[i])} y2={y(s.previousYear.months[i])} stroke="#475569" strokeWidth={2} strokeDasharray="3 2" />
              <text x={x + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748b">{m.label}</text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal-700" /> Contracts</li>
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Purchase orders</li>
        <li className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-slate-600" /> {s.previousYear.year} total</li>
      </ul>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { key: string; name: string; sub?: string; total: number; share: number }[] }) {
  return (
    <Card>
      <CardHeader title={title} />
      {rows.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">No spend recorded for this year.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className={THEAD}>
              <tr>
                <th scope="col" className={TH}>Name</th>
                <th scope="col" className={TH_RIGHT}>Spend</th>
                <th scope="col" className={TH_RIGHT}>Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900">{r.name}</p>
                    {r.sub && <p className="text-xs text-slate-500">{r.sub}</p>}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-slate-700">{formatINR(r.total)}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-slate-700">{r.share}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function SpendView() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const { data, error, loading } = useApi<SpendSummary>("/analytics/spend", { year });
  const years = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2];

  return (
    <>
      <PageHeader
        title="Spend analysis"
        description="Where the money goes, by month, vendor, category and contract."
        actions={
          <select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className={CONTROL}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        }
      />
      {error && <Alert>{error}</Alert>}
      {!data ? (
        loading && (
          <div className="flex justify-center py-20 text-teal-700">
            <Spinner className="h-7 w-7" />
          </div>
        )
      ) : (
        <div className={`space-y-6 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: `Total spend ${data.year}`, value: formatINRCompact(data.totals.total) },
              { label: "From contracts", value: formatINRCompact(data.totals.contracts) },
              { label: "From purchase orders", value: formatINRCompact(data.totals.purchases) },
            ].map((k) => (
              <Card key={k.label}>
                <div className="p-5">
                  <p className="text-sm text-slate-500">{k.label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{k.value}</p>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader
              title="Spend by month"
              description={
                data.comparison.changePercent == null
                  ? `No spend recorded for ${data.previousYear.year} to compare with.`
                  : `${Math.abs(data.comparison.changePercent)}% ${data.comparison.change >= 0 ? "more" : "less"} than ${data.previousYear.year} (${formatINR(Math.abs(data.comparison.change))}).`
              }
            />
            <div className="p-5">
              <Bars s={data} />
            </div>
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Breakdown title="By vendor" rows={data.byVendor.map((v) => ({ key: v.vendorId, name: v.name, total: v.total, share: v.share }))} />
            <Breakdown title="By category" rows={data.byCategory.map((c) => ({ key: c.category, name: CATEGORY_LABEL[c.category], total: c.total, share: c.share }))} />
          </div>
          <Breakdown title="By contract" rows={data.byContract.map((c) => ({ key: c.contractId, name: c.title, sub: c.vendorName, total: c.total, share: c.share }))} />
          <p className="text-xs text-slate-500">
            How this is measured: each contract&apos;s annual value is spread evenly across the days it is active, and purchase orders count in the month they were ordered. It is an estimate from contract values, not from invoices.
          </p>
        </div>
      )}
    </>
  );
}
