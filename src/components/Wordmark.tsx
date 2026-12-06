import turtle from '../assets/brand/turtle.svg';
import turtleDark from '../assets/clouds/turtle-dark.svg';

const SIZES = { s: 0.8, m: 0.88, xl: 1.9 };

/** The Whim turtle (Figma 152:27). It's the logo only; tapping it does nothing. */
export function Wordmark({ size = 'm' }: { size?: 's' | 'm' | 'xl' }) {
  const k = SIZES[size];
  return <img className={`wordmark wordmark-${size}`} src={size === 'm' ? turtleDark : turtle /* the top bar's turtle: near-black with a white shell (Figma 250:1738) */} width={50.81 * k} height={42 * k} alt="Whim" />;
}
