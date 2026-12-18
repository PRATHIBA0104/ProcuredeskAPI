import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { ApiError, api, errorMessage } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/vendorMeta";
import { moneyProblem, parseMoney } from "@/lib/workflowMeta";
import { isIsoDate } from "@/lib/format";
import { hasErrors } from "@/lib/validation";
import { space } from "@/lib/theme";
import type { ProcurementRequest, VendorCategory } from "@/types";
import { Alert, Button, Card, Screen, SelectField, TextField } from "@/components/ui";
import { Title } from "@/components/shared";

type Field = "title" | "category" | "estimatedCost" | "neededBy" | "description";
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

export default function NewRequestScreen() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [form, setForm] = useState<{ title: string; category: VendorCategory; estimatedCost: string; neededBy: string; description: string }>({
    title: "",
    category: "software",
    estimatedCost: "",
    neededBy: "",
    description: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends Field>(k: K, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function submit() {
    const next: Partial<Record<Field, string>> = {
      title: form.title.trim().length < 2 ? "Title must be at least 2 characters" : undefined,
      estimatedCost: moneyProblem(form.estimatedCost, { required: true }),
      neededBy: form.neededBy && !isIsoDate(form.neededBy) ? "Enter a valid date as YYYY-MM-DD" : undefined,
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

  return (
    <Screen>
      <Title>New request</Title>
      {!canWrite ? (
        <Alert>Your role can view purchase requests but not create them.</Alert>
      ) : (
        <Card>
          <View style={{ padding: space.lg, gap: space.lg }}>
            {formError ? <Alert>{formError}</Alert> : null}
            <TextField label="What do you need?" value={form.title} onChangeText={(v) => set("title", v)} error={errors.title} placeholder="20 laptops for the new team" />
            <SelectField label="Category" value={form.category} options={CATEGORY_OPTIONS} onChange={(v) => set("category", v)} />
            <TextField label="Estimated cost (₹)" value={form.estimatedCost} onChangeText={(v) => set("estimatedCost", v)} error={errors.estimatedCost} keyboardType="numeric" />
            <TextField label="Needed by (optional)" value={form.neededBy} onChangeText={(v) => set("neededBy", v)} error={errors.neededBy} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
            <TextField label="Details" value={form.description} onChangeText={(v) => set("description", v)} error={errors.description} multiline />
            <Button title="Create request" onPress={submit} loading={busy} />
          </View>
        </Card>
      )}
    </Screen>
  );
}
