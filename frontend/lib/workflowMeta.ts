import type { NegotiationStatus, RequestStatus } from "@/types";

type Tone = "green" | "amber" | "red" | "slate" | "blue" | "teal";

export const NEGOTIATION_LABEL: Record<NegotiationStatus, string> = {
  draft: "Draft",
  in_progress: "In progress",
  agreed: "Awaiting approval",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};
export const NEGOTIATION_TONE: Record<NegotiationStatus, Tone> = {
  draft: "slate",
  in_progress: "blue",
  agreed: "amber",
  approved: "green",
  rejected: "red",
  cancelled: "slate",
};

export const REQUEST_LABEL: Record<RequestStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting approval",
  approved: "Approved",
  rejected: "Rejected",
  ordered: "Ordered",
  closed: "Received",
  cancelled: "Cancelled",
};
export const REQUEST_TONE: Record<RequestStatus, Tone> = {
  draft: "slate",
  submitted: "amber",
  approved: "green",
  rejected: "red",
  ordered: "blue",
  closed: "teal",
  cancelled: "slate",
};

// "1,50,000" or "150000" typed into a money field -> a number, or null when it is not one.
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[,\s₹]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function moneyProblem(text: string, { required = false }: { required?: boolean } = {}): string | undefined {
  const n = parseMoney(text);
  if (text.trim() === "") return required ? "This is required" : undefined;
  if (n === null) return "Enter a number";
  if (n < 0) return "Must be 0 or more";
  return undefined;
}
