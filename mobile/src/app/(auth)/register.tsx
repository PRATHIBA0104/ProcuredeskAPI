import { useState } from "react";
import { Text, View } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { ApiError, errorMessage } from "@/lib/api";
import { emailProblem, hasErrors, passwordProblem } from "@/lib/validation";
import type { Errors } from "@/lib/validation";
import { Alert, Button, Screen, TextField } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";
import { colors } from "@/lib/theme";

type Key = "organizationName" | "name" | "email" | "password";

export default function RegisterScreen() {
  const { register } = useAuth();
  const [form, setForm] = useState({ organizationName: "", name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors<Key>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: Key) => (v: string) => setForm((f) => ({ ...f, [key]: v }));

  async function submit() {
    const found: Errors<Key> = {
      organizationName: form.organizationName.trim().length < 2 ? "Organization name is required" : undefined,
      name: form.name.trim().length < 2 ? "Your name is required" : undefined,
      email: emailProblem(form.email),
      password: passwordProblem(form.password),
    };
    setErrors(found);
    setFormError("");
    if (hasErrors(found)) return;
    setBusy(true);
    try {
      await register({
        organizationName: form.organizationName.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors({
          organizationName: err.fieldErrors.organizationName,
          name: err.fieldErrors.name,
          email: err.fieldErrors.email,
          password: err.fieldErrors.password,
        });
      } else {
        setFormError(errorMessage(err));
      }
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ marginTop: 16, gap: 6 }}>
          <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text }}>Create your workspace</Text>
          <Text style={{ fontSize: 14, color: colors.muted }}>You become the administrator and can add your team later.</Text>
        </View>
        {formError ? <Alert>{formError}</Alert> : null}
        <TextField label="Organization name" value={form.organizationName} onChangeText={set("organizationName")} error={errors.organizationName} />
        <TextField label="Your name" value={form.name} onChangeText={set("name")} error={errors.name} autoComplete="name" />
        <TextField
          label="Work email"
          value={form.email}
          onChangeText={set("email")}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <PasswordField
          label="Password"
          value={form.password}
          onChangeText={set("password")}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          newPassword
        />
        <Button title="Create account" onPress={submit} loading={busy} />
        <Text style={{ textAlign: "center", color: colors.muted, fontSize: 14 }}>
          Already registered?{" "}
          <Link href="/login" style={{ color: colors.primary, fontWeight: "600" }}>
            Sign in
          </Link>
        </Text>
      </Screen>
    </SafeAreaView>
  );
}
