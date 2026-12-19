"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, errorMessage } from "@/lib/api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import { FieldsEditor } from "./FormKit";
import type { Values } from "./FormKit";
import { PAGE_CONFIG } from "./config";
import { WebsiteShell } from "./Shell";

export function PageEditor({ pageKey }: { pageKey: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const cfg = PAGE_CONFIG[pageKey];
  const { data, error, loading } = useApi<{ data: Values; updatedAt: string | null; isDefault: boolean }>(cfg && user?.canEditSite ? `/cms/admin/pages/${pageKey}` : null);
  const [edits, setEdits] = useState<{ key: string; values: Values } | null>(null);
  // Edits belong to one page; switching pages shows that page's saved content again.
  const values = edits && edits.key === pageKey ? edits.values : (loading ? null : (data?.data ?? null));
  const setValues = (v: Values) => setEdits({ key: pageKey, values: v });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!values) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      await api.put(`/cms/admin/pages/${pageKey}`, values);
      toast.success(`${cfg.label} saved`);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebsiteShell title={cfg?.label ?? "Page"} description={cfg ? `Shown on ${cfg.where}` : undefined}>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {Object.entries(PAGE_CONFIG).map(([k, p]) => (
          <Link key={k} href={`/website/pages/${k}`} aria-current={k === pageKey ? "page" : undefined} className={`rounded-full px-3 py-1 ${k === pageKey ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
            {p.label}
          </Link>
        ))}
      </div>
      {!cfg ? (
        <Alert>That page does not exist.</Alert>
      ) : (
        <Card>
          {error && <div className="p-5"><Alert>{error}</Alert></div>}
          {loading && !values ? (
            <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
          ) : (
            values && (
              <form onSubmit={save} noValidate className="space-y-5 p-5">
                {data?.isDefault && <Alert kind="info">This page is showing the built-in starter wording. Save to make it yours.</Alert>}
                {formError && <Alert>{formError}</Alert>}
                <FieldsEditor fields={cfg.fields} values={values} onChange={setValues} errors={errors} />
                <Button type="submit" loading={busy}>Save changes</Button>
              </form>
            )
          )}
        </Card>
      )}
    </WebsiteShell>
  );
}
