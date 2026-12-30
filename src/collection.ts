import catalogue from "./catalogue.json" with { type: "json" };
export const items = catalogue.items.map((item, index) => ({ ...item, index }));
export const heroes = catalogue.heroes.map((h, index) => ({ ...h, index }));
export type Hero = (typeof heroes)[number];
export type Progress = { heroes: string[]; souvenirs: string[] };
export const empty: Progress = { heroes: [], souvenirs: [] };
export const modes = ["Balanced", "Souvenirs", "Hero clears"] as const;
export type Mode = (typeof modes)[number];
export const pools = ["exclusive", "main", "flex"] as const;
export function rank(progress: Progress, mode: Mode) {
  const found = new Set(progress.souvenirs);
  return heroes
    .map((hero) => {
      const cleared = progress.heroes.includes(hero.name);
      const missing = pools.map((p) => hero[p].filter((id) => !found.has(id)));
      const chance =
        1 -
        missing.reduce(
          (acc, list, i) => acc * (1 - list.length / hero[pools[i]].length),
          1,
        );
      const expected = missing.reduce(
        (s, list, i) => s + list.length / hero[pools[i]].length,
        0,
      );
      const score =
        chance +
        (cleared || mode === "Souvenirs" ? 0 : mode === "Balanced" ? 0.25 : 2);
      return { hero, cleared, missing, chance, score, expected };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.expected - a.expected ||
        b.missing.flat().length - a.missing.flat().length ||
        a.hero.name.localeCompare(b.hero.name),
    );
}
