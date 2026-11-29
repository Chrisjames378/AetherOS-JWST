import { createPool } from './index.js';

export interface AiUsageQueryResult {
  rows: Array<{ request_count: number; usage_date: string }>;
}

export type AiUsageQueryRunner = (sql: string, params: unknown[]) => Promise<AiUsageQueryResult>;

const RESERVE_DAILY_REQUEST_SQL = `
  INSERT INTO ai_usage_daily (scope, usage_date, request_count)
  VALUES ($1, (NOW() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (scope, usage_date)
  DO UPDATE SET request_count = ai_usage_daily.request_count + 1
  WHERE ai_usage_daily.request_count < $2
  RETURNING request_count, usage_date
`;

const defaultQueryRunner: AiUsageQueryRunner = async (sql, params) => {
  const result = await createPool().query(sql, params);
  return { rows: result.rows as AiUsageQueryResult['rows'] };
};

/** Atomically reserve one daily request across all app instances sharing this PostgreSQL database. */
export async function reserveDailyAiRequest(
  scope: string,
  limit: number,
  queryRunner: AiUsageQueryRunner = defaultQueryRunner
): Promise<boolean> {
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(scope)) throw new Error('Invalid AI budget scope.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000) throw new Error('Invalid AI daily request limit.');
  const result = await queryRunner(RESERVE_DAILY_REQUEST_SQL, [scope, limit]);
  return result.rows.length === 1;
}
