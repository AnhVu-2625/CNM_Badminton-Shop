FROM composer:latest@sha256:a5f59b9fd2faf31218632be4809dc6491761085e8064c31dc3b84378c48c248b

RUN apk upgrade --no-cache \
    && apk add --no-cache libpq \
    && apk add --no-cache --virtual .pgsql-build-deps postgresql-dev \
    && docker-php-ext-install pdo_pgsql \
    && apk del .pgsql-build-deps
WORKDIR /app
