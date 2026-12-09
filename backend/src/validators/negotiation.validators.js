const { z } = require('zod');
const { NEGOTIATION_STATUSES } = require('../models/Negotiation');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const money = z.number({ error: 'Enter a number' }).min(0, 'Must be 0 or more').max(1e12, 'Too large');

// No .default() in body schemas: the update schema is derived from this one (see vendor.validators.js).
const negotiationBody = z.object({
  vendorId: objectId,
  contractId: objectId,
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
  baselineValue: money,
  targetValue: money,
  benchmarkValue: money,
  notes: z.string().trim().max(2000),
});

const createNegotiationSchema = negotiationBody.partial().required({ vendorId: true, title: true });

const updateNegotiationSchema = negotiationBody
  .omit({ vendorId: true, contractId: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const offerSchema = z.object({
  party: z.enum(['us', 'vendor']),
  amount: money,
  note: z.string().trim().max(500).optional(),
});

const changeStatusSchema = z.object({
  status: z.enum(NEGOTIATION_STATUSES),
  finalValue: money.optional(),
  note: z.string().trim().max(500).optional(),
});

const listNegotiationsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(NEGOTIATION_STATUSES).optional(),
  vendorId: objectId.optional(),
  search: z.string().trim().max(100).optional(),
});

const negotiationIdParams = z.object({ id: objectId });

module.exports = {
  createNegotiationSchema,
  updateNegotiationSchema,
  offerSchema,
  changeStatusSchema,
  listNegotiationsQuery,
  negotiationIdParams,
};
