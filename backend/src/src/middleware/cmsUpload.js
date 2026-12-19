const multer = require('multer');
const AppError = require('../utils/AppError');
const { hasAllowedExtension } = require('../utils/fileValidation');
const { MAX_IMAGE_SIZE } = require('../utils/imageValidation');

const memory = multer.memoryStorage();

// Images for the website (admin only). Real content is checked again in the service.
const image = multer({
  storage: memory,
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1, fields: 3 },
  fileFilter(req, file, cb) {
    if (!/\.(png|jpe?g|gif|webp)$/i.test(file.originalname)) return cb(new AppError('Only PNG, JPG, GIF or WebP images are allowed', 400));
    cb(null, true);
  },
}).single('file');

// Resume attached to a public job application (5 MB; the service checks the real content).
const resume = multer({
  storage: memory,
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 },
  fileFilter(req, file, cb) {
    if (!hasAllowedExtension(file.originalname)) return cb(new AppError('The resume must be a PDF, DOC or DOCX file', 400));
    cb(null, true);
  },
}).single('file');

module.exports = { image, resume };
