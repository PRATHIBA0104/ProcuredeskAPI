const { z } = require('zod');
const { REPORT_TYPES } = require('../services/reports.build');

const year = z.coerce.number().int().min(2000).max(2100);

const spendQuery = z.object({ year: year.optional() });
const reportParams = z.object({ type: z.enum(REPORT_TYPES) });
const reportQuery = z.object({ format: z.enum(['json', 'csv']).default('json'), year: year.optional() });

module.exports = { spendQuery, reportParams, reportQuery };
