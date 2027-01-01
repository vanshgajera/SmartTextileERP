const multer = require('multer');
const path = require('path');
const fs = require('fs');

const ensureDir = (dir) => {
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Vercel serverless filesystem is read-only outside /tmp
  }
};

const createStorage = (subdir) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      const base = process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, '..', 'uploads');
      const target = path.join(base, subdir);
      ensureDir(target);
      cb(null, target);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeName = `${subdir}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      cb(null, safeName);
    },
  });

const imageFileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
  if (allowed.includes(file.mimetype)) return cb(null, true);
  const err = new Error('Only JPEG, PNG, WEBP, or SVG images are allowed.');
  err.statusCode = 400;
  cb(err, false);
};

const docFileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (allowed.includes(file.mimetype)) return cb(null, true);
  const err = new Error('Only PDF, JPEG, PNG, or WEBP files are allowed.');
  err.statusCode = 400;
  cb(err, false);
};

const maxBytes = (Number(process.env.MAX_UPLOAD_MB) || 5) * 1024 * 1024;

const uploadLogo = multer({ storage: createStorage('logos'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });
const uploadDesign = multer({ storage: createStorage('designs'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });
const uploadDocument = multer({ storage: createStorage('documents'), fileFilter: docFileFilter, limits: { fileSize: maxBytes } });

module.exports = { uploadLogo, uploadDesign, uploadDocument };
