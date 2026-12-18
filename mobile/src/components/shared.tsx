import { Text, View } from "react-native";
import { Stack } from "expo-router";
import { colors, space } from "@/lib/theme";

/** Sets the header title of the current stack screen. */
export function Title({ children }: { children: string }) {
  return <Stack.Screen options={{ title: children }} />;
}

export function Bar({ ratio, color = colors.primary }: { ratio: number; color?: string }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.slateSoft, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, height: 8, backgroundColor: color }} />
    </View>
  );
}

export function Line({ left, right, strong = false }: { left: string; right: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
      <Text style={{ color: colors.muted, fontSize: 14, flexShrink: 1 }}>{left}</Text>
      <Text style={{ color: colors.text, fontSize: 14, fontWeight: strong ? "700" : "500" }}>{right}</Text>
    </View>
  );
}

export function IST(value: string): string {
  const d = new Date(new Date(value).getTime() + 5.5 * 3600 * 1000);
  const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  const h = d.getUTCHours();
  return `${d.getUTCDate()} ${m} ${d.getUTCFullYear()}, ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
