// Regression tests for: next@16.4.2 upgrade
const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");

const nextPackage = require(
  path.resolve(path.dirname(require.resolve("next")), "../..", "package.json"),
);

test("Next.js resolves from the requested security-patched release", () => {
  assert.equal(nextPackage.version, "16.4.6");
});
