import { useState } from "react";
import { Text, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/lib/api";
import { ROLE_LABEL, formatDate } from "@/lib/format";
import { passwordProblem } from "@/lib/validation";
import { colors, space } from "@/lib/theme";
import type { Role, User } from "@/types";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, ErrorState, FormSheet, ListRow, Loading, Muted, Row, Screen, SelectField, TextField } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

const ROLES: Role[] = ["admin", "manager", "analyst", "viewer"];
const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r]! }));
const ROLE_HELP: Record<string, string> = {
  admin: "Everything, including managing the team",
  manager: "Create and edit, and approve negotiations and requests",
  analyst: "Create and edit, but not approve",
  viewer: "Read only",
};

export default function TeamScreen() {
  const { user: me, hasRole } = useAuth();
  const toast = useToast();
  const isAdmin = hasRole("admin");
  const { data, error, loading, reload } = useApi<{ users: User[] }>(isAdmin ? "/users" : null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<{ name: string; email: string; role: Role; password: string }>({ name: "", email: "", role: "analyst", password: "" });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetErr, setResetErr] = useState("");
  const [rowErr, setRowErr] = useState("");
  const [roleFor, setRoleFor] = useState<User | null>(null);

  async function addUser() {
    const next = {
      name: form.name.trim().length < 2 ? "Enter a name" : undefined,
      email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Enter a valid email address",
      password: passwordProblem(form.password),
    };
    setErrors(next);
    if (next.name || next.email || next.password) return;
    setBusy(true);
    setFormError("");
    try {
      await api.post("/users", { ...form, name: form.name.trim(), email: form.email.trim() });
      toast.success(`${form.name.trim()} added`);
      setForm({ name: "", email: "", role: "analyst", password: "" });
      setAddOpen(false);
      reload();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors((c) => ({ ...c, ...err.fieldErrors }));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function patch(u: User, changes: Partial<Pick<User, "role" | "isActive">>, label: string) {
    setRowErr("");
    try {
      await api.patch(`/users/${u._id}`, changes);
      toast.success(label);
      reload();
    } catch (err) {
      setRowErr(errorMessage(err));
    }
  }

  async function resetPassword() {
    if (!reset) return;
    const problem = passwordProblem(newPassword);
    if (problem) return setResetErr(problem);
    setBusy(true);
    setResetErr("");
    try {
      await api.post(`/users/${reset._id}/reset-password`, { newPassword });
      toast.success(`Password updated for ${reset.name}`);
      setReset(null);
      setNewPassword("");
    } catch (err) {
      setResetErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen onRefresh={isAdmin ? reload : undefined} refreshing={loading && !!data}>
      <Title>Team</Title>
      {!isAdmin ? (
        <Alert>Only an admin can manage the team.</Alert>
      ) : (
        <>
          <Muted>Add people to your organization and choose what each of them can do.</Muted>
          <Button title="Add a person" icon="person-add-outline" onPress={() => { setFormError(""); setErrors({}); setAddOpen(true); }} />
          {rowErr ? <Alert>{rowErr}</Alert> : null}
          {error ? <ErrorState message={error} onRetry={reload} /> : null}
          {!data ? (
            !error && <Loading />
          ) : (
            <Card>
              <CardHeader title="People" />
              {data.users.map((u) => {
                const self = u._id === me?._id;
                return (
                  <ListRow key={u._id}>
                    <Row style={{ flexWrap: "wrap" }}>
                      <Text style={{ fontWeight: "600", color: colors.text }}>{u.name}</Text>
                      {self ? <Muted>(you)</Muted> : null}
                      {!u.isActive ? <Badge tone="slate">Deactivated</Badge> : null}
                    </Row>
                    <Muted>{u.email}</Muted>
                    <Muted>Role: {ROLE_LABEL[u.role]} · last sign-in {u.lastLoginAt ? formatDate(u.lastLoginAt) : "never"}</Muted>
                    <Row style={{ marginTop: 6, flexWrap: "wrap" }}>
                      {!self && <Button title="Change role" small variant="secondary" onPress={() => setRoleFor(u)} />}
                      <Button title="Set password" small variant="secondary" onPress={() => { setResetErr(""); setReset(u); }} />
                      {!self && (
                        <Button
                          title={u.isActive ? "Deactivate" : "Reactivate"}
                          small
                          variant="ghost"
                          onPress={() => patch(u, { isActive: !u.isActive }, u.isActive ? `${u.name} deactivated` : `${u.name} reactivated`)}
                        />
                      )}
                    </Row>
                  </ListRow>
                );
              })}
            </Card>
          )}

          <FormSheet open={addOpen} title="Add a person" onClose={() => setAddOpen(false)}>
            {formError ? <Alert>{formError}</Alert> : null}
            <TextField label="Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} error={errors.name} />
            <TextField label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <SelectField label="Role" value={form.role} options={ROLE_OPTIONS} onChange={(v) => setForm({ ...form, role: v })} hint={ROLE_HELP[form.role]} />
            <PasswordField label="Temporary password" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} error={errors.password} newPassword />
            <Button title="Add person" onPress={addUser} loading={busy} />
            <Muted>Share the password with them yourself. There is no invitation email.</Muted>
          </FormSheet>

          <FormSheet open={roleFor !== null} title={`Role for ${roleFor?.name ?? ""}`} onClose={() => setRoleFor(null)}>
            {ROLES.map((r) => (
              <View key={r}>
                <Button
                  title={`${ROLE_LABEL[r]}${roleFor?.role === r ? " (current)" : ""}`}
                  variant={roleFor?.role === r ? "primary" : "secondary"}
                  onPress={() => {
                    const u = roleFor;
                    setRoleFor(null);
                    if (u && u.role !== r) void patch(u, { role: r }, `${u.name} is now ${ROLE_LABEL[r]}`);
                  }}
                />
                <Muted style={{ marginTop: 2, marginBottom: space.sm }}>{ROLE_HELP[r]!}</Muted>
              </View>
            ))}
          </FormSheet>

          <ConfirmDialog
            open={reset !== null}
            title={`New password for ${reset?.name ?? ""}`}
            confirmLabel="Update password"
            busy={busy}
            error={resetErr}
            onConfirm={resetPassword}
            onCancel={() => { setReset(null); setNewPassword(""); setResetErr(""); }}
          >
            <PasswordField label="New password" value={newPassword} onChangeText={setNewPassword} newPassword />
          </ConfirmDialog>
        </>
      )}
    </Screen>
  );
}
