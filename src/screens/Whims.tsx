import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../lib/state';
import { isWhimReady } from '../lib/actions';
import { WhimCard } from '../components/WhimCard';
import { ItemSheet } from '../components/ItemSheet';
import type { Whim } from '../lib/types';

export function Whims({ onCapture, onMakePath }: { onCapture: () => void; onMakePath: (w: Whim) => void }) {
  const { state, day } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const drifting = state.whims.filter((w) => !isWhimReady(w.createdDay, day));
  const ready = state.whims.filter((w) => isWhimReady(w.createdDay, day));

  return (
    <div className="whims rise">
      <header className="masthead">
        <h1 className="masthead-h">Whims</h1>
        <p className="masthead-sub">
          Passing questions, caught before they float off. Each one drifts overnight and comes back with something to explore.
        </p>
      </header>

      <button className="capture-inline" onClick={onCapture}>
        <Plus size={22} aria-hidden="true" />
        <span>What are you wondering?</span>
      </button>

      {state.whims.length === 0 && (
        <p className="muted whims-empty">
          Nothing caught yet. Next time a question crosses your mind, tap <strong>+</strong> and write one sentence.
        </p>
      )}

      {drifting.length > 0 && (
        <section className="whims-section" aria-labelledby="drifting-h">
          <h2 id="drifting-h" className="section-h">Drifting</h2>
          <div className="whims-grid">
            {drifting.map((w) => (
              <WhimCard key={w.id} whim={w} onOpenItem={setOpenId} onMakePath={onMakePath} />
            ))}
          </div>
        </section>
      )}

      {ready.length > 0 && (
        <section className="whims-section" aria-labelledby="ready-h">
          <h2 id="ready-h" className="section-h">Came back to you</h2>
          <div className="whims-grid">
            {ready.map((w) => (
              <WhimCard key={w.id} whim={w} onOpenItem={setOpenId} onMakePath={onMakePath} />
            ))}
          </div>
        </section>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
