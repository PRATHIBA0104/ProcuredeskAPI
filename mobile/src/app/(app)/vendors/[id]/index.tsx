import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { effectiveStatus } from "@/lib/contractMeta";
import { formatDate, formatINR } from "@/lib/format";
import { colors, contractStatusTone, space, vendorStatusTone } from "@/lib/theme";
import type { Vendor, VendorContractRow } from "@/types";
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorState, ListRow, Loading, Muted, Row, Screen, Term, TermGrid } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

interface Detail {
  vendor: Vendor;
  contracts: VendorContractRow[];
}

export default function VendorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { canWrite, canManage } = useAuth();
  const { data, error, loading, reload } = useApi<Detail>(`/vendors/${id}`);
  const [confirm, setConfirm] = useState<"deactivate" | "activate" | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");

  async function runAction() {
    if (!confirm) return;
    setBusy(true);
    setDialogError("");
    try {
      await api.post(`/vendors/${id}/${confirm}`);
      toast.success(confirm === "deactivate" ? "Vendor deactivated" : "Vendor reactivated");
      setConfirm(null);
      reload();
    } catch (err) {
      setDialogError(errorMessage(err)); // e.g. "Cannot deactivate: this vendor still has 2 active contracts"
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <Screen>
        <Title>Vendor</Title>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Title>Vendor</Title>
        <Loading />
      </Screen>
    );
  }
  const { vendor, contracts } = data;
  const inactive = vendor.status === "inactive";

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Title>{vendor.name}</Title>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>{vendor.name}</Text>
        <Row>
          <Muted>{CATEGORY_LABEL[vendor.category]}</Muted>
          <Badge tone={vendorStatusTone(vendor.status)}>{vendor.status}</Badge>
        </Row>
      </View>

      <View style={{ gap: space.sm }}>
        {canWrite && <Button title="Edit vendor" variant="secondary" icon="create-outline" onPress={() => router.push(`/vendors/${id}/edit`)} />}
        {canManage &&
          (inactive ? (
            <Button title="Reactivate" variant="secondary" onPress={() => { setDialogError(""); setConfirm("activate"); }} />
          ) : (
            <Button title="Deactivate" variant="danger" onPress={() => { setDialogError(""); setConfirm("deactivate"); }} />
          ))}
      </View>

      <Card>
        <CardHeader title="Details" />
        <TermGrid>
          <Term label="Website">{vendor.website ?? "—"}</Term>
          <Term label="Added">{formatDate(vendor.createdAt)}</Term>
        </TermGrid>
        {vendor.website ? (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
            <Button title="Open website" variant="secondary" small icon="open-outline" onPress={() => void Linking.openURL(vendor.website!)} />
          </View>
        ) : null}
      </Card>

      <Card>
        <CardHeader title="Contracts" description="Everything signed with this vendor." />
        {canWrite && !inactive && (
          <View style={{ padding: space.lg, paddingBottom: 0 }}>
            <Button title="Add contract" small icon="add" onPress={() => router.push(`/contracts/new?vendorId=${id}`)} />
          </View>
        )}
        {contracts.length === 0 ? (
          <EmptyState icon="document-text-outline" title="No contracts with this vendor" />
        ) : (
          contracts.map((c) => {
            const st = effectiveStatus(c.status, c.endDate);
            return (
              <ListRow key={c._id} onPress={() => router.push(`/contracts/${c._id}`)}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{c.title}</Text>
                  <Badge tone={contractStatusTone(st)}>{st}</Badge>
                </Row>
                <Muted>
                  {c.contractNumber ? `${c.contractNumber} · ` : ""}Ends {formatDate(c.endDate)} · {formatINR(c.annualValue)} a year
                </Muted>
              </ListRow>
            );
          })
        )}
      </Card>

      <Card>
        <CardHeader title="Contacts" />
        {vendor.contacts.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No contacts recorded.</Muted>
          </View>
        ) : (
          vendor.contacts.map((c, i) => (
            <ListRow key={c._id ?? i}>
              <Row>
                <Text style={{ fontWeight: "600", color: colors.text }}>{c.name}</Text>
                {c.isPrimary ? <Badge tone="teal">Primary</Badge> : null}
              </Row>
              {c.role ? <Muted>{c.role}</Muted> : null}
              {c.email ? (
                <Pressable onPress={() => void Linking.openURL(`mailto:${c.email}`)} accessibilityLabel={`Email ${c.name}`}>
                  <Text style={{ color: colors.primary, fontSize: 14 }}>{c.email}</Text>
                </Pressable>
              ) : null}
              {c.phone ? (
                <Pressable onPress={() => void Linking.openURL(`tel:${c.phone}`)} accessibilityLabel={`Call ${c.name}`}>
                  <Text style={{ color: colors.primary, fontSize: 14 }}>{c.phone}</Text>
                </Pressable>
              ) : null}
            </ListRow>
          ))
        )}
      </Card>

      {vendor.notes ? (
        <Card>
          <CardHeader title="Notes" />
          <Text style={{ padding: space.lg, color: colors.text, lineHeight: 21 }}>{vendor.notes}</Text>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "deactivate" ? "Deactivate this vendor?" : "Reactivate this vendor?"}
        confirmLabel={confirm === "deactivate" ? "Deactivate" : "Reactivate"}
        danger={confirm === "deactivate"}
        busy={busy}
        error={dialogError}
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      >
        {confirm === "deactivate"
          ? "It will no longer be offered when you add contracts. A vendor with active contracts cannot be deactivated."
          : "The vendor becomes active again."}
      </ConfirmDialog>
    </Screen>
  );
}
