import { useState } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useDebounced } from "@/hooks/useDebounced";
import { usePagedList } from "@/hooks/usePagedList";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE } from "@/lib/workflowMeta";
import { formatINR } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { Negotiation, NegotiationStatus } from "@/types";
import { Badge, Button, Card, EmptyState, ErrorState, ListRow, Loading, LoadMore, Muted, Row, Screen, SearchBar, SelectField } from "@/components/ui";

const STATUS_OPTIONS = [{ value: "", label: "All statuses" }, ...(Object.keys(NEGOTIATION_LABEL) as NegotiationStatus[]).map((s) => ({ value: s as string, label: NEGOTIATION_LABEL[s] }))];

export default function DealsScreen() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const debounced = useDebounced(search);
  const { items, pagination, error, loading, loadingMore, loadMore, reload } = usePagedList<Negotiation>("/negotiations", { search: debounced, status });
  const filtered = Boolean(search || status);

  return (
    <Screen onRefresh={reload} refreshing={loading && items.length > 0}>
      <Row>
        {canWrite && <Button title="New negotiation" icon="add" onPress={() => router.push("/negotiations/new")} style={{ flex: 1 }} />}
        <Button title="Purchases" variant="secondary" icon="cart-outline" onPress={() => router.push("/procurement")} style={{ flex: 1 }} />
      </Row>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title" />
      <SelectField label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {loading && items.length === 0 ? (
        <Loading />
      ) : !error && items.length === 0 ? (
        <Card>
          <EmptyState
            icon="swap-horizontal-outline"
            title={filtered ? "No negotiations match your filters" : "No negotiations yet"}
            hint={filtered ? "Try a different search or clear the filters." : "Open a negotiation before a renewal to try to bring the price down."}
          />
        </Card>
      ) : items.length > 0 ? (
        <Card style={{ opacity: loading ? 0.6 : 1 }}>
          {items.map((n) => {
            const saving = n.status === "approved" ? n.savings.realised : n.savings.proposed;
            return (
              <ListRow key={n._id} onPress={() => router.push(`/negotiations/${n._id}`)}>
                <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Text style={{ fontWeight: "600", color: colors.text, fontSize: 15, flex: 1 }}>{n.title}</Text>
                  <Badge tone={NEGOTIATION_TONE[n.status]}>{NEGOTIATION_LABEL[n.status]}</Badge>
                </Row>
                <Muted>{n.vendor?.name ?? "—"} · {formatINR(n.baselineValue)} a year now</Muted>
                <Muted>
                  {n.offerCount ?? 0} offers{saving > 0 ? ` · saves ${formatINR(saving)}` : ""}
                </Muted>
              </ListRow>
            );
          })}
        </Card>
      ) : null}
      {pagination && items.length > 0 ? <LoadMore shown={items.length} total={pagination.total} loading={loadingMore} onPress={loadMore} /> : null}
    </Screen>
  );
}
