import { useState } from "react";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { StyleProp, TextInputProps, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, space, toneColors } from "@/lib/theme";
import type { Tone } from "@/lib/theme";

export type IconName = keyof typeof Ionicons.glyphMap;

// ---------- Layout ----------
/** A scrolling screen with pull-to-refresh and keyboard handling. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  padded = true,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  padded?: boolean;
}) {
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[padded && { padding: space.lg }, { gap: space.lg, paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <View style={styles.cardHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{title}</Text>
        {description ? <Text style={styles.muted}>{description}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space.sm }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function Term({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ minWidth: "45%", flexGrow: 1 }}>
      <Text style={styles.termLabel}>{label}</Text>
      <Text style={styles.termValue}>{children}</Text>
    </View>
  );
}

export function TermGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.lg, padding: space.lg }}>{children}</View>;
}

// ---------- Text ----------
export function H1({ children }: { children: ReactNode }) {
  return <Text style={styles.h1}>{children}</Text>;
}
export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Text style={[styles.muted, style as object]}>{children}</Text>;
}

// ---------- Feedback ----------
export function Spinner({ size = "large" }: { size?: "small" | "large" }) {
  return <ActivityIndicator size={size} color={colors.primary} />;
}

export function Loading() {
  return (
    <View style={{ paddingVertical: 48, alignItems: "center" }}>
      <Spinner />
    </View>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const map = {
    error: { bg: colors.dangerSoft, fg: colors.danger },
    success: { bg: colors.okSoft, fg: colors.ok },
    info: { bg: colors.infoSoft, fg: colors.info },
  }[kind];
  return (
    <View style={[styles.alert, { backgroundColor: map.bg }]} accessibilityRole="alert">
      <Text style={{ color: map.fg, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

/** Shown when a screen's request failed. Offers a retry. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ gap: space.md }}>
      <Alert>{message}</Alert>
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ icon = "file-tray-outline", title, hint, action }: { icon?: IconName; title: string; hint?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={36} color={colors.faint} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={[styles.muted, { textAlign: "center" }]}>{hint}</Text> : null}
      {action}
    </View>
  );
}

export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  const c = toneColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{children}</Text>
    </View>
  );
}

// ---------- Buttons ----------
type Variant = "primary" | "secondary" | "danger" | "ghost";
export function Button({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  small = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = {
    primary: { bg: colors.primary, fg: "#fff", border: colors.primary },
    secondary: { bg: "#fff", fg: colors.text, border: colors.border },
    danger: { bg: colors.danger, fg: "#fff", border: colors.danger },
    ghost: { bg: "transparent", fg: colors.primary, border: "transparent" },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && { paddingVertical: 8, paddingHorizontal: 12 },
        { backgroundColor: v.bg, borderColor: v.border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={v.fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={v.fg} /> : null}
      <Text style={[styles.btnText, { color: v.fg }, small && { fontSize: 13 }]}>{title}</Text>
    </Pressable>
  );
}

// ---------- Form fields ----------
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <Text style={styles.fieldError}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function TextField({
  label,
  error,
  hint,
  value,
  onChangeText,
  ...rest
}: { label: string; error?: string; hint?: string; value: string; onChangeText: (v: string) => void } & Omit<TextInputProps, "value" | "onChangeText">) {
  const [focus, setFocus] = useState(false);
  return (
    <Field label={label} error={error} hint={hint}>
      <TextInput
        {...rest}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        placeholderTextColor={colors.faint}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[
          styles.input,
          rest.multiline && { minHeight: 96, textAlignVertical: "top" },
          focus && { borderColor: colors.primary },
          error ? { borderColor: colors.danger } : null,
        ]}
      />
    </Field>
  );
}

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={colors.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.faint}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0 }}
      />
      {value ? (
        <Pressable onPress={() => onChangeText("")} accessibilityLabel="Clear search" hitSlop={10}>
          <Ionicons name="close-circle" size={18} color={colors.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

export interface Option<V extends string> {
  value: V;
  label: string;
}

/** A dropdown: shows the chosen label, opens a bottom sheet list. */
export function SelectField<V extends string>({
  label,
  value,
  options,
  onChange,
  error,
  placeholder = "Select…",
  disabled = false,
  hint,
}: {
  label: string;
  value: V | "";
  options: Option<V>[];
  onChange: (v: V) => void;
  error?: string;
  placeholder?: string;
  disabled?: boolean;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  return (
    <Field label={label} error={error} hint={hint}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? "not selected"}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.input, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, disabled && { opacity: 0.55 }, error ? { borderColor: colors.danger } : null]}
      >
        <Text style={{ fontSize: 15, color: chosen ? colors.text : colors.faint, flex: 1 }} numberOfLines={1}>
          {chosen?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close">
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={(o) => o.value}
              style={{ maxHeight: 380 }}
              ListEmptyComponent={<Text style={[styles.muted, { padding: space.lg }]}>No options available</Text>}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.slateSoft }]}
                >
                  <Text style={{ fontSize: 16, color: colors.text, flex: 1 }}>{item.label}</Text>
                  {item.value === value ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </Field>
  );
}

