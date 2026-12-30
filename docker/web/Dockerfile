FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=/api/v1
RUN npm run build

FROM php:8.5-apache-bookworm AS web
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev libonig-dev libzip-dev unzip \
    && docker-php-ext-install -j2 pdo_pgsql mbstring zip \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY backend/ ./
ENV COMPOSER_ALLOW_SUPERUSER=1
RUN mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader --no-scripts \
    && php artisan package:discover --ansi
COPY --from=frontend /build/dist/ ./public/
COPY docker/web/site.conf /etc/apache2/sites-available/000-default.conf
COPY docker/web/public.htaccess ./public/.htaccess
COPY docker/web/start.sh /usr/local/bin/start-web
RUN php artisan storage:link \
    && chmod +x /usr/local/bin/start-web \
    && chown -R www-data:www-data storage bootstrap/cache \
    && printf 'expose_php=Off\nlog_errors=On\ndisplay_errors=Off\nmemory_limit=256M\nopcache.enable=1\n' > /usr/local/etc/php/conf.d/app.ini
EXPOSE 80
CMD ["start-web"]
