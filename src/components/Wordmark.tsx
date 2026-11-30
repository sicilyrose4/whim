import { useEffect, useRef, useState } from 'react';
import turtle from '../assets/brand/turtle.svg';
import { useApp, currentDay } from '../lib/state';
import { useSearching } from '../lib/searching';

const SIZES = { s: 0.8, m: 0.88, xl: 1.9 };

/**
 * The Whim turtle (Figma 152:27), drawn from the one piece of art in three clipped layers
 * (sprout, head, shell and body) so it can behave: it tucks its head in while Whim is out
 * looking, peeks back out when the results land, and its sprout starts the day small and
 * fills out as you finish things.
 */
export function Wordmark({ size = 'm', alive = false }: { size?: 's' | 'm' | 'xl'; alive?: boolean }) {
  const k = SIZES[size];
  const w = 50.81 * k;
  const h = 42 * k;
  if (!alive) return <img className={`wordmark wordmark-${size}`} src={turtle} width={w} height={h} alt="Whim" />;
  return <LivingTurtle size={size} w={w} h={h} />;
}

function LivingTurtle({ size, w, h }: { size: string; w: number; h: number }) {
  const { state } = useApp();
  const searching = useSearching().size > 0;
  const day = currentDay(state);
  const readToday = state.finished.filter((f) => f.day === day).length + state.paths.reduce((n, p) => n + p.finishedOn.filter((d) => d === day).length, 0);
  const sprout = readToday === 0 ? 0.6 : readToday === 1 ? 0.85 : 1;

  // when a search ends, peek out once
  const [peek, setPeek] = useState(false);
  const was = useRef(searching);
  useEffect(() => {
    if (was.current && !searching) {
      setPeek(true);
      const t = setTimeout(() => setPeek(false), 900);
      return () => clearTimeout(t);
    }
    was.current = searching;
  }, [searching]);
  useEffect(() => { was.current = searching; });

  const layer = (part: string) => <img className={`turtle-layer turtle-${part}`} src={turtle} width={w} height={h} alt="" draggable={false} />;
  return (
    <span
      className={`wordmark wordmark-${size} turtle${searching ? ' is-tucked' : ''}${peek ? ' is-peeking' : ''}`}
      style={{ width: w, height: h, ['--sprout' as string]: sprout }}
      role="img"
      aria-label={searching ? 'Whim, looking' : 'Whim'}
    >
      {layer('head')}
      {layer('body')}
      {layer('sprout')}
    </span>
  );
}
