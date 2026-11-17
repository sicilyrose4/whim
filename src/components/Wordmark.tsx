import turtle from '../assets/brand/turtle.svg';

const SIZES = { s: 0.8, m: 0.88, xl: 1.9 };

/** The Whim turtle (Figma 152:27). It's the logo only; tapping it does nothing. */
export function Wordmark({ size = 'm' }: { size?: 's' | 'm' | 'xl' }) {
  const k = SIZES[size];
  return <img className={`wordmark wordmark-${size}`} src={turtle} width={50.81 * k} height={42 * k} alt="Whim" />;
}
