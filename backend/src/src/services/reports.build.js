// Pure functions (no database): turn an organization's data into report tables and CSV text.
const { effectiveStatus, daysUntil, noticeDeadline } = require('./contractStatus');
const { computeSavings } = require('./negotiation.savings');
const { computeSpend } = require('./spend.compute');

const REPORT_TYPES = ['vendors', 'contracts', 'renewals', 'negotiations', 'spend', 'savings'];
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const round2 = (n) => Math.round(n * 100) / 100;

function buildReport(type, { vendors, contracts, negotiations, purchaseOrders = [], year }, now = new Date()) {
  const vendorName = (id) => vendors.find((v) => String(v._id) === String(id))?.name || 'Unknown vendor';

  switch (type) {
    case 'vendors': {
      const stats = new Map();
      for (const c of contracts) {
        if (!['active', 'expiring'].includes(effectiveStatus(c, now))) continue;
        const s = stats.get(String(c.vendorId)) || { n: 0, annual: 0 };
        s.n += 1;
        s.annual += c.annualValue || 0;
        stats.set(String(c.vendorId), s);
      }
      return {
        title: 'Vendor report',
        columns: [
          { key: 'name', label: 'Vendor' }, { key: 'category', label: 'Category' }, { key: 'status', label: 'Status' },
          { key: 'primaryContact', label: 'Primary contact' }, { key: 'activeContracts', label: 'Active contracts' }, { key: 'annualValue', label: 'Annual value (INR)' },
        ],
        rows: vendors.map((v) => {
          const s = stats.get(String(v._id)) || { n: 0, annual: 0 };
          const primary = (v.contacts || []).find((c) => c.isPrimary) || (v.contacts || [])[0];
          return { name: v.name, category: v.category, status: v.status, primaryContact: primary ? primary.name : '', activeContracts: s.n, annualValue: round2(s.annual) };
        }),
      };
    }
    case 'contracts':
      return {
        title: 'Contract report',
        columns: [
          { key: 'title', label: 'Contract' }, { key: 'vendor', label: 'Vendor' }, { key: 'status', label: 'Status' },
          { key: 'startDate', label: 'Start' }, { key: 'endDate', label: 'End' }, { key: 'noticeDeadline', label: 'Notice deadline' },
          { key: 'autoRenew', label: 'Auto-renew' }, { key: 'pricingModel', label: 'Pricing' }, { key: 'paymentTerms', label: 'Payment terms' },
          { key: 'totalValue', label: 'Total value (INR)' }, { key: 'annualValue', label: 'Annual value (INR)' },
        ],
        rows: contracts.map((c) => ({
          title: c.title, vendor: vendorName(c.vendorId), status: effectiveStatus(c, now), startDate: day(c.startDate), endDate: day(c.endDate),
          noticeDeadline: day(noticeDeadline(c)), autoRenew: c.autoRenew ? 'Yes' : 'No', pricingModel: c.pricingModel, paymentTerms: c.paymentTerms,
          totalValue: c.totalValue, annualValue: c.annualValue || 0,
        })),
      };
    case 'renewals':
      return {
        title: 'Renewal report',
        columns: [
          { key: 'title', label: 'Contract' }, { key: 'vendor', label: 'Vendor' }, { key: 'endDate', label: 'End date' }, { key: 'daysToEnd', label: 'Days to end' },
          { key: 'noticeDeadline', label: 'Notice deadline' }, { key: 'daysToNotice', label: 'Days to notice deadline' }, { key: 'autoRenew', label: 'Auto-renew' }, { key: 'annualValue', label: 'Annual value (INR)' },
        ],
        rows: contracts
          .filter((c) => ['active', 'expiring'].includes(effectiveStatus(c, now)))
          .sort((a, b) => noticeDeadline(a) - noticeDeadline(b))
          .map((c) => ({
            title: c.title, vendor: vendorName(c.vendorId), endDate: day(c.endDate), daysToEnd: daysUntil(c.endDate, now), noticeDeadline: day(noticeDeadline(c)),
            daysToNotice: daysUntil(noticeDeadline(c), now), autoRenew: c.autoRenew ? 'Yes' : 'No', annualValue: c.annualValue || 0,
          })),
      };
    case 'negotiations':
      return {
        title: 'Negotiation report',
        columns: [
          { key: 'title', label: 'Negotiation' }, { key: 'vendor', label: 'Vendor' }, { key: 'status', label: 'Status' }, { key: 'baseline', label: 'Current annual value (INR)' },
          { key: 'target', label: 'Target (INR)' }, { key: 'finalValue', label: 'Agreed value (INR)' }, { key: 'offers', label: 'Offers' }, { key: 'decidedBy', label: 'Decided by' },
        ],
        rows: negotiations.map((n) => ({
          title: n.title, vendor: vendorName(n.vendorId), status: n.status, baseline: n.baselineValue, target: n.targetValue ?? '', finalValue: n.finalValue ?? '',
          offers: (n.offers || []).length, decidedBy: n.decision?.byName || '',
        })),
      };
    case 'spend': {
      const s = computeSpend({ vendors, contracts, purchaseOrders }, year);
      return {
        title: `Spend report ${year}`,
        columns: [
          { key: 'month', label: 'Month' }, { key: 'contracts', label: 'Contract spend (INR)' }, { key: 'purchases', label: 'Purchase orders (INR)' },
          { key: 'total', label: 'Total (INR)' }, { key: 'previous', label: `${year - 1} total (INR)` },
        ],
        rows: s.months.map((m, i) => ({ month: `${m.label} ${year}`, contracts: m.contracts, purchases: m.purchases, total: m.total, previous: s.previousYear.months[i] })),
      };
    }
    case 'savings':
      return {
        title: 'Savings report',
        columns: [
          { key: 'title', label: 'Negotiation' }, { key: 'vendor', label: 'Vendor' }, { key: 'status', label: 'Status' }, { key: 'potential', label: 'Potential (INR)' },
          { key: 'proposed', label: 'Proposed (INR)' }, { key: 'realised', label: 'Realised (INR)' }, { key: 'percent', label: 'Saving %' },
        ],
        rows: negotiations
          .filter((n) => n.status !== 'cancelled')
          .map((n) => {
            const s = computeSavings(n);
            return { title: n.title, vendor: vendorName(n.vendorId), status: n.status, potential: s.potential, proposed: s.proposed, realised: s.realised, percent: s.percent };
          }),
      };
    default:
      throw new Error(`Unknown report type: ${type}`);
  }
}

// CSV per RFC 4180 (quotes doubled, fields with comma/quote/newline quoted).
// A cell that starts with = + - @ is read as a formula by Excel, so it is prefixed with an apostrophe.
// (Negative numbers are numbers, not text, so they are left alone.)
function csvCell(value) {
  if (value == null) return '';
  let s = typeof value === 'number' ? String(value) : String(value);
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(columns, rows) {
  const lines = [columns.map((c) => csvCell(c.label)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c.key])).join(','));
  return `﻿${lines.join('\r\n')}\r\n`; // BOM so Excel reads the rupee text and accents as UTF-8
}

module.exports = { REPORT_TYPES, buildReport, toCsv, csvCell };
