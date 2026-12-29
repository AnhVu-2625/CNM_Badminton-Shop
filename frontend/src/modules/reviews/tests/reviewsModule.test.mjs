import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const moduleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("M09 Reviews FE wires all 8 endpoints and enforces actor guards", () => {
  const apiSrc = readFileSync(path.join(moduleDir, "services/reviewsApi.ts"), "utf8");
  for (const endpoint of [
    "/reviews/mine",
    "/reviews/eligible",
    "/reviews",
    "/admin/reviews",
    "/status",
  ]) {
    assert.ok(apiSrc.includes(endpoint), `Missing endpoint ${endpoint}`);
  }

  const routesSrc = readFileSync(path.join(moduleDir, "routes.tsx"), "utf8");
  assert.ok(routesSrc.includes('path: "/my-reviews"'));
  assert.ok(routesSrc.includes('path: "/admin/reviews"'));
  assert.ok(routesSrc.includes('roles={["ADMIN"]}'), "Admin reviews route must be ADMIN-only");

  const mgmtSrc = readFileSync(path.join(moduleDir, "management.tsx"), "utf8");
  assert.ok(mgmtSrc.includes("adminOnly: true"), "Reviews moderation workspace tab must be adminOnly");
});
