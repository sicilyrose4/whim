import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../lib/state';
import { generator } from '../lib/generator/LocalTagGenerator';
import type { PathPlan } from '../lib/generator/ContentGenerator';
import { getItem } from '../lib/library';
import { isPathDone, markWhimPathed, MAX_ACTIVE_PATHS, startPath } from '../lib/actions';
import { hiddenLabel, metaLine } from '../lib/format';
import { interestLabel } from '../data/interests';
import { PathCard } from '../components/PathCard';
import { ItemSheet } from '../components/ItemSheet';
import type { ContentItem } from '../lib/types';
import './paths.css';

const EXAMPLES = ['the deep ocean', 'how typefaces work', 'why we sleep', 'stoicism', 'what makes a city walkable'];

interface Props {
  /** set when a whim is turned into a path */
  seed?: { topic: string; whimId: string } | null;
  onSeedUsed?: () => void;
}

export function Paths({ seed, onSeedUsed }: Props) {
  const { state, day, dispatch } = useApp();
  const [topic, setTopic] = useState('');
  const [fromWhim, setFromWhim] = useState<string | null>(null);
  const [plan, setPlan] = useState<PathPlan | null>(null);
  const [building, setBuilding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const previewRef = useRef<HTMLElement>(null);

  // The preview sits below your current paths, so bring it into view when it appears.
  useEffect(() => {
    if (!plan || !previewRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    previewRef.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [plan]);

  const active = state.paths.filter((p) => !isPathDone(p));
  const completed = state.paths.filter(isPathDone);
  const atLimit = active.length >= MAX_ACTIVE_PATHS;

  const suggestions = [
    ...state.interests.map((i) => interestLabel(i).toLowerCase()),
    ...state.customInterests,
  ].slice(0, 6);

  const build = async (e?: FormEvent, t = topic) => {
    e?.preventDefault();
    if (!t.trim()) return;
    setTopic(t);
    setBuilding(true);
    const p = await generator.buildPath(t.trim(), state);
    setPlan(p);
    setBuilding(false);
  };

  // A whim arrived: build its path right away.
  useEffect(() => {
    if (!seed) return;
    setFromWhim(seed.whimId);
    build(undefined, seed.topic);
    onSeedUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  const begin = () => {
    if (!plan) return;
    dispatch({ type: 'update', fn: startPath(plan.topic, plan.itemIds, day) });
    if (fromWhim) dispatch({ type: 'update', fn: markWhimPathed(fromWhim) });
    setFromWhim(null);
    setPlan(null);
    setTopic('');
  };

  const planItems = plan ? (plan.itemIds.map(getItem) as ContentItem[]) : [];

  return (
    <div className="paths rise">
      <header className="masthead">
        <h1 className="masthead-h">Paths</h1>
        {active.length === 0 && (
          <p className="masthead-sub">Name something you’re curious about. Whim gives you five pieces, one a day, from a gentle start to the deep end.</p>
        )}
      </header>

      {/* ── active ── */}
      {active.length > 0 && (
        <section className="paths-section paths-current" aria-labelledby="active-h">
          <h2 id="active-h" className="visually-hidden">Your current {active.length === 1 ? 'path' : 'paths'}</h2>
          <div className="paths-grid">
            {active.map((p) => (
              <PathCard key={p.id} path={p} onOpenItem={setOpenId} />
            ))}
          </div>
        </section>
      )}

      {/* ── start / preview ── */}
      {!plan ? (
        <section className={`path-start${active.length ? ' path-start-below' : ''}`} aria-labelledby="start-h">
          <h2 id="start-h" className="visually-hidden">Start a path</h2>
          {atLimit ? (
            <p className="muted path-limit">
              You have {MAX_ACTIVE_PATHS} paths going. Finish or let one go to start another. A few at a time keeps it calm.
            </p>
          ) : (
            <>
              <form className="path-form" onSubmit={build}>
                <label htmlFor="path-topic" className="path-form-label">
                  I want to know more about…
                </label>
                {active.length > 0 && (
                  <p className="muted path-form-hint">Five pieces, one a day, from a gentle start to the deep end.</p>
                )}
                <div className="path-form-row">
                  <input
                    id="path-topic"
                    className="field path-field"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="the deep ocean, Roman roads, why music gives us chills…"
                    autoComplete="off"
                  />
                  <button type="submit" className="btn btn-primary" disabled={!topic.trim() || building}>
                    {building ? 'Gathering…' : 'Build my path'}
                    {!building && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                </div>
              </form>
              <div className="path-suggest">
                <p className="meta">Or try</p>
                <div className="pill-row pill-row-compact">
                  {[...new Set([...suggestions, ...EXAMPLES])].slice(0, 8).map((s) => (
                    <button key={s} className="pill pill-s" onClick={() => build(undefined, s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        <section ref={previewRef} className="path-preview rise" aria-labelledby="preview-h">
          <p className="meta">Your path</p>
          <h2 id="preview-h" className="path-preview-h">{plan.topic}</h2>
          <p className="muted path-preview-note">
            {plan.itemIds.length < 5
              ? `Whim could only gather ${plan.itemIds.length} pieces for this one so far.`
              : plan.directMatches >= 5
                ? 'Five pieces, mixed formats, shortest first. Day 1 is ready now; the rest reveal one day at a time.'
                : plan.directMatches === 0
                  ? `Whim doesn’t know much about “${plan.topic}” yet, so this path wanders through nearby ideas from your interests.`
                  : `Whim found ${plan.directMatches} ${plan.directMatches === 1 ? 'piece' : 'pieces'} right on “${plan.topic}” and added ${5 - plan.directMatches} nearby ones from your interests.`}
          </p>

          <ol className="preview-list">
            {planItems.map((item, k) => (
              <li key={item.id} className="preview-row">
                <span className="preview-day">Day {k + 1}</span>
                {k === 0 ? (
                  <span className="preview-first">
                    <span className="preview-title">{item.title}</span>
                    <span className="meta">{metaLine(item)}</span>
                  </span>
                ) : (
                  <span className="preview-hidden">{hiddenLabel(item)}</span>
                )}
              </li>
            ))}
          </ol>

          <div className="path-preview-actions">
            <button className="btn btn-primary" onClick={begin} disabled={planItems.length === 0}>
              Start this path
            </button>
            <button
              className="btn btn-text"
              onClick={() => {
                setPlan(null);
                setFromWhim(null);
              }}
            >
              Try a different topic
            </button>
          </div>
        </section>
      )}

      {completed.length > 0 && (
        <section className="paths-section" aria-labelledby="done-h">
          <h2 id="done-h" className="section-h">Paths you’ve finished</h2>
          <ul className="done-paths">
            {completed.map((p) => (
              <li key={p.id} className="done-path">
                <span className="done-path-topic">{p.topic}</span>
                <span className="meta">5 pieces · finished day {Math.max(...(p.finishedOn as number[])) + 1}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
