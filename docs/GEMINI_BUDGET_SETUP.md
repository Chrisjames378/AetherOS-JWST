# Gemini usage budget setup

AetherOS has two quota modes:

- **Default process-local mode:** no database migration required; counters reset with the server instance and are not global.
- **PostgreSQL shared mode:** atomically reserves daily requests across instances sharing the same database. It fails closed if the quota table is unavailable.

## Safe enablement

1. Confirm the target database is a disposable/test database first. Do not use production for initial migration validation.
2. Review `migrations/0002_ai_usage_daily.sql`.
3. Apply the SQL only to the approved test database.
4. Set `AI_BUDGET_STORE=postgres` in the test environment.
5. Set `GEMINI_NAVIGATOR_DAILY_LIMIT` and `GEMINI_VOICE_DAILY_LIMIT` to approved limits.
6. Verify `/api/health` reports `postgres-shared` and test concurrent requests from multiple instances.
7. Only after the test is accepted should production migration and environment changes be separately approved.

The defaults are 120 navigator and 120 voice requests per UTC day. Navigator output is capped at 768 tokens; voice output is capped at 256 tokens. Per-IP minute rate limits remain active.

## Important

Request-count limits and output-token caps reduce exposure but do not calculate actual provider charges. Configure Google AI / Gemini billing budgets, alerts, and account-level spending controls separately. Never put provider keys in frontend variables.
