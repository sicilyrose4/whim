import { useEffect, useRef, useState } from 'react';
import './styles/frame.css';

/** On a wide screen Whim shows inside a quiet phone frame, so it always looks like the phone app it is.
 *  The app runs in the frame at real phone size (sheets, tab bar and all stay inside it). */
export function PhoneFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(fitScale);

  // the phone keeps its real size (390 × 844) and shrinks as a whole to fit a small window
  useEffect(() => {
    const onResize = () => setScale(fitScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // keep the address bar's #/route in step with the screen shown in the frame
  const onLoad = () => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    // (the frame has the shared link now: drop ?url= from the address bar so a reload doesn't save it again)
    const sync = () => history.replaceState(null, '', `${window.location.pathname}${w.location.hash || '#/today'}`);
    w.addEventListener('hashchange', sync);
    sync();
  };

  return (
    <main className="frame-page">
      <div className="frame-device" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <iframe ref={frame} className="frame-screen" src={`${window.location.pathname}${window.location.search}${window.location.hash}`} title="Whim" onLoad={onLoad} />
      </div>
    </main>
  );
}

// device 390 × 844 + 9px bezel + 1px border on each side, with a little room around it
const fitScale = () => Math.min(1, (window.innerWidth - 24) / 410, (window.innerHeight - 24) / 864);

/** A computer (mouse or trackpad) always gets the frame, whatever the window size; a touch phone gets the app full screen. */
export const showFrame = () => window.self === window.top && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
