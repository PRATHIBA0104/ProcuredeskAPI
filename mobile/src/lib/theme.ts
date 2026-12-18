// One place for colours, spacing and type so every screen looks the same.
export const colors = {
  bg: "#f8fafc",
  card: "#ffffff",
  border: "#e2e8f0",
  text: "#0f172a",
  muted: "#64748b",
  faint: "#94a3b8",
  primary: "#0f766e",
  primaryDark: "#115e59",
  primarySoft: "#ccfbf1",
  danger: "#dc2626",
  dangerSoft: "#fee2e2",
  warn: "#b45309",
  warnSoft: "#fef3c7",
  ok: "#15803d",
  okSoft: "#dcfce7",
  info: "#1d4ed8",
  infoSoft: "#dbeafe",
  slateSoft: "#f1f5f9",
};
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
export type Tone = "green" | "amber" | "red" | "slate" | "blue" | "teal";
export const toneColors: Record<Tone, { bg: string; fg: string }> = {
  green: { bg: colors.okSoft, fg: colors.ok },
  amber: { bg: colors.warnSoft, fg: colors.warn },
  red: { bg: colors.dangerSoft, fg: colors.danger },
  slate: { bg: colors.slateSoft, fg: "#475569" },
  blue: { bg: colors.infoSoft, fg: colors.info },
  teal: { bg: colors.primarySoft, fg: colors.primaryDark },
};
export function vendorStatusTone(s: string): Tone {
  return s === "active" ? "green" : s === "prospect" ? "blue" : "slate";
}
export function contractStatusTone(s: string): Tone {
  switch (s) {
    case "active": return "green";
    case "expiring": return "amber";
    case "expired": return "red";
    case "terminated": return "slate";
    default: return "blue";
  }
}
