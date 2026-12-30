import { items } from "../collection";
import { orderedMatch } from "./sequence";
import orders from "../orders.json";

// Hungarian shortest augmenting paths. Minimize 1 - correlation.
export function assign(scores: Float32Array[], minimum = 0.7) {
  // Every slot can choose its own "unrecognized" column. A weak match
  // must never displace a better match or consume a catalogue entry.
  const size = scores.length;
  const known = scores[0].length;
  const width = known + size;
  const u = new Float64Array(size + 1),
    v = new Float64Array(width + 1);
  const owner = new Int32Array(width + 1),
    from = new Int32Array(width + 1);
  for (let i = 1; i <= size; i++) {
    owner[0] = i;
    let j = 0;
    const used = new Uint8Array(width + 1);
    const costs = new Float64Array(width + 1).fill(Infinity);
    do {
      used[j] = 1;
      const row = owner[j];
      let next = 0,
        step = Infinity;
      for (let k = 1; k <= width; k++) {
        if (used[k]) continue;
        const score =
          k <= known ? scores[row - 1][k - 1] : k === known + row ? minimum : 0;
        const cost = 1 - score - u[row] - v[k];
        if (cost < costs[k]) {
          costs[k] = cost;
          from[k] = j;
        }
        if (costs[k] < step) {
          step = costs[k];
          next = k;
        }
      }
      if (!next)
        throw new Error(
          "Cannot match the grid. Check the corners and scan again.",
        );
      for (let k = 0; k <= width; k++) {
        if (used[k]) {
          u[owner[k]] += step;
          v[k] -= step;
        } else costs[k] -= step;
      }
      j = next;
    } while (owner[j]);
    do {
      const prev = from[j];
      owner[j] = owner[prev];
      j = prev;
    } while (j);
  }
  const assignment = new Array<number>(size).fill(-1);
  for (let j = 1; j <= known; j++) {
    if (owner[j]) assignment[owner[j] - 1] = j - 1;
  }
  return assignment;
}

const pairs = [
  ["dezun-charm", "shadow-priests-chasuble"],
  ["bombastic-ordnance", "explosive-boots"],
].map((pair) => pair.map((id) => items.findIndex((item) => item.id === id)));
export const twin = new Map(
  pairs.flatMap(
    ([a, b]) =>
      [
        [a, b],
        [b, a],
      ] as const,
  ),
);

// Infer which ordering is actually present from the non-duplicate artwork.
// Only compare positions within a group. Never assume a fixed slot for an item.
export function resolvePairs(ids: number[], boundary: number) {
  const names = items.map((i) => i.id);
  const candidates = [
    orders.numeric,
    orders.internal,
    names,
    [...names].sort(),
  ];
  function inversions(rank: number[], onlyTwins: boolean) {
    let bad = 0,
      total = 0;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < (i < boundary ? boundary : ids.length); j++) {
        if (!(rank[ids[i]] >= 0 && rank[ids[j]] >= 0)) continue;
        if ((twin.has(ids[i]) || twin.has(ids[j])) !== onlyTwins) continue;
        if (rank[ids[i]] > rank[ids[j]]) bad++;
        total++;
      }
    }
    return total ? bad / total : 1;
  }
  const ordering = candidates
    .map((order) => {
      const rank = names.map((name) => order.indexOf(name));
      return { rank, error: inversions(rank, false) };
    })
    .sort((a, b) => a.error - b.error)[0];
  const ambiguous = new Set<number>();
  for (const [a, b] of pairs) {
    const i = ids.indexOf(a),
      j = ids.indexOf(b);
    if (i < 0 || j < 0) {
      if (i >= 0 || j >= 0) ambiguous.add(Math.max(i, j));
      continue;
    }
    const before = inversions(ordering.rank, true);
    ids[i] = b;
    ids[j] = a;
    const after = inversions(ordering.rank, true);
    if (before <= after) [ids[i], ids[j]] = [a, b];
    const splitPair = Math.min(i, j) < boundary && Math.max(i, j) >= boundary;
    if (splitPair && (ordering.error > 0.05 || before === after)) {
      ambiguous.add(i);
      ambiguous.add(j);
    }
  }
  return ambiguous;
}

export function reconcile(
  scores: Float32Array[],
  boundary: number,
  ids: number[],
) {
  const names = items.map((i) => i.id);
  const options = [orders.numeric, orders.internal, names, [...names].sort()];
  const sorted = orderedMatch(
    scores,
    boundary,
    options.map((order) => order.map((id) => names.indexOf(id))),
  );
  if (sorted) return { ids: sorted, ambiguous: resolvePairs(sorted, boundary) };
  // If all unknowns are on one side, the remaining catalogue entries
  // have a known collection status even when the artwork is obscured.
  if (ids.length === items.length) {
    const unknown = ids.flatMap((id, i) => (id < 0 ? [i] : []));
    const unused = names.map((_, i) => i).filter((i) => !ids.includes(i));
    if (unknown.length && unknown.length <= 12) {
      const reduced = unknown.map((i) =>
        Float32Array.from(unused, (j) => scores[i][j]),
      );
      const matches = assign(reduced, 0.52);
      matches.forEach((j, k) => {
        if (j >= 0) ids[unknown[k]] = unused[j];
      });
    }
  }
  return { ids, ambiguous: resolvePairs(ids, boundary) };
}
