import type { Format } from '../lib/types';

export interface Interest {
  id: string;
  label: string;
  group: InterestGroup;
  /** extra words that map free-typed text ("Other", whims, path topics) onto this interest */
  aliases: string[];
  /** a narrower interest: the broad catalog topic it sits under. Pieces are matched to it by its words */
  parent?: string;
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

  // narrower interests: matched to pieces by their words, and a little by the broad topic they sit under
  { id: 'astronomy', label: 'Astronomy', group: 'mind', parent: 'space', aliases: ['stars', 'planets', 'telescope', 'galaxy', 'moon'] },
  { id: 'psychology', label: 'Psychology', group: 'mind', parent: 'mind', aliases: ['behavior', 'personality', 'emotions', 'therapy'] },
  { id: 'mental-health', label: 'Mental health', group: 'mind', parent: 'mind', aliases: ['anxiety', 'depression', 'burnout', 'therapy'] },
  { id: 'biology', label: 'Biology', group: 'mind', parent: 'nature', aliases: ['cells', 'evolution', 'genes', 'organisms'] },
  { id: 'animals', label: 'Animals', group: 'mind', parent: 'nature', aliases: ['wildlife', 'creatures', 'zoo', 'mammals'] },
  { id: 'climate', label: 'Climate', group: 'mind', parent: 'nature', aliases: ['climate change', 'warming', 'carbon', 'weather'] },
  { id: 'gardening', label: 'Plants & gardening', group: 'mind', parent: 'nature', aliases: ['garden', 'gardening', 'plants', 'flowers', 'houseplants'] },
  { id: 'sleep', label: 'Sleep', group: 'mind', parent: 'health', aliases: ['sleep', 'dreams', 'insomnia', 'rest'] },
  { id: 'fitness', label: 'Fitness', group: 'mind', parent: 'health', aliases: ['exercise', 'workout', 'strength', 'gym'] },
  { id: 'photography', label: 'Photography', group: 'culture', parent: 'art', aliases: ['photos', 'photographers', 'camera', 'photography'] },
  { id: 'tv', label: 'TV', group: 'culture', parent: 'film', aliases: ['television', 'series', 'shows', 'sitcom'] },
  { id: 'fashion', label: 'Fashion', group: 'culture', parent: 'design', aliases: ['clothes', 'style', 'designers', 'clothing'] },
  { id: 'poetry', label: 'Poetry', group: 'culture', parent: 'writing', aliases: ['poems', 'poets', 'verse', 'poetry'] },
  { id: 'fiction', label: 'Fiction', group: 'culture', parent: 'writing', aliases: ['novels', 'stories', 'novelists', 'fiction'] },
  { id: 'video-games', label: 'Video games', group: 'culture', parent: 'technology', aliases: ['games', 'gaming', 'game design', 'nintendo'] },
  { id: 'ancient', label: 'Ancient history', group: 'society', parent: 'history', aliases: ['ancient', 'rome', 'greece', 'egypt', 'pharaohs'] },
  { id: 'religion', label: 'Religion', group: 'society', parent: 'philosophy', aliases: ['faith', 'spirituality', 'buddhism', 'god'] },
  { id: 'ai', label: 'AI', group: 'society', parent: 'technology', aliases: ['artificial intelligence', 'machine learning', 'chatbots', 'robots'] },
  { id: 'personal-finance', label: 'Personal finance', group: 'society', parent: 'economics', aliases: ['saving', 'budgeting', 'money', 'debt'] },
  { id: 'work', label: 'Work & careers', group: 'society', parent: 'economics', aliases: ['careers', 'jobs', 'office', 'workplace'] },
  { id: 'relationships', label: 'Relationships', group: 'society', parent: 'mind', aliases: ['love', 'friendship', 'dating', 'family'] },
  { id: 'outdoors', label: 'Hiking & outdoors', group: 'everyday', parent: 'travel', aliases: ['hiking', 'camping', 'trails', 'outdoors'] },
  { id: 'pets', label: 'Pets', group: 'everyday', parent: 'nature', aliases: ['dogs', 'cats', 'pets', 'puppies'] },
  { id: 'productivity', label: 'Productivity', group: 'everyday', parent: 'mind', aliases: ['habits', 'focus', 'productivity', 'routines'] },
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

export const interestById = (id: string) => INTERESTS.find((i) => i.id === id);

/** The topic pills for a piece: the narrower interests it was found for (Fashion, not Design & architecture),
 *  and its broad topics only where none of their narrower interests apply. */
export function topicLabels(item: { topics: string[]; keywords: string[] }): string[] {
  const kw = new Set(item.keywords.map((k) => k.toLowerCase()));
  const narrow = INTERESTS.filter((i) => i.parent && kw.has(i.label.toLowerCase()));
  const broad = item.topics.filter((t) => !narrow.some((n) => n.parent === t)).map(interestLabel);
  return [...new Set([...narrow.map((n) => n.label), ...broad])];
}

export function interestLabel(id: string): string {
  return INTERESTS.find((i) => i.id === id)?.label ?? id;
}
