"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

/** A small "Feedback" button on every page. Answers go to the Website > Feedback inbox. */
export function FeedbackWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState("");
  const [comment, setComment] = useState("");
  const [email, setEmail] = useState("");
  const [honey, setHoney] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next = { rating: rating ? undefined : "Choose a rating", email: email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) ? "Enter a valid email address" : undefined };
    setErrors(next);
    setFormError("");
    if (next.rating || next.email) return;
    setBusy(true);
    try {
      await api.post("/cms/public/feedback", { rating: Number(rating), comment: comment.trim(), email: email.trim(), page: pathname, website: honey });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    if (done) {
      setDone(false);
      setRating("");
      setComment("");
      setEmail("");
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden">
      {open ? (
        <div role="dialog" aria-label="Send feedback" className="w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tell us what you think</h2>
            <button type="button" onClick={close} aria-label="Close feedback" className="rounded p-1 text-slate-500 hover:bg-slate-100">
              ✕
            </button>
          </div>
          {done ? (
            <div className="space-y-3">
              <Alert kind="success">Thank you. Your feedback has been sent.</Alert>
              <Button variant="secondary" onClick={close}>Close</Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-3">
              {formError && <Alert>{formError}</Alert>}
              <SelectField label="How was your experience?" value={rating} error={errors.rating} onChange={(e) => setRating(e.target.value)}>
                <option value="">Choose a rating</option>
                <option value="5">5 - Excellent</option>
                <option value="4">4 - Good</option>
                <option value="3">3 - Okay</option>
                <option value="2">2 - Poor</option>
                <option value="1">1 - Very poor</option>
              </SelectField>
              <TextAreaField label="Comments (optional)" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
              <TextField label="Email (optional)" type="email" hint="Only if you want a reply." value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Leave this empty<input tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} /></label>
              </div>
              <Button type="submit" loading={busy}>Send feedback</Button>
            </form>
          )}
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          Feedback
        </button>
      )}
    </div>
  );
}
