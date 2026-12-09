"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/vendorMeta";
import { moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { hasErrors } from "@/lib/validation";
import type { ProcurementRequest } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

type Field = "title" | "category" | "estimatedCost" | "neededBy" | "description";

export function NewRequestView() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [form, setForm] = useState({ title: "", category: "software", estimatedCost: "", neededBy: "", description: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: Field, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {
      title: form.title.trim().length < 2 ? "Title must be at least 2 characters" : undefined,
      estimatedCost: moneyProblem(form.estimatedCost, { required: true }),
    };
    setErrors(next);
    if (hasErrors(next)) return;
    setBusy(true);
    setFormError("");
    try {
      const body: Record<string, unknown> = { title: form.title.trim(), category: form.category, estimatedCost: parseMoney(form.estimatedCost) };
      if (form.neededBy) body.neededBy = form.neededBy;
      if (form.description.trim()) body.description = form.description.trim();
      const res = await api.post<{ request: ProcurementRequest }>("/procurement", body);
      router.replace(`/procurement/${res.request._id}`);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors((cur) => ({ ...cur, ...err.fieldErrors }));
      setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!canWrite) return <Alert>Your role can view purchase requests but not create them.</Alert>;

  return (
    <>
      <PageHeader title="New purchase request" description="Say what you need and what you expect to pay. You can add vendor quotes next." />
      <Card className="max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-5 p-5">
          {formError && <Alert>{formError}</Alert>}
          <TextField label="What do you need?" required value={form.title} error={errors.title} onChange={(e) => set("title", e.target.value)} placeholder="20 laptops for the new team" />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Category" value={form.category} onChange={(e) => set("category", e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </SelectField>
            <TextField label="Estimated cost (₹)" required inputMode="numeric" value={form.estimatedCost} error={errors.estimatedCost} onChange={(e) => set("estimatedCost", e.target.value)} />
          </div>
          <TextField label="Needed by" type="date" value={form.neededBy} error={errors.neededBy} onChange={(e) => set("neededBy", e.target.value)} />
          <TextAreaField label="Details" value={form.description} error={errors.description} onChange={(e) => set("description", e.target.value)} />
          <div className="flex justify-end gap-2">
            <LinkButton href="/procurement" variant="secondary">
              Cancel
            </LinkButton>
            <Button type="submit" loading={busy}>
              Create request
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
