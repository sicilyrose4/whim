import type { ComponentProps } from 'react';
import type { ShaderFill } from '@figma/expressive-components';
import * as stillClouds from './custom-effects/botanicalCloudsStill';
import type { ContentItem } from './types';

type CloudShader = ComponentProps<typeof ShaderFill>['shader'];

/** a stable number from a piece's id */
function hashOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function hueOf(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h * 60) % 360 + 360) % 360;
}
function hsl(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s, hh = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hh % 2) - 1)), m = l - c / 2;
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return { r: r + m, g: g + m, b: b + m, a: 1 };
}

/** Every piece gets its own clouds (Figma 250:2724's shader, used on the stack card and the Saved tile alike): the four colours keep the hue steps of Figma's green
 *  palette (sage, leaf green +30°, pale lime −15°, soft aqua +88°) but turn around the piece's own hue — its picture's
 *  colour when it has one, otherwise one picked from its id — so no two cards share a palette. */
const cardShaders = new Map<string, CloudShader>();
export function cardShader(item: ContentItem): CloudShader {
  let sh = cardShaders.get(item.id);
  if (!sh) {
    const n = hashOf(item.id);
    const h = (item.pictureAccent ? hueOf(item.pictureAccent) : null) ?? n % 360;
    const j = ((n >> 9) % 21) - 10; // a few degrees of wobble between the colours, also per piece
    sh = {
      setup: stillClouds.setup,
      render: stillClouds.render,
      params: {
        sage: hsl(h, 0.24, 0.66),
        leafGreen: hsl(h + 30 + j, 0.2, 0.59),
        paleLime: hsl(h - 15 - j, 0.78, 0.83),
        softAqua: hsl(h + 88 + j, 0.4, 0.72),
        grainAmount: 0.38999998569488525,
        cloudScale: 0.8899999856948853,
        blendSoftness: 0.7699999809265137,
        cloudDistortion: 0.6399999856948853,
      },
      manifest: stillClouds.manifest,
    };
    cardShaders.set(item.id, sh);
  }
  return sh;
}
/** and its clouds sit at their own spot, so even the shapes differ from card to card */
export const cloudShift = (id: string) => (hashOf(id) >> 4) % 160;

