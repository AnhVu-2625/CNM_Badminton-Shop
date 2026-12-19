#!/bin/sh
set -eu
: "${APP_KEY:?Set a stable Laravel APP_KEY in Render Environment}"
: "${DB_URL:?Set the Neon DB_URL in Render Environment}"
# Never generate a replacement APP_KEY during container startup.
if [ -n "${RENDER_EXTERNAL_URL:-}" ]; then
    export APP_URL="$RENDER_EXTERNAL_URL"
    export FRONTEND_URL="$RENDER_EXTERNAL_URL"
fi
php artisan config:cache
# Database already contains migrated data. Migrations are an explicit release task.
exec apache2-foreground
