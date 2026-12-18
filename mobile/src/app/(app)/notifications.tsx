import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { AppNotification } from "@/types";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, ListRow, Loading, Muted, Row, Screen } from "@/components/ui";
import { Title } from "@/components/shared";

const TONE = { info: "slate", warning: "amber", critical: "red" } as const;
const LABEL = { info: "Info", warning: "Needs attention", critical: "Urgent" } as const;

// Notification links are web paths; the mobile app keeps negotiations in the Deals tab.
function toRoute(link: string): string {
  const path = link.split("?")[0] ?? "";
  return path === "/negotiations" ? "/deals" : path;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi<{ items: AppNotification[]; unreadCount: number }>("/notifications");
  const [actionErr, setActionErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setActionErr("");
    try {
      await fn();
      reload();
    } catch (err) {
      setActionErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function open(n: AppNotification) {
    if (!n.read) void api.post(`/notifications/${n._id}/read`).catch(() => {});
    if (n.link) router.push(toRoute(n.link) as never);
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Title>Notifications</Title>
      <Muted>Notice deadlines, expiring contracts and approvals that need you. They are checked when you open the app, not sent by email.</Muted>
      {data && data.unreadCount > 0 && <Button title="Mark all as read" variant="secondary" loading={busy} onPress={() => act(() => api.post("/notifications/read-all"))} />}
      {actionErr ? <Alert>{actionErr}</Alert> : null}
      {error ? <ErrorState message={error} onRetry={reload} /> : null}
      {!data ? (
        !error && <Loading />
      ) : data.items.length === 0 ? (
        <Card>
          <EmptyState icon="notifications-outline" title="You're all caught up" hint="Alerts appear here when a notice deadline or contract end date gets close, or an approval is waiting." />
        </Card>
      ) : (
        <Card>
          {data.items.map((n) => (
            <ListRow key={n._id} onPress={n.link ? () => open(n) : undefined}>
              <View style={{ backgroundColor: n.read ? undefined : "#f0fdfa", margin: -space.lg, padding: space.lg, gap: 4 }}>
                <Row style={{ flexWrap: "wrap" }}>
                  <Text style={{ fontWeight: n.read ? "400" : "700", color: colors.text, fontSize: 15, flexShrink: 1 }}>{n.title}</Text>
                  <Badge tone={TONE[n.severity]}>{LABEL[n.severity]}</Badge>
                </Row>
                <Muted>{n.message}</Muted>
                <Muted>{formatDate(n.createdAt)}</Muted>
                <Row style={{ marginTop: 4 }}>
                  {n.link ? <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>View</Text> : null}
                  {!n.read && (
                    <Pressable disabled={busy} onPress={() => act(() => api.post(`/notifications/${n._id}/read`))} accessibilityLabel="Mark as read" hitSlop={8}>
                      <Text style={{ color: colors.muted, fontWeight: "600", fontSize: 13 }}>Mark as read</Text>
                    </Pressable>
                  )}
                </Row>
              </View>
            </ListRow>
          ))}
        </Card>
      )}
    </Screen>
  );
}
