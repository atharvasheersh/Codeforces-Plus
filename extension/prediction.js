// Estimate Codeforces' two field-wide corrections using the same pool as the
// target competitor. Memoizing integer seeds keeps large standings tractable.
export function predict(field, handle) {
  const target = field.find(
    (row) => row.handle.toLowerCase() === handle.toLowerCase(),
  );
  if (!target)
    throw Error(
      "This handle is absent from the official individual standings.",
    );
  if (field.length < 2)
    throw Error("At least two ranked contestants are needed.");
  const histogram = new Map(),
    memo = new Map();
  for (const row of field)
    histogram.set(row.rating, (histogram.get(row.rating) || 0) + 1);
  const probabilities = new Map();
  function probability(difference) {
    if (!probabilities.has(difference))
      probabilities.set(difference, 1 / (1 + 10 ** (difference / 400)));
    return probabilities.get(difference);
  }
  function seed(rating, ownRating) {
    if (!memo.has(rating)) {
      let total = 1;
      for (const [r, count] of histogram)
        total += count * probability(rating - r);
      memo.set(rating, total);
    }
    return memo.get(rating) - probability(rating - ownRating);
  }
  const deltas = field.map((row) => {
    const midRank = Math.sqrt(row.rank * seed(row.rating, row.rating));
    let low = 1,
      high = 8000;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (seed(mid, row.rating) < midRank) high = mid;
      else low = mid;
    }
    return { row, delta: Math.trunc((low - row.rating) / 2) };
  });
  const sum = (list) => list.reduce((total, x) => total + x.delta, 0);
  const first = Math.trunc(-sum(deltas) / deltas.length) - 1;
  const top = [...deltas]
    .sort((a, b) => b.row.rating - a.row.rating)
    .slice(0, Math.round(4 * Math.sqrt(field.length)));
  const second = Math.max(
    -10,
    Math.min(0, Math.trunc(-(sum(top) / top.length + first))),
  );
  return deltas.find((x) => x.row === target).delta + first + second;
}

export function rankedIndividuals(rows) {
  const field = rows.filter(
    (r) =>
      r.party.participantType === "CONTESTANT" &&
      r.party.members.length === 1 &&
      !r.party.teamId,
  );
  let end = field.length;
  return field.map((r, i) => {
    if (i === 0 || r.rank !== field[i - 1].rank) {
      end = i + 1;
      while (end < field.length && field[end].rank === r.rank) end++;
    }
    return { handle: r.party.members[0].handle, rank: end };
  });
}

// Preserve representation across the scoreboard without fetching tens of
// thousands of profiles. Keep the target, then rerank ties inside the sample.
export function sampleField(field, target, limit = 2000) {
  if (field.length <= limit) return field;
  const step = field.length / limit;
  const indices = Array.from({ length: limit }, (_, i) =>
    Math.floor((i + 0.5) * step),
  );
  const targetIndex = field.indexOf(target);
  const nearest = indices.reduce(
    (best, index, i) =>
      Math.abs(index - targetIndex) < Math.abs(indices[best] - targetIndex)
        ? i
        : best,
    0,
  );
  indices[nearest] = targetIndex;
  const selected = indices.map((i) => field[i]);
  let end = 0;
  return selected.map((row, i) => {
    if (i === end) {
      end = i + 1;
      while (end < selected.length && selected[end].rank === row.rank) end++;
    }
    return { ...row, rank: end };
  });
}
