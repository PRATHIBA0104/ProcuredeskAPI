import { useState } from "react";
import { Text, View } from "react-native";
import { ApiError, errorMessage } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/vendorMeta";
import { EMAIL_RE } from "@/lib/validation";
import { colors, space } from "@/lib/theme";
import type { Vendor, VendorCategory, VendorContact } from "@/types";
import { Alert, Button, Card, CardHeader, SelectField, SwitchRow, TextField } from "./ui";

type Errors = Record<string, string | undefined>;
const WEBSITE_RE = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]+$/i;
const blankContact = (): VendorContact => ({ name: "", email: "", phone: "", role: "", isPrimary: false });
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

export function VendorForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Vendor;
  submitLabel: string;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const inactive = initial?.status === "inactive";
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<VendorCategory>(initial?.category ?? "software");
  const [status, setStatus] = useState<"active" | "prospect">(initial && initial.status !== "inactive" ? initial.status : "active");
  const [website, setWebsite] = useState(initial?.website ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [contacts, setContacts] = useState<VendorContact[]>(initial?.contacts.map((c) => ({ ...c })) ?? []);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const setContact = (i: number, patch: Partial<VendorContact>) => setContacts((l) => l.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const makePrimary = (i: number) => setContacts((l) => l.map((c, idx) => ({ ...c, isPrimary: idx === i })));

  function validate(): Errors {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = "Vendor name must be at least 2 characters";
    if (website.trim() && !WEBSITE_RE.test(website.trim())) e.website = "Website must start with http:// or https://";
    contacts.forEach((c, i) => {
      if (!c.name.trim()) e[`contacts.${i}.name`] = "Contact name is required";
      if (c.email?.trim() && !EMAIL_RE.test(c.email.trim())) e[`contacts.${i}.email`] = "Contact email is not valid";
    });
    return e;
  }

  async function submit() {
    const found = validate();
    setErrors(found);
    setFormError("");
    if (Object.values(found).some(Boolean)) return;
    const payload: Record<string, unknown> = {
      name: name.trim(),
      category,
      website: website.trim(),
      notes: notes.trim(),
      contacts: contacts.map((c) => ({
        name: c.name.trim(),
        email: c.email?.trim() ?? "",
        phone: c.phone?.trim() ?? "",
        role: c.role?.trim() ?? "",
        isPrimary: Boolean(c.isPrimary),
      })),
    };
    if (!inactive) payload.status = status; // an inactive vendor changes status only via Reactivate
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
      <Card>
        <CardHeader title="Vendor details" />
        <View style={{ padding: space.lg, gap: space.lg }}>
          <TextField label="Vendor name" value={name} onChangeText={setName} error={errors.name} maxLength={120} />
          <SelectField label="Category" value={category} options={CATEGORY_OPTIONS} onChange={setCategory} error={errors.category} />
          {inactive ? (
            <TextField label="Status" value="Inactive" onChangeText={() => {}} editable={false} hint="Use Reactivate on the vendor page to change this." />
          ) : (
            <SelectField
              label="Status"
              value={status}
              options={[
                { value: "active", label: "Active" },
                { value: "prospect", label: "Prospect" },
              ]}
              onChange={setStatus}
              error={errors.status}
            />
          )}
          <TextField label="Website" placeholder="https://example.com" value={website} onChangeText={setWebsite} error={errors.website} autoCapitalize="none" keyboardType="url" autoCorrect={false} />
          <TextField label="Notes" value={notes} onChangeText={setNotes} error={errors.notes} multiline maxLength={2000} />
        </View>
      </Card>

      <Card>
        <CardHeader title="Contacts" description="People at the vendor you deal with. Up to 10." />
        <View style={{ padding: space.lg, gap: space.lg }}>
          {contacts.length === 0 && <Text style={{ color: colors.muted }}>No contacts added.</Text>}
          {contacts.map((c, i) => (
            <View key={i} style={{ gap: space.md, padding: space.md, borderWidth: 1, borderColor: colors.border, borderRadius: 12 }}>
              <TextField label="Name" value={c.name} onChangeText={(v) => setContact(i, { name: v })} error={errors[`contacts.${i}.name`]} />
              <TextField
                label="Email"
                value={c.email ?? ""}
                onChangeText={(v) => setContact(i, { email: v })}
                error={errors[`contacts.${i}.email`]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextField label="Phone" value={c.phone ?? ""} onChangeText={(v) => setContact(i, { phone: v })} error={errors[`contacts.${i}.phone`]} keyboardType="phone-pad" />
              <TextField label="Role" value={c.role ?? ""} onChangeText={(v) => setContact(i, { role: v })} error={errors[`contacts.${i}.role`]} />
              <SwitchRow label="Primary contact" value={Boolean(c.isPrimary)} onChange={(on) => (on ? makePrimary(i) : setContact(i, { isPrimary: false }))} />
              <Button title="Remove contact" variant="ghost" small onPress={() => setContacts((l) => l.filter((_, idx) => idx !== i))} />
            </View>
          ))}
          {contacts.length < 10 && (
            <Button
              title="Add contact"
              variant="secondary"
              icon="person-add-outline"
              onPress={() => setContacts((l) => [...l, { ...blankContact(), isPrimary: l.length === 0 }])}
            />
          )}
        </View>
      </Card>
      <Button title={submitLabel} onPress={submit} loading={busy} />
    </View>
  );
}
