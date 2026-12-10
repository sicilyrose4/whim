import { useEffect, useRef, useState } from 'react';
import seed from '../assets/grow/seed.svg';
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

/** The plant, piece by piece, as drawn on Figma 276:4011's frame (y measured from 165, the top of the plant).
 *  It's shown at 0.28 scale, the size Figma 336:277 gives it under the whim's name.
 *  `at` is the stage it appears in; `o` is where a leaf grows from (its stem end). */
const TOP = 165;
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

/** the progress line under the plant, one per stage */
const SAYS = [null, 'finding results...', 'searching...', 'just a bit longer...', 'almost done!'];

const GROW_AT = 700; // the first stem starts once the seed has settled
const STEP = 1100; // ms between stages
const HOLD = 1500; // "almost done!" with the full plant, before the finds come up

/** A whim just caught (Figma 336:277): the seed drops in where its finds will go, the plant grows while Whim searches,
 *  and the line under it says how it's going. Calls onDone once the plant is grown and the search is over. */
export function PlantingInline({ busy, text, onDone }: { busy: boolean; text: string; onDone: () => void }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [stage, setStage] = useState(reduced ? 3 : 0);
  const started = useRef(Date.now());
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (reduced) return;
    const timers = [1, 2, 3].map((s) => window.setTimeout(() => setStage((x) => Math.max(x, s)), GROW_AT + (s - 1) * STEP));
    return () => timers.forEach(window.clearTimeout);
  }, [reduced]);

  useEffect(() => {
    if (stage < 3 || busy) return;
    const wait = reduced ? 0 : Math.max(0, started.current + GROW_AT + 3 * STEP - Date.now());
    const t1 = window.setTimeout(() => setStage(4), wait);
    const t2 = window.setTimeout(() => done.current(), wait + HOLD);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [stage, busy, reduced]);

  return (
    <div className="whim-planting" role="status" aria-live="polite">
      <div className="whim-plant" aria-hidden="true">
        <div className="whim-plant-stage">
          {PARTS.map((p, i) => (
            <img
              key={i}
              src={p.src}
              alt=""
              className={`whim-plant-part is-${p.kind}${stage >= p.at ? ' is-in' : ''}`}
              style={{ left: p.x, top: p.y - TOP, width: p.w, height: p.h, transformOrigin: 'o' in p ? p.o : undefined }}
            />
          ))}
        </div>
        <img className="whim-plant-seed" src={seed} alt="" />
      </div>
      <p className="whim-plant-says" aria-hidden="true">
        {SAYS.map((s, i) => s && (
          <span key={i} className={Math.max(stage, 1) === i ? 'is-on' : undefined}>{s}</span>
        ))}
      </p>
      <span className="visually-hidden">{stage < 4 ? `Planting “${text}” and finding results` : 'Results found'}</span>
    </div>
  );
}
