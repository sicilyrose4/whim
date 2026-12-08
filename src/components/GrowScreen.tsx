import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlantFrom } from './CaptureSheet';
import { useSearching } from '../lib/searching';
import turtle from '../assets/clouds/turtle-dark.svg';
import chevronLeft from '../assets/grow/chevron-left.svg';
import dirt from '../assets/grow/dirt.svg';
import seed from '../assets/grow/seed.svg';
import splash from '../assets/grow/splash.svg';
import stem1 from '../assets/grow/stem1.svg';
import stem2 from '../assets/grow/stem2.svg';
import stem3 from '../assets/grow/stem3.svg';
import leaf1 from '../assets/grow/leaf1.svg';
import leaf2 from '../assets/grow/leaf2.svg';
import leaf3 from '../assets/grow/leaf3.svg';
import leaf4 from '../assets/grow/leaf4.svg';
import vein1 from '../assets/grow/vein1.svg';
import vein2 from '../assets/grow/vein2.svg';
import vein3 from '../assets/grow/vein3.svg';
import vein4 from '../assets/grow/vein4.svg';
import './grow.css';

/** The plant, piece by piece, where Figma 276:4011 draws it on its 390×844 frame. `at` is the stage it appears in;
 *  `o` is where a leaf grows from (its stem end), as a transform-origin. */
const PARTS = [
  { src: stem1, x: 185.88, y: 447.5, w: 69.12, h: 225, at: 1, kind: 'stem' },
  { src: leaf1, x: 61.29, y: 454, w: 137.3, h: 67.86, at: 1, kind: 'leaf', o: '100% 30%' },
  { src: vein1, x: 92.5, y: 467.2, w: 102, h: 48.8, at: 1, kind: 'leaf', o: '100% 100%' },
  { src: leaf2, x: 231.48, y: 401.91, w: 136.97, h: 75.86, at: 2, kind: 'leaf', o: '0% 90%' },
  { src: vein2, x: 240, y: 411, w: 115.5, h: 49, at: 2, kind: 'leaf', o: '0% 100%' },
  { src: stem2, x: 139, y: 340.5, w: 72.77, h: 170, at: 3, kind: 'stem' },
  { src: leaf3, x: 87, y: 258, w: 96.91, h: 114.86, at: 3, kind: 'leaf', o: '100% 100%' },
  { src: vein3, x: 94.5, y: 268, w: 83.5, h: 97, at: 3, kind: 'leaf', o: '100% 100%' },
  { src: stem3, x: 205, y: 237, w: 50.14, h: 194, at: 4, kind: 'stem' },
  { src: leaf4, x: 214.88, y: 169.94, w: 110.61, h: 121.81, at: 4, kind: 'leaf', o: '0% 100%' },
  { src: vein4, x: 224.94, y: 178.5, w: 91.56, h: 102.5, at: 4, kind: 'leaf', o: '0% 100%' },
] as const;

/** what Whim says beside the newest leaf at each stage */
const SAYS = [
  null,
  { text: 'finding results...', x: 47, y: 522 },
  { text: 'searching...', x: 253, y: 366 },
  { text: 'just a bit longer...', x: 121, y: 238 },
  { text: 'almost done!', x: 225, y: 142 },
];

/** the soil kicked up when the seed lands */
const DOTS = [
  { x: 158, y: 620, w: 5, h: 6 }, { x: 170, y: 601, w: 3, h: 4 }, { x: 142, y: 615, w: 4, h: 4 }, { x: 208, y: 612, w: 3, h: 4 },
  { x: 176, y: 626, w: 7, h: 7 }, { x: 163, y: 634, w: 7, h: 7 }, { x: 199, y: 633, w: 7, h: 7 }, { x: 186, y: 605, w: 5, h: 5 },
  { x: 139, y: 630, w: 2, h: 2 }, { x: 202, y: 598, w: 3, h: 3 },
];

const STEP = 1100; // ms between growth stages
// the words lift out of the input and rise while the screen changes, wait a beat, then drop into the soil with the seed
const LIFT = 850;
const DROP_AT = 1250;
const DROP = 600;
const LAND = DROP_AT + DROP;
const GROW_AT = LAND + 200; // the first stem starts once the seed has settled
const HOVER = -413; // how far above its place in the soil the whim hangs before it drops (Figma's label sits at y 743)
const LEAF = { x: 270, y: 231 }; // the top leaf the screen zooms into

type Phase = 'fall' | 'grow' | 'zoom' | 'flood';

/** A whim you just caught, planted (Figma 276:4011): the seed falls into the soil, a plant grows while Whim searches,
 *  then the screen zooms into its top leaf until it's all green, and the green opens out onto the Whims screen. */
