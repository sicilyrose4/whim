/** Logo placeholder: a plain rectangle until the real logo is designed. Every logo spot uses this component. */
export function Wordmark({ size = 'm' }: { size?: 's' | 'm' | 'xl' }) {
  return <span className={`wordmark wordmark-${size}`} role="img" aria-label="Whim" />;
}
