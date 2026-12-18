import { useState } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useDebounced } from "@/hooks/useDebounced";
import { usePagedList } from "@/hooks/usePagedList";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { REQUEST_LABEL, REQUEST_TONE } from "@/lib/workflowMeta";
import { formatDate, formatINR } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { ProcurementRequest, PurchaseOrder, RequestStatus } from "@/types";
import { Badge, Button, Card, Chips, EmptyState, ErrorState, ListRow, Loading, LoadMore, Muted, Row, Screen, SearchBar, SelectField } from "@/components/ui";
import { Title } from "@/components/shared";

type Tab = "requests" | "orders";
const STATUS_OPTIONS = [{ value: "", label: "All statuses" }, ...(Object.keys(REQUEST_LABEL) as RequestStatus[]).map((s) => ({ value: s as string, label: REQUEST_LABEL[s] }))];

function Requests({ canWrite }: { canWrite: boolean }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const debounced = useDebounced(search);
  const { items, pagination, error, loading, loadingMore, loadMore, reload } = usePagedList<ProcurementRequest>("/procurement", { search: debounced, status });
  const filtered = Boolean(search || status);
  return (
    <>
      {canWrite && <Button title="New request" icon="add" onPress={() => router.push("/procurement/new")} />}
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title" />
      <SelectField label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {loading && items.length === 0 ? (
        <Loading />
      ) : !error && items.length === 0 ? (
        <Card>
          <EmptyState icon="cart-outline" title={filtered ? "No requests match your filters" : "No purchase requests yet"} hint={filtered ? "Try a different search or clear the filters." : "Raise a request, collect quotes, and get it approved before you buy."} />
        </Card>
      ) : items.length > 0 ? (
        <Card style={{ opacity: loading ? 0.6 : 1 }}>
          {items.map((r) => (
            <ListRow key={r._id} onPress={() => router.push(`/procurement/${r._id}`)}>
              <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ fontWeight: "600", color: colors.text, fontSize: 15, flex: 1 }}>{r.title}</Text>
                <Badge tone={REQUEST_TONE[r.status]}>{REQUEST_LABEL[r.status]}</Badge>
              </Row>
              <Muted>
                {CATEGORY_LABEL[r.category]}
                {r.requestedByName ? ` · by ${r.requestedByName}` : ""}
                {r.neededBy ? ` · needed by ${formatDate(r.neededBy)}` : ""}
              </Muted>
              <Muted>
                Estimate {formatINR(r.estimatedCost)} · {r.quoteCount ?? 0} quotes{r.lowestQuote != null ? ` · lowest ${formatINR(r.lowestQuote)}` : ""}
              </Muted>
            </ListRow>
          ))}
        </Card>
      ) : null}
      {pagination && items.length > 0 ? <LoadMore shown={items.length} total={pagination.total} loading={loadingMore} onPress={loadMore} /> : null}
    </>
  );
}

function Orders() {
  const router = useRouter();
  const { items, pagination, error, loading, loadingMore, loadMore, reload } = usePagedList<PurchaseOrder>("/procurement/orders", {});
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && items.length === 0) return <Loading />;
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon="cart-outline" title="No purchase orders yet" hint="An order is created when an approved request is ordered from its winning vendor." />
      </Card>
    );
  }
  return (
    <>
      <Card>
        {items.map((o) => (
          <ListRow key={o._id} onPress={() => router.push(`/procurement/${o.requestId}`)}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{o.poNumber}</Text>
              <Badge tone={o.status === "received" ? "teal" : "blue"}>{o.status === "received" ? "Received" : "Ordered"}</Badge>
            </Row>
            <Muted>{o.title}</Muted>
            <Muted>
              {o.vendorName} · {formatDate(o.orderedAt)} · {formatINR(o.amount)}
            </Muted>
          </ListRow>
        ))}
      </Card>
      {pagination ? <LoadMore shown={items.length} total={pagination.total} loading={loadingMore} onPress={loadMore} /> : null}
    </>
  );
}

export default function ProcurementScreen() {
  const { canWrite } = useAuth();
  const [tab, setTab] = useState<Tab>("requests");
  return (
    <Screen>
      <Title>Procurement</Title>
      <Chips
        value={tab}
        onChange={setTab}
        options={[
          { value: "requests", label: "Requests" },
          { value: "orders", label: "Purchase orders" },
        ]}
      />
      {tab === "requests" ? <Requests canWrite={canWrite} /> : <Orders />}
    </Screen>
  );
}
