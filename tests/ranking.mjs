import { test } from "node:test";
import assert from "node:assert/strict";
import { heroes, items, empty, rank, pools } from "../src/collection.ts";

test("every active souvenir belongs to a hero and pools do not overlap", () => {
  assert.equal(heroes.length, 31);
  assert.equal(items.length, 184);
  const ids = new Set(items.map((i) => i.id));
  assert.equal(ids.size, 184);
  const used = new Set();
  for (const h of heroes) {
    const pool = pools.flatMap((k) => h[k]);
    assert.equal(new Set(pool).size, pool.length);
    pool.forEach((i) => used.add(i));
  }
  assert.deepEqual(used, ids);
});
test("empty and complete collections", () => {
  assert.ok(rank(empty, "Balanced").every((r) => r.chance === 1));
  assert.ok(
    rank({ ...empty, souvenirs: items.map((i) => i.id) }, "Souvenirs").every(
      (r) => r.chance === 0,
    ),
  );
});
test("one remaining exclusive is only offered to its owner", () => {
  const h = heroes[0];
  const souvenirs = items.map((i) => i.id).filter((i) => i !== h.exclusive[0]);
  const progress = { souvenirs, heroes: [h.name] };
  const [best, ...others] = rank(progress, "Souvenirs");
  assert.equal(best.hero.name, h.name);
  assert.equal(best.chance, 1 / h.exclusive.length);
  assert.ok(others.every((r) => r.chance === 0));
  assert.equal(rank(progress, "Hero clears").at(-1).hero.name, h.name);
});
test("balanced mode rewards uncleared heroes without changing probabilities", () => {
  const h = heroes[0];
  const rows = rank({ ...empty, heroes: [h.name] }, "Balanced");
  assert.equal(rows.at(-1).hero.name, h.name);
  assert.equal(rows[0].score, 1.25);
  assert.equal(rows[0].chance, 1);
});
