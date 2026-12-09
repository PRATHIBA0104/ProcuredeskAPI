"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate, ROLE_LABEL } from "@/lib/format";
import type { User } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SelectField, TextField } from "@/components/ui/Field";
import { PasswordField } from "@/components/ui/PasswordField";
import { Spinner } from "@/components/ui/Spinner";
import { TH, THEAD } from "@/components/ui/controls";

const ROLES = ["admin", "manager", "analyst", "viewer"] as const;
const ROLE_HELP: Record<string, string> = {
  admin: "Everything, including managing the team",
  manager: "Create and edit, and approve negotiations and requests",
  analyst: "Create and edit, but not approve",
  viewer: "Read only",
};

export function TeamView() {
  const { user: me, hasRole } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ users: User[] }>(hasRole("admin") ? "/users" : null);
  const [form, setForm] = useState({ name: "", email: "", role: "analyst", password: "" });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetErr, setResetErr] = useState("");
  const [rowErr, setRowErr] = useState("");

  async function addUser(e: FormEvent) {
    e.preventDefault();
    const next = {
      name: form.name.trim().length < 2 ? "Enter a name" : undefined,
      email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Enter a valid email address",
      password: form.password.length < 8 ? "Use at least 8 characters, with a letter and a number" : undefined,
    };
    setErrors(next);
    if (next.name || next.email || next.password) return;
    setBusy(true);
    setFormError("");
    try {
      await api.post("/users", { ...form, name: form.name.trim(), email: form.email.trim() });
      toast.success(`${form.name.trim()} added`);
      setForm({ name: "", email: "", role: "analyst", password: "" });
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

  if (!hasRole("admin")) return <Alert>Only an admin can manage the team.</Alert>;

  return (
    <>
      <PageHeader title="Team" description="Add people to your organization and choose what each of them can do." />
      {(error || rowErr) && <Alert>{error || rowErr}</Alert>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="People" />
          {!data ? (
            loading && (
              <div className="flex justify-center py-12 text-teal-700">
                <Spinner className="h-6 w-6" />
              </div>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className={THEAD}>
                  <tr>
                    <th scope="col" className={TH}>Name</th>
                    <th scope="col" className={TH}>Role</th>
                    <th scope="col" className={TH}>Last sign-in</th>
                    <th scope="col" className={TH}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users.map((u) => {
                    const self = u._id === me?._id;
                    return (
                      <tr key={u._id}>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-900">
                            {u.name} {self && <span className="text-xs font-normal text-slate-500">(you)</span>}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                          {!u.isActive && <Badge tone="slate">Deactivated</Badge>}
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            aria-label={`Role for ${u.name}`}
                            value={u.role}
                            disabled={self}
                            onChange={(e) => patch(u, { role: e.target.value as User["role"] }, `${u.name} is now ${ROLE_LABEL[e.target.value]}`)}
                            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-50 disabled:text-slate-500"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="secondary" onClick={() => setReset(u)}>
                              Set password
                            </Button>
                            {!self && (
                              <Button size="sm" variant="ghost" onClick={() => patch(u, { isActive: !u.isActive }, u.isActive ? `${u.name} deactivated` : `${u.name} reactivated`)}>
                                {u.isActive ? "Deactivate" : "Reactivate"}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Add a person" />
          <form onSubmit={addUser} noValidate className="space-y-4 p-5">
            {formError && <Alert>{formError}</Alert>}
            <TextField label="Name" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField label="Email" type="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <SelectField label="Role" value={form.role} hint={ROLE_HELP[form.role]} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </SelectField>
            <PasswordField label="Temporary password" value={form.password} error={errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <Button type="submit" loading={busy} className="w-full">
              Add person
            </Button>
            <p className="text-xs text-slate-500">Share the password with them yourself. There is no invitation email.</p>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={reset !== null}
        title={`Set a new password for ${reset?.name ?? ""}`}
        confirmLabel="Update password"
        busy={busy}
        error={resetErr}
        onConfirm={resetPassword}
        onCancel={() => {
          setReset(null);
          setNewPassword("");
          setResetErr("");
        }}
      >
        <PasswordField label="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}
