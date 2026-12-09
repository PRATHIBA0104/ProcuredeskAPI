"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { useDebounced } from "@/hooks/useDebounced";
import { formatDate, formatINR } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { REQUEST_LABEL, REQUEST_TONE } from "@/lib/workflowMeta";
import type { Pagination as PageInfo, ProcurementRequest, PurchaseOrder, RequestStatus } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader } from "@/components/ui/Card";
import { CONTROL, TH, TH_RIGHT, THEAD } from "@/components/ui/controls";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/icons";

type Tab = "requests" | "orders";

function Loading() {
  return (
    <div className="flex justify-center py-16 text-teal-700">
      <Spinner className="h-7 w-7" />
    </div>
  );
}

function Requests() {
  const { canWrite } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const { data, error, loading } = useApi<{ data: ProcurementRequest[]; pagination: PageInfo }>("/procurement", { search: debounced, status, page, limit: 10 });
  const filtered = Boolean(search || status);

  return (
    <>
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
            aria-label="Search requests"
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
          {(Object.keys(REQUEST_LABEL) as RequestStatus[]).map((s) => (
            <option key={s} value={s}>
              {REQUEST_LABEL[s]}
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
        <Loading />
      ) : data && data.data.length === 0 ? (
        <EmptyState
          icon={<Icon name="cart" />}
          title={filtered ? "No requests match your filters" : "No purchase requests yet"}
          description={filtered ? "Try a different search or clear the filters." : "Raise a request, collect quotes, and get it approved before you buy."}
          action={!filtered && canWrite ? <LinkButton href="/procurement/new">New request</LinkButton> : undefined}
        />
      ) : (
        data && (
          <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className={THEAD}>
                  <tr>
                    <th scope="col" className={TH}>Request</th>
                    <th scope="col" className={TH}>Category</th>
                    <th scope="col" className={TH}>Status</th>
                    <th scope="col" className={TH_RIGHT}>Estimate</th>
                    <th scope="col" className={TH_RIGHT}>Quotes</th>
                    <th scope="col" className={TH_RIGHT}>Lowest quote</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.data.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <Link href={`/procurement/${r._id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">
                          {r.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {r.requestedByName ? `By ${r.requestedByName}` : ""}
                          {r.neededBy ? ` · needed by ${formatDate(r.neededBy)}` : ""}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{CATEGORY_LABEL[r.category]}</td>
                      <td className="px-5 py-3.5">
                        <Badge tone={REQUEST_TONE[r.status]}>{REQUEST_LABEL[r.status]}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{formatINR(r.estimatedCost)}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{r.quoteCount ?? 0}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{r.lowestQuote != null ? formatINR(r.lowestQuote) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination info={data.pagination} onPage={setPage} noun="requests" />
          </div>
        )
      )}
    </>
  );
}

function Orders() {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi<{ data: PurchaseOrder[]; pagination: PageInfo }>("/procurement/orders", { page, limit: 10 });
  if (error) return <div className="p-4"><Alert>{error}</Alert></div>;
  if (!data) return loading ? <Loading /> : null;
  if (data.data.length === 0) {
    return <EmptyState icon={<Icon name="cart" />} title="No purchase orders yet" description="An order is created when an approved request is ordered from its winning vendor." />;
  }
  return (
    <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className={THEAD}>
            <tr>
              <th scope="col" className={TH}>Order</th>
              <th scope="col" className={TH}>Vendor</th>
              <th scope="col" className={TH}>Status</th>
              <th scope="col" className={TH}>Ordered</th>
              <th scope="col" className={TH_RIGHT}>Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.data.map((o) => (
              <tr key={o._id} className="hover:bg-slate-50">
                <td className="px-5 py-3.5">
                  <Link href={`/procurement/${o.requestId}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">
                    {o.poNumber}
                  </Link>
                  <p className="text-xs text-slate-500">{o.title}</p>
                </td>
                <td className="px-5 py-3.5 text-slate-700">{o.vendorName}</td>
                <td className="px-5 py-3.5">
                  <Badge tone={o.status === "received" ? "teal" : "blue"}>{o.status === "received" ? "Received" : "Ordered"}</Badge>
                </td>
                <td className="px-5 py-3.5 text-slate-700">{formatDate(o.orderedAt)}</td>
                <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{formatINR(o.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination info={data.pagination} onPage={setPage} noun="orders" />
    </div>
  );
}

export function ProcurementView() {
  const { canWrite } = useAuth();
  const [tab, setTab] = useState<Tab>("requests");
  const tabClass = (t: Tab) => `border-b-2 px-4 py-3 text-sm font-medium ${tab === t ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"}`;

  return (
    <>
      <PageHeader
        title="Procurement"
        description="Purchase requests, vendor quotes, approvals and orders."
        actions={
          canWrite && (
            <LinkButton href="/procurement/new">
              <Icon name="plus" className="h-4 w-4" /> New request
            </LinkButton>
          )
        }
      />
      <Card>
        <div role="tablist" className="flex border-b border-slate-200 px-2">
          <button role="tab" type="button" aria-selected={tab === "requests"} className={tabClass("requests")} onClick={() => setTab("requests")}>
            Requests
          </button>
          <button role="tab" type="button" aria-selected={tab === "orders"} className={tabClass("orders")} onClick={() => setTab("orders")}>
            Purchase orders
          </button>
        </div>
        {tab === "requests" ? <Requests /> : <Orders />}
      </Card>
    </>
  );
}
