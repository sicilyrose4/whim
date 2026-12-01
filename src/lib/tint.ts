import { useEffect, useState } from 'react';

/** A card's hue, taken from its picture: a very light wash for the card and a darker line around it (Figma 223:604). */
export type Tint = { bg: string; line: string };

const cache = new Map<string, Tint | null>();
const pending = new Map<string, Promise<Tint | null>>();

function toHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** The picture's main colour: an average that leans on the colourful pixels and skips near-white and near-black. */
function readTint(img: HTMLImageElement): Tint | null {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const px = ctx.getImageData(0, 0, size, size).data; // throws if the picture's host doesn't allow it
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [, s, l] = toHsl(px[i], px[i + 1], px[i + 2]);
    if (l < 0.08 || l > 0.95) continue;
    const weight = 0.15 + s;
    r += px[i] * weight; g += px[i + 1] * weight; b += px[i + 2] * weight; w += weight;
  }
  if (!w) return null;
  const [h, s] = toHsl(r / w, g / w, b / w);
  const sat = Math.round(Math.min(s, 0.6) * 100);
  return {
    bg: `hsl(${Math.round(h)} ${Math.round(sat * 0.45)}% 93%)`,
    line: `hsl(${Math.round(h)} ${Math.max(18, Math.min(sat, 42))}% 77%)`,
  };
}

function loadTint(src: string): Promise<Tint | null> {
  let p = pending.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        let t: Tint | null = null;
        try { t = readTint(img); } catch { t = null; }
        cache.set(src, t);
        resolve(t);
      };
      img.onerror = () => { cache.set(src, null); resolve(null); };
      img.src = src;
    });
    pending.set(src, p);
  }
  return p;
}

/** null until it's read, or when the picture can't be read (then the card keeps its plain cream). */
export function useTint(src: string | undefined): Tint | null {
  const [tint, setTint] = useState<Tint | null>(() => (src ? cache.get(src) ?? null : null));
  useEffect(() => {
    if (!src) { setTint(null); return; }
    if (cache.has(src)) { setTint(cache.get(src) ?? null); return; }
    let live = true;
    loadTint(src).then((t) => { if (live) setTint(t); });
    return () => { live = false; };
  }, [src]);
  return tint;
}
