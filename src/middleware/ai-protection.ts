import type { Request, Response, NextFunction } from 'express';

type Bucket = { count: number; resetAt: number };

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    // Best-effort per-instance protection. Configure an edge/WAF or shared
    // rate-limit store for enforceable limits across multiple server instances.
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    if (bucket.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.setHeader('RateLimit-Limit', String(maxRequests));
      res.setHeader('RateLimit-Remaining', '0');
      res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
      return res.status(429).json({ error: 'Too many AI requests. Please wait before trying again.' });
    }

    bucket.count += 1;
    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, maxRequests - bucket.count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    // Keep the in-memory map bounded during long-running deployments.
    if (buckets.size > 10000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    return next();
  };
}

export const navigatorRateLimit = createRateLimiter(20, 60_000);
export const publicArchiveRateLimit = createRateLimiter(30, 60_000);
export const voiceRateLimit = createRateLimiter(30, 60_000);

export function validateAiRequest(req: Request, res: Response, next: NextFunction) {
  const body = req.body ?? {};
  const { prompt, conversationHistory, appContext, systemPrompt } = body;

  if (prompt !== undefined && (typeof prompt !== 'string' || prompt.length > 8000)) {
    return res.status(400).json({ error: 'Prompt must be text no longer than 8,000 characters.' });
  }

  if (systemPrompt !== undefined && (typeof systemPrompt !== 'string' || systemPrompt.length > 4000)) {
    return res.status(400).json({ error: 'System prompt must be text no longer than 4,000 characters.' });
  }

  if (conversationHistory !== undefined) {
    if (!Array.isArray(conversationHistory) || conversationHistory.length > 10) {
      return res.status(400).json({ error: 'Conversation history must contain no more than 10 messages.' });
    }
    if (JSON.stringify(conversationHistory).length > 24000) {
      return res.status(400).json({ error: 'Conversation history is too large.' });
    }
  }

  if (appContext !== undefined && JSON.stringify(appContext).length > 12000) {
    return res.status(400).json({ error: 'Application context is too large.' });
  }

  return next();
}
