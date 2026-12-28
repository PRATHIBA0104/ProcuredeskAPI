const asyncHandler = require('../utils/asyncHandler');
const svc = require('../services/cms.service');
const analytics = require('../services/siteAnalytics.service');

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

// ----- public -----
exports.publicPage = asyncHandler(async (req, res) => ok(res, { data: await svc.getPage(req.params.key, { publicView: true }) }));
exports.publicList = (name) => asyncHandler(async (req, res) => ok(res, await svc.listPublic(name, req.query)));
exports.publicBySlug = (name) => asyncHandler(async (req, res) => ok(res, { item: await svc.getPublicBySlug(name, req.params.slug) }));
exports.publicJob = asyncHandler(async (req, res) => ok(res, { item: await svc.getPublicJob(req.params.id) }));
exports.enquire = asyncHandler(async (req, res) => {
  await svc.createEnquiry(req.body);
  ok(res, { message: 'Thank you. We will reply by email soon.' }, 201);
});
exports.apply = asyncHandler(async (req, res) => {
  await svc.apply(req.params.id, req.body, req.file);
  ok(res, { message: 'Application received. Thank you for applying.' }, 201);
});
exports.image = asyncHandler(async (req, res) => {
  const img = await svc.getImage(req.params.id);
  res.set({
    'Content-Type': img.mime,
    'Content-Length': String(img.data.length),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=86400',
    'Cross-Origin-Resource-Policy': 'cross-origin', // helmet's default would block the website (another origin) from showing it
  });
  res.send(img.data);
});

// ----- admin -----
exports.overview = asyncHandler(async (req, res) => ok(res, { counts: await svc.overview() }));
exports.getPage = asyncHandler(async (req, res) => ok(res, await svc.getPage(req.params.key)));
exports.savePage = asyncHandler(async (req, res) => ok(res, await svc.savePage(req.user, req.params.key, req.body)));
exports.starter = asyncHandler(async (req, res) => ok(res, { created: await svc.loadStarter() }));
exports.adminList = asyncHandler(async (req, res) => ok(res, await svc.listAdmin(req.params.collection, req.query)));
exports.adminGet = asyncHandler(async (req, res) => ok(res, { item: await svc.getAdmin(req.params.collection, req.params.id) }));
exports.adminCreate = asyncHandler(async (req, res) => ok(res, { item: await svc.create(req.params.collection, req.body) }, 201));
exports.adminUpdate = asyncHandler(async (req, res) => ok(res, { item: await svc.update(req.params.collection, req.params.id, req.body) }));
exports.adminDelete = asyncHandler(async (req, res) => {
  await svc.remove(req.params.collection, req.params.id);
  ok(res, { message: 'Deleted' });
});

exports.enquiries = asyncHandler(async (req, res) => ok(res, await svc.listEnquiries(req.query)));
exports.enquiryStatus = asyncHandler(async (req, res) => ok(res, { item: await svc.setEnquiryStatus(req.params.id, req.body.status) }));
exports.enquiryDelete = asyncHandler(async (req, res) => {
  await svc.deleteEnquiry(req.params.id);
  ok(res, { message: 'Deleted' });
});

exports.applications = asyncHandler(async (req, res) => ok(res, await svc.listApplications(req.query)));
exports.applicationStatus = asyncHandler(async (req, res) => ok(res, { item: await svc.setApplicationStatus(req.params.id, req.body.status) }));
exports.applicationDelete = asyncHandler(async (req, res) => {
  await svc.deleteApplication(req.params.id);
  ok(res, { message: 'Deleted' });
});
exports.resume = asyncHandler(async (req, res) => {
  const r = await svc.getResume(req.params.id);
  res.set({
    'Content-Type': r.mime,
    'Content-Disposition': `attachment; filename="${encodeURIComponent(r.fileName)}"`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(r.data.length),
  });
  res.send(r.data);
});

exports.uploadImage = asyncHandler(async (req, res) => ok(res, { image: await svc.saveImage(req.user, req.file) }, 201));
exports.images = asyncHandler(async (req, res) => ok(res, { images: await svc.listImages() }));
exports.deleteImage = asyncHandler(async (req, res) => {
  await svc.deleteImage(req.params.id);
  ok(res, { message: 'Deleted' });
});

// ----- analytics, feedback, error reports -----
exports.track = asyncHandler(async (req, res) => {
  await analytics.track(req.body, req.get('user-agent'));
  res.status(204).end();
});
exports.publicFeedback = asyncHandler(async (req, res) => {
  await analytics.createFeedback(req.body);
  ok(res, { message: 'Thank you for your feedback.' }, 201);
});
exports.clientError = asyncHandler(async (req, res) => {
  await analytics.logError('browser', req.body.message, req.body.path);
  res.status(204).end();
});
exports.analytics = asyncHandler(async (req, res) => ok(res, { report: await analytics.report(req.query.days) }));
exports.feedbackList = asyncHandler(async (req, res) => ok(res, await analytics.listFeedback(req.query)));
exports.feedbackStatus = asyncHandler(async (req, res) => ok(res, { item: await analytics.setFeedbackStatus(req.params.id, req.body.status) }));
exports.feedbackDelete = asyncHandler(async (req, res) => {
  await analytics.deleteFeedback(req.params.id);
  ok(res, { message: 'Deleted' });
});
