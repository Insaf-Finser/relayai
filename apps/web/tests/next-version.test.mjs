// Regression test for the Next.js security-patched release.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const nextEntry = fileURLToPath(import.meta.resolve("next"));
const nextPackagePath = path.resolve(
  path.dirname(nextEntry),
  "../..",
  "package.json",
);
const nextPackage = JSON.parse(await readFile(nextPackagePath, "utf8"));

test("Next.js resolves from the requested security-patched release", () => {
  assert.equal(nextPackage.version, "16.4.6");
});