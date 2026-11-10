/** Type-only wordmark. Swap this component's contents for a real logo later. */
export function Wordmark({ size = 'm' }: { size?: 's' | 'm' | 'xl' }) {
  return (
    <span className={`wordmark wordmark-${size}`} aria-label="Whim">
      whim<span className="wordmark-dot" aria-hidden="true">.</span>
    </span>
  );
}
