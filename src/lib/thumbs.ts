import THUMBS from '../data/thumbs.json';

/** A real image for each piece (cover, poster or channel art), saved in public/thumbs. */
export function thumbFor(id: string): string | undefined {
  const file = (THUMBS as Record<string, string>)[id];
  return file ? `${import.meta.env.BASE_URL}thumbs/${file}` : undefined;
}