export function GrowScreen({ whimId, text, from, onDone }: { whimId: string; text: string; from?: PlantFrom; onDone: () => void }) {
  const searching = useSearching();
  const busy = searching.has(whimId);
  const [phase, setPhase] = useState<Phase>('fall');
  const [stage, setStage] = useState(0);
  const started = useRef(Date.now());
  const words = useRef<HTMLSpanElement>(null);

  // the same words you typed, carried from the input up the screen and down into the ground
  useLayoutEffect(() => {
    const el = words.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const s = from ? from.font / 24 : 0.8;
    const x0 = from ? from.left + (r.width * s) / 2 - (r.left + r.width / 2) : 0;
    const y0 = from ? from.cy - (r.top + r.height / 2) : HOVER + 120;
    const dark = '#1d1b19', soil = '#f8f4f0';
    const total = LAND;
    el.animate(
      [
        { offset: 0, transform: `translate(${x0}px, ${y0}px) scale(${s})`, color: dark, opacity: from ? 1 : 0, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
        { offset: LIFT / total, transform: `translate(0, ${HOVER}px) scale(1)`, color: dark, opacity: 1 },
        { offset: DROP_AT / total, transform: `translate(0, ${HOVER}px) scale(1)`, color: dark, opacity: 1, easing: 'cubic-bezier(0.5, 0, 0.75, 0.3)' },
        { offset: (LAND - 90) / total, color: dark, opacity: 1 },
        { offset: 1, transform: 'none', color: soil, opacity: 1 },
      ],
      { duration: total, fill: 'backwards' },
    );
  }, [from]);

  // the seed lands, then a stage every STEP; the last stage waits for the search to finish
  useEffect(() => {
    const timers = [1, 2, 3].map((s) => window.setTimeout(() => { setPhase('grow'); setStage((x) => Math.max(x, s)); }, GROW_AT + (s - 1) * STEP));
    return () => timers.forEach(window.clearTimeout);
  }, []);
  useEffect(() => {
    if (stage < 3 || busy) return;
    const wait = Math.max(0, started.current + GROW_AT + 3 * STEP - Date.now());
    const t1 = window.setTimeout(() => setStage(4), wait);
    const t2 = window.setTimeout(() => setPhase('zoom'), wait + 1300);
    const t3 = window.setTimeout(() => setPhase('flood'), wait + 1300 + 1150);
    const t4 = window.setTimeout(onDone, wait + 1300 + 1150 + 950);
    return () => [t1, t2, t3, t4].forEach(window.clearTimeout);
  }, [stage, busy, onDone]);

  return (
    <div className={`grow is-${phase}`} role="status" aria-live="polite">
      <div className="grow-stage" style={{ transformOrigin: `${LEAF.x}px ${LEAF.y}px` }}>
        <img className="grow-dirt" src={dirt} alt="" style={{ left: -9, top: 628 }} />
        <p className="grow-whim"><span ref={words} className="grow-words">{text}</span></p>
        {DOTS.map((d, i) => (
          <span key={i} className="grow-dot" style={{ left: d.x, top: d.y, width: d.w, height: d.h, animationDelay: `${LAND - 140 + (i % 4) * 40}ms` }} />
        ))}
        <img className="grow-splash" src={splash} alt="" style={{ left: 173.5, top: 633.9 }} />
        <img className="grow-seed" src={seed} alt="" style={{ left: 183, top: 667 }} />
        {PARTS.map((p, i) => (
          <img
            key={i}
            src={p.src}
            alt=""
            className={`grow-part is-${p.kind}${stage >= p.at ? ' is-in' : ''}`}
            style={{ left: p.x, top: p.y, width: p.w, height: p.h, transformOrigin: 'o' in p ? p.o : undefined, transitionDelay: p.kind === 'leaf' ? '380ms' : '0ms' }}
          />
        ))}
        {SAYS.map((s, i) => s && (
          <p key={i} className={`grow-says${stage === i ? ' is-on' : ''}`} style={{ left: s.x, top: s.y }} aria-hidden="true">{s.text}</p>
        ))}
      </div>
      <div className="grow-top">
        <img className="grow-turtle" src={turtle} alt="" />
        <button className="grow-back" onClick={onDone}>
          <img src={chevronLeft} width={14} height={14} alt="" /> Back to Whims
        </button>
      </div>
      <div className="grow-green" aria-hidden="true" />
      <span className="visually-hidden">{stage < 4 ? `Planting “${text}” and finding results` : 'Results found'}</span>
    </div>
  );
}
