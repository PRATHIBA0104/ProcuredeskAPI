import { useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";
import { useApi } from "@/hooks/useApi";
import { CATEGORY_LABEL } from "@/lib/vendorMeta";
import { formatINR, formatINRCompact } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { SpendSummary } from "@/types";
import { Card, CardHeader, Chips, ErrorState, Kpi, ListRow, Loading, Muted, Row, Screen } from "@/components/ui";
import { Bar, Title } from "@/components/shared";

function Bars({ s }: { s: SpendSummary }) {
  const { width } = useWindowDimensions();
  const W = Math.max(280, Math.min(width, 600) - 4 * space.lg - 2);
  const H = 200;
  const pad = { l: 4, r: 4, t: 10, b: 22 };
  const max = Math.max(1, ...s.months.map((m) => m.total), ...s.previousYear.months);
  const slot = (W - pad.l - pad.r) / 12;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  return (
    <View style={{ gap: space.md }}>
      <Svg width={W} height={H} accessibilityLabel={`Monthly spend for ${s.year}, total ${formatINR(s.totals.total)}`}>
        <Line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#cbd5e1" />
        {s.months.map((m, i) => {
          const x = pad.l + i * slot;
          const bw = slot * 0.5;
          const cy = y(m.contracts);
          const ty = y(m.total);
          const prev = y(s.previousYear.months[i] ?? 0);
          return (
            <G key={m.month}>
              <Rect x={x + slot * 0.25} y={cy} width={bw} height={Math.max(0, y(0) - cy)} fill="#0f766e" />
              <Rect x={x + slot * 0.25} y={ty} width={bw} height={Math.max(0, cy - ty)} fill="#d97706" />
              <Line x1={x + slot * 0.1} x2={x + slot * 0.9} y1={prev} y2={prev} stroke="#475569" strokeWidth={2} strokeDasharray="3 2" />
              <SvgText x={x + slot / 2} y={H - 6} textAnchor="middle" fontSize="9" fill="#64748b">
                {m.label.slice(0, 1)}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Row><View style={{ width: 10, height: 10, backgroundColor: "#0f766e" }} /><Muted>Contracts</Muted></Row>
        <Row><View style={{ width: 10, height: 10, backgroundColor: "#d97706" }} /><Muted>Purchase orders</Muted></Row>
        <Row><View style={{ width: 16, height: 0, borderTopWidth: 2, borderColor: "#475569", borderStyle: "dashed" }} /><Muted>{`${s.previousYear.year} month`}</Muted></Row>
      </View>
    </View>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { key: string; name: string; sub?: string; total: number; share: number }[] }) {
  return (
    <Card>
      <CardHeader title={title} />
      {rows.length === 0 ? (
        <View style={{ padding: space.lg }}>
          <Muted>No spend recorded for this year.</Muted>
        </View>
      ) : (
        rows.map((r) => (
          <ListRow key={r.key}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "600", color: colors.text, flex: 1 }}>{r.name}</Text>
              <Text style={{ color: colors.text, fontWeight: "600" }}>{formatINR(r.total)}</Text>
            </Row>
            {r.sub ? <Muted>{r.sub}</Muted> : null}
            <Bar ratio={r.share / 100} />
            <Muted>{r.share}% of total</Muted>
          </ListRow>
        ))
      )}
    </Card>
  );
}

export default function SpendScreen() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(String(thisYear));
  const { data, error, loading, reload } = useApi<SpendSummary>("/analytics/spend", { year: Number(year) });
  const years = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => ({ value: String(y), label: String(y) }));

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Title>Spend analysis</Title>
      <Muted>Where the money goes, by month, vendor, category and contract.</Muted>
      <Chips value={year} onChange={setYear} options={years} />
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {!data ? (
        !error && <Loading />
      ) : (
        <View style={{ gap: space.lg, opacity: loading ? 0.6 : 1 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
            <Kpi label={`Total spend ${data.year}`} value={formatINRCompact(data.totals.total)} />
            <Kpi label="From contracts" value={formatINRCompact(data.totals.contracts)} />
            <Kpi label="From purchase orders" value={formatINRCompact(data.totals.purchases)} />
          </View>
          <Card>
            <CardHeader
              title="Spend by month"
              description={
                data.comparison.changePercent == null
                  ? `No spend recorded for ${data.previousYear.year} to compare with.`
                  : `${Math.abs(data.comparison.changePercent)}% ${data.comparison.change >= 0 ? "more" : "less"} than ${data.previousYear.year} (${formatINR(Math.abs(data.comparison.change))}).`
              }
            />
            <View style={{ padding: space.lg }}>
              <Bars s={data} />
            </View>
          </Card>
          <Breakdown title="By vendor" rows={data.byVendor.map((v) => ({ key: v.vendorId, name: v.name, total: v.total, share: v.share }))} />
          <Breakdown title="By category" rows={data.byCategory.map((c) => ({ key: c.category, name: CATEGORY_LABEL[c.category], total: c.total, share: c.share }))} />
          <Breakdown title="By contract" rows={data.byContract.map((c) => ({ key: c.contractId, name: c.title, sub: c.vendorName, total: c.total, share: c.share }))} />
          <Muted>
            How this is measured: each contract&apos;s annual value is spread evenly across the days it is active, and purchase orders count in the month they were ordered. It is an estimate from contract values, not from invoices.
          </Muted>
        </View>
      )}
    </Screen>
  );
}
