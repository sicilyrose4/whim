import { useEffect, useRef } from 'react';
import './styles/frame.css';

/** On a wide screen Whim shows inside a quiet phone frame, so it always looks like the phone app it is.
 *  The app runs in the frame at real phone size (sheets, tab bar and all stay inside it). */
export function PhoneFrame() {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // narrow the window enough and it's a phone again: show the app itself
    const mq = window.matchMedia(WIDE);
    const onChange = () => !mq.matches && window.location.reload();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // keep the address bar's #/route in step with the screen shown in the frame
  const onLoad = () => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    const sync = () => history.replaceState(null, '', w.location.hash || '#/today');
    w.addEventListener('hashchange', sync);
    sync();
  };

  return (
    <main className="frame-page">
      <div className="frame-device">
        <iframe ref={frame} className="frame-screen" src={`${window.location.pathname}${window.location.hash}`} title="Whim" onLoad={onLoad} />
      </div>
    </main>
  );
}

export const WIDE = '(min-width: 640px)';
export const showFrame = () => window.self === window.top && window.matchMedia(WIDE).matches;
