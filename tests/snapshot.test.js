import { expect, test } from "bun:test";
import { ratings } from "../extension/core.js";
import { catalog } from "../scripts/snapshot.js";

const rows = ratings.map((rating, i) => ({
  contestId: i + 1, index: "A", name: "Example", rating, tags: ["math"],
}));
const response = problems => ({ status: "OK", result: { problems } });

test("catalog keeps only routable problems and offline metadata", () => {
  const problems = catalog(response([
    ...rows,
    { ...rows[0], contestId: null },
    { ...rows[0], index: "../A" },
    { ...rows[0], index: "B1", rating: undefined, points: 100 },
  ]));
  expect(problems).toEqual([...rows, { ...rows[0], index: "B1", rating: null }]);
});

test("catalog rejects API errors and incomplete difficulty coverage", () => {
  expect(() => catalog({ status: "FAILED", comment: "Unavailable" })).toThrow("Unavailable");
  expect(() => catalog(response(rows.slice(1)))).toThrow("Missing rating 800");
});
