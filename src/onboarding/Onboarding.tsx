import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../lib/state';
import { ALL_FORMATS } from '../data/interests';
import type { Format, TimeBudget } from '../lib/types';
import { Wordmark } from '../components/Wordmark';
import { InterestPicker } from '../components/Pickers';
import { FormatIcon, KIND_LABEL, type Kind } from '../components/FormatIcon';
import { AgeSlider, TimeSlider } from '../components/StackSliders';
import '../screens/settings.css';
import whimScript from '../assets/intro/whim-script.svg';
import turtleBare from '../assets/intro/turtle-bare.svg';
import turtleSprout from '../assets/intro/turtle-sprout.svg';
import './intro.css';
import './onboarding.css';

type Step = 0 | 1 | 2;

const KIND_FORMATS: Record<Kind, Format[]> = {
  video: ['video', 'documentary'],
  audio: ['podcast'],
  article: ['article', 'longread'],
  book: ['book'],
};

export function Onboarding({ returning = false }: { returning?: boolean }) {
  const { state, dispatch } = useApp();
  const [step, setStep] = useState<Step>(0);
  // the opening (Figma 339:948): the turtle walks in, grows a sprout, walks off, and the logo comes up.
  // A tap skips straight to the end; with reduced motion it starts at the end
  const [skipped, setSkipped] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [interests, setInterests] = useState<string[]>(state.interests);
  const [custom, setCustom] = useState<string[]>(state.customInterests);
  const [formats, setFormats] = useState<Format[]>(state.formats);
  const [timeBudget, setTimeBudget] = useState<TimeBudget | null>(state.timeBudget ?? null);
  const [maxAge, setMaxAge] = useState<number | null>(state.maxAge ?? null);

  const allFormats = formats.length === ALL_FORMATS.length;
  const interestCount = interests.length + custom.length;

  // Log back in: the logo, line and button lift away, then the app comes in (top bar, tab bar, the stack dealing in)
  const [leaving, setLeaving] = useState(false);
  const logBackIn = () => {
    setLeaving(true);
    try { sessionStorage.setItem('whim:justOnboarded', '1'); } catch { /* private mode */ }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      if (!reduce) document.documentElement.classList.add('whim-arriving');
      window.setTimeout(() => document.documentElement.classList.remove('whim-arriving'), 1600);
      dispatch({ type: 'patch', patch: { signedOut: false } });
    }, reduce ? 0 : 520);
  };

  const finish = () => {
    // My stack plays its dealing animation for this first stack
    try { sessionStorage.setItem('whim:justOnboarded', '1'); } catch { /* private mode */ }
    dispatch({
      type: 'completeOnboarding',
      patch: { interests, customInterests: custom, formats, timeBudget, maxAge, theme: state.theme, accent: state.accent },
    });
  };

  if (step === 0) {
    return (
      <main className={`intro${skipped ? ' is-skipped' : ''}${leaving ? ' is-leaving' : ''}`} onClick={() => setSkipped(true)}>
        <div className="intro-turtle" aria-hidden="true">
          <img className="intro-turtle-bare" src={turtleBare} alt="" />
          <img className="intro-turtle-sprout" src={turtleSprout} alt="" />
        </div>
        <h1 className="intro-logo">
          <img src={whimScript} width={184} height={78} alt="Whim" />
        </h1>
        <p className="intro-tagline">feed your brain</p>
        <button
          className="intro-start"
          onClick={() => (returning ? !leaving && logBackIn() : setStep(1))}
        >
          {returning ? 'Log back in' : 'Get started'}
        </button>
      </main>
    );
  }

  return (
    <main className="ob">
      <div className="haze" aria-hidden="true" />
      <header className="ob-top">
        <button
          className="ob-back"
          onClick={() => setStep((s) => (s - 1) as Step)}
          aria-label="Back"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <Wordmark size="s" />
        <span aria-hidden="true" />
      </header>
      {/* where you are: two steps, the current one and the ones done filled in */}
      <div className="ob-steps" role="progressbar" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} aria-label={`Step ${step} of 2`}>
        {[1, 2].map((n) => (
          <span key={n} className={`ob-steps-bar${n <= step ? ' is-on' : ''}`} />
        ))}
      </div>

      {step === 1 && (
        <section className="ob-step rise" aria-labelledby="ob-interests-h">
          <h1 id="ob-interests-h" className="ob-h">What are you curious about?</h1>
          <p className="ob-sub">Pick as many as you like. Whim deals your first hand from these.</p>

          <InterestPicker
            interests={interests}
            custom={custom}
            onChange={(i, c) => {
              setInterests(i);
              setCustom(c);
            }}
            idPrefix="ob"
            animate
          />

          <div className="ob-actions">
            <button className="btn btn-primary" disabled={interestCount === 0} onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="ob-step rise" aria-labelledby="ob-formats-h">
          <h1 id="ob-formats-h" className="ob-h">How do you like to take things in?</h1>
          <p className="ob-sub">What kinds of things, how much time you usually have, and how new. You can change these anytime in Settings.</p>

          <div className="pill-row ob-kinds">
            {/* All, or just the kinds you pick; picking one from All means just that one */}
            <button className="pill" aria-pressed={allFormats} onClick={() => setFormats([...ALL_FORMATS])}>
              All
            </button>
            {(Object.keys(KIND_FORMATS) as Kind[]).map((k) => {
              const on = !allFormats && KIND_FORMATS[k].some((f) => formats.includes(f));
              const pick = () => {
                if (allFormats) return setFormats([...KIND_FORMATS[k]]);
                const next = on ? formats.filter((f) => !KIND_FORMATS[k].includes(f)) : [...new Set([...formats, ...KIND_FORMATS[k]])];
                setFormats(next.length ? next : [...ALL_FORMATS]);
              };
              return (
                <button key={k} className="pill" aria-pressed={on} onClick={pick}>
                  <FormatIcon kind={k} className="pill-icon" />
                  {KIND_LABEL[k]}
                </button>
              );
            })}
          </div>

          <div className="ob-sliders">
            <TimeSlider value={timeBudget} onChange={setTimeBudget} />
            <AgeSlider value={maxAge} onChange={setMaxAge} />
          </div>

          <div className="ob-actions">
            <button className="btn btn-primary" disabled={formats.length === 0} onClick={finish}>
              Deal my first stack
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
