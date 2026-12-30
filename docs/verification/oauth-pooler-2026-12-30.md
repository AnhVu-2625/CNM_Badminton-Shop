# OAuth transaction compatibility with Neon pooler

The Google callback failed with `GOOGLE-ACCOUNT-DB-25P02`. The production Docker base (`php:8.5-apache-bookworm`) uses libpq 15.20; the local PHP runtime uses libpq 18.7.

A read-only probe against the configured Neon pooled connection reproduced the failure using the production-like image:

- Native named prepared statements: repeated parameterized SELECTs inside one transaction fail with SQLSTATE 25P02.
- Emulated prepares: the same transaction succeeds.

PostgreSQL connections now enable `PDO::ATTR_EMULATE_PREPARES` by default. Applications still bind parameters through PDO; values are not concatenated into SQL. `DB_EMULATE_PREPARES=false` is available for deployments whose client library and pooler fully support native statements.

Reference: https://www.pgbouncer.org/faq.html#how-to-use-prepared-statements-with-transaction-pooling

Facebook separately returned HTTP 400 / code 1. That generic provider error does not establish an invalid application secret. The callback now requests only id, name, email and picture rather than the library defaults including gender, verified and profile link. Support codes distinguish token exchange from profile lookup without exposing tokens, request queries or response messages. Real Facebook callback success still requires a user login test.
