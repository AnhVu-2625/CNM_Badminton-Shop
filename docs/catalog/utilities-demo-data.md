# Local utilities test data

Run explicitly from backend: `php artisan db:seed --class="App\Modules\BadmintonUtilities\Database\Seeders\UtilitiesDemoSeeder"`.

This additive, repeatable seeder fills only missing racket_specs and shoe_sizes rows. Existing specifications, inventory, prices, orders and users remain unchanged. It is intentionally excluded from the default seed chain.

Values are demo references, not verified manufacturer specifications: racket weight classes map to representative grams, balance descriptions to representative millimetres, and flexibility to a 1–5 scale. A default 12 kg tension is a test fixture, not a stringing recommendation. Sample shoe tables use EU35 at 22 cm, increasing 0.5 EU per 0.5 cm across available shoe brands. Real brand charts must replace them before production use. The utilities UI displays this limitation.

Remove these demo rows or replace them with reviewed manufacturer data before using the advisor for real purchasing/stringing decisions. Back up the two tables before importing so demo rows can be distinguished from existing records.
