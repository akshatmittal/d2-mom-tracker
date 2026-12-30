// A complete achievement panel is often two sorted subsequences of the same
// catalogue. Find the best interleaving, without assuming a fixed grid slot.
export function align(
  scores: Float32Array[],
  boundary: number,
  order: number[],
) {
  const n = order.length,
    stride = boundary + 1;
  const dp = new Float64Array((n + 1) * stride).fill(-Infinity);
  const picked = new Uint8Array(dp.length);
  dp[0] = 0;
  for (let k = 0; k < n; k++) {
    for (
      let a = Math.max(0, k - (n - boundary));
      a <= Math.min(boundary, k);
      a++
    ) {
      const pos = k * stride + a,
        b = boundary + k - a,
        id = order[k];
      if (a < boundary) {
        const next = pos + stride + 1,
          value = dp[pos] + scores[a][id];
        if (value > dp[next]) {
          dp[next] = value;
          picked[next] = 1;
        }
      }
      if (b < n) {
        const next = pos + stride,
          value = dp[pos] + scores[b][id];
        if (value > dp[next]) {
          dp[next] = value;
          picked[next] = 0;
        }
      }
    }
  }
  const ids = new Array<number>(n);
  let a = boundary,
    b = n;
  for (let k = n; k > 0; k--) {
    const take = picked[k * stride + a];
    ids[take ? --a : --b] = order[k - 1];
  }
  return { ids, score: dp[dp.length - 1] };
}

// Never force a sort on other locales or an unfamiliar game patch. Require
// agreement with the high-confidence artwork and a near-optimal total score.
export function orderedMatch(
  scores: Float32Array[],
  boundary: number,
  orders: number[][],
) {
  if (!scores.length || scores.length !== scores[0].length) return;
  const best = orders
    .filter(
      (o) =>
        o.length === scores.length &&
        new Set(o).size === o.length &&
        !o.includes(-1),
    )
    .map((o) => align(scores, boundary, o))
    .sort((a, b) => b.score - a.score)[0];
  if (!best) return;
  let anchors = 0,
    loss = 0;
  for (const [i, id] of best.ids.entries()) {
    const top = Math.max(...scores[i]),
      delta = top - scores[i][id];
    if (top > 0.78 && delta > 0.12) return;
    if (top > 0.74 && delta < 0.03) anchors++;
    loss += delta;
  }
  if (anchors >= scores.length * 0.72 && loss < scores.length * 0.009)
    return best.ids;
}
