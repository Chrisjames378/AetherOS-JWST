import type { ErrorRequestHandler } from 'express';

/**
 * Final API error boundary.
 * Preserve safe 4xx status codes (including malformed JSON and payload limits)
 * while avoiding provider/database details in public 5xx responses.
 */
export const apiErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  console.error('Unhandled AetherOS request error:', error);
  if (res.headersSent) return next(error);

  const candidateStatus = Number(
    (error as { status?: unknown; statusCode?: unknown })?.status ??
      (error as { statusCode?: unknown })?.statusCode
  );
  const status =
    Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus < 500
      ? candidateStatus
      : 500;
  const message =
    status === 413
      ? 'Request body too large'
      : status < 500
        ? 'Invalid request'
        : 'Internal server error';

  res.status(status).json({ error: message });
};
