import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { API_URL } from "@/lib/config";
import { ROLE_LABEL, initials } from "@/lib/format";
import { colors, radius, space } from "@/lib/theme";
import { Button, Card, ListRow, Muted, Row, Screen } from "@/components/ui";
import type { IconName } from "@/components/ui";

export default function MoreScreen() {
  const router = useRouter();
  const { user, organization, hasRole, logout } = useAuth();
  const items: { icon: IconName; title: string; about: string; href: string; show: boolean }[] = [
    { icon: "cart-outline", title: "Procurement", about: "Purchase requests, quotes and orders", href: "/procurement", show: true },
    { icon: "bar-chart-outline", title: "Spend analysis", about: "Where the money goes", href: "/spend", show: true },
    { icon: "bulb-outline", title: "Savings ideas", about: "Where you could pay less", href: "/optimization", show: true },
    { icon: "document-outline", title: "Reports", about: "Preview and share CSV files", href: "/reports", show: true },
    { icon: "people-outline", title: "Team", about: "Add people and set their roles", href: "/team", show: hasRole("admin") },
    { icon: "person-circle-outline", title: "My profile", about: "Your name and password", href: "/profile", show: true },
  ];
  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontWeight: "700", color: colors.primaryDark, fontSize: 16 }}>{initials(user?.name ?? "")}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", color: colors.text, fontSize: 16 }}>{user?.name}</Text>
            <Muted>{user?.email}</Muted>
            <Muted>{`${organization?.name ?? ""} · ${user ? ROLE_LABEL[user.role] : ""}`}</Muted>
          </View>
        </View>
      </Card>
      <Card>
        {items
          .filter((i) => i.show)
          .map((i) => (
            <ListRow key={i.href} onPress={() => router.push(i.href as never)}>
              <Row>
                <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={i.icon} size={20} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "600", color: colors.text, fontSize: 15 }}>{i.title}</Text>
                  <Muted>{i.about}</Muted>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.faint} />
              </Row>
            </ListRow>
          ))}
      </Card>
      <Button title="Sign out" variant="secondary" icon="log-out-outline" onPress={logout} />
      <Muted style={{ textAlign: "center" } as never}>{`Connected to ${API_URL.replace(/^https?:\/\//, "").split("/")[0]}`}</Muted>
    </Screen>
  );
}
