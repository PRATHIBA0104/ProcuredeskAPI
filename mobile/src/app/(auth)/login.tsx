import { useState } from "react";
import { Text, View } from "react-native";
import { Link } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { ApiError, errorMessage } from "@/lib/api";
import { emailProblem, hasErrors } from "@/lib/validation";
import type { Errors } from "@/lib/validation";
import { Alert, Button, Screen, TextField } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";
import { colors } from "@/lib/theme";
import { SafeAreaView } from "react-native-safe-area-context";

type Key = "email" | "password";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors<Key>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found: Errors<Key> = { email: emailProblem(email), password: password ? undefined : "Password is required" };
    setErrors(found);
    setFormError("");
    if (hasErrors(found)) return;
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors({ email: err.fieldErrors.email, password: err.fieldErrors.password });
      } else {
        setFormError(errorMessage(err));
      }
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ marginTop: 32, gap: 6 }}>
          <Text style={{ fontSize: 28, fontWeight: "800", color: colors.primaryDark }}>ProcureDesk</Text>
          <Text style={{ fontSize: 15, color: colors.muted }}>Sign in to manage vendors, contracts and renewals.</Text>
        </View>
        {formError ? <Alert>{formError}</Alert> : null}
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <PasswordField label="Password" value={password} onChangeText={setPassword} error={errors.password} />
        <Button title="Sign in" onPress={submit} loading={busy} />
        <Text style={{ textAlign: "center", color: colors.muted, fontSize: 14 }}>
          New here?{" "}
          <Link href="/register" style={{ color: colors.primary, fontWeight: "600" }}>
            Create an account
          </Link>
        </Text>
        <Text style={{ textAlign: "center", color: colors.faint, fontSize: 12 }}>
          The free server may need up to a minute to wake up on the first sign-in.
        </Text>
      </Screen>
    </SafeAreaView>
  );
}