/** A row of tappable filter chips. */
export function Chips<V extends string>({ options, value, onChange }: { options: Option<V>[]; value: V; onChange: (v: V) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Text style={{ fontSize: 13, fontWeight: "500", color: on ? "#fff" : colors.text }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 4 }}
    >
      <Ionicons name={value ? "checkbox" : "square-outline"} size={24} color={value ? colors.primary : colors.faint} />
      <Text style={{ fontSize: 15, color: colors.text, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

// ---------- Dialogs ----------
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { justifyContent: "center", padding: space.xl }]}>
        <View style={styles.dialog}>
          <Text style={styles.sheetTitle}>{title}</Text>
          {typeof children === "string" ? <Text style={styles.muted}>{children}</Text> : children}
          {error ? <Alert>{error}</Alert> : null}
          <View style={{ flexDirection: "row", gap: space.sm, justifyContent: "flex-end", marginTop: space.sm }}>
            <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={busy} />
            <Button title={confirmLabel} variant={danger ? "danger" : "primary"} onPress={onConfirm} loading={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** A dialog with a form body (offers, decisions, quotes...). */
export function FormSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
          <Pressable style={[styles.sheet, { maxHeight: "90%" }]} onPress={() => {}}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: space.md }}>
              <Text style={[styles.sheetTitle, { flex: 1, marginBottom: 0 }]}>{title}</Text>
              <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10}>
                <Ionicons name="close" size={24} color={colors.muted} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.md, paddingBottom: space.lg }}>
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ListRow({ onPress, children }: { onPress?: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, pressed && onPress ? { backgroundColor: colors.slateSoft } : null]}
    >
      {children}
    </Pressable>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: Tone }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, tone ? { color: toneColors[tone].fg } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function LoadMore({ shown, total, loading, onPress }: { shown: number; total: number; loading: boolean; onPress: () => void }) {
  return (
    <View style={{ alignItems: "center", gap: space.sm, paddingVertical: space.sm }}>
      <Muted>
        Showing {shown} of {total}
      </Muted>
      {shown < total ? <Button title="Load more" variant="secondary" onPress={onPress} loading={loading} small /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  cardTitle: { fontSize: 16, fontWeight: "600", color: colors.text },
  sectionTitle: { fontSize: 13, fontWeight: "600", color: colors.muted, marginBottom: -4 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  h1: { fontSize: 22, fontWeight: "700", color: colors.text },
  termLabel: { fontSize: 13, color: colors.muted },
  termValue: { fontSize: 15, fontWeight: "500", color: colors.text, marginTop: 2 },
  alert: { padding: space.md, borderRadius: radius.md },
  empty: { alignItems: "center", gap: space.sm, padding: space.xl, paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: colors.text, textAlign: "center" },
  badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: "600" },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, minHeight: 44 },
  btnText: { fontSize: 15, fontWeight: "600" },
  label: { fontSize: 14, fontWeight: "500", color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: "#fff", minHeight: 46 },
  fieldError: { fontSize: 13, color: colors.danger },
  hint: { fontSize: 12, color: colors.muted },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, minHeight: 44 },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: space.lg, paddingBottom: space.xl },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: space.md },
  dialog: { backgroundColor: "#fff", borderRadius: radius.lg, padding: space.lg, gap: space.md },
  option: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: space.sm, borderRadius: radius.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  listRow: { padding: space.lg, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: "#fff" },
  kpi: { flexGrow: 1, flexBasis: "45%", backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.md, gap: 2 },
  kpiLabel: { fontSize: 12, color: colors.muted },
  kpiValue: { fontSize: 22, fontWeight: "700", color: colors.text },
});
