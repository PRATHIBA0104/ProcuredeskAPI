import { useState } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useDebounced } from "@/hooks/useDebounced";
import { usePagedList } from "@/hooks/usePagedList";
import { formatDate, formatDaysLeft, formatINR } from "@/lib/format";
import { colors, contractStatusTone, space } from "@/lib/theme";
import type { Contract } from "@/types";
import { Badge, Button, Card, EmptyState, ErrorState, ListRow, Loading, LoadMore, Muted, Row, Screen, SearchBar, SelectField } from "@/components/ui";

const SORTS = [
  { value: "endDate", label: "Ending soonest" },
  { value: "-endDate", label: "Ending latest" },
  { value: "-totalValue", label: "Highest value" },
  { value: "title", label: "Title A to Z" },
  { value: "-createdAt", label: "Newest first" },
];
const STATUSES = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active (in force)" },
  { value: "expiring", label: "Expiring in 90 days" },
  { value: "draft", label: "Draft" },
  { value: "expired", label: "Expired" },
  { value: "terminated", label: "Terminated" },
];

export default function ContractsScreen() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("endDate");
  const debounced = useDebounced(search);
  const { items, pagination, error, loading, loadingMore, loadMore, reload } = usePagedList<Contract>("/contracts", { search: debounced, status, sort });
  const filtered = Boolean(search || status);

  return (
    <Screen onRefresh={reload} refreshing={loading && items.length > 0}>
      {canWrite && <Button title="Add contract" icon="add" onPress={() => router.push("/contracts/new")} />}
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title, number or vendor" />
      <SelectField label="Status" value={status} options={STATUSES} onChange={setStatus} />
      <SelectField label="Sort by" value={sort} options={SORTS} onChange={setSort} />
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {loading && items.length === 0 ? (
        <Loading />
      ) : !error && items.length === 0 ? (
        <Card>
          <EmptyState
            icon="document-text-outline"
            title={filtered ? "No contracts match your filters" : "No contracts yet"}
            hint={filtered ? "Try a different search or clear the filters." : "Add a vendor, then record your first contract."}
          />
        </Card>
      ) : items.length > 0 ? (
        <Card style={{ opacity: loading ? 0.6 : 1 }}>
          {items.map((c) => (
            <ListRow key={c._id} onPress={() => router.push(`/contracts/${c._id}`)}>
              <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ fontWeight: "600", color: colors.text, fontSize: 15, flex: 1 }}>{c.title}</Text>
                <Badge tone={contractStatusTone(c.effectiveStatus)}>{c.effectiveStatus}</Badge>
              </Row>
              <Muted>
                {c.vendor?.name ?? "—"}
                {c.contractNumber ? ` · ${c.contractNumber}` : ""}
              </Muted>
              <Muted>
                Ends {formatDate(c.endDate)}
                {c.effectiveStatus === "active" || c.effectiveStatus === "expiring" ? ` (${formatDaysLeft(c.daysToExpiry)})` : ""} · {formatINR(c.annualValue)} a year
              </Muted>
              {c.documentCount ? <Text style={{ fontSize: 12, color: colors.faint, marginTop: space.xs }}>{c.documentCount} document(s)</Text> : null}
            </ListRow>
          ))}
        </Card>
      ) : null}
      {pagination && items.length > 0 ? <LoadMore shown={items.length} total={pagination.total} loading={loadingMore} onPress={loadMore} /> : null}
    </Screen>
  );
}
