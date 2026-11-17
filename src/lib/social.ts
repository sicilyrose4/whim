// Sample likes and comments for each piece. Whim has no server yet, so other people are made up:
// the same piece always shows the same counts and comments, and your own heart and comments are added on top.

import type { ContentItem, Format } from './types';

export interface Comment {
  id: string;
  name: string;
  text: string;
  /** a soft colour for the avatar circle */
  tone: string;
  /** a placeholder portrait (randomuser.me's free test photos); the tone shows if it doesn't load */
  photo?: string;
  mine?: boolean;
}

const NAMES = [
  'maya', 'jonah', 'priya', 'theo', 'ines', 'sam', 'lucia', 'omar', 'hana', 'eli', 'rosa', 'kit',
  'noor', 'felix', 'ada', 'marcus', 'yuki', 'dani', 'zoe', 'arlo', 'bea', 'cal', 'june', 'ravi',
];

const TONES = ['#41362E', '#968A82', '#C2C2A3']; // the avatar colours in Figma 152:142

const ANY = [
  'I really liked this',
  'Finished it and went straight back to the start',
  'Did not expect to get so into this',
  'This is the kind of thing I wish I found sooner',
  'Sent this to my sister right away',
  'Came for 5 minutes, stayed for way longer',
  'So calm and so good',
  'Thinking about this all day now',
  'Perfect for a slow evening',
  'Second time through and it still holds up',
  'The ending got me',
  'Exactly what I needed today',
];

const BY_FORMAT: Record<Format, string[]> = {
  video: [
    'I learn so much from these every time',
    'Best explainer I have watched in ages tbh',
    'The editing on this is so good',
    'Watched it twice in a row',
    'Put this on while cooking, no regrets',
  ],
  documentary: [
    'Cried a little not gonna lie',
    'The footage in this is unreal',
    'Watched this with my dad and we talked for an hour after',
    'One of the best docs I have seen',
  ],
  podcast: [
    'Perfect for my walk to work',
    'The host’s voice is so soothing',
    'Listened to the whole thing on a drive',
    'Now I need every episode',
    'Paused it like five times to think',
  ],
  article: [
    'Short but it stuck with me',
    'Read this on the bus and missed my stop',
    'Such a clear way to explain it',
  ],
  longread: [
    'Long but worth every minute',
    'Read it in one go with a cup of tea',
    'The writing in this is beautiful',
    'I keep sending this to people',
  ],
  book: [
    'One of my all time favourites',
    'Could not put it down',
    'Reading this for the second time',
    'Took me ages but so worth it',
    'Changed how I think about this stuff',
  ],
};

/** a small seeded random generator, so a piece's sample data never changes */
function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** made-up comments for a piece, newest first */
/** The same commenter always gets the same face. */
function photoFor(rand: () => number) {
  const set = rand() < 0.5 ? 'women' : 'men';
  return `https://randomuser.me/api/portraits/${set}/${Math.floor(rand() * 100)}.jpg`;
}

export function sampleComments(item: ContentItem): Comment[] {
  const rand = seeded(`c:${item.id}`);
  const pool = [...BY_FORMAT[item.format], ...ANY];
  const count = 3 + Math.floor(rand() * 7); // 3 to 9
  const out: Comment[] = [];
  for (let i = 0; i < count && pool.length; i++) {
    const text = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    out.push({
      id: `${item.id}-s${i}`,
      name: NAMES[Math.floor(rand() * NAMES.length)],
      text,
      tone: TONES[Math.floor(rand() * TONES.length)],
      photo: photoFor(rand),
    });
  }
  return out;
}

/** how many people (other than you) hearted it */
export function sampleLikes(item: ContentItem): number {
  const rand = seeded(`l:${item.id}`);
  return 12 + Math.floor(rand() * 240);
}
