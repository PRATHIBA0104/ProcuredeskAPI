"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, errorMessage } from "@/lib/api";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import type { Pagination as PageInfo } from "@/types";
import { emptyValues, FieldsEditor } from "./FormKit";
import type { Values } from "./FormKit";
import { COLLECTION_CONFIG } from "./config";
import { WebsiteShell } from "./Shell";

type Item = Values & { _id: string };

export function CollectionManager({ collection }: { collection: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const cfg = COLLECTION_CONFIG[collection];
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useApi<{ data: Item[]; pagination: PageInfo }>(cfg && user?.canEditSite ? `/cms/admin/${collection}` : null, { page, search: search || undefined });
  const [editing, setEditing] = useState<{ id: string | null; values: Values } | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<Item | null>(null);
  const [delErr, setDelErr] = useState("");

  if (!cfg) return <WebsiteShell title="Website"><Alert>That list does not exist.</Alert></WebsiteShell>;

  function startNew() {
    const v = emptyValues(cfg.fields);
    if ("published" in v) v.published = collection !== "posts";
    if ("rating" in v) v.rating = "5";
    if ("category" in v && collection === "posts") v.category = "insight";
    if ("kind" in v) v.kind = "client";
    if ("type" in v) v.type = "full_time";
    if ("publishedAt" in v) v.publishedAt = new Date().toISOString().slice(0, 10);
    setErrors({});
    setFormError("");
    setEditing({ id: null, values: v });
  }

  function startEdit(item: Item) {
    const v: Values = {};
    for (const f of cfg.fields) v[f.name] = f.kind === "select" ? String(item[f.name] ?? "") : item[f.name] ?? emptyValues([f])[f.name];
    setErrors({});
    setFormError("");
    setEditing({ id: item._id, values: v });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    const body: Values = { ...editing.values };
    if ("rating" in body) body.rating = Number(body.rating);
    if ("order" in body) body.order = Number(body.order) || 0;
    if ("closingDate" in body && !body.closingDate) body.closingDate = null;
    try {
      if (editing.id) await api.patch(`/cms/admin/${collection}/${editing.id}`, body);
      else await api.post(`/cms/admin/${collection}`, body);
      toast.success(editing.id ? "Saved" : `Added ${cfg.singular}`);
      setEditing(null);
      reload();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: Item) {
    try {
      await api.patch(`/cms/admin/${collection}/${item._id}`, { published: !item.published });
      toast.success(item.published ? "Hidden from the website" : "Now showing on the website");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function remove() {
    if (!del) return;
    setBusy(true);
    setDelErr("");
    try {
      await api.delete(`/cms/admin/${collection}/${del._id}`);
      toast.success("Deleted");
      setDel(null);
      reload();
    } catch (err) {
      setDelErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebsiteShell title={cfg.label} description={`Shown on ${cfg.where}`} actions={!editing && <Button onClick={startNew}>Add {cfg.singular}</Button>}>
      {editing ? (
        <Card>
          <form onSubmit={save} noValidate className="space-y-5 p-5">
            <h2 className="text-base font-semibold">{editing.id ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}</h2>
            {formError && <Alert>{formError}</Alert>}
            <FieldsEditor fields={cfg.fields} values={editing.values} onChange={(v) => setEditing({ ...editing, values: v })} errors={errors} />
            <div className="flex gap-2">
              <Button type="submit" loading={busy}>Save</Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card>
          <div className="border-b border-slate-100 p-4">
            <input
              type="search"
              aria-label={`Search ${cfg.label}`}
              placeholder="Search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full max-w-xs rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
          {error && <div className="p-5"><Alert>{error}</Alert></div>}
          {loading && !data ? (
            <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
          ) : data && data.data.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-slate-600">
              <p>No {cfg.label.toLowerCase()} yet.</p>
              <Button className="mt-3" onClick={startNew}>Add the first {cfg.singular}</Button>
              {["services", "faqs"].includes(collection) && !search && (
                <p className="mt-3 text-xs text-slate-500">Or <Link href="/website" className="underline">load starter content</Link> from the overview.</p>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data?.data.map((item) => (
                <li key={item._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{String(item[cfg.titleKey] ?? "")}</p>
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      {cfg.subKey && <span>{String(item[cfg.subKey] ?? "").replace("_", " ")}</span>}
                      <Badge tone={item.published ? "green" : "slate"}>{item.published ? (collection === "posts" ? "Published" : "Showing") : collection === "posts" ? "Draft" : "Hidden"}</Badge>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => startEdit(item)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => toggle(item)}>{item.published ? "Hide" : collection === "posts" ? "Publish" : "Show"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setDelErr(""); setDel(item); }}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data && data.pagination.pages > 1 && <Pagination info={data.pagination} onPage={setPage} noun={cfg.label.toLowerCase()} />}
        </Card>
      )}
      <ConfirmDialog open={del !== null} title={`Delete this ${cfg.singular}?`} confirmLabel="Delete" danger busy={busy} error={delErr} onConfirm={remove} onCancel={() => setDel(null)}>
        <p className="text-sm text-slate-600">&ldquo;{del ? String(del[cfg.titleKey]) : ""}&rdquo; will be removed from the website. This cannot be undone.</p>
      </ConfirmDialog>
    </WebsiteShell>
  );
}
