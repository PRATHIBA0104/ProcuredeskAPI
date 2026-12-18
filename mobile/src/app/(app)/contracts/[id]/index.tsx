import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { PAYMENT_LABEL, PRICING_LABEL } from "@/lib/contractMeta";
import { formatDate, formatDaysLeft, formatINR } from "@/lib/format";
import { colors, contractStatusTone, space } from "@/lib/theme";
import type { Contract } from "@/types";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, ErrorState, Loading, Muted, Row, Screen, Term, TermGrid } from "@/components/ui";
import { DocumentsPanel } from "@/components/DocumentsPanel";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

type Detail = Contract & { vendor: { _id: string; name: string } | null };

export default function ContractDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { canWrite, canManage } = useAuth();
  const { data, error, loading, reload } = useApi<{ contract: Detail }>(`/contracts/${id}`);
  const [confirm, setConfirm] = useState<"active" | "terminated" | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");

  async function changeStatus() {
    if (!confirm) return;
    setBusy(true);
    setDialogError("");
    try {
      await api.post(`/contracts/${id}/status`, { status: confirm });
      toast.success(confirm === "active" ? "Contract activated" : "Contract terminated");
      setConfirm(null);
      reload();
    } catch (err) {
      setDialogError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <Screen>
        <Title>Contract</Title>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Title>Contract</Title>
        <Loading />
      </Screen>
    );
  }
  const c = data.contract;
  const inForce = c.effectiveStatus === "active" || c.effectiveStatus === "expiring";
  const noticePassed = inForce && c.daysToNoticeDeadline < 0;

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Title>Contract</Title>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>{c.title}</Text>
        <Row>
          <Muted>{[c.contractNumber, c.vendor?.name].filter(Boolean).join(" · ")}</Muted>
          <Badge tone={contractStatusTone(c.effectiveStatus)}>{c.effectiveStatus}</Badge>
        </Row>
      </View>

      <View style={{ gap: space.sm }}>
        {canWrite && c.status !== "terminated" && <Button title="Edit contract" variant="secondary" icon="create-outline" onPress={() => router.push(`/contracts/${id}/edit`)} />}
        {canManage && c.status === "draft" && <Button title="Activate" onPress={() => { setDialogError(""); setConfirm("active"); }} />}
        {canManage && (c.status === "draft" || c.status === "active") && (
          <Button title="Terminate" variant="danger" onPress={() => { setDialogError(""); setConfirm("terminated"); }} />
        )}
      </View>

      {inForce && (
        <Alert kind={noticePassed ? "error" : c.daysToNoticeDeadline <= 30 ? "info" : "success"}>
          {noticePassed
            ? `The notice deadline (${formatDate(c.noticeDeadline)}) has passed. ${c.autoRenew ? "This contract will renew automatically." : "Negotiate the renewal now."}`
            : `Notice deadline: ${formatDate(c.noticeDeadline)} (${formatDaysLeft(c.daysToNoticeDeadline)}). The contract ends ${formatDate(c.endDate)}.`}
        </Alert>
      )}

      <Card>
        <CardHeader title="Terms" />
        <TermGrid>
          <Term label="Vendor">{c.vendor?.name ?? "—"}</Term>
          <Term label="Contract number">{c.contractNumber || "—"}</Term>
          <Term label="Start date">{formatDate(c.startDate)}</Term>
          <Term label="End date">{formatDate(c.endDate)}</Term>
          <Term label="Renewal date">{formatDate(c.nextRenewalDate)}</Term>
          <Term label="Notice period">{`${c.noticePeriodDays} days`}</Term>
          <Term label="Auto-renews">{c.autoRenew ? "Yes" : "No"}</Term>
          {c.terminatedAt ? <Term label="Terminated on">{formatDate(c.terminatedAt)}</Term> : null}
        </TermGrid>
      </Card>

      <Card>
        <CardHeader title="Commercials" />
        <TermGrid>
          <Term label="Total value">{formatINR(c.totalValue)}</Term>
          <Term label="Annual value">{formatINR(c.annualValue)}</Term>
          <Term label="Pricing model">{c.pricingModel ? PRICING_LABEL[c.pricingModel] : "—"}</Term>
          <Term label="Payment terms">{c.paymentTerms ? PAYMENT_LABEL[c.paymentTerms] : "—"}</Term>
        </TermGrid>
      </Card>

      {c.notes ? (
        <Card>
          <CardHeader title="Notes" />
          <Text style={{ padding: space.lg, color: colors.text, lineHeight: 21 }}>{c.notes}</Text>
        </Card>
      ) : null}

      <DocumentsPanel contractId={String(id)} documents={c.documents ?? []} onChanged={reload} />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "active" ? "Activate this contract?" : "Terminate this contract?"}
        confirmLabel={confirm === "active" ? "Activate" : "Terminate"}
        danger={confirm === "terminated"}
        busy={busy}
        error={dialogError}
        onConfirm={changeStatus}
        onCancel={() => setConfirm(null)}
      >
        {confirm === "active" ? "It will count toward active contracts and renewal alerts." : "This cannot be undone. A terminated contract can no longer be edited."}
      </ConfirmDialog>
    </Screen>
  );
}
