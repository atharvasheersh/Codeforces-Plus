export const ratings = Array.from({ length: 15 }, (_, i) => 800 + 100 * i);
export const idOf = (p) => p.contestId + "/" + p.index;
export const validId = (id) => /^\d{1,9}\/[A-Za-z0-9]{1,12}$/.test(id);
export const problemUrl = (p) =>
  "https://codeforces.com/" +
  (p.contestId >= 100000 ? "gym/" : "contest/") +
  p.contestId +
  "/problem/" +
  p.index;
export const compact = (p) => ({
  contestId: p.contestId,
  index: p.index,
  name: p.name,
  rating: p.rating ?? null,
  tags: p.tags || [],
});

export function summarize(submissions, solved, attempted) {
  for (const s of submissions) {
    const p = s.problem;
    if (!p?.contestId || !validId(idOf(p))) continue;
    const id = idOf(p);
    if (s.verdict === "OK") {
      const previous = solved.get(id);
      const solvedAt = s.creationTimeSeconds;
      if (!previous) solved.set(id, { ...compact(p), solvedAt });
      else if (
        Number.isFinite(solvedAt) &&
        (!Number.isFinite(previous.solvedAt) || solvedAt < previous.solvedAt)
      )
        previous.solvedAt = solvedAt;
      attempted.delete(id);
    } else if (
      s.verdict &&
      s.verdict !== "TESTING" &&
      s.verdict !== "SKIPPED" &&
      !solved.has(id)
    ) {
      attempted.set(id, attempted.get(id) ?? compact(p));
    }
  }
}

function overlap(a, b) {
  const shared = a.filter((t) => b.includes(t)).length;
  return shared / (a.length + b.length - shared || 1);
}

// Online clusters of recent practice tags. A cluster's representative consists
// of the tags present in at least half its members.
export function clusters(problems) {
  const groups = [];
  for (const p of problems) {
    if (!p.tags.length) continue;
    let best,
      similarity = 0;
    for (const g of groups) {
      const score = overlap(p.tags, g.tags);
      if (score > similarity) {
        best = g;
        similarity = score;
      }
    }
    if (similarity < 0.35) {
      best = { counts: new Map(), size: 0, tags: [] };
      groups.push(best);
    }
    best.size++;
    for (const t of p.tags) best.counts.set(t, (best.counts.get(t) || 0) + 1);
    best.tags = [...best.counts]
      .filter(([, n]) => n * 2 >= best.size)
      .map(([t]) => t);
  }
  return groups;
}

function practiceRating(solved) {
  const cutoff = Date.now() / 1000 - 30 * 86400;
  const weights = new Map();
  let total = 0;
  // Synced solves are ordered newest first. Older profiles retain their
  // stored order and can use the 20-solve window until the next sync.
  for (const [position, problem] of solved.entries()) {
    if (position >= 20 && !(problem.solvedAt >= cutoff)) break;
    if (!Number.isFinite(problem.rating)) continue;
    const weight = 2 ** (-position / 20);
    weights.set(problem.rating, (weights.get(problem.rating) ?? 0) + weight);
    total += weight;
  }
  let cumulative = 0;
  for (const [rating, weight] of [...weights].sort(([a], [b]) => a - b)) {
    cumulative += weight;
    if (cumulative > total / 2) return rating;
  }
}

export function suggest(
  catalog,
  profile,
  saved,
  exact,
  recent = [],
  random = Math.random,
) {
  if (exact != null && !ratings.includes(exact))
    throw Error("Choose a rating from 800 to 2200.");
  const solved = profile?.solved ?? [];
  const savedRatings = saved
    .slice(0, 12)
    .map((p) => p.rating)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const baseline =
    (exact == null ? practiceRating(solved) : undefined) ??
    profile?.rating ??
    savedRatings[Math.floor(savedRatings.length / 2)] ??
    700;
  const target =
    exact ??
    Math.min(2200, Math.max(800, Math.round(baseline / 100) * 100 + 100));
  const exclude = new Set([...solved, ...saved].map(idOf));
  const candidates = catalog.filter(
    (p) =>
      ratings.includes(p.rating) &&
      !p.tags.includes("*special") &&
      !exclude.has(idOf(p)) &&
      (exact == null || p.rating === exact),
  );
  if (!candidates.length) return null;
  const history = new Set(recent);
  const unseen = candidates.filter((p) => !history.has(idOf(p)));
  const groups =
    exact == null
      ? clusters([...saved.slice(0, 12), ...solved.slice(0, 30)])
      : [];
  let winner,
    best = -Infinity,
    label;
  for (const p of unseen.length ? unseen : candidates) {
    let affinity = 0,
      common;
    for (const g of groups) {
      const score = overlap(p.tags, g.tags) * Math.min(1, 0.6 + g.size / 10);
      if (score > affinity) {
        affinity = score;
        common = p.tags.find((t) => g.tags.includes(t));
      }
    }
    const value =
      -Math.abs(p.rating - target) / 100 +
      affinity +
      random() * (exact == null ? 0.42 : 1);
    if (value > best) {
      best = value;
      winner = p;
      label = common;
    }
  }
  const reason =
    exact != null
      ? "Matches your selected rating."
      : label
        ? "Similar to your recent " + label + " practice."
        : profile || saved.length
          ? "Chosen around your practice target of " + target + "."
          : "An entry-level pick to start your practice.";
  return { problem: winner, reason, target };
}

export function stats(problems) {
  const difficulties = new Map(),
    tags = new Map();
  for (const p of problems) {
    if (p.rating != null)
      difficulties.set(p.rating, (difficulties.get(p.rating) || 0) + 1);
    for (const t of p.tags) tags.set(t, (tags.get(t) || 0) + 1);
  }
  return {
    difficulties: [...difficulties].sort((a, b) => a[0] - b[0]),
    tags: [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
}

export function csv(saved, solved) {
  const accepted = new Set(solved.map(idOf));
  const rows = [
    ["Contest", "Index", "Problem", "Rating", "Tags", "Status", "URL"],
    ...saved.map((p) => [
      p.contestId,
      p.index,
      p.name,
      p.rating,
      p.tags.join(" | "),
      accepted.has(idOf(p)) ? "Solved" : p.stage,
      problemUrl(p),
    ]),
  ];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((cell) => {
            let value = String(cell ?? "");
            if (/^\s*[=+@-]|^[\t\r\n]/.test(value)) value = "'" + value;
            return '"' + value.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
