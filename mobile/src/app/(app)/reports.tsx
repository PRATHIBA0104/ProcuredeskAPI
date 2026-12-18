import { useState } from "react";
import { Text, View } from "react-native";
import { useApi } from "@/hooks/useApi";
import { downloadAndShare, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { Report } from "@/types";
import { Alert, Button, Card, CardHeader, Chips, ErrorState, ListRow, Loading, Muted, Screen } from "@/components/ui";
import { Title } from "@/components/shared";

const TYPES = [
  { id: "vendors", name: "Vendors", about: "Every vendor with its active contracts and annual value." },
  { id: "contracts", name: "Contracts", about: "All contracts with dates, notice deadlines and values." },
  { id: "renewals", name: "Renewals", about: "Live contracts, soonest notice deadline first." },
  { id: "negotiations", name: "Negotiations", about: "Status, target and agreed value of each negotiation." },
  { id: "spend", name: "Spend", about: "Monthly spend for a year against the year before." },
  { id: "savings", name: "Savings", about: "Potential, proposed and realised savings per negotiation." },
] as const;
type TypeId = (typeof TYPES)[number]["id"];

const isMoney = (label: string) => label.includes("INR");

export default function ReportsScreen() {
  const thisYear = new Date().getFullYear();
  const [type, setType] = useState<TypeId>("contracts");
  const [year, setYear] = useState(String(thisYear));
  const [dlError, setDlError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const { data, error, loading, reload } = useApi<Report>(`/analytics/reports/${type}`, { year: Number(year) });
  const current = TYPES.find((t) => t.id === type)!;

  async function download() {
    setDownloading(true);
    setDlError("");
    try {
      await downloadAndShare(`/analytics/reports/${type}`, `procuredesk-${type}.csv`, { format: "csv", year: Number(year) });
    } catch (err) {
      setDlError(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Title>Reports</Title>
      <Muted>Preview a report here, then share or save it as a CSV file that opens in Excel.</Muted>
      <Chips value={type} onChange={setType} options={TYPES.map((t) => ({ value: t.id, label: t.name }))} />
      <Muted>{current.about}</Muted>
      {type === "spend" && (
        <Chips value={year} onChange={setYear} options={[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => ({ value: String(y), label: String(y) }))} />
      )}
      <Button title="Download CSV" icon="download-outline" onPress={download} loading={downloading} />
      {dlError ? <Alert>{dlError}</Alert> : null}
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {!data ? (
        !error && <Loading />
      ) : (
        <Card style={{ opacity: loading ? 0.6 : 1 }}>
          <CardHeader title={data.title} description={`${data.rows.length} ${data.rows.length === 1 ? "row" : "rows"}`} />
          {data.rows.length === 0 ? (
            <View style={{ padding: space.lg }}>
              <Muted>Nothing to report yet. Add data and it will show up here.</Muted>
            </View>
          ) : (
            data.rows.slice(0, 50).map((row, i) => {
              const [first, ...rest] = data.columns;
              return (
                <ListRow key={i}>
                  <Text style={{ fontWeight: "600", color: colors.text }}>{String(row[first!.key] ?? "")}</Text>
                  {rest.map((c) => (
                    <View key={c.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
                      <Text style={{ color: colors.muted, fontSize: 13, flexShrink: 1 }}>{c.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, flexShrink: 1, textAlign: "right" }}>
                        {isMoney(c.label) && typeof row[c.key] === "number" ? formatINR(row[c.key] as number) : String(row[c.key] ?? "")}
                      </Text>
                    </View>
                  ))}
                </ListRow>
              );
            })
          )}
          {data.rows.length > 50 && (
            <View style={{ padding: space.lg }}>
              <Muted>Showing the first 50 rows. The CSV has all {data.rows.length}.</Muted>
            </View>
          )}
        </Card>
      )}
    </Screen>
  );
}
