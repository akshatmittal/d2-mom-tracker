import { heroes, items } from "./collection";
import { pixels, decode } from "./recognition/images";
import type { Scan } from "./recognition/match";
import SouvenirWorker from "./recognition/worker?worker";
import PortraitWorker from "./recognition/portraits?worker";
export type Kind = "souvenirs" | "heroes";
export async function scan(file: File, kind: Kind, signal: AbortSignal) {
  const url = URL.createObjectURL(file);
  try {
    const [source, sheet] = await Promise.all([
      decode(url),
      kind === "heroes"
        ? null
        : decode(import.meta.env.BASE_URL + "souvenirs.png"),
    ]);
    if (signal.aborted) throw Error("Cancelled");
    const full = pixels(source, 4100, 2200),
      atlas = sheet && pixels(sheet, 512, 384);
    const worker =
      kind === "heroes" ? new PortraitWorker() : new SouvenirWorker();
    try {
      return await new Promise<{
        selected: string[];
        note: string;
        review: string[];
      }>((resolve, reject) => {
        signal.onabort = () => reject(Error("Cancelled"));
        worker.onerror = () =>
          reject(Error("Unable to scan. Try a sharper crop."));
        worker.onmessage = ({ data }) => {
          if (data.error)
            return reject(
              Error(
                "Could not recognize the grid. Include all 12 columns and the full last row.",
              ),
            );
          if (kind === "heroes") {
            const hits = data as {
              id: number;
              cleared: boolean;
              uncertain: boolean;
            }[];
            if (!hits.length)
              return reject(
                Error(
                  "No portraits recognized. Crop to the hero grid or mark clears manually.",
                ),
              );
            resolve({
              selected: hits
                .filter((x) => x.cleared)
                .map((x) => heroes[x.id].name),
              review: heroes
                .filter((_, i) => !hits.some((x) => x.id === i && !x.uncertain))
                .map((h) => h.name),
              note:
                hits.length +
                " of 31 icons detected. Check the selections against your D5+ count.",
            });
          } else {
            const { matches, boundary, counter } = data.result as Scan;
            const uncertain = matches.filter((m) => m.reason);
            const missingOnly = matches.every(
              (m, i) =>
                !m.reason ||
                (i >= boundary &&
                  m.reason === "Check artwork" &&
                  matches.findIndex((other) => other.index === m.alternative) >=
                    boundary),
            );
            const notAssigned = items.filter(
              (item) => !matches.some((m) => m.index === item.index),
            );
            const unknown = matches.flatMap((m, i) => (m.index < 0 ? [i] : []));
            const inferred =
              matches.length === items.length &&
              unknown.length > 0 &&
              unknown.length <= 8 &&
              unknown.every((i) => i < boundary);
            const known = matches
              .slice(0, boundary)
              .flatMap((m) => (items[m.index] ? [items[m.index].id] : []));

            resolve({
              selected: inferred
                ? [...known, ...notAssigned.map((i) => i.id)]
                : known,
              review: [
                ...notAssigned.map((i) => i.id),
                ...uncertain.flatMap((m) =>
                  [items[m.index]?.id, items[m.alternative]?.id].filter(
                    Boolean,
                  ),
                ),
              ],
              note:
                matches.length +
                " slots found · " +
                uncertain.length +
                " uncertain. " +
                (counter && counter.collected !== boundary
                  ? "Counter differs from colors. "
                  : "") +
                (uncertain.length
                  ? missingOnly
                    ? "Only gray icons need review."
                    : "Check highlighted items."
                  : ""),
            });
          }
        };
        worker.postMessage({
          full,
          atlas,
          count: heroes.length,
          small: sheet && pixels(source, 1750, 900),
          photo: false,
          local: [],
        });
      });
    } finally {
      worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
