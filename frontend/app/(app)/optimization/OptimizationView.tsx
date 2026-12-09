"use client";

import Link from "next/link";
import { useApi } from "@/hooks/useApi";
import { formatINR } from "@/lib/format";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE } from "@/lib/workflowMeta";
import type { Optimization } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/Card";
import { TH, TH_RIGHT, THEAD } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/icons";

export function OptimizationView() {
  const { data, error, loading } = useApi<Optimization>("/analytics/optimization");
  if (error) return <Alert>{error}</Alert>;
  if (!data) {
    return loading ? (
      <div className="flex justify-center py-20 text-teal-700">
        <Spinner className="h-7 w-7" />
      </div>
    ) : null;
  }
  const a = data.assumptions;

  return (
    <>
      <PageHeader title="Savings ideas" description="Places where renegotiating or consolidating could lower what you pay." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Estimated saving from ideas", value: formatINR(data.estimatedSaving), hint: "A rule-of-thumb estimate, not a quote" },
          { label: "Proposed in negotiations", value: formatINR(data.savings.proposed), hint: "From live offers" },
          { label: "Realised savings", value: formatINR(data.savings.realised), hint: "Approved negotiations only" },
        ].map((k) => (
          <Card key={k.label}>
            <div className="p-5">
              <p className="text-sm text-slate-500">{k.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{k.value}</p>
              <p className="text-xs text-slate-500">{k.hint}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Opportunities" description="Found by checking your contracts and negotiations against a few simple rules." />
          {data.opportunities.length === 0 ? (
            <EmptyState icon={<Icon name="lightbulb" />} title="No opportunities right now" description="Ideas appear when contracts near renewal without a negotiation, or when you hold overlapping contracts with the same vendor." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.opportunities.map((o) => (
                <li key={o.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{o.title}</p>
                    <p className="mt-1 text-sm text-slate-600">{o.detail}</p>
                    <p className="mt-1 text-sm text-slate-800">{o.recommendation}</p>
                    <Link href={o.link} className="mt-2 inline-block text-sm font-medium text-teal-700 hover:underline">
                      Open
                    </Link>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    {o.estimatedSaving != null ? (
                      <>
                        <p className="text-sm font-semibold tabular-nums text-slate-900">about {formatINR(o.estimatedSaving)}</p>
                        <p className="text-xs text-slate-500">estimated a year</p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">No estimate</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Estimates use fixed percentages: {a.renewalPercent}% for renegotiating at renewal, {a.consolidationPercent}% for consolidating vendors, {a.seatReviewPercent}% for reviewing seats. They are guides to prioritise, not promises from vendors.
          </p>
        </Card>

        <Card>
          <CardHeader title="Original vs proposed" description="What you pay now, against the best offer or agreed price." />
          {data.comparison.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No negotiations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className={THEAD}>
                  <tr>
                    <th scope="col" className={TH}>Negotiation</th>
                    <th scope="col" className={TH}>Status</th>
                    <th scope="col" className={TH_RIGHT}>Original</th>
                    <th scope="col" className={TH_RIGHT}>Proposed</th>
                    <th scope="col" className={TH_RIGHT}>Saving</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.comparison.map((c) => (
                    <tr key={c._id}>
                      <td className="px-5 py-3">
                        <Link href={`/negotiations/${c._id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">{c.title}</Link>
                        <p className="text-xs text-slate-500">{c.vendorName}</p>
                      </td>
                      <td className="px-5 py-3"><Badge tone={NEGOTIATION_TONE[c.status]}>{NEGOTIATION_LABEL[c.status]}</Badge></td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{formatINR(c.original)}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{c.proposed != null ? formatINR(c.proposed) : "—"}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{c.saving ? `${formatINR(c.saving)}${c.percent != null ? ` (${c.percent}%)` : ""}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {data.realisedItems.length > 0 && (
          <Card>
            <CardHeader title="Realised savings" description="Approved negotiations." />
            <ul className="divide-y divide-slate-100">
              {data.realisedItems.map((i) => (
                <li key={i._id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <Link href={`/negotiations/${i._id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">{i.title}</Link>
                    <p className="text-xs text-slate-500">{i.vendorName}</p>
                  </div>
                  <p className="font-semibold tabular-nums text-slate-900">{formatINR(i.realised)}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
