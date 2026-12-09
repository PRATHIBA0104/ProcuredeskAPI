"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { hasErrors } from "@/lib/validation";
import { useApi } from "@/hooks/useApi";
import type { Contract, Negotiation, Pagination, Vendor } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

type Field = "vendorId" | "contractId" | "title" | "baselineValue" | "targetValue" | "benchmarkValue" | "notes";

export function NewNegotiationView() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [form, setForm] = useState({ vendorId: "", contractId: "", title: "", baselineValue: "", targetValue: "", benchmarkValue: "", notes: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const vendors = useApi<{ data: Vendor[]; pagination: Pagination }>("/vendors", { limit: 100, sort: "name" });
  const contracts = useApi<{ data: Contract[] }>(form.vendorId ? "/contracts" : null, { vendorId: form.vendorId, limit: 100 });
  const chosen = contracts.data?.data.find((c) => c._id === form.contractId);

  const set = (k: Field, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {
      vendorId: form.vendorId ? undefined : "Choose a vendor",
      title: form.title.trim().length < 2 ? "Title must be at least 2 characters" : undefined,
      baselineValue: moneyProblem(form.baselineValue, { required: !chosen?.annualValue }),
      targetValue: moneyProblem(form.targetValue),
      benchmarkValue: moneyProblem(form.benchmarkValue),
    };
    setErrors(next);
    if (hasErrors(next)) return;

    setBusy(true);
    setFormError("");
    try {
      const body: Record<string, unknown> = { vendorId: form.vendorId, title: form.title.trim() };
      if (form.contractId) body.contractId = form.contractId;
      for (const k of ["baselineValue", "targetValue", "benchmarkValue"] as const) {
        const n = parseMoney(form[k]);
        if (n !== null) body[k] = n;
      }
      if (form.notes.trim()) body.notes = form.notes.trim();
      const res = await api.post<{ negotiation: Negotiation }>("/negotiations", body);
      router.replace(`/negotiations/${res.negotiation._id}`);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors((cur) => ({ ...cur, ...err.fieldErrors }));
      setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!canWrite) return <Alert>Your role can view negotiations but not create them.</Alert>;

  return (
    <>
      <PageHeader title="New negotiation" description="Start from what you pay today, then set a target to measure the saving." />
      <Card className="max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-5 p-5">
          {formError && <Alert>{formError}</Alert>}
          <SelectField
            label="Vendor"
            required
            value={form.vendorId}
            error={errors.vendorId}
            onChange={(e) => {
              set("vendorId", e.target.value);
              set("contractId", "");
            }}
          >
            <option value="">Choose a vendor</option>
            {vendors.data?.data.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Contract (optional)"
            value={form.contractId}
            disabled={!form.vendorId}
            hint={chosen?.annualValue ? `Current annual value from the contract: ${formatINR(chosen.annualValue)}` : "Link a contract to take its annual value as the starting point."}
            onChange={(e) => set("contractId", e.target.value)}
          >
            <option value="">No contract</option>
            {contracts.data?.data.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </SelectField>
          <TextField label="Title" required value={form.title} error={errors.title} onChange={(e) => set("title", e.target.value)} placeholder="CRM renewal 2027" />
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField
              label="Current a year (₹)"
              inputMode="numeric"
              value={form.baselineValue}
              error={errors.baselineValue}
              hint={chosen?.annualValue ? "Leave empty to use the contract's value" : undefined}
              onChange={(e) => set("baselineValue", e.target.value)}
              required={!chosen?.annualValue}
            />
            <TextField label="Target a year (₹)" inputMode="numeric" value={form.targetValue} error={errors.targetValue} onChange={(e) => set("targetValue", e.target.value)} />
            <TextField label="Market benchmark (₹)" inputMode="numeric" value={form.benchmarkValue} error={errors.benchmarkValue} onChange={(e) => set("benchmarkValue", e.target.value)} />
          </div>
          <TextAreaField label="Notes" value={form.notes} error={errors.notes} onChange={(e) => set("notes", e.target.value)} />
          <div className="flex justify-end gap-2">
            <LinkButton href="/negotiations" variant="secondary">
              Cancel
            </LinkButton>
            <Button type="submit" loading={busy}>
              Create negotiation
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
