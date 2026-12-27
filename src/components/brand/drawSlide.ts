// Draws a slide in the browser, and saves a deck as an editable PowerPoint file.
import { INK } from "@/lib/brand";
import { SLIDE_H, SLIDE_W, type Picture, type Slide } from "@/lib/deck";

const cache = new Map<string, Promise<HTMLImageElement | null>>();
const load = (src: string) => {
  if (!src) return Promise.resolve(null);
  if (!cache.has(src)) {
    cache.set(
      src,
      new Promise((done) => {
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.crossOrigin = "anonymous"; // without this a photo would stop the slide being saved
        img.onload = () => done(img);
        img.onerror = () => done(null);
        img.src = src;
      }),
    );
  }
  return cache.get(src)!;
};

const artImage = (slide: Slide) =>
  load(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${SLIDE_W}" height="${SLIDE_H}">${slide.art}</svg>`)}`);

/** A photo cropped to fill its frame, or initials when it can't be loaded. */
async function drawPicture(c: CanvasRenderingContext2D, p: Picture, family: string) {
  const img = await load(p.src);
  c.save();
  c.beginPath();
  c.roundRect(p.x, p.y, p.w, p.h, 18);
  c.clip();
  if (img) {
    const scale = Math.max(p.w / img.width, p.h / img.height);
    const w = p.w / scale;
    const h = p.h / scale;
    c.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, p.x, p.y, p.w, p.h);
  } else if (p.initials) {
    c.fillStyle = "#f0f0f0";
    c.fillRect(p.x, p.y, p.w, p.h);
    c.fillStyle = INK;
    c.font = `700 ${p.w * 0.35}px ${family}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(p.initials, p.x + p.w / 2, p.y + p.h / 2);
  }
  c.restore();
}

function wrap(c: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  if (lines.length > max) lines.splice(max - 1, lines.length, `${lines[max - 1]}…`);
  return lines;
}

export async function drawSlide(canvas: HTMLCanvasElement, slide: Slide) {
  const family = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;
  const art = await artImage(slide);
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = slide.bg;
  c.fillRect(0, 0, SLIDE_W, SLIDE_H);
  if (art) c.drawImage(art, 0, 0);
  for (const picture of slide.photos) await drawPicture(c, picture, family);
  c.textBaseline = "top";
  for (const w of slide.words) {
    c.fillStyle = w.color ?? INK;
    c.font = `${w.bold ? 700 : 400} ${w.size}px ${family}`;
    c.textAlign = w.align ?? "left";
    wrap(c, w.text, w.w, w.lines ?? 1).forEach((line, i) => c.fillText(line, w.align ? w.x + w.w / 2 : w.x, w.y + i * w.size * 1.22, w.w));
  }
}

const inches = (px: number) => px / 128; // 1280px across a 10in slide

/** Shapes go in as one picture; every word stays editable text. */
export async function savePptx(slides: Slide[], fileName: string) {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_16x9";
  const family = getComputedStyle(document.body).fontFamily;
  const canvas = document.createElement("canvas");
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const c = canvas.getContext("2d")!;
  for (const slide of slides) {
    const page = deck.addSlide();
    page.background = { color: slide.bg.slice(1) };
    c.clearRect(0, 0, SLIDE_W, SLIDE_H);
    const art = await artImage(slide);
    if (art) c.drawImage(art, 0, 0);
    for (const picture of slide.photos) await drawPicture(c, picture, family);
    page.addImage({ data: canvas.toDataURL("image/png"), x: 0, y: 0, w: 10, h: 5.625 });
    for (const w of slide.words) {
      if (!w.text) continue;
      page.addText(w.text, {
        x: inches(w.x),
        y: inches(w.y),
        w: inches(w.w),
        h: inches((w.lines ?? 1) * w.size * 1.3),
        fontSize: w.size * 0.5625,
        fontFace: "Google Sans",
        color: (w.color ?? INK).slice(1),
        bold: w.bold,
        align: w.align ?? "left",
        valign: "top",
        margin: 0,
        fit: "shrink",
      });
    }
  }
  await deck.writeFile({ fileName: `${fileName}.pptx` });
}
