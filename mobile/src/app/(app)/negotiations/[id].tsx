import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE, moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { formatDate, formatINR } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { Negotiation, NegotiationStatus } from "@/types";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, ErrorState, FormSheet, ListRow, Loading, Muted, Row, Screen, SelectField, Term, TermGrid, TextField } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

export default function NegotiationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { canWrite, canManage } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ negotiation: Negotiation }>(`/negotiations/${id}`);
  const n = data?.negotiation;

  const [offerOpen, setOfferOpen] = useState(false);
  const [offer, setOffer] = useState<{ party: "vendor" | "us"; amount: string; note: string }>({ party: "vendor", amount: "", note: "" });
  const [offerErr, setOfferErr] = useState<{ amount?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [agreeOpen, setAgreeOpen] = useState(false);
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
      setAgreeOpen(false);
      reload();
    } catch (err) {
      setActionErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function addOffer() {
    const problem = moneyProblem(offer.amount, { required: true });
    if (problem) return setOfferErr({ amount: problem });
    setBusy(true);
    setOfferErr({});
    try {
      await api.post(`/negotiations/${id}/offers`, { party: offer.party, amount: parseMoney(offer.amount), ...(offer.note.trim() ? { note: offer.note.trim() } : {}) });
      setOffer({ party: offer.party, amount: "", note: "" });
      setOfferOpen(false);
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
    return (
      <Screen>
        <Title>Negotiation</Title>
        {error ? <ErrorState message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );
  }
  const open = n.status === "in_progress";
  const lastVendorOffer = [...n.offers].reverse().find((o) => o.party === "vendor");

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Title>Negotiation</Title>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>{n.title}</Text>
        <Row>
          <Muted>{`${n.vendor?.name ?? "Vendor"}${n.contract ? ` · ${n.contract.title}` : ""}`}</Muted>
          <Badge tone={NEGOTIATION_TONE[n.status]}>{NEGOTIATION_LABEL[n.status]}</Badge>
        </Row>
      </View>
      {error ? <Alert>{error}</Alert> : null}
      {actionErr && !decision && !agreeOpen ? <Alert>{actionErr}</Alert> : null}

      <Card>
        <CardHeader title="Next step" />
        <View style={{ padding: space.lg, gap: space.md }}>
          {n.decision ? (
            <Muted>
              {n.decision.outcome === "approved" ? "Approved" : "Rejected"} by {n.decision.byName ?? "a manager"}
              {n.decision.at ? ` on ${formatDate(n.decision.at)}` : ""}.{n.decision.note ? ` “${n.decision.note}”` : ""}
            </Muted>
          ) : null}
          {n.status === "agreed" && n.finalValue != null ? <Muted>{`Agreed value: ${formatINR(n.finalValue)} a year.`}</Muted> : null}
          {!canWrite ? <Muted>Your role can view this negotiation but not change it.</Muted> : null}
          {canWrite && n.status === "draft" && <Button title="Start negotiating" loading={busy} onPress={() => changeStatus("in_progress")} />}
          {canWrite && open && (
            <Button
              title="Mark as agreed"
              onPress={() => {
                setActionErr("");
                setAgreeOpen(true);
              }}
            />
          )}
          {n.status === "agreed" && canManage && (
            <Row>
              <Button title="Approve" onPress={() => { setActionErr(""); setDecision("approved"); }} style={{ flex: 1 }} />
              <Button title="Reject" variant="danger" onPress={() => { setActionErr(""); setDecision("rejected"); }} style={{ flex: 1 }} />
            </Row>
          )}
          {n.status === "agreed" && !canManage ? <Muted>Waiting for a manager or admin to approve.</Muted> : null}
          {canWrite && n.status === "rejected" && <Button title="Reopen negotiation" variant="secondary" loading={busy} onPress={() => changeStatus("in_progress")} />}
          {canWrite && ["draft", "in_progress"].includes(n.status) && <Button title="Cancel negotiation" variant="ghost" loading={busy} onPress={() => changeStatus("cancelled")} />}
        </View>
      </Card>

      <Card>
        <CardHeader title="Numbers" description="All values are per year, in rupees." />
        <TermGrid>
          <Term label="Current">{formatINR(n.baselineValue)}</Term>
          <Term label="Target">{n.targetValue ? formatINR(n.targetValue) : "Not set"}</Term>
          <Term label="Market benchmark">{n.benchmarkValue ? formatINR(n.benchmarkValue) : "Not set"}</Term>
          <Term label="Latest vendor offer">{lastVendorOffer ? formatINR(lastVendorOffer.amount) : "None yet"}</Term>
        </TermGrid>
      </Card>

      <Card>
        <CardHeader title="Savings" description="Compared with the current annual value." />
        <TermGrid>
          <Term label="Potential (target met)">{formatINR(n.savings.potential)}</Term>
          <Term label="Proposed">{`${formatINR(n.savings.proposed)}${n.savings.percent ? ` (${n.savings.percent}% below)` : ""}`}</Term>
          <Term label="Realised (approved)">{formatINR(n.savings.realised)}</Term>
        </TermGrid>
      </Card>

      <Card>
        <CardHeader title="Offers" description="Newest first." />
        {canWrite && open && (
          <View style={{ padding: space.lg, paddingBottom: 0 }}>
            <Button title="Record an offer" icon="add" variant="secondary" onPress={() => { setOfferErr({}); setOfferOpen(true); }} />
          </View>
        )}
        {n.offers.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No offers yet. Start the negotiation, then record each offer and counter-offer here.</Muted>
          </View>
        ) : (
          [...n.offers].reverse().map((o) => (
            <ListRow key={o._id}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "600", color: colors.text }}>{o.party === "vendor" ? "Vendor offered" : "We countered"}</Text>
                <Text style={{ fontWeight: "700", color: colors.text }}>{formatINR(o.amount)}</Text>
              </Row>
              <Muted>
                {formatDate(o.createdAt)}
                {o.createdByName ? ` · ${o.createdByName}` : ""}
              </Muted>
              {o.note ? <Text style={{ color: colors.text, fontSize: 14 }}>{o.note}</Text> : null}
            </ListRow>
          ))
        )}
      </Card>

      {n.notes ? (
        <Card>
          <CardHeader title="Notes" />
          <Text style={{ padding: space.lg, color: colors.text, lineHeight: 21 }}>{n.notes}</Text>
        </Card>
      ) : null}

      {n.contract ? (
        <Button title={`Open contract: ${n.contract.title}`} variant="secondary" onPress={() => router.push(`/contracts/${n.contract!._id}`)} />
      ) : null}

      <FormSheet open={offerOpen} title="Record an offer" onClose={() => setOfferOpen(false)}>
        {offerErr.form ? <Alert>{offerErr.form}</Alert> : null}
        <SelectField
          label="From"
          value={offer.party}
          options={[
            { value: "vendor", label: "Vendor" },
            { value: "us", label: "Us (counter-offer)" },
          ]}
          onChange={(v) => setOffer({ ...offer, party: v })}
        />
        <TextField label="Amount a year (₹)" value={offer.amount} onChangeText={(v) => setOffer({ ...offer, amount: v })} error={offerErr.amount} keyboardType="numeric" />
        <TextField label="Note" value={offer.note} onChangeText={(v) => setOffer({ ...offer, note: v })} multiline />
        <Button title="Record offer" onPress={addOffer} loading={busy} />
      </FormSheet>

      <FormSheet open={agreeOpen} title="Mark as agreed" onClose={() => setAgreeOpen(false)}>
        {actionErr ? <Alert>{actionErr}</Alert> : null}
        <TextField label="Agreed value a year (₹)" value={finalValue} onChangeText={setFinalValue} error={finalErr} keyboardType="numeric" hint="Enter the price both sides settled on." />
        <Button title="Mark as agreed" onPress={markAgreed} loading={busy} />
      </FormSheet>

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
        <Muted>{decision === "approved" ? `Approving records ${formatINR(n.savings.proposed)} a year as saved.` : "The negotiation can be reopened afterwards."}</Muted>
        <TextField label="Note (optional)" value={decisionNote} onChangeText={setDecisionNote} multiline />
      </ConfirmDialog>
    </Screen>
  );
}
