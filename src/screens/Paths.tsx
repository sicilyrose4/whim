import { useEffect, useRef, useState, type FormEvent } from 'react';
import { askConfirm } from '../lib/confirm';
import { ArrowRight, Check, Leaf, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { generator } from '../lib/generator';
import type { PathPlan } from '../lib/generator/ContentGenerator';
import { getItem } from '../lib/library';
import { abandonPath, isPathDone, markWhimPathed, MAX_ACTIVE_PATHS, startPath } from '../lib/actions';
import { interestLabel } from '../data/interests';
import { FormatIcon } from '../components/FormatIcon';
import { ItemSheet } from '../components/ItemSheet';
import type { ContentItem, Path } from '../lib/types';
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
      <h1 className="paths-h">Paths</h1>

      {/* ── start a path: the box comes first ── */}
      {!plan && (
        <section className="path-start" aria-labelledby="start-h">
          <h2 id="start-h" className="visually-hidden">Start a path</h2>
          {atLimit ? (
            <p className="path-limit">
              You have {MAX_ACTIVE_PATHS} paths going. Finish or let one go to start another. A few at a time keeps it calm.
            </p>
          ) : (
            <>
              <form className="path-form" onSubmit={build}>
                <label htmlFor="path-topic" className="path-form-label">I want to know more about…</label>
                <p className="path-form-hint">Whim gathers 5 free pieces, from a gentle start to the deep end.</p>
                <div className="path-form-row">
                  <input
                    id="path-topic"
                    className="path-field"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="the deep ocean, Roman roads…"
                    autoComplete="off"
                  />
                  <button type="submit" className="path-go" disabled={!topic.trim() || building} aria-label="Build my path">
                    {building ? <span className="path-go-dots" aria-hidden="true">…</span> : <ArrowRight size={20} aria-hidden="true" />}
                  </button>
                </div>
              </form>
              <div className="pill-row path-suggest">
                {[...new Set([...suggestions, ...EXAMPLES])].slice(0, 6).map((s) => (
                  <button key={s} className="pill pill-s" onClick={() => build(undefined, s)}>
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* ── a new path, before you start it ── */}
      {plan && (
        <section ref={previewRef} className="path-preview rise" aria-labelledby="preview-h">
          <p className="path-preview-kicker">Your new path</p>
          <h2 id="preview-h" className="path-topic">{plan.topic}</h2>
          <p className="path-preview-note">
            {plan.itemIds.length === 0
              ? `Whim couldn’t find anything good on “${plan.topic}” yet. Try saying it another way, or a little broader.`
              : plan.itemIds.length < 5
              ? `Whim found ${plan.itemIds.length} ${plan.itemIds.length === 1 ? 'piece' : 'pieces'} right on this, so it’s a shorter path.`
              : plan.directMatches >= 5
                ? 'Five pieces in a suggested order. Take them whenever you like.'
                : plan.directMatches === 0
                  ? `Whim doesn’t know much about “${plan.topic}” yet, so this path wanders through nearby ideas.`
                  : `${plan.directMatches} ${plan.directMatches === 1 ? 'piece is' : 'pieces are'} right on “${plan.topic}”, plus ${5 - plan.directMatches} nearby.`}
          </p>
          <ol className="step-list">
            {planItems.map((item) => (
              <li key={item.id} className="step-row is-static">
                <FormatIcon item={item} className="step-icon" />
                <span className="step-title">{item.title}</span>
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
              Try another topic
            </button>
          </div>
        </section>
      )}

      {active.map((p) => (
        <PathSteps key={p.id} path={p} onOpenItem={setOpenId} />
      ))}

      {completed.length > 0 && (
        <section className="paths-done" aria-labelledby="paths-done-h">
          <h2 id="paths-done-h" className="paths-done-h">Finished paths</h2>
          {completed.map((p) => (
            <PathSteps key={p.id} path={p} onOpenItem={setOpenId} />
          ))}
        </section>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/** One path: its topic as a heading, then its five pieces as rows (✓ once finished). */
function PathSteps({ path, onOpenItem }: { path: Path; onOpenItem: (id: string) => void }) {
  const { dispatch } = useApp();
  const items = path.itemIds.map(getItem) as ContentItem[];
  const done = isPathDone(path);
  const doneCount = path.finishedOn.filter((d) => d !== null).length;
  const letGo = async () => {
    if (await askConfirm({ title: `Let the “${path.topic}” path go?`, body: 'Anything you finished stays under Saved.', yes: 'Let it go' })) {
      dispatch({ type: 'update', fn: abandonPath(path.id) });
    }
  };
  return (
    <section className="path" aria-labelledby={`path-h-${path.id}`}>
      <div className="path-head">
        <h2 id={`path-h-${path.id}`} className="path-topic">{path.topic}</h2>
        {/* the path grows a leaf for each step you finish */}
        <span className={`path-leaves${done ? ' is-done' : ''}`} role="img" aria-label={done ? 'Done' : `${doneCount} of 5 done`}>
          {path.finishedOn.map((d, n) => (
            <Leaf key={n} size={15} strokeWidth={2} className={d !== null ? 'is-grown' : undefined} aria-hidden="true" />
          ))}
        </span>
        {!done && (
          <button className="path-letgo" onClick={letGo} aria-label={`Let the ${path.topic} path go`}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      <ol className="step-list">
        {items.map((item, k) => {
          const finished = path.finishedOn[k] !== null;
          return (
            <li key={item.id}>
              <button className={`step-row${finished ? ' is-done' : ''}`} onClick={() => onOpenItem(item.id)}>
                <FormatIcon item={item} className="step-icon" />
                <span className="step-title">{item.title}</span>
                {finished && <Check className="step-check" size={18} strokeWidth={2.4} aria-label="finished" />}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
