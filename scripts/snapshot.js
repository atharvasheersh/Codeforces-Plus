import assert from "node:assert/strict";
import { join } from "node:path";
import { ratings } from "../extension/core.js";

export function catalog(payload) {
  assert.equal(payload.status, "OK", payload.comment || "Catalog request failed");
  const problems = payload.result.problems
    .filter(p => p.contestId && typeof p.index === "string" && /^[A-Za-z0-9]{1,12}$/.test(p.index))
    .map(({ contestId, index, name, rating = null, tags }) =>
      ({ contestId, index, name, rating, tags }));
  const present = new Set(problems.map(p => p.rating));
  for (const rating of ratings) assert.ok(present.has(rating), `Missing rating ${rating}`);
  return problems;
}

async function download() {
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch("https://codeforces.com/api/problemset.problems", {
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) throw Error(`Codeforces returned HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt || (response && response.status < 500)) throw error;
      console.warn("Catalog download interrupted. Retrying once…");
      await Bun.sleep(2500);
    }
  }
}

if (import.meta.main) {
  const problems = catalog(await download());
  const output = join(import.meta.dir, "../extension/data/problems.json");
  await Bun.write(output, JSON.stringify({ asOf: new Date().toISOString(), problems }));
  console.log(`Bundled metadata for ${problems.length} problems.`);
}
