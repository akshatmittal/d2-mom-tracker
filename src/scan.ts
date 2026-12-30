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
      decode("/" + kind + ".png"),
    ]);
    if (signal.aborted) throw Error("Cancelled");
    const full = pixels(source, 4100, 2200),
      atlas = pixels(sheet, 512, 384);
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
            const hits = data as { id: number; color: number; score: number }[];
            if (!hits.length)
              return reject(
                Error(
                  "No portraits recognized. Crop to the hero grid or mark clears manually.",
                ),
              );
            resolve({
              selected: hits
                .filter((x) => x.color > 14)
                .map((x) => heroes[x.id].name),
              review: hits
                .filter((x) => x.score < 0.86)
                .map((x) => heroes[x.id].name),
              note:
                hits.length +
                " portraits detected. Color indicates a clear. Verify every selection.",
            });
          } else {
            const { matches, boundary, counter } = data.result as Scan;
            const uncertain = matches.filter((m) => m.reason);
            resolve({
              selected: matches
                .slice(0, boundary)
                .flatMap((m) => (items[m.index] ? [items[m.index].id] : [])),
              review: uncertain.flatMap((m) =>
                [items[m.index]?.id, items[m.alternative]?.id].filter(Boolean),
              ),
              note:
                matches.length +
                " slots found · " +
                uncertain.length +
                " uncertain. " +
                (counter && counter.collected !== boundary
                  ? "Counter differs from colors. "
                  : "") +
                "Check highlighted items.",
            });
          }
        };
        worker.postMessage({
          full,
          atlas,
          count: heroes.length,
          small: pixels(source, 1750, 900),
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
