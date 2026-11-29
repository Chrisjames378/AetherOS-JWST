import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

const confirmation = 'I_UNDERSTAND_THIS_IS_DISPOSABLE';
const testUrl = process.env.TEST_DATABASE_URL;
const productionUrl = process.env.DATABASE_URL;

if (!testUrl) {
  throw new Error('Set TEST_DATABASE_URL to a disposable PostgreSQL database before running this check.');
}
if (testUrl === productionUrl) {
  throw new Error('Refusing to run: TEST_DATABASE_URL must not equal DATABASE_URL.');
}
if (process.env.AETHEROS_TEST_DATABASE_CONFIRM !== confirmation) {
  throw new Error(`Refusing to run without AETHEROS_TEST_DATABASE_CONFIRM=${confirmation}.`);
}

const pool = new Pool({ connectionString: testUrl, max: 1, connectionTimeoutMillis: 10000 });
const client = await pool.connect();
const schemaName = `aetheros_test_${randomUUID().replace(/-/g, '')}`;
const quotedSchema = `"${schemaName}"`;

try {
  await client.query('BEGIN');
  await client.query(`CREATE SCHEMA ${quotedSchema}`);
  await client.query(`SET LOCAL search_path TO ${quotedSchema}`);

  for (const migration of ['0001_initial_schema.sql', '0002_ai_usage_daily.sql']) {
    const sql = readFileSync(resolve(process.cwd(), 'migrations', migration), 'utf8');
    await client.query(sql);
  }

  const userA = await client.query<{ id: number }>(
    'INSERT INTO users (uid, email) VALUES ($1, $2) RETURNING id',
    ['test-user-a', 'a@example.invalid']
  );
  const userB = await client.query<{ id: number }>(
    'INSERT INTO users (uid, email) VALUES ($1, $2) RETURNING id',
    ['test-user-b', 'b@example.invalid']
  );
  const idA = userA.rows[0].id;
  const idB = userB.rows[0].id;

  await client.query(
    'INSERT INTO observations (user_id, target_name, target_id, category, notes) VALUES ($1, $2, $3, $4, $5)',
    [idA, 'M31', 'm31-test', 'galaxy', 'Private test observation A']
  );
  await client.query(
    'INSERT INTO observations (user_id, target_name, target_id, category, notes) VALUES ($1, $2, $3, $4, $5)',
    [idB, 'M42', 'm42-test', 'nebula', 'Private test observation B']
  );

  const observationsA = await client.query<{ target_name: string }>(
    'SELECT target_name FROM observations WHERE user_id = $1 ORDER BY id',
    [idA]
  );
  const observationsB = await client.query<{ target_name: string }>(
    'SELECT target_name FROM observations WHERE user_id = $1 ORDER BY id',
    [idB]
  );
  if (observationsA.rows.length !== 1 || observationsA.rows[0].target_name !== 'M31') {
    throw new Error('User A observation isolation check failed.');
  }
  if (observationsB.rows.length !== 1 || observationsB.rows[0].target_name !== 'M42') {
    throw new Error('User B observation isolation check failed.');
  }

  await client.query(
    'INSERT INTO custom_targets (user_id, name, ra_deg, dec_deg, distance_ly) VALUES ($1, $2, $3, $4, $5)',
    [idA, 'Test target', '10.6847', '41.269', '2500000']
  );

  const reserveSql = `
    INSERT INTO ai_usage_daily (scope, usage_date, request_count)
    VALUES ($1, (NOW() AT TIME ZONE 'UTC')::date, 1)
    ON CONFLICT (scope, usage_date)
    DO UPDATE SET request_count = ai_usage_daily.request_count + 1
    WHERE ai_usage_daily.request_count < $2
    RETURNING request_count
  `;
  const first = await client.query(reserveSql, ['integration-test', 2]);
  const second = await client.query(reserveSql, ['integration-test', 2]);
  const third = await client.query(reserveSql, ['integration-test', 2]);
  if (first.rowCount !== 1 || second.rowCount !== 1 || third.rowCount !== 0) {
    throw new Error('Atomic daily AI quota reservation check failed.');
  }

  console.log('PostgreSQL migration integration checks passed: baseline schema, user-scoped observations, custom targets, and atomic daily quota.');
} finally {
  // All schema/data work is rolled back. This script never persists migrations.
  await client.query('ROLLBACK').catch(() => undefined);
  client.release();
  await pool.end();
}
