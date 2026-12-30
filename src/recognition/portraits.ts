import features from "./features.json";
import { heroes } from "../collection";
import { assign } from "./assign";

// The achievement uses square minimap glyphs, grouped into two rows of
// fifteen plus one. Their order changes when a hero is cleared.
const side = 12,
  count = 31;
const refs = heroes.map((h) =>
  Float32Array.from(
    features[h.name as keyof typeof features],
    (v) => v / (side * 30),
  ),
);
function recognize({ width: w, height: h, data }: ImageData) {
  // Summed area table for box-filtered features at arbitrary UI scales.
  const stride = w + 1;
  const integral = new Uint32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) {
      const k = 4 * (y * w + x);
      sum += Math.round(
        0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2],
      );
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + sum;
    }
  }
  const patch = new Float32Array(side * side),
    xs = new Int32Array(side + 1);
  function read(x: number, y: number, d: number) {
    let sum = 0,
      sq = 0,
      n = 0;
    for (let j = 0; j <= side; j++)
      xs[j] = Math.max(0, Math.min(w, Math.round(x + d * (j / side - 0.5))));
    let a = Math.max(0, Math.round(y - d / 2)) * stride;
    for (let j = 1; j <= side; j++) {
      const b = Math.min(h, Math.round(y + d * (j / side - 0.5))) * stride;
      if (b <= a) return false;
      for (let k = 1; k <= side; k++) {
        const l = xs[k - 1],
          r = xs[k];
        if (l === r) return false;
        const v =
          (integral[b + r] -
            integral[b + l] -
            integral[a + r] +
            integral[a + l]) /
          (((b - a) / stride) * (r - l));
        sum += v;
        sq += v * v;
        patch[n++] = v;
      }
      a = b;
    }
    const norm = Math.sqrt(sq - (sum * sum) / n);
    if (!(norm > side * 7)) return false;
    for (let i = 0; i < n; i++) patch[i] = (patch[i] - sum / n) / norm;
    return true;
  }
  function best(x: number, y: number, d: number, scores?: Float32Array) {
    if (!read(x, y, d)) return 0;
    let high = 0;
    for (let j = 0; j < refs.length; j++) {
      const ref = refs[j];
      let s = 0;
      for (let i = 0; i < patch.length; i++) s += ref[i] * patch[i];
      if (scores) scores[j] = Math.max(scores[j], s);
      high = Math.max(high, s);
    }
    return high;
  }
  type Fit = { x: number; y: number; d: number; score: number };
  let fit: Fit = { x: 0, y: 0, d: 0, score: 0 };
  // Find the two vertically aligned anchors at the left edge. Checking
  // all 31 candidates only after these agree avoids dashboard false hits.
  const limit = Math.min(w / 14.75, h / 2.78);
  for (let d = limit; d >= Math.max(16, limit / 5); d /= 1.04) {
    if (fit.score > 3.9 && d < fit.d * 0.94) break;
    const step = d * 0.075;
    for (let y = 0.45 * d; y < h - 2.38 * d; y += step)
      for (let x = 0.45 * d; x < w - 14.3 * d; x += step) {
        // Icon centers have contrast. Skip background and letterbox areas.
        // Even on a full-screen capture the panel has a flat background
        // in the gutters. Reject samples cutting through UI or glyphs.
        const lum = (u: number, v: number) =>
          data[4 * (Math.round(v) * w + Math.round(u)) + 1];
        const bg = lum(x - 0.46 * d, y);
        if (
          bg > 100 ||
          Math.abs(lum(x + 0.51 * d, y) - bg) > 30 ||
          Math.abs(lum(x + 0.51 * d, y + d) - bg) > 30 ||
          Math.abs(lum(x + 0.5 * d, y + 0.5 * d) - bg) > 30
        )
          continue;
        const a = best(x, y, d);
        if (a < 0.63) continue;
        const b = best(x, y + d, d);
        if (b < 0.58) continue;
        const score =
          a +
          b +
          best(x, y + 2 * d, d) +
          best(x + d, y, d) +
          best(x + d, y + d, d);
        if (score > fit.score) fit = { x, y, d, score };
      }
  }
  if (!fit.d) return [];
  const anchor = fit;
  fit = { ...fit, score: 0 };
  // A 1% pitch error shifts the final column by several pixels. Fit both
  // ends of the two complete rows before refining each glyph individually.
  for (let k = -16; k <= 16; k++) {
    const d = anchor.d * (1 + k * 0.003);
    for (let u = -3; u <= 3; u++)
      for (let v = -3; v <= 3; v++) {
        const x = anchor.x + u * d * 0.02,
          y = anchor.y + v * d * 0.02;
        let score = 0;
        for (const i of [0, 7, 14, 15, 22, 29, 30])
          score += best(x + (i % 15) * d, y + Math.floor(i / 15) * d, d);
        if (score > fit.score) fit = { x, y, d, score };
      }
  }
  const { d } = fit;
  const colors: number[] = [];
  const scores = Array.from({ length: count }, (_, i) => {
    const x = fit.x + (i % 15) * d,
      y = fit.y + Math.floor(i / 15) * d;
    const scores = new Float32Array(count);
    for (const s of [0.96, 1, 1.04])
      for (let u = -2; u <= 2; u++)
        for (let v = -2; v <= 2; v++)
          best(x + u * d * 0.022, y + v * d * 0.022, d * s, scores);
    let c = 0,
      n = 0;
    for (let j = Math.round(y - 0.32 * d); j < y + 0.32 * d; j++)
      for (let k = Math.round(x - 0.32 * d); k < x + 0.32 * d; k++) {
        const p = 4 * (j * w + k);
        c +=
          Math.max(data[p], data[p + 1], data[p + 2]) -
          Math.min(data[p], data[p + 1], data[p + 2]);
        n++;
      }
    colors.push(c / n);
    return scores;
  });
  const ids = assign(scores, 0.55);
  if (ids.filter((id) => id >= 0).length < 24) return [];
  // Progress is a contiguous prefix. Find the most strongly supported split.
  let evidence = 0,
    peak = 0,
    boundary = 0;
  colors.forEach((c, i) => {
    evidence += Math.max(-1, Math.min(1, (c - 14) / 8));
    if (evidence > peak) {
      peak = evidence;
      boundary = i + 1;
    }
  });
  return ids.flatMap((id, i) =>
    id < 0
      ? []
      : [
          {
            id,
            cleared: i < boundary,
            score: scores[i][id],
            uncertain: Math.abs(colors[i] - 14) < 6 || scores[i][id] < 0.75,
          },
        ],
  );
}
self.onmessage = ({ data }) => self.postMessage(recognize(data.full));
