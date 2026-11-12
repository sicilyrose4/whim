import { FreeSearchGenerator } from './FreeSearchGenerator';
import type { ContentGenerator } from './ContentGenerator';

/** Whims and paths search free public sources; the daily stack deals from the library. */
export const generator: ContentGenerator = new FreeSearchGenerator();
