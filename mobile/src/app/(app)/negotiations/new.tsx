import { useState } from "react";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/lib/api";
import { moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { formatINR } from "@/lib/format";
import { hasErrors } from "@/lib/validation";
import type { Contract, Negotiation, Vendor } from "@/types";
import { Alert, Button, Card, Screen, SelectField, TextField } from "@/components/ui";
import { Title } from "@/components/shared";
import { View } from "react-native";
import { space } from "@/lib/theme";

type Field = "vendorId" | "contractId" | "title" | "baselineValue" | "targetValue" | "benchmarkValue" | "notes";

export default function NewNegotiationScreen() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [form, setForm] = useState({ vendorId: "", contractId: "", title: "", baselineValue: "", targetValue: "", benchmarkValue: "", notes: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const vendors = useApi<{ data: Vendor[] }>("/vendors", { limit: 100, sort: "name" });
  const contracts = useApi<{ data: Contract[] }>(form.vendorId ? "/contracts" : null, { vendorId: form.vendorId, limit: 100 });
  const chosen = contracts.data?.data.find((c) => c._id === form.contractId);

  const set = (k: Field, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function submit() {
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

  return (
    <Screen>
      <Title>New negotiation</Title>
      {!canWrite ? (
        <Alert>Your role can view negotiations but not create them.</Alert>
      ) : (
        <Card>
          <View style={{ padding: space.lg, gap: space.lg }}>
            {formError ? <Alert>{formError}</Alert> : null}
            <SelectField
              label="Vendor"
              value={form.vendorId}
              options={(vendors.data?.data ?? []).map((v) => ({ value: v._id, label: v.name }))}
              onChange={(v) => {
                set("vendorId", v);
                set("contractId", "");
              }}
              error={errors.vendorId}
              placeholder="Choose a vendor"
            />
            <SelectField
              label="Contract (optional)"
              value={form.contractId}
              options={(contracts.data?.data ?? []).map((c) => ({ value: c._id, label: c.title }))}
              onChange={(v) => set("contractId", v)}
              disabled={!form.vendorId}
              placeholder="No contract"
              hint={chosen?.annualValue ? `Current annual value from the contract: ${formatINR(chosen.annualValue)}` : "Link a contract to take its annual value as the starting point."}
            />
            <TextField label="Title" value={form.title} onChangeText={(v) => set("title", v)} error={errors.title} placeholder="CRM renewal 2027" />
            <TextField
              label="Current a year (₹)"
              value={form.baselineValue}
              onChangeText={(v) => set("baselineValue", v)}
              error={errors.baselineValue}
              keyboardType="numeric"
              hint={chosen?.annualValue ? "Leave empty to use the contract's value" : undefined}
            />
            <TextField label="Target a year (₹)" value={form.targetValue} onChangeText={(v) => set("targetValue", v)} error={errors.targetValue} keyboardType="numeric" />
            <TextField label="Market benchmark (₹)" value={form.benchmarkValue} onChangeText={(v) => set("benchmarkValue", v)} error={errors.benchmarkValue} keyboardType="numeric" />
            <TextField label="Notes" value={form.notes} onChangeText={(v) => set("notes", v)} error={errors.notes} multiline />
            <Button title="Create negotiation" onPress={submit} loading={busy} />
          </View>
        </Card>
      )}
    </Screen>
  );
}
