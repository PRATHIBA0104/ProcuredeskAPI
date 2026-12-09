"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE, moneyProblem, parseMoney } from "@/lib/workflowMeta";
import type { Negotiation, NegotiationStatus } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/Spinner";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</dd>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function NegotiationDetailView({ id }: { id: string }) {
  const { canWrite, canManage } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ negotiation: Negotiation }>(`/negotiations/${id}`);
  const n = data?.negotiation;

  const [offer, setOffer] = useState({ party: "vendor", amount: "", note: "" });
  const [offerErr, setOfferErr] = useState<{ amount?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [finalValue, setFinalValue] = useState("");
  const [finalErr, setFinalErr] = useState("");
  const [decision, setDecision] = useState<null | "approved" | "rejected">(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [actionErr, setActionErr] = useState("");

  async function changeStatus(status: NegotiationStatus, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setActionErr("");
    try {
      await api.post(`/negotiations/${id}/status`, { status, ...extra });
      toast.success(`Negotiation ${NEGOTIATION_LABEL[status].toLowerCase()}`);
      setDecision(null);
      setDecisionNote("");
      reload();
    } catch (err) {
      setActionErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function addOffer(e: FormEvent) {
    e.preventDefault();
    const problem = moneyProblem(offer.amount, { required: true });
    if (problem) return setOfferErr({ amount: problem });
    setBusy(true);
    setOfferErr({});
    try {
      await api.post(`/negotiations/${id}/offers`, { party: offer.party, amount: parseMoney(offer.amount), ...(offer.note.trim() ? { note: offer.note.trim() } : {}) });
      setOffer({ party: offer.party, amount: "", note: "" });
      toast.success("Offer recorded");
      reload();
    } catch (err) {
      setOfferErr({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  function markAgreed() {
    const problem = moneyProblem(finalValue, { required: true });
    if (problem) return setFinalErr(problem);
    setFinalErr("");
    void changeStatus("agreed", { finalValue: parseMoney(finalValue) });
  }

  if (!n) {
    if (error) return <Alert>{error}</Alert>;
    return (
      <div className="flex justify-center py-20 text-teal-700">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  const open = n.status === "in_progress";
  const lastVendorOffer = [...n.offers].reverse().find((o) => o.party === "vendor");

  return (
    <>
      <PageHeader
        title={n.title}
        description={`${n.vendor?.name ?? "Vendor"}${n.contract ? ` · ${n.contract.title}` : ""}`}
        actions={<Badge tone={NEGOTIATION_TONE[n.status]}>{NEGOTIATION_LABEL[n.status]}</Badge>}
      />
      {error && <Alert>{error}</Alert>}
      {actionErr && <Alert>{actionErr}</Alert>}
      <div aria-busy={loading} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Numbers" description="All values are per year, in rupees." />
            <dl className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
              <Stat label="Current" value={formatINR(n.baselineValue)} />
              <Stat label="Target" value={n.targetValue ? formatINR(n.targetValue) : "Not set"} />
              <Stat label="Market benchmark" value={n.benchmarkValue ? formatINR(n.benchmarkValue) : "Not set"} />
              <Stat label="Latest vendor offer" value={lastVendorOffer ? formatINR(lastVendorOffer.amount) : "None yet"} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Offers" description="Newest first." />
            {n.offers.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No offers yet. Start the negotiation, then record each offer and counter-offer here.</p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {[...n.offers].reverse().map((o) => (
                  <li key={o._id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{o.party === "vendor" ? "Vendor offered" : "We countered"}</p>
                      <p className="text-xs text-slate-500">
                        {formatDate(o.createdAt)}
                        {o.createdByName ? ` · ${o.createdByName}` : ""}
                      </p>
                      {o.note && <p className="mt-1 text-sm text-slate-600">{o.note}</p>}
                    </div>
                    <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-slate-900">{formatINR(o.amount)}</p>
                  </li>
                ))}
              </ol>
            )}
            {canWrite && open && (
              <form onSubmit={addOffer} noValidate className="space-y-4 border-t border-slate-100 p-5">
                <h3 className="text-sm font-semibold text-slate-900">Record an offer</h3>
                {offerErr.form && <Alert>{offerErr.form}</Alert>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="From" value={offer.party} onChange={(e) => setOffer({ ...offer, party: e.target.value })}>
                    <option value="vendor">Vendor</option>
                    <option value="us">Us (counter-offer)</option>
                  </SelectField>
                  <TextField label="Amount a year (₹)" inputMode="numeric" value={offer.amount} error={offerErr.amount} onChange={(e) => setOffer({ ...offer, amount: e.target.value })} />
                </div>
                <TextAreaField label="Note" value={offer.note} onChange={(e) => setOffer({ ...offer, note: e.target.value })} />
                <div className="flex justify-end">
                  <Button type="submit" loading={busy}>
                    Record offer
                  </Button>
                </div>
              </form>
            )}
          </Card>

          {n.notes && (
            <Card>
              <CardHeader title="Notes" />
              <p className="whitespace-pre-line p-5 text-sm text-slate-700">{n.notes}</p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Savings" description="Compared with the current annual value." />
            <dl className="space-y-4 p-5">
              <Stat label="Potential (if target is met)" value={formatINR(n.savings.potential)} />
              <Stat label="Proposed (best offer or agreed)" value={formatINR(n.savings.proposed)} hint={n.savings.percent ? `${n.savings.percent}% below current` : undefined} />
              <Stat label="Realised (approved only)" value={formatINR(n.savings.realised)} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Next step" />
            <div className="space-y-4 p-5 text-sm">
              {n.decision && (
                <p className="text-slate-600">
                  {n.decision.outcome === "approved" ? "Approved" : "Rejected"} by {n.decision.byName ?? "a manager"}
                  {n.decision.at ? ` on ${formatDate(n.decision.at)}` : ""}.{n.decision.note ? ` “${n.decision.note}”` : ""}
                </p>
              )}
              {n.status === "agreed" && n.finalValue != null && <p className="text-slate-600">Agreed value: <strong>{formatINR(n.finalValue)}</strong> a year.</p>}

              {!canWrite && <p className="text-slate-500">Your role can view this negotiation but not change it.</p>}

              {canWrite && n.status === "draft" && (
                <Button loading={busy} onClick={() => changeStatus("in_progress")}>
                  Start negotiating
                </Button>
              )}
              {canWrite && open && (
                <div className="space-y-3">
                  <TextField label="Agreed value a year (₹)" inputMode="numeric" value={finalValue} error={finalErr} onChange={(e) => setFinalValue(e.target.value)} hint="Enter the price both sides settled on." />
                  <Button loading={busy} onClick={markAgreed}>
                    Mark as agreed
                  </Button>
                </div>
              )}
              {n.status === "agreed" && canManage && (
                <div className="flex gap-2">
                  <Button onClick={() => setDecision("approved")}>Approve</Button>
                  <Button variant="danger" onClick={() => setDecision("rejected")}>
                    Reject
                  </Button>
                </div>
              )}
              {n.status === "agreed" && !canManage && <p className="text-slate-500">Waiting for a manager or admin to approve.</p>}
              {canWrite && n.status === "rejected" && (
                <Button variant="secondary" loading={busy} onClick={() => changeStatus("in_progress")}>
                  Reopen negotiation
                </Button>
              )}
              {canWrite && ["draft", "in_progress"].includes(n.status) && (
                <Button variant="ghost" loading={busy} onClick={() => changeStatus("cancelled")}>
                  Cancel negotiation
                </Button>
              )}
            </div>
          </Card>

          {n.contract && (
            <Card>
              <CardHeader title="Contract" />
              <div className="p-5 text-sm">
                <Link href={`/contracts/${n.contract._id}`} className="font-medium text-teal-700 hover:underline">
                  {n.contract.title}
                </Link>
                <p className="text-slate-500">Ends {formatDate(n.contract.endDate)}</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={decision !== null}
        title={decision === "approved" ? "Approve this negotiation?" : "Reject this negotiation?"}
        confirmLabel={decision === "approved" ? "Approve" : "Reject"}
        danger={decision === "rejected"}
        busy={busy}
        error={actionErr}
        onConfirm={() => decision && changeStatus(decision, decisionNote.trim() ? { note: decisionNote.trim() } : {})}
        onCancel={() => setDecision(null)}
      >
        <p className="mb-3 text-sm text-slate-600">
          {decision === "approved" ? `Approving records ${formatINR(n.savings.proposed)} a year as saved.` : "The negotiation can be reopened afterwards."}
        </p>
        <TextAreaField label="Note (optional)" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}
