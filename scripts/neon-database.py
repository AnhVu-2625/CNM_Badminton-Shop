"""Inspect Neon and transfer an empty target using Docker PostgreSQL 17 tools.
Credentials are read from ignored .env.neon and passed through process environment.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from datetime import datetime, timezone
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)

def run(args, env=None, data=None):
    result = subprocess.run(args, env=env, input=data, capture_output=True)
    if result.returncode:
        # Do not echo client output: it may contain credentials or connection URLs.
        raise RuntimeError("Database/Docker command failed; credentials and client output withheld.")
    return result.stdout.decode("utf-8").strip()

def remote_env():
    path = ROOT / ".env.neon"
    if not path.exists():
        raise RuntimeError("Missing .env.neon")
    values = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if line.strip() and not line.lstrip().startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip(chr(34)).strip(chr(39))
    url = urlsplit(values.get("NEON_DATABASE_URL", ""))
    if url.scheme not in ("postgres", "postgresql") or not url.hostname or not url.hostname.endswith(".neon.tech") or not url.password or "***" in url.password:
        raise RuntimeError("Save a complete Neon connection URL in .env.neon first.")
    env = os.environ.copy()
    env.update(PGHOST=url.hostname.replace("-pooler.", "."), PGPORT=str(url.port or 5432),
               PGDATABASE=unquote(url.path.lstrip("/")), PGUSER=unquote(url.username or ""),
               PGPASSWORD=unquote(url.password), PGSSLMODE="require", PGCHANNELBINDING="require", PGCONNECT_TIMEOUT="30")
    return env

def remote(command, data=None, mount=None):
    args = ["docker", "run", "--rm", "-i"]
    for key in ("PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGSSLMODE", "PGCHANNELBINDING", "PGCONNECT_TIMEOUT"):
        args += ["--env", key]
    if mount:
        args += ["--mount", f"type=bind,source={mount.resolve()},target=/backup,readonly"]
    return run(args + ["postgres:17"] + command, env=remote_env(), data=data)

def query(sql):
    return remote(["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql])

TABLES_SQL = "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"

def counts_sql():
    return "SELECT json_build_object('tables', (" + TABLES_SQL + "), 'migrations',(SELECT count(*) FROM migrations), 'users',(SELECT count(*) FROM users), 'products',(SELECT count(*) FROM products), 'orders',(SELECT count(*) FROM orders), 'inventories',(SELECT count(*) FROM inventories))"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["inspect", "backup", "restore", "verify"])
    parser.add_argument("--backup", type=Path)
    args = parser.parse_args()
    if args.action == "inspect":
        print("Neon connected (TLS); public tables:", query(TABLES_SQL))
        print("PostgreSQL version:", query("SHOW server_version"))
    elif args.action == "backup":
        folder = ROOT / "backups"
        folder.mkdir(exist_ok=True)
        dest = folder / ("badminton-" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + ".dump")
        container = run(["docker", "compose", "ps", "-q", "postgres"])
        if not container:
            raise RuntimeError("Local PostgreSQL is not running")
        # Read-only snapshot in one pg_dump operation; file bytes never pass through PowerShell.
        run(["docker", "compose", "exec", "-T", "postgres", "sh", "-c", 'PGPASSWORD="$APP_DB_PASSWORD" pg_dump -h 127.0.0.1 -U "$APP_DB_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl --file=/tmp/badminton-cloud.dump'])
        run(["docker", "cp", container + ":/tmp/badminton-cloud.dump", str(dest)])
        run(["docker", "compose", "exec", "-T", "postgres", "rm", "/tmp/badminton-cloud.dump"])
        sql = counts_sql()
        counts = run(["docker", "compose", "exec", "-T", "postgres", "sh", "-c", 'PGPASSWORD="$APP_DB_PASSWORD" psql -h 127.0.0.1 -U "$APP_DB_USER" -d "$POSTGRES_DB" -X -qAt -v ON_ERROR_STOP=1',], data=sql.encode())
        dest.with_suffix(".json").write_text(counts + "\n", encoding="utf-8")
        print("Backup saved:", dest.relative_to(ROOT), "bytes:", dest.stat().st_size)
        print("Local counts:", counts)
    elif args.action == "restore":
        if not args.backup or not args.backup.is_file() or args.backup.suffix != ".dump":
            raise RuntimeError("Supply --backup path to an existing custom-format dump")
        if query(TABLES_SQL) != "0":
            raise RuntimeError("Target is not empty. Restore refused; existing data preserved.")
        # One transaction: rollback the import if any object fails. Never drop existing objects.
        remote(["pg_restore", "--dbname=" + remote_env()["PGDATABASE"], "--single-transaction", "--exit-on-error", "--no-owner", "--no-acl", "/backup/" + args.backup.name], mount=args.backup.parent)
        print("Restore completed transactionally. Neon counts:", query(counts_sql()))
    else:
        actual = json.loads(query(counts_sql()))
        print("Neon counts:", json.dumps(actual))
        info = remote(["psql", "-X", "-c", "\\conninfo"])
        if "SSL connection" not in info and "SSL/TLS" not in info:
            raise RuntimeError("Client TLS status could not be confirmed")
        print("TLS: confirmed by client connection information")
        if args.backup:
            expected = json.loads(args.backup.with_suffix(".json").read_text(encoding="utf-8"))
            if actual != expected:
                raise RuntimeError("Row counts differ from backup manifest")
            print("PASS: table/migration and selected business row counts match backup manifest")

if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, ValueError, OSError) as error:
        print("ERROR:", error, file=sys.stderr)
        sys.exit(1)
