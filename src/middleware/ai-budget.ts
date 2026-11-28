import type { Request, Response, NextFunction } from 'express';

type BudgetState = { day: string; count: number };
type SharedReservation = (scope: string, limit: number) => Promise<boolean>;

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function boundedLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, 5000) : fallback;
}

export function createDailyBudgetLimiter(
  maxRequests: number,
  now: () => number = Date.now,
  sharedReservation?: SharedReservation,
  scope = 'ai'
) {
  let state: BudgetState = { day: utcDay(now()), count: 0 };
  const limit = Math.max(1, Math.min(5000, Math.floor(maxRequests)));
  const middleware = async (_req: Request, res: Response, next: NextFunction) => {
    const today = utcDay(now());
    if (state.day !== today) state = { day: today, count: 0 };
    res.setHeader('X-AI-Budget-Limit', String(limit));
    if (!sharedReservation) res.setHeader('X-AI-Budget-Remaining', String(Math.max(0, limit - state.count)));
    res.setHeader('X-AI-Budget-Window', sharedReservation ? 'UTC-day-postgres' : 'UTC-day-process-local');

    if (sharedReservation) {
      let allowed: boolean;
      try {
        allowed = await sharedReservation(scope, limit);
      } catch {
        return res.status(503).json({ error: 'The shared AI usage budget is temporarily unavailable. AI requests are paused to protect the service.' });
      }
      if (!allowed) {
        const retryAfter = Math.max(1, Math.ceil((Date.parse(today + 'T23:59:59Z') - now()) / 1000));
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(429).json({ error: 'This AetherOS AI service has reached its daily request allowance. Please try again tomorrow.' });
      }
      state.count += 1;
      return next();
    }

    if (state.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((Date.parse(today + 'T23:59:59Z') - now()) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: 'This AetherOS AI instance has reached its daily request allowance. Please try again tomorrow.' });
    }
    state.count += 1;
    res.setHeader('X-AI-Budget-Remaining', String(Math.max(0, limit - state.count)));
    return next();
  };
  return { middleware, snapshot: () => ({ limit, count: state.count, day: state.day, scope: sharedReservation ? 'postgres-shared' as const : 'process-local' as const, countScope: 'instance-observed' as const }) };
}

const usePostgresBudget = process.env.AI_BUDGET_STORE === 'postgres';
const sharedReservation: SharedReservation | undefined = usePostgresBudget
  ? async (scope, limit) => {
      const { reserveDailyAiRequest } = await import('../db/ai-usage.js');
      return reserveDailyAiRequest(scope, limit);
    }
  : undefined;

export const navigatorAiBudget = createDailyBudgetLimiter(
  boundedLimit(process.env.GEMINI_NAVIGATOR_DAILY_LIMIT, 120),
  Date.now,
  sharedReservation,
  'navigator'
);
export const voiceAiBudget = createDailyBudgetLimiter(
  boundedLimit(process.env.GEMINI_VOICE_DAILY_LIMIT, 120),
  Date.now,
  sharedReservation,
  'voice'
);

export function getAiBudgetStatus() {
  return {
    store: usePostgresBudget ? 'postgres-shared' : 'process-local',
    navigator: navigatorAiBudget.snapshot(),
    voice: voiceAiBudget.snapshot(),
  };
}
