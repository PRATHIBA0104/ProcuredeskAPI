import { useEffect, useState } from "react";
import { View } from "react-native";
import { ApiError, api, errorMessage } from "@/lib/api";
import { PAYMENT_LABEL, PAYMENT_TERMS, PRICING_LABEL, PRICING_MODELS } from "@/lib/contractMeta";
import { isIsoDate, toDateInput } from "@/lib/format";
import { space } from "@/lib/theme";
import type { Contract, PaymentTerms, PricingModel, Vendor } from "@/types";
import { Alert, Button, Card, CardHeader, SelectField, SwitchRow, TextField } from "./ui";

type Errors = Record<string, string | undefined>;
const PRICING_OPTIONS = PRICING_MODELS.map((v) => ({ value: v, label: PRICING_LABEL[v] }));
const PAYMENT_OPTIONS = PAYMENT_TERMS.map((v) => ({ value: v, label: PAYMENT_LABEL[v] }));
const DATE_HINT = "Format: YYYY-MM-DD, for example 2026-04-01";

export function ContractForm({
  initial,
  presetVendorId,
  submitLabel,
  onSubmit,
}: {
  initial?: Contract;
  presetVendorId?: string;
  submitLabel: string;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const editing = Boolean(initial);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorsError, setVendorsError] = useState("");

  const [vendorId, setVendorId] = useState(initial?.vendorId ?? presetVendorId ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [contractNumber, setContractNumber] = useState(initial?.contractNumber ?? "");
  const [status, setStatus] = useState<"draft" | "active">("draft");
  const [startDate, setStartDate] = useState(toDateInput(initial?.startDate));
  const [endDate, setEndDate] = useState(toDateInput(initial?.endDate));
  const [renewalDate, setRenewalDate] = useState(toDateInput(initial?.renewalDate));
  const [noticePeriodDays, setNotice] = useState(String(initial?.noticePeriodDays ?? 30));
  const [autoRenew, setAutoRenew] = useState(initial?.autoRenew ?? false);
  const [totalValue, setTotalValue] = useState(initial ? String(initial.totalValue) : "");
  // Left empty on purpose (same as the web app): empty means "keep as is" or "calculate" on a new contract.
  const [annualValue, setAnnualValue] = useState("");
  const [pricingModel, setPricing] = useState<PricingModel>(initial?.pricingModel ?? "fixed");
  const [paymentTerms, setPayment] = useState<PaymentTerms>(initial?.paymentTerms ?? "net_30");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) return; // the vendor of an existing contract cannot be changed
    api
      .get<{ data: Vendor[] }>("/vendors", { status: "active", sort: "name", limit: 100 })
      .then((r) => setVendors(r.data))
      .catch((err) => setVendorsError(errorMessage(err)));
  }, [editing]);

  function validate(): Errors {
    const e: Errors = {};
    if (!editing && !vendorId) e.vendorId = "Choose a vendor";
    if (title.trim().length < 2) e.title = "Title must be at least 2 characters";
    if (!isIsoDate(startDate)) e.startDate = "Enter a start date as YYYY-MM-DD";
    if (!isIsoDate(endDate)) e.endDate = "Enter an end date as YYYY-MM-DD";
    if (isIsoDate(startDate) && isIsoDate(endDate) && endDate <= startDate) e.endDate = "End date must be after the start date";
    if (renewalDate) {
      if (!isIsoDate(renewalDate)) e.renewalDate = "Enter a valid date as YYYY-MM-DD";
      else if (isIsoDate(startDate) && isIsoDate(endDate) && (renewalDate < startDate || renewalDate > endDate)) e.renewalDate = "Renewal date must fall between the start and end dates";
    }
    const notice = Number(noticePeriodDays);
    if (noticePeriodDays === "" || !Number.isInteger(notice) || notice < 0 || notice > 730) e.noticePeriodDays = "Enter whole days between 0 and 730";
    if (totalValue === "" || Number.isNaN(Number(totalValue)) || Number(totalValue) < 0) e.totalValue = "Enter the total value (0 or more)";
    if (annualValue !== "" && (Number.isNaN(Number(annualValue)) || Number(annualValue) < 0)) e.annualValue = "Annual value must be 0 or more";
    return e;
  }

  async function submit() {
    const found = validate();
    setErrors(found);
    setFormError("");
    if (Object.values(found).some(Boolean)) return;
    const payload: Record<string, unknown> = {
      title: title.trim(),
      contractNumber: contractNumber.trim(),
      startDate,
      endDate,
      noticePeriodDays: Number(noticePeriodDays),
      autoRenew,
      totalValue: Number(totalValue),
      pricingModel,
      paymentTerms,
      notes: notes.trim(),
    };
    if (renewalDate) payload.renewalDate = renewalDate;
    if (annualValue !== "") payload.annualValue = Number(annualValue);
    if (!editing) {
      payload.vendorId = vendorId;
      payload.status = status;
    }
    setBusy(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors);
        setFormError(err.message === "Validation failed" ? "Please fix the highlighted fields." : err.message);
      } else {
        setFormError(errorMessage(err));
      }
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.lg }}>
      {formError ? <Alert>{formError}</Alert> : null}
      {vendorsError ? <Alert>{vendorsError}</Alert> : null}
      <Card>
        <CardHeader title="Agreement" />
        <View style={{ padding: space.lg, gap: space.lg }}>
          {!editing && (
            <SelectField
              label="Vendor"
              value={vendorId}
              options={vendors.map((v) => ({ value: v._id, label: v.name }))}
              onChange={setVendorId}
              error={errors.vendorId}
              placeholder="Choose a vendor"
              hint={vendors.length === 0 && !vendorsError ? "No active vendors yet. Add a vendor first." : undefined}
            />
          )}
          <TextField label="Title" value={title} onChangeText={setTitle} error={errors.title} maxLength={160} />
          <TextField label="Contract number" value={contractNumber} onChangeText={setContractNumber} error={errors.contractNumber} autoCapitalize="characters" />
          {!editing && (
            <SelectField
              label="Initial status"
              value={status}
              options={[
                { value: "draft", label: "Draft" },
                { value: "active", label: "Active" },
              ]}
              onChange={setStatus}
              error={errors.status}
              hint="A draft can be activated later."
            />
          )}
        </View>
      </Card>

      <Card>
        <CardHeader title="Dates and notice" />
        <View style={{ padding: space.lg, gap: space.lg }}>
          <TextField label="Start date" value={startDate} onChangeText={setStartDate} error={errors.startDate} placeholder="YYYY-MM-DD" hint={DATE_HINT} keyboardType="numbers-and-punctuation" maxLength={10} />
          <TextField label="End date" value={endDate} onChangeText={setEndDate} error={errors.endDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
          <TextField label="Renewal date (optional)" value={renewalDate} onChangeText={setRenewalDate} error={errors.renewalDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} hint="Defaults to the end date." />
          <TextField label="Notice period (days)" value={noticePeriodDays} onChangeText={setNotice} error={errors.noticePeriodDays} keyboardType="number-pad" maxLength={3} />
          <SwitchRow label="Renews automatically" value={autoRenew} onChange={setAutoRenew} />
        </View>
      </Card>

      <Card>
        <CardHeader title="Commercials" />
        <View style={{ padding: space.lg, gap: space.lg }}>
          <TextField label="Total value (₹)" value={totalValue} onChangeText={setTotalValue} error={errors.totalValue} keyboardType="decimal-pad" />
          <TextField
            label="Annual value (₹, optional)"
            value={annualValue}
            onChangeText={setAnnualValue}
            error={errors.annualValue}
            keyboardType="decimal-pad"
            hint={editing ? "Leave empty to keep the current annual value." : "Leave empty to calculate it from the total value and term."}
          />
          <SelectField label="Pricing model" value={pricingModel} options={PRICING_OPTIONS} onChange={setPricing} error={errors.pricingModel} />
          <SelectField label="Payment terms" value={paymentTerms} options={PAYMENT_OPTIONS} onChange={setPayment} error={errors.paymentTerms} />
          <TextField label="Notes" value={notes} onChangeText={setNotes} error={errors.notes} multiline maxLength={2000} />
        </View>
      </Card>
      <Button title={submitLabel} onPress={submit} loading={busy} />
    </View>
  );
}
