# Server data repair, 2026-12-30

The configured Neon database was backed up with PostgreSQL 18 pg_dump and restored into an isolated local database before changes. Backup files and connection settings remain in the ignored `backups/server-repair-20261230` directory.

Thirteen pending module migrations passed on the restored copy, then were applied to Neon without resetting the database. The catalog import was checked twice locally before execution on Neon.

- Products: 11 to 176.
- Product images: 11 to 341.
- Existing users: 6, unchanged.
- Existing orders: 1, unchanged.
- Existing variant and inventory rows were compared before/after and preserved.
- Newly imported variants have zero inventory. Catalog reference prices need shop review before sale.
- Two legacy products still lack exact model photographs: `yonex-tournament-tee` and `victor-br9212`. No substitute model image was assigned.

For future explicit imports, use `ProductionCatalogSeeder` and `CatalogPhotosSeeder`. The former never invents sellable inventory; the latter repairs missing/placeholder photos for exact catalog slug matches and preserves uploaded photos. Do not run demo seeders or `migrate:fresh` on the server.

The live products API returned real `/images/products/` paths after import, and static image requests returned HTTP 200. OAuth redirect requests still returned HTTP 500 after the schema repair; no claim of successful Google/Facebook login has been made. The supplied Apache header error is secondary and does not identify the original exception.

The providers endpoint now includes only the boolean `meta.session_encryption_ready` to distinguish provider credentials from session cookie encryption readiness without exposing keys or exception details. Production APP_KEY must not be regenerated or normalized automatically: preserving the existing encryption key requires confirming the actual server configuration.
