import morgan from 'morgan';

morgan.token('request-id', (req) => req.requestId || '-');

/**
 * Redacts sensitive query parameters from URLs before logging.
 */
morgan.token('safe-url', (req) => {
  const url = req.originalUrl || req.url || '';
  if (/\/(chef|admin)\//i.test(url.split('?')[0])) return url.split('?')[0];
  return url.replace(/(token|key|secret|password|auth)=([^&]+)/gi, '$1=[REDACTED]');
});

export function createRequestLogger(isTest = false) {
  if (isTest) {
    return (_req, _res, next) => next();
  }

  return morgan(':method :safe-url :status :res[content-length] - :response-time ms [req::request-id]');
}
