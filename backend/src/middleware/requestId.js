import crypto from 'node:crypto';

/**
 * Assigns a unique request identifier to each incoming request
 * and exposes it via res.locals.requestId and X-Request-Id header.
 */
export function requestIdMiddleware(req, res, next) {
  const incomingId = req.get('x-request-id');
  const requestId =
    incomingId && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId)
      ? incomingId
      : crypto.randomUUID();

  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
