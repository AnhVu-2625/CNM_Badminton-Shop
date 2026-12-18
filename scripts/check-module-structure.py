"""Validate ownership and feature discovery integration points."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
modules = json.loads((ROOT / "config/module-ownership.json").read_text(encoding="utf-8"))["modules"]
assert len(modules) == 14
assert sorted(m["number"] for m in modules) == list(range(1, 15))
assert len({m["id"] for m in modules}) == 14
assert {m["member"] for m in modules} == {"TV1", "TV2", "TV3", "TV4", "TV5"}
for module in modules:
    backend, frontend = ROOT / module["backend"], ROOT / module["frontend"]
    assert (backend / "Routes/api.php").is_file(), backend
    assert (backend / "Database/Migrations").is_dir(), backend
    assert (backend / "Database/Seeders/ModuleSeeder.php").is_file(), backend
    assert (backend / "Tests").is_dir(), backend
    assert (frontend / "routes.tsx").is_file(), frontend
    assert (frontend / "tests").is_dir(), frontend
    assert (ROOT / module["docs"] / "README.md").is_file()
checks = {
    "backend/routes/api.php": "Modules/*/Routes/api.php",
    "frontend/src/app/routes.tsx": "../modules/*/routes.tsx",
    "frontend/src/shared/management/registry.ts": "modules/*/management.tsx",
    "frontend/src/shared/api/demoAdapter.ts": "modules/*/demo/handler.ts",
    "frontend/src/shared/demo/store.ts": "modules/*/demo/management-seed.ts",
}
for file, marker in checks.items():
    assert marker in (ROOT / file).read_text(encoding="utf-8"), file
assert len((ROOT / "frontend/src/App.tsx").read_text().splitlines()) < 30
spec = importlib.util.spec_from_file_location("ownership", ROOT / "scripts/check-module-ownership.py")
ownership = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ownership)
assert ownership.owner("backend/app/Modules/Catalog/Services/Example.php") == "TV5"
assert ownership.owner("frontend/src/modules/orders/pages/Example.tsx") == "TV3"
assert ownership.owner("frontend/src/shared/api/client.ts") == "INTEGRATION"
print("PASS: 14 runtime modules in BE/FE, complete ownership, module discovery and scope classification.")
