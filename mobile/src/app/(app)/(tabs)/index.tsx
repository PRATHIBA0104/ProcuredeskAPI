import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { CONTRACT_STATUS_LABEL } from "@/lib/contractMeta";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { NEGOTIATION_LABEL, NEGOTIATION_TONE } from "@/lib/workflowMeta";
import { formatDate, formatDaysLeft, formatINR, formatINRCompact } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { ContractStatus, DashboardSummary } from "@/types";
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, Kpi, ListRow, Loading, Muted, Row, Screen } from "@/components/ui";
import { Bar, IST } from "@/components/shared";

const STATUS_ORDER: ContractStatus[] = ["active", "expiring", "draft", "expired", "terminated"];
const STATUS_COLOR: Record<ContractStatus, string> = {
  active: "#10b981",
  expiring: "#f59e0b",
  draft: "#94a3b8",
  expired: "#f87171",
  terminated: "#b91c1c",
};

const deadlineText = (days: number) => (days < 0 ? `passed ${formatDaysLeft(days)}` : formatDaysLeft(days));

export default function DashboardScreen() {
  const router = useRouter();
  const { user, organization, canWrite } = useAuth();
  const { data: summary, error, loading, reload } = useApi<DashboardSummary>("/dashboard/summary");

  if (error && !summary) {
    return (
      <Screen onRefresh={reload}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!summary) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const totalContracts = Object.values(summary.statusCounts).reduce((a, b) => a + b, 0);
  const maxSpend = Math.max(1, ...summary.spendByCategory.map((s) => s.annualValue));
  const steps = [
    { title: "Add your first vendor", text: "A supplier you buy from, with a category and a contact.", done: summary.kpis.totalVendors > 0, href: "/vendors/new", action: "Add vendor" },
    { title: "Record a contract", text: "Dates, notice period and value.", done: totalContracts > 0, href: "/contracts/new", action: "Add contract" },
  ];
  const nextStep = steps.find((s) => !s.done);

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <View>
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>Welcome, {user?.name.split(" ")[0] ?? ""}</Text>
        <Muted>Here is where {organization?.name ?? "your organization"} stands today.</Muted>
      </View>

      {canWrite && nextStep && (
        <Card>
          <CardHeader title="Get started" description={`${steps.filter((s) => s.done).length + 1} of ${steps.length + 1} done. Add your first records and this page fills in.`} />
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Text style={{ fontWeight: "600", color: colors.text }}>{nextStep.title}</Text>
            <Muted>{nextStep.text}</Muted>
            <Button title={nextStep.action} onPress={() => router.push(nextStep.href as never)} />
          </View>
        </Card>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Kpi label="Active vendors" value={String(summary.kpis.activeVendors)} hint={`${summary.kpis.totalVendors} in total`} />
        <Kpi label="Contracts in force" value={String(summary.kpis.activeContracts)} hint="Including expiring soon" />
        <Kpi label="Annual commitment" value={formatINRCompact(summary.kpis.annualCommitment)} hint="Contracts in force" />
        <Kpi
          label="Expiring in 90 days"
          value={String(summary.kpis.expiringContracts)}
          hint={summary.kpis.noticeAlerts > 0 ? `${summary.kpis.noticeAlerts} need notice within 30 days` : "No notice deadlines close"}
          tone={summary.kpis.noticeAlerts > 0 ? "amber" : undefined}
        />
        <Kpi label="Savings potential" value={formatINRCompact(summary.savings.potential)} hint="If targets are met" />
        <Kpi label="Savings proposed" value={formatINRCompact(summary.savings.proposed)} hint="From best live offers" />
        <Kpi label="Savings realised" value={formatINRCompact(summary.savings.realised)} hint="Approved only" tone="green" />
      </View>

      <Card>
        <CardHeader
          title="Negotiations in progress"
          description={
            summary.negotiationsInProgress.awaitingApproval > 0
              ? `${summary.negotiationsInProgress.count} open, ${summary.negotiationsInProgress.awaitingApproval} waiting for approval.`
              : `${summary.negotiationsInProgress.count} open.`
          }
        />
        {summary.negotiationsInProgress.items.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No open negotiations. Open the Deals tab to start one before your next renewal.</Muted>
          </View>
        ) : (
          summary.negotiationsInProgress.items.map((n) => (
            <ListRow key={n._id} onPress={() => router.push(`/negotiations/${n._id}`)}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{n.title}</Text>
                <Badge tone={NEGOTIATION_TONE[n.status]}>{NEGOTIATION_LABEL[n.status]}</Badge>
              </Row>
              <Muted>
                {n.vendorName} · {formatINR(n.baselineValue)} a year
              </Muted>
            </ListRow>
          ))
        )}
      </Card>

      <Card>
        <CardHeader title="Upcoming renewals" description="Ending in the next 90 days, soonest first." />
        {summary.upcomingRenewals.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No renewals in the next 90 days" hint="When a contract is due to end soon, it will appear here." />
        ) : (
          summary.upcomingRenewals.map((r) => (
            <ListRow key={r._id} onPress={() => router.push(`/contracts/${r._id}`)}>
              <Text style={{ fontWeight: "600", color: colors.text }}>{r.title}</Text>
              <Muted>{r.vendorName}{r.autoRenew ? " · auto-renews" : ""}</Muted>
              <Row style={{ justifyContent: "space-between", marginTop: 4 }}>
                <Muted>Ends {formatDate(r.endDate)} ({formatDaysLeft(r.daysToExpiry)})</Muted>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>{formatINR(r.annualValue)}</Text>
              </Row>
              <Text style={{ fontSize: 13, fontWeight: "600", color: r.daysToNoticeDeadline < 0 ? colors.danger : r.daysToNoticeDeadline <= 30 ? colors.warn : colors.muted }}>
                Notice by {formatDate(r.noticeDeadline)} ({deadlineText(r.daysToNoticeDeadline)})
              </Text>
            </ListRow>
          ))
        )}
      </Card>

      <Card>
        <CardHeader title="Contracts by status" />
        {totalContracts === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No contracts yet.</Muted>
          </View>
        ) : (
          <View style={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", backgroundColor: colors.slateSoft }} accessibilityLabel="Contracts by status">
              {STATUS_ORDER.filter((s) => summary.statusCounts[s] > 0).map((s) => (
                <View key={s} style={{ flex: summary.statusCounts[s], backgroundColor: STATUS_COLOR[s] }} />
              ))}
            </View>
            {STATUS_ORDER.map((s) => (
              <Row key={s} style={{ justifyContent: "space-between" }}>
                <Row>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: STATUS_COLOR[s] }} />
                  <Text style={{ color: colors.muted }}>{CONTRACT_STATUS_LABEL[s]}</Text>
                </Row>
                <Text style={{ fontWeight: "600", color: colors.text }}>{summary.statusCounts[s]}</Text>
              </Row>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <CardHeader title="Annual spend by category" description="Contracts in force, by vendor category." />
        {summary.spendByCategory.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>No contracts in force yet.</Muted>
          </View>
        ) : (
          <View style={{ padding: space.lg, gap: space.lg }}>
            {summary.spendByCategory.map((s) => (
              <View key={s.category} style={{ gap: 6 }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Text style={{ color: colors.text, flex: 1 }}>
                    {CATEGORY_LABEL[s.category]} <Text style={{ color: colors.faint, fontSize: 12 }}>({s.contracts})</Text>
                  </Text>
                  <Text style={{ fontWeight: "600", color: colors.text }}>{formatINR(s.annualValue)}</Text>
                </Row>
                <Bar ratio={s.annualValue / maxSpend} />
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <CardHeader title="Recent activity" />
        {summary.recentActivity.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Muted>Nothing has happened yet.</Muted>
          </View>
        ) : (
          summary.recentActivity.map((a) => (
            <ListRow key={a._id}>
              <Text style={{ color: colors.text, fontSize: 14 }}>{a.summary}</Text>
              <Muted>{IST(a.createdAt)}</Muted>
            </ListRow>
          ))
        )}
      </Card>
      <Pressable accessibilityElementsHidden style={{ height: 1 }} />
    </Screen>
  );
}
