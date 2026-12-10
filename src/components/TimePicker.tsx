import { useEffect, useRef, useState } from 'react';

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 15, 30, 45];

/** "08:00" ⇄ 8, 0, AM */
const parse = (v: string) => {
  const [h24, m] = v.split(':').map(Number);
  return { h: h24 % 12 || 12, m: m || 0, pm: h24 >= 12 };
};
const join = (h: number, m: number, pm: boolean) => `${String((h % 12) + (pm ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const label = (v: string) => { const t = parse(v); return `${t.h}:${String(t.m).padStart(2, '0')} ${t.pm ? 'PM' : 'AM'}`; };

/** A time, in Whim's style: a pill that opens hour, minute and AM/PM columns (the browser's own picker can't be styled). */
export function TimePicker({ value, onChange, labelledBy }: { value: string; onChange: (v: string) => void; labelledBy?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const t = parse(value);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc, true);
    // the chosen hour starts in view
    box.current?.querySelectorAll<HTMLElement>('.time-col [aria-pressed="true"]').forEach((b) => {
      const col = b.parentElement!; // scroll just the column, not the page
      col.scrollTop = b.offsetTop - col.offsetTop - col.clientHeight / 2 + b.offsetHeight / 2;
    });
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc, true); };
  }, [open]);

  const col = <T,>(name: string, list: T[], isOn: (x: T) => boolean, text: (x: T) => string, pick: (x: T) => void) => (
    <div className="time-col" role="group" aria-label={name}>
      {list.map((x) => (
        <button key={text(x)} type="button" className="time-opt" aria-pressed={isOn(x)} onClick={() => pick(x)}>
          {text(x)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="time-picker" ref={box}>
      <button type="button" className="time-pill" aria-haspopup="true" aria-expanded={open} aria-labelledby={labelledBy} onClick={() => setOpen((o) => !o)}>
        {label(value)}
      </button>
      {open && (
        <div className="time-pop">
          {col('Hour', HOURS, (h) => h === t.h, (h) => String(h), (h) => onChange(join(h, t.m, t.pm)))}
          {col('Minute', MINUTES, (m) => m === t.m, (m) => String(m).padStart(2, '0'), (m) => onChange(join(t.h, m, t.pm)))}
          {col('AM or PM', [false, true], (pm) => pm === t.pm, (pm) => (pm ? 'PM' : 'AM'), (pm) => onChange(join(t.h, t.m, pm)))}
        </div>
      )}
    </div>
  );
}
