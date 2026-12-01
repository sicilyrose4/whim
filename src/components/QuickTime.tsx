import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { useApp } from '../lib/state';
import { setTimeBudget } from '../lib/actions';
import type { TimeBudget } from '../lib/types';
import chevron from '../assets/brand/chevron-down.svg';

const TIMES: { id: TimeBudget | null; label: string; short: string }[] = [
  { id: '10', label: '10 minutes', short: '10 min' },
  { id: '30', label: '30 minutes', short: '30 min' },
  { id: '60', label: 'An hour', short: '1 hr' },
  { id: 'evening', label: 'An evening', short: 'Evening' },
  { id: null, label: 'No limit', short: 'Any' },
];

/** Top left of My stack: how much time you have right now. Picking one re-deals the cards you haven't seen. */
export function QuickTime() {
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const current = TIMES.find((t) => t.id === (state.timeBudget ?? null)) ?? TIMES[TIMES.length - 1];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (id: TimeBudget | null) => {
    dispatch({ type: 'update', fn: setTimeBudget(id) });
    setOpen(false);
    btn.current?.focus();
  };

  return (
    <div className="quick-time" ref={wrap}>
      <button
        ref={btn}
        className="quick-time-btn"
        aria-expanded={open}
        aria-controls="quick-time-pop"
        aria-label={`Time you have: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Clock size={17} strokeWidth={1.8} aria-hidden="true" />
        <span>{current.short}</span>
        <img className="quick-time-chevron" src={chevron} width={12.83} height={7.33} alt="" />
      </button>
      {open && (
        <div id="quick-time-pop" className="quick-time-pop" role="dialog" aria-labelledby="quick-time-h">
          <p id="quick-time-h" className="quick-time-h">How much time do you have?</p>
          <div className="quick-time-opts">
            {TIMES.map((t) => (
              <button key={t.label} className="pill" aria-pressed={t.id === (state.timeBudget ?? null)} onClick={() => pick(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="quick-time-note">Cards you haven’t seen yet change to fit.</p>
        </div>
      )}
    </div>
  );
}
