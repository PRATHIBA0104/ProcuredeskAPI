// Shapes of what the API returns. Kept in one place so a backend change is a one-file fix here.

export type Role = "admin" | "manager" | "analyst" | "viewer";

export interface User {
  _id: string;
  organizationId: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string;
  /** True only for admins/managers listed in the server's SITE_EDITOR_EMAILS: they may edit the public website. */
  canEditSite?: boolean;
}

export interface Organization {
  _id: string;
  name: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export type ContractStatus = "draft" | "active" | "expiring" | "expired" | "terminated";

export interface Contract {
  _id: string;
  vendorId: string;
  vendor: { _id: string; name: string; category: string; status: string } | null;
  title: string;
  contractNumber?: string;
  status: "draft" | "active" | "terminated" | "expired";
  effectiveStatus: ContractStatus;
  startDate: string;
  endDate: string;
  renewalDate?: string;
  nextRenewalDate: string;
  noticePeriodDays: number;
  noticeDeadline: string;
  daysToExpiry: number;
  daysToNoticeDeadline: number;
  totalValue: number;
  annualValue?: number;
  documentCount?: number;
  pricingModel?: PricingModel;
  paymentTerms?: PaymentTerms;
  notes?: string;
  documents?: ContractDocument[];
  terminatedAt?: string;
  autoRenew: boolean;
}

export type PricingModel = "fixed" | "subscription" | "per_seat" | "usage_based" | "milestone";
export type PaymentTerms = "advance" | "net_15" | "net_30" | "net_45" | "net_60" | "net_90" | "milestone_based";

export interface ContractDocument {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export type VendorCategory =
  | "software"
  | "cloud_infrastructure"
  | "security"
  | "hardware"
  | "professional_services"
  | "telecom"
  | "marketing"
  | "other";
export type VendorStatus = "active" | "inactive" | "prospect";

export interface VendorContact {
  _id?: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  isPrimary?: boolean;
}

export interface Vendor {
  _id: string;
  name: string;
  category: VendorCategory;
  status: VendorStatus;
  website?: string;
  contacts: VendorContact[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  // Only on list responses:
  activeContracts?: number;
  activeAnnualValue?: number;
}

/** A contract as listed on a vendor's detail page (stored status, not the computed one). */
export interface VendorContractRow {
  _id: string;
  title: string;
  contractNumber?: string;
  status: "draft" | "active" | "terminated" | "expired";
  startDate: string;
  endDate: string;
  annualValue?: number;
  totalValue: number;
}

export interface DashboardRenewal {
  _id: string;
  title: string;
  vendorName: string;
  endDate: string;
  daysToExpiry: number;
  noticeDeadline: string;
  daysToNoticeDeadline: number;
  annualValue: number;
  autoRenew: boolean;
}

export interface DashboardSummary {
  asOf: string;
  expiringWindowDays: number;
  kpis: {
    activeVendors: number;
    totalVendors: number;
    activeContracts: number;
    expiringContracts: number;
    annualCommitment: number;
    noticeAlerts: number;
  };
  statusCounts: Record<ContractStatus, number>;
  spendByCategory: { category: VendorCategory; annualValue: number; contracts: number }[];
  upcomingRenewals: DashboardRenewal[];
  recentActivity: { _id: string; action: string; entityType: string; summary: string; userName: string; createdAt: string }[];
  savings: { potential: number; proposed: number; realised: number };
  negotiationsInProgress: {
    count: number;
    awaitingApproval: number;
    items: { _id: string; title: string; status: NegotiationStatus; vendorName: string; baselineValue: number }[];
  };
}

// ---- Negotiations ----
export type NegotiationStatus = "draft" | "in_progress" | "agreed" | "approved" | "rejected" | "cancelled";

export interface Savings {
  potential: number;
  proposed: number;
  realised: number;
  percent: number;
}

export interface Offer {
  _id: string;
  party: "us" | "vendor";
  amount: number;
  note?: string;
  createdByName?: string;
  createdAt: string;
}

export interface Negotiation {
  _id: string;
  vendorId: string;
  contractId?: string;
  vendor: { _id: string; name: string; category?: string } | null;
  contract?: { _id: string; title: string; endDate: string; annualValue?: number } | null;
  title: string;
  status: NegotiationStatus;
  baselineValue: number;
  targetValue?: number;
  benchmarkValue?: number;
  finalValue?: number;
  offers: Offer[];
  offerCount?: number;
  notes?: string;
  decision?: { outcome: "approved" | "rejected"; byName?: string; at?: string; note?: string };
  savings: Savings;
  createdAt: string;
  updatedAt: string;
}

// ---- Procurement ----
export type RequestStatus = "draft" | "submitted" | "approved" | "rejected" | "ordered" | "closed" | "cancelled";

export interface Quote {
  _id: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  deliveryDays?: number;
  validUntil?: string;
  notes?: string;
}

export interface QuoteRow extends Quote {
  rank: number;
  isLowest: boolean;
  isFastest: boolean;
  vsLowest: number;
  vsEstimate: number;
  withinBudget: boolean;
  expired: boolean;
}

export interface PurchaseOrder {
  _id: string;
  poNumber: string;
  requestId: string;
  vendorId: string;
  vendorName?: string;
  title: string;
  amount: number;
  status: "ordered" | "received";
  orderedAt: string;
  receivedAt?: string;
  invoiceNumber?: string;
  invoiceAmount?: number;
}

export interface ProcurementRequest {
  _id: string;
  title: string;
  description?: string;
  category: VendorCategory;
  estimatedCost: number;
  neededBy?: string;
  status: RequestStatus;
  quotes: Quote[];
  quoteCount?: number;
  lowestQuote?: number | null;
  selectedQuoteId?: string;
  requestedByName?: string;
  decision?: { outcome: "approved" | "rejected"; byName?: string; at?: string; note?: string };
  comparison: { rows: QuoteRow[]; lowest: number | null; fastest: number | null; spread: number };
  purchaseOrder: PurchaseOrder | null;
  createdAt: string;
  updatedAt: string;
}

// ---- Spend, optimization, reports, notifications ----
export interface SpendSummary {
  year: number;
  months: { month: number; label: string; contracts: number; purchases: number; total: number }[];
  totals: { contracts: number; purchases: number; total: number };
  previousYear: { year: number; total: number; months: number[] };
  comparison: { change: number; changePercent: number | null };
  byVendor: { vendorId: string; name: string; total: number; share: number }[];
  byContract: { contractId: string; title: string; vendorName: string; total: number; share: number }[];
  byCategory: { category: VendorCategory; total: number; share: number }[];
}

export interface Opportunity {
  id: string;
  rule: string;
  title: string;
  detail: string;
  recommendation: string;
  estimatedSaving: number | null;
  link: string;
}

export interface Optimization {
  opportunities: Opportunity[];
  estimatedSaving: number;
  comparison: { _id: string; title: string; vendorName: string; status: NegotiationStatus; original: number; proposed: number | null; saving: number | null; percent: number | null }[];
  savings: { potential: number; proposed: number; realised: number };
  realisedItems: { _id: string; title: string; vendorName: string; realised: number; decidedAt?: string }[];
  assumptions: { consolidationPercent: number; renewalPercent: number; seatReviewPercent: number };
}

export interface Report {
  title: string;
  generatedAt: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number>[];
}

export interface AppNotification {
  _id: string;
  type: "notice_deadline" | "expiry" | "negotiation" | "procurement";
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}
