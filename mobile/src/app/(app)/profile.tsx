import { useState } from "react";
import { View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { ApiError, api, errorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { passwordProblem, hasErrors } from "@/lib/validation";
import type { Errors } from "@/lib/validation";
import { space } from "@/lib/theme";
import type { User } from "@/types";
import { Alert, Badge, Button, Card, CardHeader, Screen, Term, TermGrid, TextField } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

function DetailsCard() {
  const { user, organization, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (name.trim().length < 2) return setError("Name must be at least 2 characters");
    setError("");
    setBusy(true);
    try {
      const res = await api.patch<{ user: User }>("/auth/me", { name: name.trim() });
      setUser(res.user);
      toast.success("Profile updated");
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.name ?? err.message) : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Your details" description="How you appear to your team." />
      <View style={{ padding: space.lg, gap: space.lg }}>
        <TextField label="Full name" value={name} onChangeText={setName} error={error} autoComplete="name" />
        <TextField label="Email" value={user?.email ?? ""} onChangeText={() => {}} editable={false} hint="Your email is your sign-in and cannot be changed here." />
      </View>
      <TermGrid>
        <Term label="Organization">{organization?.name ?? "—"}</Term>
        <View style={{ minWidth: "45%", flexGrow: 1, gap: 4 }}>
          <Term label="Role">{""}</Term>
          <Badge tone="teal">{user ? (ROLE_LABEL[user.role] ?? user.role) : ""}</Badge>
        </View>
      </TermGrid>
      <View style={{ padding: space.lg, paddingTop: 0 }}>
        <Button title="Save changes" onPress={submit} loading={busy} />
      </View>
    </Card>
  );
}

type PwKey = "currentPassword" | "newPassword" | "confirm";

function PasswordCard() {
  const toast = useToast();
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Errors<PwKey>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: PwKey) => (v: string) => setForm((f) => ({ ...f, [key]: v }));

  async function submit() {
    const found: Errors<PwKey> = {
      currentPassword: form.currentPassword ? undefined : "Current password is required",
      newPassword: passwordProblem(form.newPassword),
      confirm: form.confirm === form.newPassword ? undefined : "Passwords do not match",
    };
    setErrors(found);
    setFormError("");
    if (hasErrors(found)) return;
    setBusy(true);
    try {
      await api.post("/auth/change-password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(empty);
      toast.success("Password updated");
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors({ currentPassword: err.fieldErrors.currentPassword, newPassword: err.fieldErrors.newPassword });
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Change password" description="Use a password you do not use anywhere else." />
      <View style={{ padding: space.lg, gap: space.lg }}>
        {formError ? <Alert>{formError}</Alert> : null}
        <PasswordField label="Current password" value={form.currentPassword} onChangeText={set("currentPassword")} error={errors.currentPassword} />
        <PasswordField label="New password" value={form.newPassword} onChangeText={set("newPassword")} error={errors.newPassword} hint="At least 8 characters, with a letter and a number." newPassword />
        <PasswordField label="Confirm new password" value={form.confirm} onChangeText={set("confirm")} error={errors.confirm} newPassword />
        <Button title="Update password" onPress={submit} loading={busy} />
      </View>
    </Card>
  );
}

export default function ProfileScreen() {
  return (
    <Screen>
      <Title>My profile</Title>
      <DetailsCard />
      <PasswordCard />
    </Screen>
  );
}
