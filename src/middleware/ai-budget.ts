import type { Request, Response, NextFunction } from 'express';

type BudgetState = { day: string; count: number };

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function boundedLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, 5000) : fallback;
}

export function createDailyBudgetLimiter(maxRequests: number, now: () => number = Date.now) {
  let state: BudgetState = { day: utcDay(now()), count: 0 };
  const limit = Math.max(1, Math.min(5000, Math.floor(maxRequests)));
  const middleware = (_req: Request, res: Response, next: NextFunction) => {
    const today = utcDay(now());
    if (state.day !== today) state = { day: today, count: 0 };
    res.setHeader('X-AI-Budget-Limit', String(limit));
    res.setHeader('X-AI-Budget-Remaining', String(Math.max(0, limit - state.count)));
    res.setHeader('X-AI-Budget-Window', 'UTC-day-process-local');
    if (state.count >= limit) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((Date.parse(today + 'T23:59:59Z') - now()) / 1000))));
      return res.status(429).json({ error: 'This AetherOS AI instance has reached its daily request allowance. Please try again tomorrow.' });
    }
    state.count += 1;
    res.setHeader('X-AI-Budget-Remaining', String(Math.max(0, limit - state.count)));
    return next();
  };
  return { middleware, snapshot: () => ({ limit, count: state.count, day: state.day, scope: 'process-local' as const }) };
}

export const navigatorAiBudget = createDailyBudgetLimiter(boundedLimit(process.env.GEMINI_NAVIGATOR_DAILY_LIMIT, 120));
export const voiceAiBudget = createDailyBudgetLimiter(boundedLimit(process.env.GEMINI_VOICE_DAILY_LIMIT, 120));

export function getAiBudgetStatus() {
  return { navigator: navigatorAiBudget.snapshot(), voice: voiceAiBudget.snapshot() };
}