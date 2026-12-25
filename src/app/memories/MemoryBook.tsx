"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { addMemoryPhoto, deleteMemoryPage, newMemoryPage, saveMemoryPage } from "@/app/actions/memories";
import { shrink } from "@/app/admin/events/PhotoUploader";
import { emptyBody, INKS, PAGE_H, PAGE_W, PENS, STICKERS, touches, type Body, type Item, type Pen, type Stroke } from "@/lib/memory";
import { NUDGE_KEY } from "@/lib/nudge-key";
import Camera from "./Camera";
import { Ink, ItemView, Paper } from "./PageView";

export type Page = { id: string; month: string; body: Body };
type Tool = "move" | Pen | "eraser" | "text" | "sticker";
type Selected = { page: string; item: string } | null;

const TOOLS: { id: Tool; icon: string; label: string }[] = [
  { id: "move", icon: "✋", label: "Move" },
  { id: "pen", icon: "🖊️", label: "Pen" },
  { id: "pencil", icon: "✏️", label: "Sketch pencil" },
  { id: "marker", icon: "🖍️", label: "Marker" },
  { id: "highlighter", icon: "🟨", label: "Highlighter" },
  { id: "blow", icon: "💨", label: "Blow pen" },
  { id: "eraser", icon: "🧽", label: "Rubber" },
  { id: "text", icon: "🔤", label: "Type" },
  { id: "sticker", icon: "😀", label: "Stickers" },
];
const SIZES = [3, 6, 11];
const uid = () => Math.random().toString(36).slice(2, 10);
const wide = "(min-width: 768px)";
const watchWidth = (f: () => void) => {
  const m = matchMedia(wide);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};
const nudgeListeners = new Set<() => void>();
const watchNudge = (f: () => void) => {
  nudgeListeners.add(f);
  return () => void nudgeListeners.delete(f);
};
const nudgeOff = () => {
  try {
    return localStorage.getItem(NUDGE_KEY) === "never";
  } catch {
    return false;
  }
};

