import type { Format } from '../lib/types';

export interface Interest {
  id: string;
  label: string;
  group: InterestGroup;
  /** extra words that map free-typed text ("Other", whims, path topics) onto this interest */
  aliases: string[];
}

export type InterestGroup = 'mind' | 'culture' | 'society' | 'everyday';

export const INTEREST_GROUPS: { id: InterestGroup; label: string }[] = [
  { id: 'mind', label: 'Mind, science & nature' },
  { id: 'culture', label: 'Culture & arts' },
  { id: 'society', label: 'Society & ideas' },
  { id: 'everyday', label: 'Everyday life' },
];

export const INTERESTS: Interest[] = [
  { id: 'mind', label: 'The mind', group: 'mind', aliases: ['psychology', 'brain', 'behavior', 'emotion', 'attention', 'habits', 'happiness', 'memory'] },
  { id: 'space', label: 'Space & physics', group: 'mind', aliases: ['astronomy', 'universe', 'cosmos', 'stars', 'physics', 'planets', 'science', 'time'] },
  { id: 'nature', label: 'Nature & ecology', group: 'mind', aliases: ['animals', 'plants', 'trees', 'ocean', 'climate', 'environment', 'wildlife', 'forest', 'birds'] },
  { id: 'health', label: 'Health & body', group: 'mind', aliases: ['sleep', 'medicine', 'body', 'aging', 'death', 'wellness', 'disease', 'running'] },

  { id: 'art', label: 'Art', group: 'culture', aliases: ['painting', 'museum', 'artists', 'drawing', 'street art', 'visual'] },
  { id: 'music', label: 'Music', group: 'culture', aliases: ['songs', 'songwriting', 'bands', 'concerts', 'pop', 'sound'] },
  { id: 'film', label: 'Film', group: 'culture', aliases: ['movies', 'cinema', 'directors', 'editing', 'filmmaking'] },
  { id: 'writing', label: 'Books & writing', group: 'culture', aliases: ['literature', 'fiction', 'authors', 'reading', 'poetry', 'novels'] },
  { id: 'design', label: 'Design & architecture', group: 'culture', aliases: ['typography', 'buildings', 'product design', 'graphic design', 'objects', 'ux'] },

  { id: 'history', label: 'History', group: 'society', aliases: ['ancient', 'war', 'empire', 'past', 'civilization', 'rome'] },
  { id: 'philosophy', label: 'Philosophy', group: 'society', aliases: ['meaning', 'ethics', 'stoicism', 'life', 'mortality', 'wisdom'] },
  { id: 'cities', label: 'Cities', group: 'society', aliases: ['urban', 'urbanism', 'neighborhoods', 'transit', 'bikes', 'public space', 'streets'] },
  { id: 'technology', label: 'Technology', group: 'society', aliases: ['internet', 'computers', 'ai', 'software', 'phones', 'startups'] },
  { id: 'economics', label: 'Economics', group: 'society', aliases: ['money', 'markets', 'poverty', 'work', 'incentives', 'business'] },
  { id: 'society', label: 'Politics & society', group: 'society', aliases: ['justice', 'politics', 'housing', 'inequality', 'journalism', 'community'] },

  { id: 'food', label: 'Food & cooking', group: 'everyday', aliases: ['cooking', 'chefs', 'recipes', 'restaurants', 'eating', 'kitchen'] },
  { id: 'craft', label: 'Craft & making', group: 'everyday', aliases: ['making', 'building', 'woodworking', 'handmade', 'tools', 'diy'] },
  { id: 'travel', label: 'Travel & places', group: 'everyday', aliases: ['places', 'journeys', 'exploring', 'adventure', 'countries'] },
  { id: 'sports', label: 'Sports', group: 'everyday', aliases: ['basketball', 'tennis', 'climbing', 'athletes', 'running', 'games'] },
];

export const FORMATS: { id: Format; label: string; verb: 'Read' | 'Listen' | 'Watch' }[] = [
  { id: 'article', label: 'Articles', verb: 'Read' },
  { id: 'longread', label: 'Long reads', verb: 'Read' },
  { id: 'podcast', label: 'Podcasts', verb: 'Listen' },
  { id: 'video', label: 'Long-form video', verb: 'Watch' },
  { id: 'documentary', label: 'Documentaries', verb: 'Watch' },
  { id: 'book', label: 'Books', verb: 'Read' },
];

export const ALL_FORMATS: Format[] = FORMATS.map((f) => f.id);

export function interestLabel(id: string): string {
  return INTERESTS.find((i) => i.id === id)?.label ?? id;
}
