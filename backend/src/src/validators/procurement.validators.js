const { z } = require('zod');
const { VENDOR_CATEGORIES } = require('../models/Vendor');
const { REQUEST_STATUSES } = require('../models/ProcurementRequest');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const money = z.number({ error: 'Enter a number' }).min(0, 'Must be 0 or more').max(1e12, 'Too large');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Use a date like 2026-12-31');

const requestBody = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
  description: z.string().trim().max(2000),
  category: z.enum(VENDOR_CATEGORIES),
  estimatedCost: money,
  neededBy: date,
});

const createRequestSchema = requestBody.partial().required({ title: true, estimatedCost: true });
const updateRequestSchema = requestBody.partial().refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const quoteSchema = z.object({
  vendorId: objectId,
  amount: money,
  deliveryDays: z.number().int().min(0).max(1000).optional(),
  validUntil: date.optional(),
  notes: z.string().trim().max(500).optional(),
});

const changeStatusSchema = z.object({
  status: z.enum(REQUEST_STATUSES),
  note: z.string().trim().max(500).optional(),
});

const selectQuoteSchema = z.object({ quoteId: objectId });

const listRequestsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(REQUEST_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
});

const receiveSchema = z.object({
  invoiceNumber: z.string().trim().max(60).optional(),
  invoiceAmount: money.optional(),
});

const listOrdersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['ordered', 'received']).optional(),
});

const idParams = z.object({ id: objectId });
const quoteParams = z.object({ id: objectId, quoteId: objectId });

module.exports = {
  createRequestSchema,
  updateRequestSchema,
  quoteSchema,
  changeStatusSchema,
  selectQuoteSchema,
  listRequestsQuery,
  receiveSchema,
  listOrdersQuery,
  idParams,
  quoteParams,
};
