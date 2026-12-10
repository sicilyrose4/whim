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
  { id: 'neuroscience', label: 'Neuroscience', group: 'mind', parent: 'mind', aliases: ['brain', 'neurons', 'consciousness'] },
  { id: 'mental-health', label: 'Mental health', group: 'mind', parent: 'mind', aliases: ['anxiety', 'depression', 'burnout', 'therapy'] },
  { id: 'biology', label: 'Biology', group: 'mind', parent: 'nature', aliases: ['cells', 'evolution', 'genes', 'organisms'] },
  { id: 'evolution', label: 'Evolution', group: 'mind', parent: 'nature', aliases: ['darwin', 'species', 'fossils', 'evolve'] },
  { id: 'animals', label: 'Animals', group: 'mind', parent: 'nature', aliases: ['wildlife', 'creatures', 'zoo', 'mammals'] },
  { id: 'oceans', label: 'Oceans', group: 'mind', parent: 'nature', aliases: ['sea', 'ocean', 'marine', 'whales', 'coral'] },
  { id: 'birds', label: 'Birds', group: 'mind', parent: 'nature', aliases: ['bird', 'birding', 'birdwatching', 'owls'] },
  { id: 'climate', label: 'Climate', group: 'mind', parent: 'nature', aliases: ['climate change', 'warming', 'carbon', 'weather'] },
  { id: 'gardening', label: 'Plants & gardening', group: 'mind', parent: 'nature', aliases: ['garden', 'gardening', 'plants', 'flowers', 'houseplants'] },
  { id: 'geology', label: 'Geology & earth', group: 'mind', parent: 'nature', aliases: ['rocks', 'volcanoes', 'earthquakes', 'mountains'] },
  { id: 'dinosaurs', label: 'Dinosaurs', group: 'mind', parent: 'nature', aliases: ['dinosaur', 'fossils', 'paleontology', 'jurassic'] },
  { id: 'math', label: 'Math', group: 'mind', parent: 'space', aliases: ['mathematics', 'numbers', 'geometry', 'equations'] },
  { id: 'chemistry', label: 'Chemistry', group: 'mind', parent: 'space', aliases: ['chemicals', 'molecules', 'elements', 'reactions'] },
  { id: 'space-exploration', label: 'Space exploration', group: 'mind', parent: 'space', aliases: ['nasa', 'astronauts', 'rockets', 'mars'] },
  { id: 'medicine', label: 'Medicine', group: 'mind', parent: 'health', aliases: ['doctors', 'hospitals', 'vaccines', 'disease'] },
  { id: 'sleep', label: 'Sleep', group: 'mind', parent: 'health', aliases: ['sleep', 'dreams', 'insomnia', 'rest'] },
  { id: 'fitness', label: 'Fitness', group: 'mind', parent: 'health', aliases: ['exercise', 'workout', 'strength', 'gym'] },
  { id: 'nutrition', label: 'Nutrition', group: 'mind', parent: 'health', aliases: ['diet', 'vitamins', 'nutrition', 'eating'] },
  { id: 'genetics', label: 'Genetics', group: 'mind', parent: 'health', aliases: ['dna', 'genes', 'genome', 'heredity'] },
  { id: 'photography', label: 'Photography', group: 'culture', parent: 'art', aliases: ['photos', 'photographers', 'camera', 'photography'] },
  { id: 'art-history', label: 'Art history', group: 'culture', parent: 'art', aliases: ['renaissance', 'painters', 'masterpieces', 'museums'] },
  { id: 'comics', label: 'Comics', group: 'culture', parent: 'art', aliases: ['comic', 'graphic novels', 'manga', 'cartoonists'] },
  { id: 'animation', label: 'Animation', group: 'culture', parent: 'film', aliases: ['animated', 'cartoons', 'pixar', 'anime'] },
  { id: 'tv', label: 'TV', group: 'culture', parent: 'film', aliases: ['television', 'series', 'shows', 'sitcom'] },
  { id: 'theater', label: 'Theater', group: 'culture', parent: 'art', aliases: ['theatre', 'plays', 'broadway', 'stage'] },
  { id: 'dance', label: 'Dance', group: 'culture', parent: 'art', aliases: ['dancing', 'ballet', 'choreography', 'dancers'] },
  { id: 'fashion', label: 'Fashion', group: 'culture', parent: 'design', aliases: ['clothes', 'style', 'designers', 'clothing'] },
  { id: 'jazz', label: 'Jazz', group: 'culture', parent: 'music', aliases: ['jazz', 'improvisation', 'saxophone', 'blues'] },
  { id: 'hip-hop', label: 'Hip-hop', group: 'culture', parent: 'music', aliases: ['rap', 'hip hop', 'rappers', 'beats'] },
  { id: 'classical', label: 'Classical music', group: 'culture', parent: 'music', aliases: ['orchestra', 'composers', 'symphony', 'piano'] },
  { id: 'poetry', label: 'Poetry', group: 'culture', parent: 'writing', aliases: ['poems', 'poets', 'verse', 'poetry'] },
  { id: 'fiction', label: 'Fiction', group: 'culture', parent: 'writing', aliases: ['novels', 'stories', 'novelists', 'fiction'] },
  { id: 'sci-fi', label: 'Science fiction', group: 'culture', parent: 'writing', aliases: ['sci fi', 'science fiction', 'dystopia', 'robots'] },
  { id: 'typography', label: 'Typography', group: 'culture', parent: 'design', aliases: ['fonts', 'typefaces', 'lettering', 'type design'] },
  { id: 'interiors', label: 'Interior design', group: 'culture', parent: 'design', aliases: ['interiors', 'homes', 'furniture', 'decor'] },
  { id: 'video-games', label: 'Video games', group: 'culture', parent: 'technology', aliases: ['games', 'gaming', 'game design', 'nintendo'] },
  { id: 'ancient', label: 'Ancient history', group: 'society', parent: 'history', aliases: ['ancient', 'rome', 'greece', 'egypt', 'pharaohs'] },
  { id: 'ww2', label: 'World War II', group: 'society', parent: 'history', aliases: ['world war', 'wwii', 'nazis', '1940s'] },
  { id: 'mythology', label: 'Mythology', group: 'society', parent: 'history', aliases: ['myths', 'gods', 'legends', 'folklore'] },
  { id: 'religion', label: 'Religion', group: 'society', parent: 'philosophy', aliases: ['faith', 'spirituality', 'buddhism', 'god'] },
  { id: 'language', label: 'Language', group: 'society', parent: 'writing', aliases: ['linguistics', 'words', 'languages', 'grammar'] },
  { id: 'ai', label: 'AI', group: 'society', parent: 'technology', aliases: ['artificial intelligence', 'machine learning', 'chatbots', 'robots'] },
  { id: 'internet-culture', label: 'Internet culture', group: 'society', parent: 'technology', aliases: ['memes', 'social media', 'online', 'creators'] },
  { id: 'startups', label: 'Startups', group: 'society', parent: 'economics', aliases: ['founders', 'entrepreneurs', 'startup', 'companies'] },
  { id: 'personal-finance', label: 'Personal finance', group: 'society', parent: 'economics', aliases: ['saving', 'budgeting', 'money', 'debt'] },
  { id: 'work', label: 'Work & careers', group: 'society', parent: 'economics', aliases: ['careers', 'jobs', 'office', 'workplace'] },
  { id: 'law', label: 'Law & crime', group: 'society', parent: 'society', aliases: ['law', 'crime', 'courts', 'true crime'] },
  { id: 'education', label: 'Education', group: 'society', parent: 'society', aliases: ['schools', 'teaching', 'learning', 'students'] },
  { id: 'journalism', label: 'Journalism', group: 'society', parent: 'society', aliases: ['news', 'reporters', 'media', 'journalists'] },
  { id: 'relationships', label: 'Relationships', group: 'society', parent: 'mind', aliases: ['love', 'friendship', 'dating', 'family'] },
  { id: 'parenting', label: 'Parenting', group: 'society', parent: 'society', aliases: ['parents', 'kids', 'childhood', 'family'] },
  { id: 'baking', label: 'Baking', group: 'everyday', parent: 'food', aliases: ['bread', 'baking', 'pastry', 'cakes'] },
  { id: 'coffee-tea', label: 'Coffee & tea', group: 'everyday', parent: 'food', aliases: ['coffee', 'tea', 'espresso', 'cafes'] },
  { id: 'woodworking', label: 'Woodworking', group: 'everyday', parent: 'craft', aliases: ['wood', 'carpentry', 'furniture making', 'woodworking'] },
  { id: 'sewing', label: 'Sewing & knitting', group: 'everyday', parent: 'craft', aliases: ['sewing', 'knitting', 'textiles', 'quilting'] },
  { id: 'ceramics', label: 'Pottery & ceramics', group: 'everyday', parent: 'craft', aliases: ['pottery', 'ceramics', 'clay', 'kiln'] },
  { id: 'home-diy', label: 'Home & DIY', group: 'everyday', parent: 'craft', aliases: ['home', 'repair', 'renovation', 'diy'] },
  { id: 'outdoors', label: 'Hiking & outdoors', group: 'everyday', parent: 'travel', aliases: ['hiking', 'camping', 'trails', 'outdoors'] },
  { id: 'cars', label: 'Cars', group: 'everyday', parent: 'technology', aliases: ['cars', 'automotive', 'engines', 'driving'] },
  { id: 'running', label: 'Running', group: 'everyday', parent: 'sports', aliases: ['running', 'marathon', 'runners', 'jogging'] },
  { id: 'climbing', label: 'Climbing', group: 'everyday', parent: 'sports', aliases: ['climbing', 'bouldering', 'mountaineering', 'climbers'] },
  { id: 'soccer', label: 'Soccer', group: 'everyday', parent: 'sports', aliases: ['soccer', 'football', 'world cup', 'premier league'] },
  { id: 'basketball', label: 'Basketball', group: 'everyday', parent: 'sports', aliases: ['basketball', 'nba', 'hoops'] },
  { id: 'pets', label: 'Pets', group: 'everyday', parent: 'nature', aliases: ['dogs', 'cats', 'pets', 'puppies'] },
  { id: 'productivity', label: 'Productivity', group: 'everyday', parent: 'mind', aliases: ['habits', 'focus', 'productivity', 'routines'] },
  { id: 'minimalism', label: 'Minimalism', group: 'everyday', parent: 'design', aliases: ['minimalism', 'decluttering', 'simple living'] },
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

export function interestLabel(id: string): string {
  return INTERESTS.find((i) => i.id === id)?.label ?? id;
}
