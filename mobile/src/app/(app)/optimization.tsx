import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE } from "@/lib/workflowMeta";
import { formatINR } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { Optimization } from "@/types";
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, Kpi, ListRow, Loading, Muted, Row, Screen } from "@/components/ui";
import { Title } from "@/components/shared";

// The API gives web paths; the mobile app keeps negotiations in the Deals tab.
function toRoute(link: string): string {
  const path = link.split("?")[0] ?? "";
  if (path === "/negotiations") return "/deals";
  return path || "/";
}

export default function OptimizationScreen() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi<Optimization>("/analytics/optimization");
  if (error && !data) {
    return (
      <Screen>
        <Title>Savings ideas</Title>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Title>Savings ideas</Title>
        <Loading />
      </Screen>
    );
  }
  const a = data.assumptions;
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Title>Savings ideas</Title>
      <Muted>Places where renegotiating or consolidating could lower what you pay.</Muted>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Kpi label="Estimated saving from ideas" value={formatINR(data.estimatedSaving)} hint="A rule-of-thumb estimate, not a quote" />
        <Kpi label="Proposed in negotiations" value={formatINR(data.savings.proposed)} hint="From live offers" />
        <Kpi label="Realised savings" value={formatINR(data.savings.realised)} hint="Approved negotiations only" tone="green" />
      </View>

      <Card>
        <CardHeader title="Opportunities" description="Found by checking your contracts and negotiations against a few simple rules." />
        {data.opportunities.length === 0 ? (
          <EmptyState icon="bulb-outline" title="No opportunities right now" hint="Ideas appear when contracts near renewal without a negotiation, or when you hold overlapping contracts with the same vendor." />
        ) : (
          data.opportunities.map((o) => (
            <ListRow key={o.id}>
              <Text style={{ fontWeight: "600", color: colors.text }}>{o.title}</Text>
              <Muted>{o.detail}</Muted>
              <Text style={{ color: colors.text, fontSize: 14 }}>{o.recommendation}</Text>
              <Text style={{ fontWeight: "600", color: colors.text, marginTop: 4 }}>
                {o.estimatedSaving != null ? `About ${formatINR(o.estimatedSaving)} a year (estimate)` : "No estimate"}
              </Text>
              <View style={{ alignSelf: "flex-start", marginTop: 4 }}>
                <Button title="Open" small variant="secondary" onPress={() => router.push(toRoute(o.link) as never)} />
              </View>
            </ListRow>
          ))
        )}
        <View style={{ padding: space.lg }}>
          <Muted>
            Estimates use fixed percentages: {a.renewalPercent}% for renegotiating at renewal, {a.consolidationPercent}% for consolidating vendors, {a.seatReviewPercent}% for reviewing seats. They are guides to prioritise, not promises from vendors.
          </Muted>
        </View>
      </Card>

      <Card>
        <CardHeader title="Original vs proposed" description="What you pay now, against the best offer or agreed price." />
        {data.comparison.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No negotiations yet.</Muted>
          </View>
        ) : (
          data.comparison.map((c) => (
            <ListRow key={c._id} onPress={() => router.push(`/negotiations/${c._id}`)}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{c.title}</Text>
                <Badge tone={NEGOTIATION_TONE[c.status]}>{NEGOTIATION_LABEL[c.status]}</Badge>
              </Row>
              <Muted>{c.vendorName}</Muted>
              <Muted>
                Original {formatINR(c.original)} → proposed {c.proposed != null ? formatINR(c.proposed) : "—"}
              </Muted>
              <Text style={{ color: colors.ok, fontWeight: "600", fontSize: 13 }}>
                {c.saving ? `Saving ${formatINR(c.saving)}${c.percent != null ? ` (${c.percent}%)` : ""}` : ""}
              </Text>
            </ListRow>
          ))
        )}
      </Card>

      {data.realisedItems.length > 0 && (
        <Card>
          <CardHeader title="Realised savings" description="Approved negotiations." />
          {data.realisedItems.map((i) => (
            <ListRow key={i._id} onPress={() => router.push(`/negotiations/${i._id}`)}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{i.title}</Text>
                <Text style={{ fontWeight: "700", color: colors.text }}>{formatINR(i.realised)}</Text>
              </Row>
              <Muted>{i.vendorName}</Muted>
            </ListRow>
          ))}
        </Card>
      )}
    </Screen>
  );
}
