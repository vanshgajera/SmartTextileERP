function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Server error';
  let errors = null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors.map((e) => e.message).join(', ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}.`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const keys = Object.keys(err.keyPattern || {}).filter((k) => k !== 'tenantId');
    const field = keys[0] || Object.keys(err.keyPattern || {})[0] || 'record';
    message = `A record with this ${field} already exists.`;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = `File is too large. Max size is ${process.env.MAX_UPLOAD_MB || 5} MB.`;
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
}

function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
}

module.exports = { errorHandler, notFound };
