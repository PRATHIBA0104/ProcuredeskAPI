const asyncHandler = require('../utils/asyncHandler');
const analytics = require('../services/analytics.service');

exports.spend = asyncHandler(async (req, res) => {
  const year = req.query.year || new Date().getUTCFullYear();
  res.json({ success: true, ...(await analytics.getSpend(req.organizationId, year)) });
});

exports.optimization = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await analytics.getOptimization(req.organizationId)) });
});

exports.report = asyncHandler(async (req, res) => {
  const year = req.query.year || new Date().getUTCFullYear();
  const result = await analytics.getReport(req.organizationId, req.params.type, { year, format: req.query.format });
  if (result.csv !== undefined) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="procuredesk-${req.params.type}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(result.csv);
  }
  res.json({ success: true, ...result });
});
