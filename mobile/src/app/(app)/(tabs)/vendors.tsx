import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useDebounced } from "@/hooks/useDebounced";
import { usePagedList } from "@/hooks/usePagedList";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/vendorMeta";
import { formatINR } from "@/lib/format";
import { colors, space, vendorStatusTone } from "@/lib/theme";
import type { Vendor } from "@/types";
import { Badge, Button, Card, EmptyState, ErrorState, ListRow, Loading, LoadMore, Muted, Row, Screen, SearchBar, SelectField } from "@/components/ui";

const SORTS = [
  { value: "-createdAt", label: "Newest first" },
  { value: "name", label: "Name A to Z" },
  { value: "-name", label: "Name Z to A" },
  { value: "category", label: "Category" },
  { value: "status", label: "Status" },
];
const STATUSES = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "prospect", label: "Prospect" },
  { value: "inactive", label: "Inactive" },
];
const CATEGORY_OPTIONS = [{ value: "", label: "All categories" }, ...CATEGORIES.map((c) => ({ value: c as string, label: CATEGORY_LABEL[c] }))];

export default function VendorsScreen() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("-createdAt");
  const debounced = useDebounced(search);
  const { items, pagination, error, loading, loadingMore, loadMore, reload } = usePagedList<Vendor>("/vendors", { search: debounced, category, status, sort });
  const filtered = Boolean(search || category || status);

  return (
    <Screen onRefresh={reload} refreshing={loading && items.length > 0}>
      {canWrite && <Button title="Add vendor" icon="add" onPress={() => router.push("/vendors/new")} />}
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by vendor or contact" />
      <View style={{ gap: space.md }}>
        <SelectField label="Category" value={category} options={CATEGORY_OPTIONS} onChange={setCategory} />
        <SelectField label="Status" value={status} options={STATUSES} onChange={setStatus} />
        <SelectField label="Sort by" value={sort} options={SORTS} onChange={setSort} />
      </View>
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {loading && items.length === 0 ? (
        <Loading />
      ) : !error && items.length === 0 ? (
        <Card>
          <EmptyState
            icon="business-outline"
            title={filtered ? "No vendors match your filters" : "No vendors yet"}
            hint={filtered ? "Try a different search or clear the filters." : "Add your first vendor to start tracking contracts."}
          />
        </Card>
      ) : items.length > 0 ? (
        <Card style={{ opacity: loading ? 0.6 : 1 }}>
          {items.map((v) => (
            <ListRow key={v._id} onPress={() => router.push(`/vendors/${v._id}`)}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "600", color: colors.text, fontSize: 15, flex: 1 }}>{v.name}</Text>
                <Badge tone={vendorStatusTone(v.status)}>{v.status}</Badge>
              </Row>
              <Muted>
                {CATEGORY_LABEL[v.category]}
                {v.contacts[0] ? ` · ${v.contacts[0].name}` : ""}
              </Muted>
              <Muted>
                {v.activeContracts ?? 0} active contracts · {formatINR(v.activeAnnualValue)} a year
              </Muted>
            </ListRow>
          ))}
        </Card>
      ) : null}
      {pagination && items.length > 0 ? <LoadMore shown={items.length} total={pagination.total} loading={loadingMore} onPress={loadMore} /> : null}
    </Screen>
  );
}
