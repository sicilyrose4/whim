import type { AccentId, ThemeId } from './themes';

export type Format = 'article' | 'longread' | 'podcast' | 'video' | 'documentary' | 'book';

export interface ContentItem {
  id: string;
  title: string;
  creator: string;
  source: string;
  year?: number;
  /** publish date (ISO) when the source gives one, so "past week" and "past month" can work */
  date?: string;
  /** A real URL, or the literal 'TODO_URL' when a specific link still needs checking. */
  url: string;
  format: Format;
  /** Approximate time for one sitting-worth (episode, essay) or the whole book. */
  minutes: number;
  lengthNote?: string;
  /** Interest ids from data/interests.ts */
  topics: string[];
  keywords: string[];
  blurb: string;
  /** Pieces found by free search: their cover or artwork, and why they fit the question. */
  thumb?: string;
  why?: string;
  foundFor?: string;
  /** a whole show, channel or site, swapped for specific pieces from it: still opens if saved, never dealt */
  retired?: boolean;
  /** the picture's most characterful colour ("#rrggbb"), worked out ahead of time; tints the stack's background */
  pictureAccent?: string;
}

/** "I have…" picker on Today, also the length filter on the Shelf. */
export type TimeBudget = '10' | '30' | '60' | 'evening';

export interface SavedEntry {
  itemId: string;
  savedDay: number;
  /** opened but not finished yet ("Not yet, save it for later"): shown under In progress */
  started?: boolean;
  /** left unfinished: the last line you read (articles, books) or the time you stopped at, like "23:10" (videos,
   *  podcasts), so "Pick up here" can take you back to it */
  stopAt?: string;
}

export interface FinishedEntry {
  itemId: string;
  day: number;
  note?: string;
}

export interface Path {
  id: string;
  topic: string;
  createdDay: number;
  itemIds: string[]; // exactly 5
  /** day number each step was finished; index = step */
  finishedOn: (number | null)[];
}

export interface Whim {
  id: string;
  text: string;
  createdDay: number;
  matchedItemIds: string[];
  /** pieces saved for later or passed on from this whim's deck; they leave the deck */
  actedItemIds?: string[];
  /** set once the user turns it into a five-day path */
  pathStarted?: boolean;
  /** what Whim actually searched for, when it fixed a typo ("hieroglyphicd" → "hieroglyphics") */
  searchedAs?: string;
  /** which version of the search found its matches; older ones get searched again once */
  searchV?: number;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  /** yyyy-mm-dd of first launch; "today" = days since this + dayOffset */
  installDate: string;
  dayOffset: number;

  interests: string[];
  customInterests: string[];
  formats: Format[];
  timeBudget: TimeBudget | null;

  theme: ThemeId;
  accent: AccentId;

  saved: SavedEntry[];
  notInterested: string[];
  finished: FinishedEntry[];
  paths: Path[];
  whims: Whim[];

  /** item ids dealt into the hand, keyed by day number */
  hands: Record<number, string[]>;
  /** item ids the user has acted on (opened / saved / not interested) per day */
  handActed: Record<number, string[]>;
  /** formats|time signature each day's hand was dealt with; a change re-deals unacted cards */
  handSig: Record<number, string>;
  /** every piece dealt today before a Refresh stack, so the next deal is all new */
  handSeen?: Record<number, string[]>;
  /** whim pieces have been searched and added to this day's stack */
  handWhims?: Record<number, boolean>;
  /** item opened in a new tab; on return Whim asks "Did you finish …?" */
  pendingFinish: string | null;
  /** notices closed with × (e.g. "path:<id>:<step>", "whims:<day>") */
  dismissedNotices: string[];
  /** pieces the user has hearted */
  liked?: string[];
  /** the user's own comments, per item id (the other comments are made up, see social.ts) */
  comments?: Record<string, { text: string; day: number }[]>;
  /** what you'd like to be called (the menu's profile); comments sign with it */
  profileName?: string;
  profileEmail?: string;
  /** your photo, shrunk to a small JPEG data URL so it fits in local storage */
  profilePhoto?: string;
  /** logged out: the welcome screen shows "Log back in", and everything is kept */
  signedOut?: boolean;
  /** only pieces from the last this-many years, a fraction for a week or a month (null or missing: any age) */
  maxAge?: number | null;
  /** sources Whim shouldn't pull from (ids in data/sources.ts) */
  blockedSources?: string[];
  /** what Whim may tell you about (the menu's Notifications) */
  notify?: { stack: boolean; stackTime: string; whims: boolean; paths: boolean; replies: boolean };
  /** which default look the user has been moved onto (see storage.ts) */
  lookVersion?: number;
}
