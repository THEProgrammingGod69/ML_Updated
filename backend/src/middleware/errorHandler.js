/**
 * src/middleware/errorHandler.js — Global Error Handler
 *
 * Responsibility:
 *   - Catches any error forwarded via next(err) from route handlers
 *   - Returns a consistent JSON error envelope to the client
 *   - Logs the stack trace to the server console (not exposed to client)
 *
 * MUST be registered as the LAST middleware in app.js (after all routes).
 */

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Always log full error server-side for debugging
  console.error('[ErrorHandler]', err.stack || err.message || err);

  const statusCode = err.statusCode || err.status || 500;
  const message =
    process.env.NODE_ENV === 'production' && statusCode === 500
      ? 'Internal server error'
      : err.message || 'Something went wrong';

  res.status(statusCode).json({
    success: false,
    error: message,
    // Include validation details if provided
    ...(err.details && { details: err.details }),
  });
};

module.exports = errorHandler;
