import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { REQUEST_LABEL, REQUEST_TONE, moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { formatDate, formatINR, isIsoDate } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { ProcurementRequest, RequestStatus, Vendor } from "@/types";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, ErrorState, FormSheet, ListRow, Loading, Muted, Row, Screen, SelectField, Term, TermGrid, TextField } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

const QUOTE_EDITABLE: RequestStatus[] = ["draft", "submitted", "approved"];
const BLANK_QUOTE = { vendorId: "", amount: "", deliveryDays: "", validUntil: "", notes: "" };

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { canWrite, canManage } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ request: ProcurementRequest }>(`/procurement/${id}`);
  const r = data?.request;
  const vendors = useApi<{ data: Vendor[] }>(canWrite ? "/vendors" : null, { limit: 100, sort: "name" });

  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState(BLANK_QUOTE);
  const [quoteErr, setQuoteErr] = useState<{ vendorId?: string; amount?: string; deliveryDays?: string; validUntil?: string; form?: string }>({});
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

  async function addQuote() {
    const next = {
      vendorId: quote.vendorId ? undefined : "Choose a vendor",
      amount: moneyProblem(quote.amount, { required: true }),
      deliveryDays: quote.deliveryDays && !/^\d+$/.test(quote.deliveryDays) ? "Enter whole days" : undefined,
      validUntil: quote.validUntil && !isIsoDate(quote.validUntil) ? "Enter a valid date as YYYY-MM-DD" : undefined,
    };
    setQuoteErr(next);
    if (next.vendorId || next.amount || next.deliveryDays || next.validUntil) return;
    setBusy(true);
    try {
      await api.post(`/procurement/${id}/quotes`, {
        vendorId: quote.vendorId,
        amount: parseMoney(quote.amount),
        ...(quote.deliveryDays ? { deliveryDays: Number(quote.deliveryDays) } : {}),
        ...(quote.validUntil ? { validUntil: quote.validUntil } : {}),
        ...(quote.notes.trim() ? { notes: quote.notes.trim() } : {}),
      });
      setQuote(BLANK_QUOTE);
      setQuoteOpen(false);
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
    return (
      <Screen>
        <Title>Request</Title>
        {error ? <ErrorState message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );
  }

  const po = r.purchaseOrder;
  const editableQuotes = canWrite && QUOTE_EDITABLE.includes(r.status);
  const usedVendors = new Set(r.quotes.map((q) => q.vendorId));

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Title>Request</Title>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>{r.title}</Text>
        <Row>
          <Muted>{`${CATEGORY_LABEL[r.category]} · estimated ${formatINR(r.estimatedCost)}${r.neededBy ? ` · needed by ${formatDate(r.neededBy)}` : ""}`}</Muted>
        </Row>
        <Badge tone={REQUEST_TONE[r.status]}>{REQUEST_LABEL[r.status]}</Badge>
      </View>
      {error ? <Alert>{error}</Alert> : null}
      {actionErr && !decision && !receiving ? <Alert>{actionErr}</Alert> : null}

      <Card>
        <CardHeader title="Next step" />
        <View style={{ padding: space.lg, gap: space.md }}>
          {r.decision ? (
            <Muted>
              {r.decision.outcome === "approved" ? "Approved" : "Rejected"} by {r.decision.byName ?? "a manager"}
              {r.decision.at ? ` on ${formatDate(r.decision.at)}` : ""}.{r.decision.note ? ` “${r.decision.note}”` : ""}
            </Muted>
          ) : null}
          {!canWrite ? <Muted>Your role can view this request but not change it.</Muted> : null}
          {canWrite && r.status === "draft" && (
            <>
              <Muted>Add the quotes you have, then send the request to a manager for approval.</Muted>
              <Button title="Submit for approval" loading={busy} onPress={() => setStatus("submitted", "Submitted for approval")} />
            </>
          )}
          {r.status === "submitted" && canManage && (
            <Row>
              <Button title="Approve" onPress={() => { setActionErr(""); setDecision("approved"); }} style={{ flex: 1 }} />
              <Button title="Reject" variant="danger" onPress={() => { setActionErr(""); setDecision("rejected"); }} style={{ flex: 1 }} />
            </Row>
          )}
          {r.status === "submitted" && !canManage ? <Muted>Waiting for a manager or admin to approve.</Muted> : null}
          {canWrite && r.status === "rejected" && <Button title="Rework as draft" variant="secondary" loading={busy} onPress={() => setStatus("draft", "Moved back to draft")} />}
          {canWrite && r.status === "approved" && (
            <>
              <Muted>{r.selectedQuoteId ? "Winning quote chosen. Create the purchase order to place the order." : "Choose the winning quote below, then create the purchase order."}</Muted>
              <Button title="Create purchase order" disabled={!r.selectedQuoteId} loading={busy} onPress={() => run("Purchase order created", () => api.post(`/procurement/${id}/order`))} />
            </>
          )}
          {canWrite && ["draft", "submitted", "approved"].includes(r.status) && <Button title="Cancel request" variant="ghost" loading={busy} onPress={() => setStatus("cancelled", "Request cancelled")} />}
        </View>
      </Card>

      <Card>
        <CardHeader
          title="Vendor quotes"
          description={r.quotes.length > 1 ? `Ranked cheapest first. Spread between highest and lowest: ${formatINR(r.comparison.spread)}.` : "Add at least one quote to submit for approval. Add more to compare."}
        />
        {editableQuotes && (
          <View style={{ padding: space.lg, paddingBottom: 0 }}>
            <Button title="Add a quote" icon="add" variant="secondary" onPress={() => { setQuoteErr({}); setQuoteOpen(true); }} />
          </View>
        )}
        {r.quotes.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No quotes yet.</Muted>
          </View>
        ) : (
          r.comparison.rows.map((q) => {
            const chosen = r.selectedQuoteId === q._id;
            return (
              <ListRow key={q._id}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{q.vendorName}</Text>
                  <Text style={{ fontWeight: "700", color: colors.text }}>{formatINR(q.amount)}</Text>
                </Row>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {q.isLowest && r.quotes.length > 1 && <Badge tone="green">Lowest</Badge>}
                  {q.isFastest && r.quotes.length > 1 && <Badge tone="blue">Fastest</Badge>}
                  {q.withinBudget ? <Badge tone="slate">Within estimate</Badge> : <Badge tone="amber">Over estimate</Badge>}
                  {q.expired && <Badge tone="red">Expired</Badge>}
                  {chosen && <Badge tone="teal">Chosen</Badge>}
                </View>
                <Muted>
                  {q.vsLowest > 0 ? `+${formatINR(q.vsLowest)} vs lowest` : "Lowest price"}
                  {q.deliveryDays != null ? ` · ${q.deliveryDays} days delivery` : ""}
                </Muted>
                {q.notes ? <Muted>{q.notes}</Muted> : null}
                <Row style={{ marginTop: 4 }}>
                  {canWrite && r.status === "approved" && !chosen && (
                    <Button title="Choose" small variant="secondary" disabled={busy} onPress={() => run("Quote chosen", () => api.post(`/procurement/${id}/select-quote`, { quoteId: q._id }))} />
                  )}
                  {editableQuotes && (
                    <Button title="Remove" small variant="ghost" disabled={busy} onPress={() => run("Quote removed", () => api.delete(`/procurement/${id}/quotes/${q._id}`))} />
                  )}
                </Row>
              </ListRow>
            );
          })
        )}
      </Card>

      {po && (
        <Card>
          <CardHeader title={po.poNumber} description={po.status === "received" ? "Received" : "Waiting for delivery"} />
          <TermGrid>
            <Term label="Vendor">{r.quotes.find((q) => q.vendorId === po.vendorId)?.vendorName ?? "—"}</Term>
            <Term label="Amount">{formatINR(po.amount)}</Term>
            <Term label="Ordered">{formatDate(po.orderedAt)}</Term>
            {po.receivedAt ? <Term label="Received">{formatDate(po.receivedAt)}</Term> : null}
            {po.invoiceNumber ? <Term label="Invoice">{po.invoiceNumber}</Term> : null}
            {po.invoiceAmount != null ? <Term label="Invoice amount">{formatINR(po.invoiceAmount)}</Term> : null}
          </TermGrid>
          {canWrite && po.status === "ordered" && (
            <View style={{ padding: space.lg, paddingTop: 0 }}>
              <Button title="Mark as received" onPress={() => { setActionErr(""); setReceiving(true); }} />
            </View>
          )}
        </Card>
      )}

      {r.description ? (
        <Card>
          <CardHeader title="Details" />
          <Text style={{ padding: space.lg, color: colors.text, lineHeight: 21 }}>{r.description}</Text>
        </Card>
      ) : null}

      <FormSheet open={quoteOpen} title="Add a quote" onClose={() => setQuoteOpen(false)}>
        {quoteErr.form ? <Alert>{quoteErr.form}</Alert> : null}
        <SelectField
          label="Vendor"
          value={quote.vendorId}
          options={(vendors.data?.data ?? []).filter((v) => !usedVendors.has(v._id)).map((v) => ({ value: v._id, label: v.name }))}
          onChange={(v) => setQuote({ ...quote, vendorId: v })}
          error={quoteErr.vendorId}
          placeholder="Choose a vendor"
        />
        <TextField label="Quoted amount (₹)" value={quote.amount} onChangeText={(v) => setQuote({ ...quote, amount: v })} error={quoteErr.amount} keyboardType="numeric" />
        <TextField label="Delivery time (days)" value={quote.deliveryDays} onChangeText={(v) => setQuote({ ...quote, deliveryDays: v })} error={quoteErr.deliveryDays} keyboardType="number-pad" />
        <TextField label="Quote valid until (optional)" value={quote.validUntil} onChangeText={(v) => setQuote({ ...quote, validUntil: v })} error={quoteErr.validUntil} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
        <TextField label="Notes" value={quote.notes} onChangeText={(v) => setQuote({ ...quote, notes: v })} multiline />
        <Button title="Add quote" onPress={addQuote} loading={busy} />
      </FormSheet>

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
        onCancel={() => { setDecision(null); setActionErr(""); }}
      >
        <TextField label="Note (optional)" value={decisionNote} onChangeText={setDecisionNote} multiline />
      </ConfirmDialog>

      <ConfirmDialog open={receiving} title={`Receive ${po?.poNumber ?? "order"}`} confirmLabel="Mark as received" busy={busy} error={actionErr} onConfirm={receive} onCancel={() => { setReceiving(false); setActionErr(""); }}>
        <TextField label="Invoice number (optional)" value={invoice.number} onChangeText={(v) => setInvoice({ ...invoice, number: v })} />
        <TextField label="Invoice amount (₹, optional)" value={invoice.amount} onChangeText={(v) => setInvoice({ ...invoice, amount: v })} error={invoiceErr} keyboardType="numeric" />
      </ConfirmDialog>
    </Screen>
  );
}
