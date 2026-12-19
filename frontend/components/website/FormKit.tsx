"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { mediaSrc } from "@/lib/cms";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

/* A small form builder, so every content type is described once as a list of fields. */

export type FieldSpec =
  | { kind: "text" | "url" | "date" | "number"; name: string; label: string; hint?: string; required?: boolean }
  | { kind: "textarea"; name: string; label: string; hint?: string; rows?: number; required?: boolean }
  | { kind: "checkbox"; name: string; label: string; hint?: string }
  | { kind: "select"; name: string; label: string; options: [string, string][]; hint?: string }
  | { kind: "strings"; name: string; label: string; hint?: string; addLabel?: string }
  | { kind: "image"; name: string; label: string; hint?: string }
  | { kind: "group"; name: string; label: string; fields: FieldSpec[] }
  | { kind: "objects"; name: string; label: string; itemLabel: string; fields: FieldSpec[]; hint?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Values = Record<string, any>;
type Errors = Record<string, string | undefined>;

/** The value a new, empty item of this field list starts with. */
export function emptyValues(fields: FieldSpec[]): Values {
  const v: Values = {};
  for (const f of fields) {
    if (f.kind === "checkbox") v[f.name] = false;
    else if (f.kind === "strings" || f.kind === "objects") v[f.name] = [];
    else if (f.kind === "group") v[f.name] = emptyValues(f.fields);
    else if (f.kind === "number") v[f.name] = 0;
    else v[f.name] = "";
  }
  return v;
}

function toDateInput(v: unknown): string {
  if (!v) return "";
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** Uploads a picture to the media library, or takes a pasted link. */
export function ImageField({ label, value, hint, error, onChange }: { label: string; value: string; hint?: string; error?: string; onChange: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api.upload<{ image: { url: string } }>("/cms/admin/media", form);
      onChange(res.image.url);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <TextField label={label} value={value} error={error || err} hint={hint ?? "Paste a link, or upload a picture (PNG, JPG, GIF or WebP, up to 2 MB)."} onChange={(e) => onChange(e.target.value)} />
      <div className="mt-2 flex items-center gap-3">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" aria-label={`Upload a picture for ${label}`} onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="secondary" loading={busy} onClick={() => input.current?.click()}>
          Upload picture
        </Button>
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaSrc(value)} alt="" className="h-10 w-16 rounded border border-slate-200 object-cover" />
        )}
        {value && (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}

export function FieldsEditor({ fields, values, onChange, errors, path = "" }: { fields: FieldSpec[]; values: Values; onChange: (v: Values) => void; errors: Errors; path?: string }) {
  const set = (name: string, v: unknown) => onChange({ ...values, [name]: v });
  return (
    <div className="space-y-4">
      {fields.map((f) => {
        const key = path ? `${path}.${f.name}` : f.name;
        const err = errors[key];
        const val = values[f.name];
        switch (f.kind) {
          case "text":
          case "url":
            return <TextField key={key} label={f.label} required={f.required} hint={f.hint} error={err} value={val ?? ""} onChange={(e) => set(f.name, e.target.value)} />;
          case "number":
            return <TextField key={key} label={f.label} type="number" min={0} hint={f.hint} error={err} value={val ?? 0} onChange={(e) => set(f.name, e.target.value === "" ? 0 : Number(e.target.value))} />;
          case "date":
            return <TextField key={key} label={f.label} type="date" hint={f.hint} error={err} value={toDateInput(val)} onChange={(e) => set(f.name, e.target.value)} />;
          case "textarea":
            return <TextAreaField key={key} label={f.label} required={f.required} hint={f.hint} rows={f.rows ?? 4} error={err} value={val ?? ""} onChange={(e) => set(f.name, e.target.value)} />;
          case "checkbox":
            return (
              <label key={key} className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300" checked={Boolean(val)} onChange={(e) => set(f.name, e.target.checked)} />
                <span>
                  {f.label}
                  {f.hint && <span className="block text-xs text-slate-500">{f.hint}</span>}
                </span>
              </label>
            );
          case "select":
            return (
              <SelectField key={key} label={f.label} hint={f.hint} error={err} value={val ?? ""} onChange={(e) => set(f.name, e.target.value)}>
                {f.options.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </SelectField>
            );
          case "image":
            return <ImageField key={key} label={f.label} hint={f.hint} error={err} value={val ?? ""} onChange={(v) => set(f.name, v)} />;
          case "strings": {
            const list: string[] = Array.isArray(val) ? val : [];
            return (
              <fieldset key={key} className="rounded-lg border border-slate-200 p-3">
                <legend className="px-1 text-sm font-medium text-slate-700">{f.label}</legend>
                {f.hint && <p className="mb-2 text-xs text-slate-500">{f.hint}</p>}
                <div className="space-y-2">
                  {list.map((s, i) => (
                    <div key={i} className="flex gap-2">
                      <input aria-label={`${f.label} ${i + 1}`} value={s} onChange={(e) => set(f.name, list.map((x, j) => (j === i ? e.target.value : x)))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
                      <Button type="button" size="sm" variant="ghost" onClick={() => set(f.name, list.filter((_, j) => j !== i))}>
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
                {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
                <Button type="button" size="sm" variant="secondary" className="mt-2" onClick={() => set(f.name, [...list, ""])}>
                  {f.addLabel ?? "Add another"}
                </Button>
              </fieldset>
            );
          }
          case "group":
            return (
              <fieldset key={key} className="rounded-lg border border-slate-200 p-3">
                <legend className="px-1 text-sm font-medium text-slate-700">{f.label}</legend>
                <FieldsEditor fields={f.fields} values={val ?? {}} onChange={(v) => set(f.name, v)} errors={errors} path={key} />
              </fieldset>
            );
          case "objects": {
            const list: Values[] = Array.isArray(val) ? val : [];
            return (
              <fieldset key={key} className="rounded-lg border border-slate-200 p-3">
                <legend className="px-1 text-sm font-medium text-slate-700">{f.label}</legend>
                {f.hint && <p className="mb-2 text-xs text-slate-500">{f.hint}</p>}
                <div className="space-y-4">
                  {list.map((item, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-700">
                          {f.itemLabel} {i + 1}
                        </p>
                        <Button type="button" size="sm" variant="ghost" onClick={() => set(f.name, list.filter((_, j) => j !== i))}>
                          Remove
                        </Button>
                      </div>
                      <FieldsEditor fields={f.fields} values={item} errors={errors} path={`${key}.${i}`} onChange={(v) => set(f.name, list.map((x, j) => (j === i ? v : x)))} />
                    </div>
                  ))}
                </div>
                {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
                <Button type="button" size="sm" variant="secondary" className="mt-3" onClick={() => set(f.name, [...list, emptyValues(f.fields)])}>
                  Add {f.itemLabel.toLowerCase()}
                </Button>
              </fieldset>
            );
          }
        }
      })}
    </div>
  );
}
