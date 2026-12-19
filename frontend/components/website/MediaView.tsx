"use client";

import { useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { mediaSrc } from "@/lib/cms";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import { WebsiteShell } from "./Shell";

interface Img { _id: string; url: string; fileName: string; size: number }

export function MediaView() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ images: Img[] }>(user?.canEditSite ? "/cms/admin/media" : null);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.append("file", file);
      await api.upload("/cms/admin/media", form);
      toast.success("Picture uploaded");
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  async function remove(i: Img) {
    try {
      await api.delete(`/cms/admin/media/${i._id}`);
      toast.success("Deleted");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }
  async function copy(i: Img) {
    try {
      await navigator.clipboard.writeText(i.url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it by hand.");
    }
  }

  return (
    <WebsiteShell
      title="Pictures"
      description="Every picture you have uploaded. Pictures used on the site stop showing if you delete them here."
      actions={
        <>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" aria-label="Upload a picture" onChange={(e) => upload(e.target.files?.[0])} />
          <Button loading={busy} onClick={() => input.current?.click()}>Upload picture</Button>
        </>
      }
    >
      {(error || err) && <Alert>{error || err}</Alert>}
      <Card>
        {loading && !data ? (
          <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
        ) : data && data.images.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-600">No pictures yet. PNG, JPG, GIF or WebP, up to 2 MB each.</p>
        ) : (
          <ul className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {data?.images.map((i) => (
              <li key={i._id} className="rounded-lg border border-slate-200 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaSrc(i.url)} alt={i.fileName} className="h-32 w-full rounded object-cover" />
                <p className="mt-2 truncate text-xs text-slate-600" title={i.fileName}>{i.fileName}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => copy(i)}>Copy link</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(i)}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </WebsiteShell>
  );
}
