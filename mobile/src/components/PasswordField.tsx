import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/lib/theme";
import { Field } from "./ui";

export function PasswordField({
  label,
  value,
  onChangeText,
  error,
  hint,
  newPassword = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  hint?: string;
  newPassword?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} error={error} hint={hint}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.border,
          borderRadius: 12,
          backgroundColor: "#fff",
          minHeight: 46,
          paddingLeft: 14,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType={newPassword ? "newPassword" : "password"}
          accessibilityLabel={label}
          style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 }}
        />
        <Pressable onPress={() => setShow((s) => !s)} accessibilityLabel={show ? "Hide password" : "Show password"} hitSlop={8} style={{ padding: 12 }}>
          <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={20} color={colors.muted} />
        </Pressable>
      </View>
    </Field>
  );
}
