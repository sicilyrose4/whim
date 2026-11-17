import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../lib/state';
import { ALL_FORMATS } from '../data/interests';
import type { Format } from '../lib/types';
import { Wordmark } from '../components/Wordmark';
import { InterestPicker } from '../components/Pickers';
import { FormatIcon, KIND_LABEL, type Kind } from '../components/FormatIcon';
import whimScript from '../assets/brand/whim-script.svg';
import './onboarding.css';

type Step = 0 | 1 | 2;

const KIND_FORMATS: Record<Kind, Format[]> = {
  video: ['video', 'documentary'],
  audio: ['podcast'],
  article: ['article', 'longread'],
  book: ['book'],
};

const DRIFTING_CURIOSITIES = [
  'why do cats purr?',
  'who invented the sidewalk?',
  'how do octopuses think?',
  'what makes a song catchy?',
  'why is the sky dark at night?',
  'how did Rome get its water?',
  'what is a typeface, really?',
  'do trees talk to each other?',
];

/** Edge positions that keep the drifting questions clear of the centered text. */
const DRIFT_SPOTS: [string, string][] = [
  ['5%', '9%'],
  ['62%', '6%'],
  ['3%', '30%'],
  ['72%', '24%'],
  ['6%', '78%'],
  ['66%', '82%'],
  ['30%', '92%'],
  ['76%', '58%'],
];

export function Onboarding({ returning = false }: { returning?: boolean }) {
  const { state, dispatch } = useApp();
  const [step, setStep] = useState<Step>(0);
  // the turtle walks in from the right, then the rest of the welcome fades in
  const [walkIn] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [interests, setInterests] = useState<string[]>(state.interests);
  const [custom, setCustom] = useState<string[]>(state.customInterests);
  const [formats, setFormats] = useState<Format[]>(state.formats);

  const allFormats = formats.length === ALL_FORMATS.length;
  const interestCount = interests.length + custom.length;

  const finish = () =>
    dispatch({
      type: 'completeOnboarding',
      patch: { interests, customInterests: custom, formats, theme: state.theme, accent: state.accent },
    });

  if (step === 0) {
    return (
      <main className={`ob ob-welcome${walkIn ? ' ob-intro' : ''}`}>
        <div className="haze" aria-hidden="true" />
        <div className="drift-field" aria-hidden="true">
          {DRIFTING_CURIOSITIES.map((q, i) => (
            <span
              key={q}
              className="drift-word"
              style={{
                ['--i' as string]: i,
                left: DRIFT_SPOTS[i][0],
                top: DRIFT_SPOTS[i][1],
              }}
            >
              {q}
            </span>
          ))}
        </div>
        <div className={`ob-welcome-inner${walkIn ? '' : ' rise'}`}>
          <Wordmark size="xl" />
          <h1 className="ob-tagline">
            <img src={whimScript} width={184} height={78} alt="Whim" />
          </h1>
          <p className="ob-lede">
            Feed your brain.
          </p>
          <button
            className="btn btn-primary ob-begin"
            onClick={() => (returning ? dispatch({ type: 'patch', patch: { signedOut: false } }) : setStep(1))}
          >
            {returning ? 'Log back in' : 'Begin'}
          </button>
        </div>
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
        <p className="meta ob-progress" aria-live="polite">
          <span className="visually-hidden">Step </span>
          {step} <span aria-hidden="true">/</span>
          <span className="visually-hidden"> of </span> 2
        </p>
      </header>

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
          <p className="ob-sub">Choose one or all. You can change this anytime in Settings.</p>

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
