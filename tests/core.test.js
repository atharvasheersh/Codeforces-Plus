import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  clusters,
  csv,
  idOf,
  ratings,
  stats,
  suggest,
  summarize,
} from "../extension/core.js";
import {
  predict,
  rankedIndividuals,
  sampleField,
} from "../extension/prediction.js";
const p = (n, r, t = ["math"]) => ({
  contestId: n,
  index: "A",
  name: "Problem " + n,
  rating: r,
  tags: t,
});
const pool = [p(1, 800), p(2, 800), p(3, 900), p(4, 1200), p(5, 2200)];
test("bundled catalog has unique routable problems at all 15 ratings", () => {
  const { problems } = JSON.parse(
    readFileSync(new URL("../extension/data/problems.json", import.meta.url)),
  );
  assert.equal(new Set(problems.map(idOf)).size, problems.length);
  for (const r of ratings) assert.ok(problems.some((p) => p.rating === r));
  assert.ok(
    problems.every(
      (p) => p.name && p.tags && p.contestId && /^[A-Za-z0-9]+$/.test(p.index),
    ),
  );
});
test("exact picks exclude accepted and saved, with no difficulty fallback", () => {
  assert.equal(suggest(pool, { solved: [pool[0]] }, [], 800).problem, pool[1]);
  assert.equal(suggest(pool, { solved: [pool[0]] }, [pool[1]], 800), null);
  assert.equal(suggest(pool, null, [], 2200).problem, pool[4]);
  assert.throws(() => suggest(pool, null, [], 2250));
  assert.equal(
    suggest([p(6, 2300), p(7, null), p(8, 800, ["*special"])], null, [], null),
    null,
  );
});
test("rotation and cold start", () => {
  assert.equal(
    suggest(pool, null, [], null, [idOf(pool[0])], () => 0).problem,
    pool[1],
  );
  assert.ok(suggest(pool, null, [], 800, pool.map(idOf)));
});
test("personalized target and clusters", () => {
  const seed = p(9, 800, ["dp", "graphs"]);
  assert.equal(clusters([seed, seed, p(19, 800, ["strings"])]).length, 2);
  const match = p(32, 900, ["dp", "graphs"]);
  assert.equal(
    suggest([...pool, match], { solved: [seed] }, [], null, [], () => 0)
      .problem,
    match,
  );
  assert.equal(
    suggest(pool, { rating: 3400, solved: [] }, [], null).target,
    2200,
  );
});
test("difficulty uses the larger recent window and weights newer solves", () => {
  const now = Math.floor(Date.now() / 1000);
  const solves = Array.from({ length: 40 }, (_, i) => ({
    ...p(100 + i, i < 9 ? 1400 : 800),
    solvedAt: now - i * 3600,
  }));
  const catalog = [p(90, 900), p(91, 1500)];
  const target = (solved) => suggest(catalog, { solved }, [], null).target;
  assert.equal(target(solves.slice(0, 20)), 1500);
  assert.equal(target(solves), 900);
  assert.equal(target(solves.map(({ solvedAt, ...problem }) => problem)), 1500);
  assert.equal(
    target(
      solves.map((problem, i) => ({
        ...problem,
        solvedAt: i >= 20 ? problem.solvedAt - 31 * 86400 : problem.solvedAt,
      })),
    ),
    1500,
  );
  assert.equal(target(solves.slice(20, 23)), 900);
});
test("submissions across pages and contests are deduplicated", () => {
  const solved = new Map(),
    attempted = new Map();
  const sub = (problem, verdict, creationTimeSeconds) => ({
    problem,
    verdict,
    creationTimeSeconds,
  });
  summarize(
    [
      sub(pool[0], "WRONG_ANSWER"),
      sub(pool[2], "OK", 300),
      sub(pool[3], "TESTING"),
    ],
    solved,
    attempted,
  );
  summarize(
    [
      sub(pool[0], "OK"),
      sub(pool[2], "WRONG_ANSWER"),
      sub(pool[2], "OK", 100),
      sub(pool[1], "TIME_LIMIT_EXCEEDED"),
    ],
    solved,
    attempted,
  );
  assert.equal(solved.size, 2);
  assert.equal(solved.get(idOf(pool[2])).solvedAt, 100);
  assert.deepEqual([...attempted.keys()], [idOf(pool[1])]);
  assert.deepEqual(stats([...solved.values()]), {
    difficulties: [
      [800, 1],
      [900, 1],
    ],
    tags: [["math", 2]],
  });
});
test("CSV quotes cells and neutralizes spreadsheet formulas", () => {
  const row = { ...pool[0], name: '=sum("x,y")', stage: "Reviewed" };
  const output = csv([row], [row]);
  assert.match(output, /"'=sum\(""x,y""\)"/);
  assert.match(output, /"Solved"/);
});
test("forecast is ordered, finite, case insensitive and fails with no target", () => {
  const field = Array.from({ length: 20 }, (_, i) => ({
    handle: "p" + i,
    rating: 1500,
    rank: i + 1,
  }));
  assert.ok(predict(field, "P0") > 0);
  assert.ok(predict(field, "p19") < 0);
  assert.throws(() => predict(field, "absent"));
  assert.throws(() => predict(field.slice(0, 1), "p0"));
});
test("predictor excludes unofficial rows and teams and uses end of tied group", () => {
  const row = (h, rank, type = "CONTESTANT") => ({
    rank,
    party: { participantType: type, members: [{ handle: h }] },
  });
  assert.deepEqual(
    rankedIndividuals([
      row("v", 1, "VIRTUAL"),
      row("a", 2),
      row("b", 2),
      row("c", 4),
    ]).map((x) => x.rank),
    [2, 2, 3],
  );
});
test("large fields retain the target and scale tied ranks to the sample", () => {
  const field = Array.from({ length: 7501 }, (_, i) => ({
    handle: "p" + i,
    rank: i < 3750 ? 3750 : 7501,
  }));
  const sample = sampleField(field, field.at(-1));
  assert.equal(sample.length, 2000);
  assert.deepEqual(sample.at(-1), { handle: "p7500", rank: 2000 });
  assert.equal(sample[0].rank, 1000);
  assert.equal(new Set(sample.map((p) => p.handle)).size, 2000);
});
