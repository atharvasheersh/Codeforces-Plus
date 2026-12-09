import { compact, idOf, validId, summarize } from "./core.js";
import { predict, rankedIndividuals, sampleField } from "./prediction.js";

const cache = chrome.storage.local;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let tail = Promise.resolve(),
  lastRequest = 0;
async function request(method, params) {
  const query = new URLSearchParams(params);
  for (let attempt = 0; attempt < 2; attempt++) {
    await delay(Math.max(0, lastRequest + 2150 - Date.now()));
    lastRequest = Date.now();
    let res;
    try {
      res = await fetch("https://codeforces.com/api/" + method + "?" + query, {
        credentials: "omit",
        signal: AbortSignal.timeout(25000),
      });
    } catch {
      throw Error(
        "Could not reach Codeforces. Check your connection and try again.",
      );
    }
    const payload = await res.json().catch(() => null);
    if (payload?.status === "OK") return payload.result;
    if (
      !attempt &&
      (res.status === 429 || /limit exceeded/i.test(payload?.comment || ""))
    ) {
      await delay(2300);
      continue;
    }
    throw Error(
      String(
        payload?.comment ||
          "Codeforces returned HTTP " + res.status + ". Try again later.",
      ).slice(0, 260),
    );
  }
}
export function api(method, params = {}) {
  const run = tail.then(() => request(method, params));
  tail = run.catch(() => {});
  return run;
}
let snapshot;
export async function catalog() {
  const { catalogCache } = await cache.get("catalogCache");
  if (catalogCache) return catalogCache;
  snapshot ??= fetch(chrome.runtime.getURL("data/problems.json")).then((r) =>
    r.json(),
  );
  return snapshot;
}
export async function refreshCatalog() {
  const { problems } = await api("problemset.problems");
  const eligible = problems.filter((p) => validId(idOf(p))).map(compact);
  if (!eligible.length) throw Error("Codeforces returned an empty catalog.");
  const asOf = new Date().toISOString();
  await cache.set({ catalogCache: { asOf, problems: eligible } });
  return asOf;
}
export async function loadProfile(handle) {
  if (!/^[\w.\-]{1,24}$/.test(handle))
    throw Error("Enter a valid Codeforces handle.");
  const [user] = await api("user.info", { handles: handle });
  const solved = new Map(),
    attempted = new Map();
  for (let from = 1; ; from += 1000) {
    const batch = await api("user.status", {
      handle: user.handle,
      from,
      count: 1000,
    });
    summarize(batch, solved, attempted);
    if (batch.length < 1000) break;
  }
  return {
    handle: user.handle,
    rating: user.rating ?? null,
    rank: user.rank || "Unrated",
    solved: [...solved.values()].sort(
      (a, b) => (b.solvedAt ?? 0) - (a.solvedAt ?? 0),
    ),
    attempted: [...attempted.values()],
    updated: Date.now(),
  };
}
let fetchingContests;
export async function contests() {
  const { contestCache } = await cache.get("contestCache");
  if (contestCache && Date.now() - contestCache.updated < 5 * 60000)
    return contestCache;
  if (fetchingContests) return fetchingContests;
  fetchingContests = (async () => {
    const list = await api("contest.list", { gym: false });
    const items = list
      .filter(
        (c) =>
          c.phase !== "FINISHED" ||
          Date.now() / 1000 <
            c.startTimeSeconds + c.durationSeconds + 7 * 86400,
      )
      .map(({ id, name, startTimeSeconds, durationSeconds, phase }) => ({
        id,
        name,
        startTimeSeconds,
        durationSeconds,
        phase,
      }))
      .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);
    const fresh = { updated: Date.now(), items };
    await cache.set({ contestCache: fresh });
    return fresh;
  })()
    .catch((e) => {
      if (contestCache) return { ...contestCache, stale: true };
      throw e;
    })
    .finally(() => {
      fetchingContests = null;
    });
  return fetchingContests;
}
export async function forecast(contestId, handle) {
  if (!/^[1-9]\d{0,5}$/.test(contestId) || !/^[\w.\-]{1,24}$/.test(handle))
    throw Error("Enter a contest ID and a handle.");
  const history = await api("user.rating", { handle });
  const official = history.find((r) => r.contestId === Number(contestId));
  if (official)
    return {
      official: true,
      before: official.oldRating,
      after: official.newRating,
      rank: official.rank,
      name: official.contestName,
    };
  const { rows, contest } = await api("contest.standings", { contestId });
  if (
    /unrated|practice|challenge/i.test(contest.name) ||
    contest.type === "IOI"
  )
    throw Error("A rated individual contest is required.");
  if (
    contest.phase === "FINISHED" &&
    Date.now() / 1000 - contest.startTimeSeconds - contest.durationSeconds >
      3 * 86400
  )
    throw Error(
      "No official rating change was found for this handle in this contest.",
    );
  const individuals = rankedIndividuals(rows);
  const standing = individuals.find(
    (r) => r.handle.toLowerCase() === handle.toLowerCase(),
  );
  if (!standing)
    throw Error(
      "This handle is absent from the official individual standings.",
    );
  const field = sampleField(individuals, standing);
  const target = field.find((r) => r.handle === standing.handle);
  // Request only participants in the field. Keep GET URLs within typical limits.
  for (let i = 0; i < field.length; i += 250) {
    const batch = field.slice(i, i + 250);
    const users = await api("user.info", {
      handles: batch.map((r) => r.handle).join(";"),
    });
    const byHandle = new Map(
      users.map((u) => [u.handle.toLowerCase(), u.rating]),
    );
    for (const row of batch) {
      if (!byHandle.has(row.handle.toLowerCase()))
        throw Error("Participant ratings changed. Try again.");
      row.rating = byHandle.get(row.handle.toLowerCase()) ?? 1400;
    }
  }
  const bonuses = [500, 350, 250, 150, 100, 50];
  const before = history.at(-1)?.newRating ?? 0;
  target.rating =
    before + bonuses.slice(history.length).reduce((a, b) => a + b, 0);
  const delta = predict(field, handle) + (bonuses[history.length] || 0);
  return {
    official: false,
    before,
    after: before + delta,
    rank: standing.rank,
    name: contest.name,
    field: field.length,
    total: individuals.length,
  };
}
