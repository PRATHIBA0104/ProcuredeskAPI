const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const validate = require('../middleware/validate');
const { authenticate, requireSiteEditor } = require('../middleware/auth');
const uploads = require('../middleware/cmsUpload');
const ctrl = require('../controllers/cms.controller');
const v = require('../validators/cms.validators');

// Public forms get a much tighter limit than the rest of the API: they need no sign-in, so bots love them.
const formLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { success: false, message: 'Too many submissions. Please try again later.' },
});

// Page-view pings are tiny and frequent, so they get a roomier limit; error reports a stricter one.
const trackLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, skip: () => env.nodeEnv === 'test', message: { success: false, message: 'Too many requests.' } });
const errorLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, skip: () => env.nodeEnv === 'test', message: { success: false, message: 'Too many requests.' } });

// ---------------- Public (no sign-in) ----------------
const pub = require('express').Router();
pub.get('/pages/:key', validate(v.pageKeyParams, 'params'), ctrl.publicPage);
for (const name of ['services', 'posts', 'clients', 'testimonials', 'faqs', 'jobs']) {
  pub.get(`/${name}`, validate(v.publicListQuery, 'query'), ctrl.publicList(name));
}
pub.get('/services/:slug', validate(v.slugParams, 'params'), ctrl.publicBySlug('services'));
pub.get('/posts/:slug', validate(v.slugParams, 'params'), ctrl.publicBySlug('posts'));
pub.get('/jobs/:id', validate(v.idParams, 'params'), ctrl.publicJob);
pub.post('/enquiries', formLimiter, validate(v.enquirySchema), ctrl.enquire);
// Multipart: the fields are validated after multer has parsed them.
pub.post('/jobs/:id/apply', formLimiter, validate(v.idParams, 'params'), uploads.resume, validate(v.applicationSchema), ctrl.apply);
pub.post('/track', trackLimiter, validate(v.trackSchema), ctrl.track);
pub.post('/feedback', formLimiter, validate(v.feedbackSchema), ctrl.publicFeedback);
pub.post('/client-errors', errorLimiter, validate(v.clientErrorSchema), ctrl.clientError);
pub.get('/media/:id', validate(v.idParams, 'params'), ctrl.image);
router.use('/public', pub);

// ---------------- Admin (signed in AND on the site-editor list) ----------------
// authenticate and requireSiteEditor run BEFORE validation, so an outsider learns nothing about the inputs.
const admin = require('express').Router();
admin.use(authenticate, requireSiteEditor);

admin.get('/overview', ctrl.overview);
admin.post('/starter', ctrl.starter);
admin.get('/pages/:key', validate(v.pageKeyParams, 'params'), ctrl.getPage);
admin.put('/pages/:key', validate(v.pageKeyParams, 'params'), (req, res, next) => validate(v.pageSchemas[req.params.key])(req, res, next), ctrl.savePage);

admin.get('/analytics', validate(v.analyticsQuery, 'query'), ctrl.analytics);
admin.get('/feedback', validate(v.feedbackListQuery, 'query'), ctrl.feedbackList);
admin.patch('/feedback/:id', validate(v.idParams, 'params'), validate(v.feedbackStatusBody), ctrl.feedbackStatus);
admin.delete('/feedback/:id', validate(v.idParams, 'params'), ctrl.feedbackDelete);

admin.get('/enquiries', validate(v.enquiryListQuery, 'query'), ctrl.enquiries);
admin.patch('/enquiries/:id', validate(v.idParams, 'params'), validate(v.enquiryStatusBody), ctrl.enquiryStatus);
admin.delete('/enquiries/:id', validate(v.idParams, 'params'), ctrl.enquiryDelete);

admin.get('/applications', validate(v.applicationListQuery, 'query'), ctrl.applications);
admin.patch('/applications/:id', validate(v.idParams, 'params'), validate(v.applicationStatusBody), ctrl.applicationStatus);
admin.get('/applications/:id/resume', validate(v.idParams, 'params'), ctrl.resume);
admin.delete('/applications/:id', validate(v.idParams, 'params'), ctrl.applicationDelete);

admin.get('/media', ctrl.images);
admin.post('/media', uploads.image, ctrl.uploadImage);
admin.delete('/media/:id', validate(v.idParams, 'params'), ctrl.deleteImage);

// Generic content collections (keep these LAST so they do not swallow the routes above).
const withBody = (mode) => (req, res, next) =>
  validate((mode === 'create' ? v.createSchemas : v.updateSchemas)[req.params.collection])(req, res, next);
admin.get('/:collection', validate(v.collectionParams, 'params'), validate(v.adminListQuery, 'query'), ctrl.adminList);
admin.post('/:collection', validate(v.collectionParams, 'params'), withBody('create'), ctrl.adminCreate);
admin.get('/:collection/:id', validate(v.collectionIdParams, 'params'), ctrl.adminGet);
admin.patch('/:collection/:id', validate(v.collectionIdParams, 'params'), withBody('update'), ctrl.adminUpdate);
admin.delete('/:collection/:id', validate(v.collectionIdParams, 'params'), ctrl.adminDelete);
router.use('/admin', admin);

module.exports = router;
