import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import {
  Tent,
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  Crown,
  Gem,
  LayoutGrid,
  Swords,
  X,
  ScanLine,
  SlidersHorizontal,
  ImagePlus,
  Info,
  HardDrive,
  ArrowUpRight,
} from "lucide-react";
import { Scene } from "../Banner";
import {
  heroes,
  items,
  rank,
  modes,
  empty,
  type Progress,
  type Mode,
  type Hero,
} from "../collection";
import { scan, type Kind } from "../scan";
export const Route = createFileRoute("/")({ component: Dashboard });
const key = "midway.progress.v1";
const names = { heroes: "Hero clears", souvenirs: "Souvenirs" };
const tabs = ["Rankings", "Souvenirs", "Hero clears"];
function portrait(hero: Hero) {
  return (
    <span
      className="portrait"
      style={{
        backgroundPosition:
          ((hero.index % 4) * 100) / 3 +
          "% " +
          (Math.floor(hero.index / 4) * 100) / 7 +
          "%",
      }}
    />
  );
}
function icon(id: string) {
  const item = items.find((i) => i.id === id)!;
  return (
    <span
      key={id}
      className="icon"
      title={item.name}
      style={{
        backgroundPosition:
          ((item.index % 16) * 100) / 15 +
          "% " +
          (Math.floor(item.index / 16) * 100) / 11 +
          "%",
      }}
    />
  );
}
function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
function Meter({
  kind,
  value,
  open,
}: {
  kind: Kind;
  value: number;
  open: () => void;
}) {
  const total = kind === "heroes" ? heroes.length : items.length;
  return (
    <button className={"meter " + kind} onClick={open}>
      <span>
        {kind === "heroes" ? <Crown /> : <Gem />}
        {kind === "heroes" ? "D5+ clears" : "Souvenirs"}{" "}
        <b>
          {value} <small>/ {total}</small>
        </b>
      </span>
      <div>
        <i style={{ width: (value / total) * 100 + "%" }} />
      </div>
    </button>
  );
}
function Checklist({
  kind,
  list,
  change,
  review = [],
  ids,
  query = "",
}: {
  kind: Kind;
  list: string[];
  change: (v: string[]) => void;
  review?: string[];
  ids?: string[];
  query?: string;
}) {
  const options =
    kind === "heroes"
      ? heroes.map((h) => ({
          id: h.name,
          name: h.name,
          visual: portrait(h),
          title: "Puppet King or higher",
        }))
      : items.map((i) => ({ ...i, visual: icon(i.id), title: i.description }));
  const shown = options
    .filter(
      (o) =>
        (!ids || ids.includes(o.id)) &&
        o.name.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => Number(review.includes(b.id)) - Number(review.includes(a.id)),
    );
  return (
    <div className="checklist">
      {shown.map((o) => (
        <button
          key={o.id}
          className={review.includes(o.id) ? "uncertain" : ""}
          title={o.title}
          aria-pressed={list.includes(o.id)}
          onClick={() => change(toggle(list, o.id))}
        >
          {o.visual}
          {o.name}
          <span className="box">
            {list.includes(o.id) && <Check size={13} />}
          </span>
        </button>
      ))}
      {!shown.length && <p>No matches found.</p>}
    </div>
  );
}
function Importer({
  kind,
  setKind,
  save,
  close,
}: {
  kind: Kind;
  setKind: (k: Kind) => void;
  save: (v: string[], replace: boolean) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController | null>(null);
  const [result, set] = useState<Awaited<ReturnType<typeof scan>>>();
  const [status, message] = useState("");
  const [replace, setReplace] = useState(false);
  const [preview, show] = useState("");
  function clear() {
    job.current?.abort();
    setReplace(false);
    set(undefined);
    message("");
    show("");
  }
  async function read(file?: File) {
    if (!file) return;
    clear();
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 25e6
    )
      return message("Choose a PNG, JPEG or WebP under 25 MB.");
    const ctrl = (job.current = new AbortController());
    show(URL.createObjectURL(file));
    message("Scanning…");
    try {
      const r = await scan(file, kind, ctrl.signal);
      if (!ctrl.signal.aborted) {
        set(r);
        message("");
      }
    } catch (e) {
      if (!ctrl.signal.aborted)
        message(e instanceof Error ? e.message : "Could not read this image.");
    }
  }
  useEffect(() => {
    ref.current?.showModal();
    return () => job.current?.abort();
  }, []);
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      read(e.clipboardData?.files[0]);
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });
  return (
    <dialog ref={ref} onCancel={close} aria-label="Import screenshot">
      <div className="inner">
        <div className="line">
          <h2>Import screenshot</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="tabs">
          {(["souvenirs", "heroes"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={k === kind}
              onClick={() => {
                clear();
                setKind(k);
              }}
            >
              {names[k]}
            </button>
          ))}
        </div>
        <p>
          {kind === "heroes"
            ? "Capture the D5+ achievement tooltip with all 31 square hero icons, including the last icon on the third row."
            : "Hover over the souvenir achievement in Dota 2. Capture the whole grid, including all 12 columns and the last row."}
        </p>
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            read(e.dataTransfer.files[0]);
          }}
        >
          {preview ? (
            <img src={preview} alt="Uploaded screenshot" />
          ) : (
            <ImagePlus size={32} />
          )}
          <b>
            {preview
              ? "Choose another image"
              : "Drop an image, click to browse or paste"}
          </b>
          <small>PNG, JPEG or WebP · Processed on this device</small>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <p role="status">{status || result?.note}</p>
        {result && (
          <>
            <h3>Review · {result.selected.length} selected</h3>
            <Checklist
              kind={kind}
              list={result.selected}
              review={result.review}
              change={(selected) => set({ ...result, selected })}
            />
          </>
        )}
      </div>
      {result && (
        <footer>
          <label className="replace">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
            />{" "}
            Replace saved {names[kind].toLowerCase()}
          </label>
          <button
            className="primary"
            disabled={!replace && !result.selected.length}
            onClick={() => save(result.selected, replace)}
          >
            {replace ? "Replace" : "Add selected"}
          </button>
        </footer>
      )}
    </dialog>
  );
}
function Dashboard() {
  const client = useQueryClient();
  const { data: p = empty, isError } = useQuery<Progress>({
    queryKey: [key],
    queryFn: () => {
      const v = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!v) return empty;
      return {
        heroes: heroes.map((h) => h.name).filter((n) => v.heroes.includes(n)),
        souvenirs: items
          .map((i) => i.id)
          .filter((id) => v.souvenirs.includes(id)),
      };
    },
    enabled: typeof window !== "undefined",
    staleTime: Infinity,
    retry: false,
  });
  const [unsaved, warn] = useState(false);
  const [tab, go] = useState(0),
    [mode, setMode] = useState<Mode>("Balanced"),
    [query, search] = useState(""),
    [expanded, expand] = useState(""),
    [filter, select] = useState("All");
  const [upload, open] = useState<Kind>();
  const [last, undo] = useState<Progress>();
  const [info, explain] = useState(false);
  const kind = tab === 2 ? "heroes" : "souvenirs";
  function save(next: Progress) {
    client.setQueryData([key], next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function visit(n: number) {
    go(n);
    search("");
    select("All");
    expand("");
  }
  const rows = rank(p, mode).filter((r) =>
    r.hero.name.toLowerCase().includes(query.toLowerCase()),
  );
  const ids = (
    kind === "heroes" ? heroes.map((h) => h.name) : items.map((i) => i.id)
  ).filter(
    (id) => filter === "All" || (filter === "Missing") !== p[kind].includes(id),
  );
  return (
    <>
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => visit(0)}>
            <Tent size={32} /> Midway Tracker
          </button>
          <nav>
            {[LayoutGrid, Gem, Crown].map((I, i) => (
              <button key={i} aria-pressed={tab === i} onClick={() => visit(i)}>
                <I size={17} />
                {tabs[i]}
              </button>
            ))}
          </nav>
          <button className="primary" onClick={() => open(kind)}>
            <ScanLine size={18} />
            Import screenshot
          </button>
        </div>
      </header>
      <main className="wrap">
        <section className="banner">
          <Scene />
          <div className="content">
            <div className="eyebrow">
              <Swords size={16} />
              Dota 2 <span>◆</span> Dark Carnival
            </div>
            <h1>Midway of Madness</h1>
            <div className="meters">
              <Meter
                kind="souvenirs"
                value={p.souvenirs.length}
                open={() => visit(1)}
              />
              <Meter
                kind="heroes"
                value={p.heroes.length}
                open={() => visit(2)}
              />
            </div>
          </div>
        </section>
        {(unsaved || isError) && (
          <p role="alert">
            Browser storage unavailable. Changes may be lost on refresh.
          </p>
        )}
        {last && (
          <div className="notice">
            Screenshot progress added.
            <button
              onClick={() => {
                save(last);
                undo(undefined);
              }}
            >
              Undo import
            </button>
            <button aria-label="Dismiss" onClick={() => undo(undefined)}>
              <X size={16} />
            </button>
          </div>
        )}
        <div className="toolbar">
          <div>
            <h2>
              {tab === 0 ? "Hero rankings" : tabs[tab]}{" "}
              {tab === 0 && (
                <button
                  aria-label="How rankings work"
                  onClick={() => explain(!info)}
                >
                  <Info size={17} />
                </button>
              )}
            </h2>
            <p>
              {tab === 0
                ? "Estimated chance of a new souvenir per door prize. Expand a hero to edit progress."
                : tab === 1
                  ? "Select the souvenirs you’ve collected. Hover over an item to see its effect."
                  : "Mark heroes that defeated Cogliacci on Puppet King or higher."}
            </p>
          </div>
          <div className="controls">
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search"
                value={query}
                placeholder={tab === 1 ? "Search souvenirs" : "Search heroes"}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label>
              <SlidersHorizontal />
              <select
                aria-label={tab ? "Progress filter" : "Ranking mode"}
                value={tab ? filter : mode}
                onChange={(e) =>
                  tab ? select(e.target.value) : setMode(e.target.value as Mode)
                }
              >
                {(tab ? ["All", "Missing", "Done"] : modes).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        {!tab && info && (
          <p className="notice">
            Odds assume one uniform, independent draw from each of the
            exclusive, shared main and flex pools. Balanced adds 25 ranking
            points for an uncleared hero. Hero clears prioritizes all uncleared
            heroes. Souvenirs ignores clears. Ties favor more expected new
            options, then more missing items, then name. Expand a row to update
            progress.
          </p>
        )}
        {tab ? (
          <Checklist
            kind={kind}
            list={p[kind]}
            query={query}
            ids={ids}
            change={(list) => {
              undo(undefined);
              save({ ...p, [kind]: list });
            }}
          />
        ) : (
          <section className="table">
            <div className="row headings">
              <span>#</span>
              <span>Hero</span>
              <span>Missing souvenirs</span>
              <span>New offer chance</span>
              <span>D5+ clear</span>
            </div>
            {rows.map(({ hero: h, missing, chance, cleared }, i) => {
              const all = missing.flat(),
                active = expanded === h.name;
              return (
                <article key={h.name}>
                  <div className="row">
                    <button
                      className="hit"
                      aria-label={"Details for " + h.name}
                      aria-expanded={active}
                      onClick={() => expand(active ? "" : h.name)}
                    />
                    <span className="rank">{i + 1}</span>
                    <strong>
                      {portrait(h)}
                      {h.name}
                    </strong>
                    <div className="icons">
                      {all.slice(0, 4).map(icon)}
                      {all.length > 4 ? (
                        <small>+{all.length - 4}</small>
                      ) : !all.length ? (
                        "Complete"
                      ) : (
                        ""
                      )}
                    </div>
                    <div className="chance">
                      {Math.round(chance * 100)}%
                      <div>
                        <i style={{ width: chance * 100 + "%" }} />
                      </div>
                    </div>
                    <button
                      className="clear"
                      aria-label={"D5+ clear for " + h.name}
                      aria-pressed={cleared}
                      onClick={() => {
                        undo(undefined);
                        save({ ...p, heroes: toggle(p.heroes, h.name) });
                      }}
                    >
                      {cleared ? <Check size={16} /> : <Crown size={16} />}
                    </button>
                    <ChevronRight
                      className={active ? "rotate" : ""}
                      size={18}
                    />
                  </div>
                  {active && (
                    <section className="details">
                      {["Exclusive", "Shared main", "Flex"].map((name, j) => {
                        const pool = [h.exclusive, h.main, h.flex][j];
                        return (
                          <div key={name}>
                            <h3>
                              {name} · {missing[j].length} missing
                            </h3>
                            <Checklist
                              kind="souvenirs"
                              ids={pool}
                              list={p.souvenirs}
                              change={(list) => {
                                undo(undefined);
                                save({ ...p, souvenirs: list });
                              }}
                            />
                          </div>
                        );
                      })}
                    </section>
                  )}
                </article>
              );
            })}
            {!rows.length && (
              <p className="details">No heroes match your search.</p>
            )}
          </section>
        )}
        <footer>
          <span>
            <HardDrive size={15} /> Saved in this browser
          </span>
          <a href="https://midwaywiki.com/" target="_blank" rel="noreferrer">
            Midway Wiki <ArrowUpRight size={15} />
          </a>
        </footer>
      </main>
      {upload && (
        <Importer
          kind={upload}
          setKind={open}
          close={() => open(undefined)}
          save={(values, replace) => {
            undo(p);
            save({
              ...p,
              [upload]: replace
                ? values
                : Array.from(new Set([...p[upload], ...values])),
            });
            open(undefined);
          }}
        />
      )}
    </>
  );
}
