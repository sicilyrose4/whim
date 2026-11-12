import { ClaudeGenerator, FINDER_URL } from './ClaudeGenerator';
import { LocalTagGenerator } from './LocalTagGenerator';
import type { ContentGenerator } from './ContentGenerator';

/** With a finder URL set, whims and paths search the web; without one, Whim runs on its library alone. */
export const webGenerator: ClaudeGenerator | null = FINDER_URL ? new ClaudeGenerator() : null;

export const generator: ContentGenerator = webGenerator ?? new LocalTagGenerator();
