# PostgreSQL disposable migration verification

This procedure is for a **disposable PostgreSQL database or isolated Neon test branch only**. It does not migrate production.

## What the check does

- Creates a uniquely named temporary schema inside one transaction.
- Applies `migrations/0001_initial_schema.sql` and `migrations/0002_ai_usage_daily.sql` to that schema only.
- Creates two synthetic users and one observation for each.
- Verifies each user's scoped query returns only that user's observation.
- Creates a custom target and tests that the shared UTC-day AI quota allows two reservations and rejects the third.
- Rolls the entire transaction back, including the temporary schema and all test data.

## Run

Set `TEST_DATABASE_URL` to the connection string for the disposable test database. Do not point it at production.

Set the explicit confirmation guard and run:

```sh
AETHEROS_TEST_DATABASE_CONFIRM=I_UNDERSTAND_THIS_IS_DISPOSABLE \
  TEST_DATABASE_URL="$TEST_DATABASE_URL" \
  bun run test:postgres
```

The script refuses to run if `TEST_DATABASE_URL` is missing, exactly matches `DATABASE_URL`, or the confirmation guard is absent. It does not print the connection string.

## Migrations

- `0001_initial_schema.sql` creates the `users`, `observations`, and `custom_targets` tables and user/time indexes to match `src/db/schema.ts`.
- `0002_ai_usage_daily.sql` creates the shared daily AI request counter.
- Both migration files are applied only inside the temporary schema/transaction during the verification command.

## Production safety

Do not run migrations against production as part of this test. The script intentionally rolls back. A persistent migration to any permanent database requires a separate reviewed backup, schema-drift check, migration plan, and explicit approval. The existing production database is not changed by adding these files or running the disposable test.