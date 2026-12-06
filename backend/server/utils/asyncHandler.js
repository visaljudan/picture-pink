/**
 * Wraps an async Express route handler so rejected promises automatically forward to next(err).
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
