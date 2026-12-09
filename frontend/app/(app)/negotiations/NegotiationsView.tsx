"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { useDebounced } from "@/hooks/useDebounced";
import { formatINR } from "@/lib/format";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE } from "@/lib/workflowMeta";
import type { Negotiation, NegotiationStatus, Pagination as PageInfo } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader } from "@/components/ui/Card";
import { CONTROL, TH, TH_RIGHT, THEAD } from "@/components/ui/controls";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/icons";

interface ListResponse {
  data: Negotiation[];
  pagination: PageInfo;
}

export function NegotiationsView() {
  const { canWrite } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const { data, error, loading } = useApi<ListResponse>("/negotiations", { search: debounced, status, page, limit: 10 });
  const filtered = Boolean(search || status);

  return (
    <>
      <PageHeader
        title="Negotiations"
        description="Track offers and counter-offers with each vendor, and what they save."
        actions={
          canWrite && (
            <LinkButton href="/negotiations/new">
              <Icon name="plus" className="h-4 w-4" /> New negotiation
            </LinkButton>
          )
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title"
              aria-label="Search negotiations"
              className={`${CONTROL} w-full pl-9`}
            />
          </div>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={CONTROL}
          >
            <option value="">All statuses</option>
            {(Object.keys(NEGOTIATION_LABEL) as NegotiationStatus[]).map((s) => (
              <option key={s} value={s}>
                {NEGOTIATION_LABEL[s]}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="p-4">
            <Alert>{error}</Alert>
          </div>
        )}
        {!data && loading ? (
          <div className="flex justify-center py-16 text-teal-700">
            <Spinner className="h-7 w-7" />
          </div>
        ) : data && data.data.length === 0 ? (
          <EmptyState
            icon={<Icon name="scale" />}
            title={filtered ? "No negotiations match your filters" : "No negotiations yet"}
            description={filtered ? "Try a different search or clear the filters." : "Open a negotiation before a renewal to try to bring the price down."}
            action={!filtered && canWrite ? <LinkButton href="/negotiations/new">New negotiation</LinkButton> : undefined}
          />
        ) : (
          data && (
            <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className={THEAD}>
                    <tr>
                      <th scope="col" className={TH}>Negotiation</th>
                      <th scope="col" className={TH}>Status</th>
                      <th scope="col" className={TH_RIGHT}>Current a year</th>
                      <th scope="col" className={TH_RIGHT}>Target</th>
                      <th scope="col" className={TH_RIGHT}>Offers</th>
                      <th scope="col" className={TH_RIGHT}>Saving</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.data.map((n) => {
                      const saving = n.status === "approved" ? n.savings.realised : n.savings.proposed;
                      return (
                        <tr key={n._id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5">
                            <Link href={`/negotiations/${n._id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">
                              {n.title}
                            </Link>
                            <p className="text-xs text-slate-500">{n.vendor?.name}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone={NEGOTIATION_TONE[n.status]}>{NEGOTIATION_LABEL[n.status]}</Badge>
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{formatINR(n.baselineValue)}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{formatINR(n.targetValue)}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{n.offerCount ?? 0}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{saving ? formatINR(saving) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination info={data.pagination} onPage={setPage} noun="negotiations" />
            </div>
          )
        )}
      </Card>
    </>
  );
}
