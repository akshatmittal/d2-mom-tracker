import { test } from "node:test";
import assert from "node:assert/strict";
import { align, orderedMatch } from "../src/recognition/sequence.ts";
import { heroes } from "../src/collection.ts";
import glyphs from "../src/recognition/features.json" with { type: "json" };

test("each hero has its own normalized square glyph", () => {
  assert.deepEqual(
    Object.keys(glyphs).sort(),
    heroes.map((h) => h.name).sort(),
  );
  assert.equal(new Set(Object.values(glyphs).map((g) => g.join())).size, 31);
  for (const glyph of Object.values(glyphs)) assert.equal(glyph.length, 144);
});
const order = Array.from({ length: 16 }, (_, i) => i);
const matrix = (ids) =>
  ids.map((id) => Float32Array.from(order, (k) => (id === k ? 0.96 : 0.12)));
test("align groups with an obscured icon and repeated artwork", () => {
  const ids = [0, 2, 3, 7, 10, 11, 15, 1, 4, 5, 6, 8, 9, 12, 13, 14];
  const scores = matrix(ids);
  scores[3].fill(0.3);
  scores[2][12] = scores[13][3] = 0.96;
  assert.deepEqual(orderedMatch(scores, 7, [order]), ids);
});
test("do not force an unfamiliar order or incomplete grid", () => {
  assert.equal(orderedMatch(matrix(order.toReversed()), 6, [order]), undefined);
  assert.equal(orderedMatch(matrix(order.slice(1)), 6, [order]), undefined);
});
test("support zero and full completion", () => {
  for (const n of [0, 16])
    assert.deepEqual(align(matrix(order), n, order).ids, order);
});
