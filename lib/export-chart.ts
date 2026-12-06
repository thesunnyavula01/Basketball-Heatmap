// Turn a rendered court SVG into a shareable PNG, entirely in the browser
// (the Workers runtime has no image libraries, so nothing happens on the server).

export type ExportLegend =
  | { kind: "dots" }
  | { kind: "gradient"; left: string; right: string; stops: string[]; note: string };

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const WIDTH = 1080; // px, a good size for phones and social posts
const PAD = 40;

/** Black or white text, whichever reads better on the given color. */
function textOn(color: string) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = color;
  const hex = ctx.fillStyle; // normalised to #rrggbb
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111111" : "#ffffff";
}

/** Serialise the SVG with CSS variables and web fonts replaced by literal values. */
function svgToDataUrl(svg: SVGSVGElement, width: number) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const [, , vw, vh] = (svg.getAttribute("viewBox") ?? "0 0 50 47").split(/\s+/).map(Number);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(Math.round((width * vh) / vw)));
  clone.removeAttribute("class");

  const root = getComputedStyle(document.documentElement);
  const brand = root.getPropertyValue("--brand").trim() || "#0b3d91";
  const markup = new XMLSerializer()
    .serializeToString(clone)
    .replace(/var\(--brand(?:,[^)]*)?\)/g, brand)
    .replace(/var\(--font-geist-sans\),?\s*/g, "");
  return {
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`,
    height: Math.round((width * vh) / vw),
    brand,
  };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not render the chart image."));
    img.src = src;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * Draws a card: team-colored title bar, the court, a legend and a footer
 * with the stat summary and the page address. Returns a PNG blob.
 */
export async function chartToPng(
  svg: SVGSVGElement,
  opts: { title: string; subtitle: string; summary: string; legend: ExportLegend; footer: string },
): Promise<Blob> {
  const courtW = WIDTH - PAD * 2;
  const { url, height: courtH, brand } = svgToDataUrl(svg, courtW);
  const img = await loadImage(url);

  const headerH = 128;
  const legendH = 64;
  const footerH = 72;
  const H = headerH + PAD + courtH + legendH + footerH;
  const scale = 2; // crisp on high-density screens
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  // Background and header bar in team colors
  ctx.fillStyle = "#0f0f10";
  ctx.fillRect(0, 0, WIDTH, H);
  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, WIDTH, headerH);
  const ink = textOn(brand);
  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(fitText(ctx, opts.title, WIDTH - PAD * 2), PAD, 62);
  ctx.globalAlpha = 0.85;
  ctx.font = `500 26px ${FONT}`;
  ctx.fillText(fitText(ctx, opts.subtitle, WIDTH - PAD * 2), PAD, 102);
  ctx.globalAlpha = 1;

  // Court
  const courtY = headerH + PAD;
  ctx.drawImage(img, PAD, courtY, courtW, courtH);

  // Legend
  const ly = courtY + courtH + 40;
  ctx.font = `500 22px ${FONT}`;
  ctx.fillStyle = "#a1a1aa";
  if (opts.legend.kind === "dots") {
    ctx.beginPath();
    ctx.arc(PAD + 10, ly - 7, 10, 0, Math.PI * 2);
    ctx.fillStyle = brand;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText("makes", PAD + 30, ly);
    const mx = PAD + 140;
    ctx.beginPath();
    ctx.arc(mx + 10, ly - 7, 9, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#9ca3af";
    ctx.stroke();
    ctx.fillText("misses", mx + 30, ly);
  } else {
    const { left, right, stops, note } = opts.legend;
    ctx.fillText(left, PAD, ly);
    const gx = PAD + ctx.measureText(left).width + 14;
    const gw = 220;
    const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    stops.forEach((c, i) => grad.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(gx, ly - 17, gw, 14, 7);
    ctx.fill();
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText(right, gx + gw + 14, ly);
    const nx = gx + gw + 28 + ctx.measureText(right).width;
    ctx.fillText(fitText(ctx, note, WIDTH - PAD - nx), nx, ly);
  }

  // Footer: stat summary and where to see it live
  const fy = H - 30;
  ctx.fillStyle = "#e4e4e7";
  ctx.font = `700 24px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(fitText(ctx, opts.summary, WIDTH * 0.55), PAD, fy);
  ctx.fillStyle = "#71717a";
  ctx.font = `500 20px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(fitText(ctx, opts.footer, WIDTH * 0.35), WIDTH - PAD, fy);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the PNG."))), "image/png"),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Opens the phone's share sheet with the PNG when the browser supports sharing files. */
export async function shareBlob(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: "image/png" });
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title });
  } catch (e) {
    // The user closing the share sheet isn't an error
    if (e instanceof DOMException && e.name === "AbortError") return true;
    throw e;
  }
  return true;
}

export function canShareFiles() {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
