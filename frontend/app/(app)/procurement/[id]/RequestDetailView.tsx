"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { REQUEST_LABEL, REQUEST_TONE, moneyProblem, parseMoney } from "@/lib/workflowMeta";
import type { Pagination, ProcurementRequest, RequestStatus, Vendor } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/Spinner";
import { TH, TH_RIGHT, THEAD } from "@/components/ui/controls";

const QUOTE_EDITABLE: RequestStatus[] = ["draft", "submitted", "approved"];

export function RequestDetailView({ id }: { id: string }) {
  const { canWrite, canManage } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ request: ProcurementRequest }>(`/procurement/${id}`);
  const r = data?.request;
  const vendors = useApi<{ data: Vendor[]; pagination: Pagination }>(canWrite ? "/vendors" : null, { limit: 100, sort: "name" });

  const [quote, setQuote] = useState({ vendorId: "", amount: "", deliveryDays: "", validUntil: "", notes: "" });
  const [quoteErr, setQuoteErr] = useState<{ vendorId?: string; amount?: string; deliveryDays?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState("");
  const [decision, setDecision] = useState<null | "approved" | "rejected">(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [invoice, setInvoice] = useState({ number: "", amount: "" });
  const [invoiceErr, setInvoiceErr] = useState("");

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setActionErr("");
    try {
      await fn();
      toast.success(label);
      reload();
      return true;
    } catch (err) {
      setActionErr(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (status: RequestStatus, label: string, note?: string) =>
    run(label, () => api.post(`/procurement/${id}/status`, { status, ...(note ? { note } : {}) }));

  async function addQuote(e: FormEvent) {
    e.preventDefault();
    const next = {
      vendorId: quote.vendorId ? undefined : "Choose a vendor",
      amount: moneyProblem(quote.amount, { required: true }),
      deliveryDays: quote.deliveryDays && !/^\d+$/.test(quote.deliveryDays) ? "Enter whole days" : undefined,
    };
    setQuoteErr(next);
    if (next.vendorId || next.amount || next.deliveryDays) return;
    setBusy(true);
    try {
      await api.post(`/procurement/${id}/quotes`, {
        vendorId: quote.vendorId,
        amount: parseMoney(quote.amount),
        ...(quote.deliveryDays ? { deliveryDays: Number(quote.deliveryDays) } : {}),
        ...(quote.validUntil ? { validUntil: quote.validUntil } : {}),
        ...(quote.notes.trim() ? { notes: quote.notes.trim() } : {}),
      });
      setQuote({ vendorId: "", amount: "", deliveryDays: "", validUntil: "", notes: "" });
      toast.success("Quote added");
      reload();
    } catch (err) {
      setQuoteErr({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function receive() {
    const amountProblem = invoice.amount ? moneyProblem(invoice.amount) : undefined;
    if (amountProblem) return setInvoiceErr(amountProblem);
    setInvoiceErr("");
    const po = r?.purchaseOrder;
    if (!po) return;
    const ok = await run("Order marked as received", () =>
      api.post(`/procurement/orders/${po._id}/receive`, {
        ...(invoice.number.trim() ? { invoiceNumber: invoice.number.trim() } : {}),
        ...(invoice.amount ? { invoiceAmount: parseMoney(invoice.amount) } : {}),
      }),
    );
    if (ok) setReceiving(false);
  }

  if (!r) {
    if (error) return <Alert>{error}</Alert>;
    return (
      <div className="flex justify-center py-20 text-teal-700">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  const po = r.purchaseOrder;
  const editableQuotes = canWrite && QUOTE_EDITABLE.includes(r.status);
  const usedVendors = new Set(r.quotes.map((q) => q.vendorId));

  return (
    <>
      <PageHeader
        title={r.title}
        description={`${CATEGORY_LABEL[r.category]} · estimated ${formatINR(r.estimatedCost)}${r.neededBy ? ` · needed by ${formatDate(r.neededBy)}` : ""}`}
        actions={<Badge tone={REQUEST_TONE[r.status]}>{REQUEST_LABEL[r.status]}</Badge>}
      />
      {error && <Alert>{error}</Alert>}
      {actionErr && !decision && !receiving && <Alert>{actionErr}</Alert>}

      <div aria-busy={loading} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Vendor quotes" description={r.quotes.length > 1 ? `Ranked cheapest first. The spread between highest and lowest is ${formatINR(r.comparison.spread)}.` : "Add at least one quote to submit for approval. Add more to compare."} />
            {r.quotes.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No quotes yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className={THEAD}>
                    <tr>
                      <th scope="col" className={TH}>Vendor</th>
                      <th scope="col" className={TH_RIGHT}>Quote</th>
                      <th scope="col" className={TH_RIGHT}>vs lowest</th>
                      <th scope="col" className={TH_RIGHT}>Delivery</th>
                      <th scope="col" className={TH}>Notes</th>
                      <th scope="col" className={TH}><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {r.comparison.rows.map((q) => {
                      const chosen = r.selectedQuoteId === q._id;
                      return (
                        <tr key={q._id} className={chosen ? "bg-teal-50/60" : ""}>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-slate-900">{q.vendorName}</p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {q.isLowest && r.quotes.length > 1 && <Badge tone="green">Lowest</Badge>}
                              {q.isFastest && r.quotes.length > 1 && <Badge tone="blue">Fastest</Badge>}
                              {q.withinBudget ? <Badge tone="slate">Within estimate</Badge> : <Badge tone="amber">Over estimate</Badge>}
                              {q.expired && <Badge tone="red">Expired</Badge>}
                              {chosen && <Badge tone="teal">Chosen</Badge>}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums font-medium text-slate-900">{formatINR(q.amount)}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{q.vsLowest > 0 ? `+${formatINR(q.vsLowest)}` : "—"}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{q.deliveryDays != null ? `${q.deliveryDays} days` : "—"}</td>
                          <td className="px-5 py-3.5 text-slate-600">{q.notes ?? ""}</td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex justify-end gap-2">
                              {canWrite && r.status === "approved" && !chosen && (
                                <Button size="sm" variant="secondary" disabled={busy} onClick={() => run("Quote chosen", () => api.post(`/procurement/${id}/select-quote`, { quoteId: q._id }))}>
                                  Choose
                                </Button>
                              )}
                              {editableQuotes && (
                                <Button size="sm" variant="ghost" disabled={busy} aria-label={`Remove quote from ${q.vendorName}`} onClick={() => run("Quote removed", () => api.delete(`/procurement/${id}/quotes/${q._id}`))}>
                                  Remove
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {editableQuotes && (
              <form onSubmit={addQuote} noValidate className="space-y-4 border-t border-slate-100 p-5">
                <h3 className="text-sm font-semibold text-slate-900">Add a quote</h3>
                {quoteErr.form && <Alert>{quoteErr.form}</Alert>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Vendor" value={quote.vendorId} error={quoteErr.vendorId} onChange={(e) => setQuote({ ...quote, vendorId: e.target.value })}>
                    <option value="">Choose a vendor</option>
                    {vendors.data?.data.filter((v) => !usedVendors.has(v._id)).map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </SelectField>
                  <TextField label="Quoted amount (₹)" inputMode="numeric" value={quote.amount} error={quoteErr.amount} onChange={(e) => setQuote({ ...quote, amount: e.target.value })} />
                  <TextField label="Delivery time (days)" inputMode="numeric" value={quote.deliveryDays} error={quoteErr.deliveryDays} onChange={(e) => setQuote({ ...quote, deliveryDays: e.target.value })} />
                  <TextField label="Quote valid until" type="date" value={quote.validUntil} onChange={(e) => setQuote({ ...quote, validUntil: e.target.value })} />
                </div>
                <TextAreaField label="Notes" value={quote.notes} onChange={(e) => setQuote({ ...quote, notes: e.target.value })} />
                <div className="flex justify-end">
                  <Button type="submit" loading={busy}>
                    Add quote
                  </Button>
                </div>
              </form>
            )}
          </Card>

          {r.description && (
            <Card>
              <CardHeader title="Details" />
              <p className="whitespace-pre-line p-5 text-sm text-slate-700">{r.description}</p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Next step" />
            <div className="space-y-4 p-5 text-sm">
              {r.decision && (
                <p className="text-slate-600">
                  {r.decision.outcome === "approved" ? "Approved" : "Rejected"} by {r.decision.byName ?? "a manager"}
                  {r.decision.at ? ` on ${formatDate(r.decision.at)}` : ""}.{r.decision.note ? ` “${r.decision.note}”` : ""}
                </p>
              )}
              {!canWrite && <p className="text-slate-500">Your role can view this request but not change it.</p>}

              {canWrite && r.status === "draft" && (
                <>
                  <p className="text-slate-600">Add the quotes you have, then send the request to a manager for approval.</p>
                  <Button loading={busy} onClick={() => setStatus("submitted", "Submitted for approval")}>
                    Submit for approval
                  </Button>
                </>
              )}
              {r.status === "submitted" && canManage && (
                <div className="flex gap-2">
                  <Button onClick={() => setDecision("approved")}>Approve</Button>
                  <Button variant="danger" onClick={() => setDecision("rejected")}>
                    Reject
                  </Button>
                </div>
              )}
              {r.status === "submitted" && !canManage && <p className="text-slate-500">Waiting for a manager or admin to approve.</p>}
              {canWrite && r.status === "rejected" && (
                <Button variant="secondary" loading={busy} onClick={() => setStatus("draft", "Moved back to draft")}>
                  Rework as draft
                </Button>
              )}
              {canWrite && r.status === "approved" && (
                <>
                  <p className="text-slate-600">{r.selectedQuoteId ? "Winning quote chosen. Create the purchase order to place the order." : "Choose the winning quote in the table, then create the purchase order."}</p>
                  <Button disabled={!r.selectedQuoteId} loading={busy} onClick={() => run("Purchase order created", () => api.post(`/procurement/${id}/order`))}>
                    Create purchase order
                  </Button>
                </>
              )}
              {canWrite && ["draft", "submitted", "approved"].includes(r.status) && (
                <Button variant="ghost" loading={busy} onClick={() => setStatus("cancelled", "Request cancelled")}>
                  Cancel request
                </Button>
              )}
            </div>
          </Card>

          {po && (
            <Card>
              <CardHeader title={po.poNumber} description={po.status === "received" ? "Received" : "Waiting for delivery"} />
              <dl className="space-y-2 p-5 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Vendor</dt><dd className="text-slate-900">{r.quotes.find((q) => q.vendorId === po.vendorId)?.vendorName ?? "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Amount</dt><dd className="tabular-nums text-slate-900">{formatINR(po.amount)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Ordered</dt><dd className="text-slate-900">{formatDate(po.orderedAt)}</dd></div>
                {po.receivedAt && <div className="flex justify-between"><dt className="text-slate-500">Received</dt><dd className="text-slate-900">{formatDate(po.receivedAt)}</dd></div>}
                {po.invoiceNumber && <div className="flex justify-between"><dt className="text-slate-500">Invoice</dt><dd className="text-slate-900">{po.invoiceNumber}</dd></div>}
                {po.invoiceAmount != null && <div className="flex justify-between"><dt className="text-slate-500">Invoice amount</dt><dd className="tabular-nums text-slate-900">{formatINR(po.invoiceAmount)}</dd></div>}
              </dl>
              {canWrite && po.status === "ordered" && (
                <div className="border-t border-slate-100 p-5">
                  <Button onClick={() => setReceiving(true)}>Mark as received</Button>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={decision !== null}
        title={decision === "approved" ? "Approve this request?" : "Reject this request?"}
        confirmLabel={decision === "approved" ? "Approve" : "Reject"}
        danger={decision === "rejected"}
        busy={busy}
        error={actionErr}
        onConfirm={async () => {
          if (!decision) return;
          const ok = await setStatus(decision, decision === "approved" ? "Request approved" : "Request rejected", decisionNote.trim() || undefined);
          if (ok) {
            setDecision(null);
            setDecisionNote("");
          }
        }}
        onCancel={() => {
          setDecision(null);
          setActionErr("");
        }}
      >
        <TextAreaField label="Note (optional)" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} />
      </ConfirmDialog>

      <ConfirmDialog open={receiving} title={`Receive ${po?.poNumber ?? "order"}`} confirmLabel="Mark as received" busy={busy} error={actionErr} onConfirm={receive} onCancel={() => { setReceiving(false); setActionErr(""); }}>
        <div className="space-y-4">
          <TextField label="Invoice number (optional)" value={invoice.number} onChange={(e) => setInvoice({ ...invoice, number: e.target.value })} />
          <TextField label="Invoice amount (₹, optional)" inputMode="numeric" value={invoice.amount} error={invoiceErr} onChange={(e) => setInvoice({ ...invoice, amount: e.target.value })} />
        </div>
      </ConfirmDialog>
    </>
  );
}