export default function MemoryBook({ initial, capture, eventName }: { initial: Page[]; capture: boolean; eventName: string }) {
  const [pages, setPages] = useState(initial);
  const perView = useSyncExternalStore(watchWidth, () => (matchMedia(wide).matches ? 2 : 1), () => 2);
  const remindersOff = useSyncExternalStore(watchNudge, nudgeOff, () => false);
  const [at, setAt] = useState(Math.max(0, initial.length - 1));
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState<string>(INKS[0].value);
  const [size, setSize] = useState(SIZES[0]);
  const [sticker, setSticker] = useState(STICKERS[0]);
  const [active, setActive] = useState(initial[initial.length - 1]?.id ?? "");
  const [selected, setSelected] = useState<Selected>(null);
  const [drawing, setDrawing] = useState<{ page: string; stroke: Stroke } | null>(null);
  const [camera, setCamera] = useState(capture);
  const [status, setStatus] = useState("");
  const leaf = useRef<HTMLDivElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const unsaved = useRef(new Map<string, Body>());
  const history = useRef<{ page: string; body: Body }[]>([]);
  const gesture = useRef<{ kind: "draw" | "erase" | "drag"; page: string; dx: number; dy: number; moved: boolean; before: Body } | null>(null);
  const latest = useRef(pages);
  useEffect(() => {
    latest.current = pages;
  }, [pages]);

  const first = Math.floor(at / perView) * perView;
  const shown = pages.slice(first, first + perView);
  const current = pages.find((p) => p.id === active) ?? shown[0];
  const picked = selected ? pages.find((p) => p.id === selected.page)?.body.items.find((i) => i.id === selected.item) : undefined;

  /* ---------- saving ---------- */
  const flush = useCallback(async (id: string) => {
    const body = unsaved.current.get(id);
    if (!body) return;
    setStatus("Saving…");
    try {
      const { error } = await saveMemoryPage(id, JSON.stringify(body));
      if (error) return setStatus(error);
      if (unsaved.current.get(id) === body) unsaved.current.delete(id);
      setStatus(unsaved.current.size ? "Saving…" : "Saved");
    } catch {
      setStatus("Not saved: check your connection. It will retry when you change something.");
    }
  }, []);

  const change = useCallback(
    (id: string, next: Body) => {
      setPages((all) => all.map((p) => (p.id === id ? { ...p, body: next } : p)));
      latest.current = latest.current.map((p) => (p.id === id ? { ...p, body: next } : p));
      unsaved.current.set(id, next);
      clearTimeout(timers.current.get(id));
      timers.current.set(id, setTimeout(() => flush(id), 1200));
    },
    [flush]
  );
  const remember = (page: string, body: Body) => {
    history.current = [...history.current.slice(-30), { page, body }];
  };
  const bodyOf = (id: string) => latest.current.find((p) => p.id === id)!.body;
  const commit = (id: string, next: (b: Body) => Body) => {
    remember(id, bodyOf(id));
    change(id, next(bodyOf(id)));
  };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved.current.size) e.preventDefault();
    };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  /* ---------- pages ---------- */
  async function addPage() {
    const { id, error } = await newMemoryPage();
    if (!id) return setStatus(error ?? "Couldn't add a page.");
    const page = { id, month: new Date().toLocaleDateString("en-IN", { month: "long" }).toLowerCase(), body: emptyBody() };
    latest.current = [...latest.current, page];
    setPages(latest.current);
    setActive(id);
    turn(latest.current.length - 1);
    return page;
  }

  function turn(to: number) {
    const target = Math.max(0, Math.min(to, latest.current.length - 1));
    const forward = target > first;
    if (Math.floor(target / perView) !== first / perView && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      leaf.current?.animate(
        forward
          ? [{ transform: "rotateY(0deg)", opacity: 1 }, { transform: "rotateY(-180deg)", opacity: 1 }]
          : [{ transform: "rotateY(-180deg)", opacity: 1 }, { transform: "rotateY(0deg)", opacity: 1 }],
        { duration: 600, easing: "ease-in-out" }
      );
    }
    setAt(target);
    setSelected(null);
    setActive(latest.current[target]?.id ?? "");
  }

  async function removePage(id: string) {
    if (!confirm("Tear out this page? This can't be undone.")) return;
    clearTimeout(timers.current.get(id));
    unsaved.current.delete(id);
    await deleteMemoryPage(id);
    latest.current = latest.current.filter((p) => p.id !== id);
    history.current = history.current.filter((h) => h.page !== id);
    setPages(latest.current);
    setSelected(null);
    setAt((n) => Math.max(0, Math.min(n, latest.current.length - 1)));
  }

  /* ---------- photos ---------- */
  async function tape(files: File[]) {
    let target = active;
    for (const file of files.slice(0, 6)) {
      setStatus("Taping it in…");
      try {
        const small = await shrink(file);
        const bitmap = await createImageBitmap(small);
        const fd = new FormData();
        fd.set("photo", small, "photo.jpg");
        const { id, error } = await addMemoryPhoto(fd);
        if (!id) return setStatus(error ?? "Couldn't add that picture.");

        let page = latest.current.find((p) => p.id === target) ?? latest.current[latest.current.length - 1];
        // Two photos fill a page; the next one starts a fresh one.
        if (!page || page.body.items.filter((i) => i.t === "photo").length >= 2) {
          const fresh = await addPage();
          if (!fresh) return;
          page = fresh;
        }
        target = page.id;
        const nth = page.body.items.filter((i) => i.t === "photo").length;
        const scale = Math.min(440 / bitmap.width, 270 / bitmap.height);
        const w = Math.max(60, Math.round(bitmap.width * scale));
        const h = Math.max(40, Math.round(bitmap.height * scale));
        const photo: Item = { t: "photo", id: uid(), photo: id, x: 50 + nth * 40, y: 110 + nth * 350, w, h, rot: nth % 2 ? 2 : -2, at: new Date().toISOString(), caption: eventName ? `at ${eventName}`.slice(0, 120) : "" };
        commit(page.id, (b) => ({ ...b, items: [...b.items, photo] }));
        setTool("move");
        setSelected({ page: page.id, item: photo.id });
      } catch {
        setStatus(`Couldn't read ${file.name}. Try a JPG or PNG.`);
      }
    }
  }

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) tape(files);
    };
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  });

  /* ---------- pointer ---------- */
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: Math.round(((e.clientX - box.left) / box.width) * PAGE_W), y: Math.round(((e.clientY - box.top) / box.height) * PAGE_H) };
  };

  function down(e: React.PointerEvent<SVGSVGElement>, page: Page) {
    if (e.button !== 0) return;
    const { x, y } = point(e);
    setActive(page.id);
    const hit = (e.target as Element).closest("[data-item]")?.getAttribute("data-item");
    const before = bodyOf(page.id);
    const start = { page: page.id, dx: 0, dy: 0, moved: false, before };

    if (tool === "move" || (tool === "text" && hit)) {
      const item = before.items.find((i) => i.id === hit);
      setSelected(item ? { page: page.id, item: item.id } : null);
      if (item) gesture.current = { ...start, kind: "drag", dx: x - item.x, dy: y - item.y };
    } else if (tool === "text" || tool === "sticker") {
      const item: Item = tool === "text" ? { t: "text", id: uid(), x, y, text: "", color, size: 30 } : { t: "sticker", id: uid(), x, y, s: sticker, size: 70, rot: 0 };
      commit(page.id, (b) => ({ ...b, items: [...b.items, item] }));
      setSelected({ page: page.id, item: item.id });
      e.preventDefault(); // keeps the typing box focused
    } else if (tool === "eraser") {
      gesture.current = { ...start, kind: "erase" };
      setSelected(null);
      rub(page.id, x, y);
    } else {
      gesture.current = { ...start, kind: "draw" };
      setSelected(null);
      setDrawing({ page: page.id, stroke: { pen: tool, color, size, p: [x, y] } });
    }
    if (gesture.current) e.currentTarget.setPointerCapture(e.pointerId);
  }

  function rub(id: string, x: number, y: number) {
    const body = bodyOf(id);
    const left = body.strokes.filter((s) => !touches(s, x, y, 8));
    if (left.length === body.strokes.length) return;
    if (gesture.current) gesture.current.moved = true;
    change(id, { ...body, strokes: left });
  }

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (!g) return;
    const { x, y } = point(e);
    if (g.kind === "erase") return rub(g.page, x, y);
    if (g.kind === "draw") {
      setDrawing((d) => {
        if (!d) return d;
        const p = d.stroke.p;
        const gap = d.stroke.pen === "blow" ? d.stroke.size : 3;
        if (p.length >= 1400 || Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < gap) return d;
        // A blow pen fills in the whole path, however fast the hand moves.
        const [px, py] = [p[p.length - 2], p[p.length - 1]];
        const steps = d.stroke.pen === "blow" ? Math.ceil(Math.hypot(x - px, y - py) / (gap * 2)) : 1;
        const more = Array.from({ length: steps }, (_, n) => [Math.round(px + ((x - px) * (n + 1)) / steps), Math.round(py + ((y - py) * (n + 1)) / steps)]).flat();
        return { ...d, stroke: { ...d.stroke, p: [...p, ...more].slice(0, 2800) } };
      });
    } else if (selected) {
      g.moved = true;
      const body = bodyOf(g.page);
      change(g.page, { ...body, items: body.items.map((i) => (i.id === selected.item ? { ...i, x: Math.max(-50, Math.min(PAGE_W, x - g.dx)), y: Math.max(0, Math.min(PAGE_H, y - g.dy)) } : i)) });
    }
  }

  function up() {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.kind === "draw" && drawing) {
      commit(g.page, (b) => ({ ...b, strokes: [...b.strokes, drawing.stroke].slice(-600) }));
      setDrawing(null);
    } else if (g.moved) remember(g.page, g.before);
  }

  function undo() {
    const last = history.current.pop();
    if (!last) return;
    change(last.page, last.body);
    setSelected(null);
  }

  /* ---------- the selected thing ---------- */
  const edit = (patch: (i: Item) => Item) => {
    if (!selected) return;
    commit(selected.page, (b) => ({ ...b, items: b.items.map((i) => (i.id === selected.item ? patch(i) : i)) }));
  };
  /** Typing: saved as it goes, but undone in one step (remembered when the box is focused). */
  const typing = (patch: (i: Item) => Item) => {
    if (!selected) return;
    const body = bodyOf(selected.page);
    change(selected.page, { ...body, items: body.items.map((i) => (i.id === selected.item ? patch(i) : i)) });
  };
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const grow = (by: number) =>
    edit((i) =>
      i.t === "photo"
        ? { ...i, w: clamp(Math.round(i.w * by), 60, 600), h: clamp(Math.round(i.h * by), 40, 800) }
        : i.t === "text"
          ? { ...i, size: clamp(Math.round(i.size * by), 14, 72) }
          : { ...i, size: clamp(Math.round(i.size * by), 20, 200) }
    );
  const remove = () => {
    if (!selected) return;
    commit(selected.page, (b) => ({ ...b, items: b.items.filter((i) => i.id !== selected.item) }));
    setSelected(null);
  };
  function keys(e: React.KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return undo();
    }
    if (!picked) return;
    const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (step) {
      e.preventDefault();
      edit((i) => ({ ...i, x: clamp(i.x + step[0], -50, PAGE_W), y: clamp(i.y + step[1], 0, PAGE_H) }));
    } else if (e.key === "Delete") remove();
  }

  const reminders = (on: boolean) => {
    try {
      if (on) localStorage.removeItem(NUDGE_KEY);
      else localStorage.setItem(NUDGE_KEY, "never");
    } catch {
      // Storage blocked: nothing to remember.
    }
    nudgeListeners.forEach((f) => f());
  };

  const chip = "rounded-full px-3 py-1.5 text-sm ring-1 ring-ink/15 hover:bg-ink/5 disabled:opacity-40";
  const dots = { backgroundImage: "radial-gradient(#9c9684 1.3px, transparent 1.4px)", backgroundSize: "6% 4.5%" };

  return (
    <div onKeyDown={keys}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setCamera(true)} className={chip}>
          📷 Camera
        </button>
        <button type="button" onClick={() => filePicker.current?.click()} className={chip}>
          🖼️ Add photo
        </button>
        <button type="button" onClick={addPage} className={chip}>
          ＋ New page
        </button>
        <button type="button" onClick={undo} className={chip}>
          ↶ Undo
        </button>
        <label className="ml-auto flex items-center gap-2 text-xs text-ink/70">
          <input type="checkbox" checked={!remindersOff} onChange={(e) => reminders(e.target.checked)} />
          Remind me during events
        </label>
        <input
          ref={filePicker}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            tape([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      <div
        className="relative mx-auto mt-4 rounded-3xl bg-[#1b1d24] p-2 sm:p-3 md:max-w-[max(34rem,calc((100dvh-17rem)*1.5))]"
        style={{ perspective: "2000px" }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          tape([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
        }}
      >
        <div className="relative grid md:grid-cols-2">
          {Array.from({ length: perView }, (_, slot) => {
            const page = shown[slot];
            const paper = `relative aspect-[3/4] w-full bg-[#ece7d5] ${slot === 0 ? "rounded-l-xl" : "rounded-r-xl"} shadow-inner`;
            if (!page && slot === 1 && !shown[0]?.body.items.length)
              return (
                <div key={slot} className={`${paper} p-[8%] font-[family-name:var(--font-hand)] text-2xl leading-loose text-[#5b5f73]`} style={dots}>
                  drop a screenshot on the book, or use the camera, and it gets taped in here
                </div>
              );
            if (!page)
              return (
                <div key={slot} className={`${paper} grid place-items-center`} style={dots}>
                  <button type="button" onClick={addPage} className="rounded-xl border-2 border-dashed border-[#8b8574] px-8 py-6 font-[family-name:var(--font-hand)] text-2xl text-[#4a4638]">
                    <span className="text-[#8b2e2e]">＋</span> add a page
                  </button>
                </div>
              );
            const empty = !page.body.items.length && !page.body.strokes.length && drawing?.page !== page.id;
            return (
              <div key={page.id} className={paper} style={dots}>
                <svg
                  viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
                  role="img"
                  aria-label={`Page ${first + slot + 1}: ${page.body.title || page.month}`}
                  tabIndex={0}
                  onFocus={() => setActive(page.id)}
                  onPointerDown={(e) => down(e, page)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                  className={`absolute inset-0 h-full w-full touch-none select-none font-[family-name:var(--font-hand)] ${tool === "move" ? "cursor-grab" : "cursor-crosshair"}`}
                >
                  <Paper
                    body={page.body}
                    month={page.month}
                    renderItem={(it) => (
                      <g key={it.id} data-item={it.id} className={selected?.item === it.id ? "outline-2 outline-dashed outline-offset-4 outline-[#1d4ed8]" : undefined}>
                        <ItemView it={it} />
                      </g>
                    )}
                  />
                  {drawing?.page === page.id && <Ink s={drawing.stroke} />}
                </svg>
                {empty && (
                  <button
                    type="button"
                    onClick={() => {
                      setActive(page.id);
                      filePicker.current?.click();
                    }}
                    className="absolute bottom-[12%] left-[8%] rounded-xl border-2 border-dashed border-[#8b8574] px-6 py-4 font-[family-name:var(--font-hand)] text-xl text-[#4a4638]"
                  >
                    <span className="text-[#8b2e2e]">＋</span> add a memory
                    <span className="block text-base opacity-70">or drop or paste a screenshot</span>
                  </button>
                )}
                <button type="button" aria-label={`Tear out page ${first + slot + 1}`} onClick={() => removePage(page.id)} className="absolute top-2 right-2 rounded-full px-2 text-[#8b8574] hover:text-[#8b2e2e]">
                  ✕
                </button>
              </div>
            );
          })}
          {/* The ribbon down the middle, and the leaf that swings over when you turn. */}
          {perView === 2 && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-[#8b2e2e] shadow-md" />}
          <div
            ref={leaf}
            aria-hidden
            className={`pointer-events-none absolute inset-y-0 right-0 origin-left rounded-r-xl bg-gradient-to-r from-[#d9d3c0] to-[#f2eee0] opacity-0 shadow-2xl ${perView === 2 ? "w-1/2" : "w-full"}`}
          />
        </div>
        {first > 0 && (
          <button type="button" aria-label="Previous pages" onClick={() => turn(first - perView)} className="absolute bottom-2 left-2 h-12 w-12 rounded-tr-3xl rounded-bl-xl bg-gradient-to-tr from-[#1b1d24] from-40% to-[#fbf8ec] text-[#4a4638] shadow-lg sm:bottom-3 sm:left-3">
            ‹
          </button>
        )}
        {first + perView < pages.length && (
          <button type="button" aria-label="Next pages" onClick={() => turn(first + perView)} className="absolute right-2 bottom-2 h-12 w-12 rounded-tl-3xl rounded-br-xl bg-gradient-to-tl from-[#1b1d24] from-40% to-[#fbf8ec] text-[#4a4638] shadow-lg sm:right-3 sm:bottom-3">
            ›
          </button>
        )}
      </div>

      <p role="status" className="mt-2 min-h-5 text-xs text-ink/60">
        {[status, pages.length > 0 && `page ${first + 1} of ${pages.length}`].filter(Boolean).join(" · ")}
      </p>

      <div className="sticky bottom-3 z-30 mt-2 space-y-2 rounded-3xl bg-surface/95 p-3 shadow-xl ring-1 ring-ink/10 backdrop-blur">
        <div role="toolbar" aria-label="Pens and tools" className="flex flex-wrap items-center justify-center gap-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              title={t.label}
              onClick={() => {
                setTool(t.id);
                if (t.id !== "move") setSelected(null);
              }}
              className={`rounded-2xl px-2.5 py-1 text-xl ${tool === t.id ? "bg-ink/10 ring-2 ring-g-blue" : "hover:bg-ink/5"}`}
            >
              <span aria-hidden>{t.icon}</span>
              <span className="block text-[10px] text-ink/70">{t.label}</span>
            </button>
          ))}
        </div>
        {tool !== "move" && tool !== "eraser" && tool !== "sticker" && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {INKS.map((ink) => (
              <button key={ink.value} type="button" aria-label={ink.name} aria-pressed={color === ink.value} onClick={() => setColor(ink.value)} style={{ background: ink.value }} className={`h-7 w-7 rounded-full ${color === ink.value ? "ring-2 ring-g-blue ring-offset-2 ring-offset-surface" : ""}`} />
            ))}
            {(PENS as readonly string[]).includes(tool) &&
              SIZES.map((s) => (
                <button key={s} type="button" aria-label={`Thickness ${s}`} aria-pressed={size === s} onClick={() => setSize(s)} className={`grid h-8 w-8 place-items-center rounded-full ${size === s ? "bg-ink/10" : ""}`}>
                  <span className="rounded-full bg-ink" style={{ width: s + 3, height: s + 3 }} />
                </button>
              ))}
          </div>
        )}
        {tool === "sticker" && (
          <div className="flex flex-wrap justify-center gap-1">
            {STICKERS.map((s) => (
              <button key={s} type="button" aria-pressed={sticker === s} onClick={() => setSticker(s)} className={`rounded-xl px-1.5 text-2xl ${sticker === s ? "bg-ink/10 ring-2 ring-g-blue" : ""}`}>
                {s}
              </button>
            ))}
            <p className="w-full text-center text-xs text-ink/60">Pick one, then tap the page.</p>
          </div>
        )}
        {picked && selected && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-ink/10 pt-2">
            {picked.t === "text" && (
              <textarea key={picked.id} autoFocus rows={2} maxLength={600} aria-label="What to write" placeholder="Type your note" defaultValue={picked.text} onFocus={() => remember(selected.page, bodyOf(selected.page))} onChange={(e) => typing((i) => (i.t === "text" ? { ...i, text: e.target.value } : i))} className="w-full rounded-xl border border-ink/15 bg-surface px-3 py-2 text-sm" />
            )}
            {picked.t === "photo" && (
              <input key={picked.id} maxLength={120} aria-label="Caption" placeholder="this made my week" defaultValue={picked.caption} onFocus={() => remember(selected.page, bodyOf(selected.page))} onChange={(e) => typing((i) => (i.t === "photo" ? { ...i, caption: e.target.value } : i))} className="w-full rounded-xl border border-ink/15 bg-surface px-3 py-2 text-sm" />
            )}
            <button type="button" onClick={() => grow(1.15)} className={chip}>
              Bigger
            </button>
            <button type="button" onClick={() => grow(0.87)} className={chip}>
              Smaller
            </button>
            {picked.t !== "text" && (
              <button type="button" onClick={() => edit((i) => (i.t === "text" ? i : { ...i, rot: ((i.rot + 195) % 360) - 180 }))} className={chip}>
                Tilt
              </button>
            )}
            <button type="button" onClick={remove} className={chip}>
              Remove
            </button>
          </div>
        )}
        {current && (
          <input key={current.id} maxLength={40} aria-label="Page heading" placeholder={`Page heading (${current.month})`} defaultValue={current.body.title} onChange={(e) => change(current.id, { ...bodyOf(current.id), title: e.target.value })} className="mx-auto block w-full max-w-xs rounded-full border border-ink/15 bg-surface px-4 py-1.5 text-center text-sm" />
        )}
      </div>

      {camera && (
        <Camera
          onClose={() => setCamera(false)}
          onPhoto={(file) => {
            setCamera(false);
            tape([file]);
          }}
        />
      )}
    </div>
  );
}
