import assert from "node:assert/strict";
import { join } from "node:path";
import { unzipSync, zipSync } from "fflate";
import manifest from "../extension/manifest.json";
import pkg from "../package.json";

assert.equal(manifest.version, pkg.version, "Update both release versions");
const root = join(import.meta.dir, "..");
// Keep development scripts, tests and the prototype out of the store archive.
const files = new Set([
  "manifest.json", manifest.background.service_worker, "worker.js",
  "api.js", "core.js", "prediction.js", "content.js", "site.js",
  "quick-submit.js", "site-style.js", "ui.js", "popup.html", "popup.js",
  "popup.css", "notification.html", "notification.js", "data/problems.json",
  ...Object.values(manifest.icons),
]);
const entries = {};
for (const name of [...files].sort()) {
  entries[name] = await Bun.file(join(root, "extension", name)).bytes();
}
// ZIP timestamps are local calendar fields. Fix them independently of timezone.
const archive = zipSync(entries, { level: 6, mtime: new Date(2026, 0, 1) });
const output = join(root, "dist", `codeforces-plus-${manifest.version}.zip`);
await Bun.write(output, archive, { createPath: true });
const unpacked = unzipSync(await Bun.file(output).bytes());
assert.deepEqual(Object.keys(unpacked), Object.keys(entries));
for (const name of files) assert.deepEqual(unpacked[name], entries[name], name);
console.log(`Verified ${files.size} files in ${output}`);
