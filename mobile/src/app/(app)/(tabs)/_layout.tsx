import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useIsFocused, useRouter } from "expo-router";
import type { ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/lib/theme";
import { useApi } from "@/hooks/useApi";

function Bell() {
  const router = useRouter();
  const focused = useIsFocused();
  // Re-fetched whenever a tab screen regains focus; cheap, and keeps the badge honest.
  const { data } = useApi<{ unreadCount: number }>(focused ? "/notifications/unread-count" : null);
  const count = data?.unreadCount ?? 0;
  return (
    <Pressable onPress={() => router.push("/notifications")} accessibilityLabel={count ? `Notifications, ${count} unread` : "Notifications"} hitSlop={10} style={{ marginRight: 16 }}>
      <Ionicons name="notifications-outline" size={24} color={colors.text} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const icon = (name: keyof typeof Ionicons.glyphMap, focusedName: keyof typeof Ionicons.glyphMap) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => <Ionicons name={focused ? focusedName : name} size={size} color={color as string} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#fff" },
        headerTitleStyle: { fontWeight: "700" },
        headerRight: () => <Bell />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard", tabBarIcon: icon("grid-outline", "grid") }} />
      <Tabs.Screen name="vendors" options={{ title: "Vendors", tabBarIcon: icon("business-outline", "business") }} />
      <Tabs.Screen name="contracts" options={{ title: "Contracts", tabBarIcon: icon("document-text-outline", "document-text") }} />
      <Tabs.Screen name="deals" options={{ title: "Deals", tabBarIcon: icon("swap-horizontal-outline", "swap-horizontal") }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon("menu-outline", "menu") }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  badge: { position: "absolute", top: -4, right: -6, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
});
