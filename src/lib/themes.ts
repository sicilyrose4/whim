// Theme presets + curated accent swatches.
// Every theme defines the full token set; accents have a light-surface and a
// dark-surface variant so contrast always holds (checked against AA for text).

export type ThemeId = 'blossom' | 'paper' | 'mist' | 'meadow' | 'dusk' | 'night' | 'tide';
export type AccentId = 'pink' | 'amber' | 'rose' | 'moss' | 'sea' | 'iris' | 'clay';

export interface Theme {
  id: ThemeId;
  label: string;
  note: string;
  dark: boolean;
  tokens: {
    bg: string;        // page
    surface: string;   // cards
    sunken: string;    // inputs, wells
    ink: string;       // primary text
    muted: string;     // secondary text
    line: string;      // hairlines
    haze1: string;     // drifting background haze
    haze2: string;
    /** optional extras; fall back to the base tokens when a theme leaves them out */
    sidebar?: string;   // sidebar panel
    onBg?: string;      // text set straight on the page colour
    onBgSoft?: string;  // quieter text on the page colour
    navMuted?: string;  // inactive nav items
    well?: string;      // tinted lower half of cards
    accentInk?: string; // accent used as text on light surfaces
  };
}

export interface Accent {
  id: AccentId;
  label: string;
  onLight: string; // used on light themes
  onDark: string;  // used on dark themes
}

export const THEMES: Theme[] = [
  {
    id: 'blossom', label: 'Blossom', note: 'Pink and bright', dark: false,
    tokens: {
      // muted = deep plum: the grey was illegible on pink (2.5:1); this is 5.1:1 on the page, 4.6:1 on the sidebar
      bg: '#DE95C2', surface: '#FBFCFD', sunken: '#FAE4F4', ink: '#1E2328', muted: '#621E4B', line: '#D3DAE0',
      haze1: '#D6E4EE', haze2: '#EADFEA',
      sidebar: '#D98ABB', onBg: '#FFFFFF', onBgSoft: '#FFEBF7', navMuted: '#621E4B', well: '#FAE4F4', accentInk: '#A8357C',
    },
  },
  {
    id: 'paper', label: 'Paper', note: 'Warm and quiet', dark: false,
    tokens: { bg: '#F6F2EA', surface: '#FFFDF8', sunken: '#EEE8DC', ink: '#24211C', muted: '#6B6458', line: '#DDD5C6', haze1: '#F2D9BF', haze2: '#DCE3EE' },
  },
  {
    id: 'mist', label: 'Mist', note: 'Cool morning', dark: false,
    tokens: { bg: '#EEF1F3', surface: '#FBFCFD', sunken: '#E3E8EC', ink: '#1E2328', muted: '#5E6872', line: '#D3DAE0', haze1: '#D6E4EE', haze2: '#EADFEA' },
  },
  {
    id: 'meadow', label: 'Meadow', note: 'Soft green afternoon', dark: false,
    tokens: { bg: '#EFF1E6', surface: '#FCFDF7', sunken: '#E3E7D6', ink: '#21261C', muted: '#5F6852', line: '#D5DBC5', haze1: '#DCE7C4', haze2: '#F1E4C9' },
  },
  {
    id: 'dusk', label: 'Dusk', note: 'Violet evening', dark: true,
    tokens: { bg: '#1D1A28', surface: '#26223A', sunken: '#171521', ink: '#EEEAF6', muted: '#ABA4C2', line: '#3A3552', haze1: '#3E2F5C', haze2: '#5A3348' },
  },
  {
    id: 'night', label: 'Night', note: 'Lamp-off reading', dark: true,
    tokens: { bg: '#151514', surface: '#1F1F1D', sunken: '#0F0F0E', ink: '#EDEAE3', muted: '#A39E93', line: '#33322E', haze1: '#2E2A22', haze2: '#20282E' },
  },
  {
    id: 'tide', label: 'Tide', note: 'Deep sea calm', dark: true,
    tokens: { bg: '#0F1D22', surface: '#16282F', sunken: '#0B161A', ink: '#E5F0F0', muted: '#97AFB2', line: '#27414A', haze1: '#16414A', haze2: '#233256' },
  },
];

export const ACCENTS: Accent[] = [
  { id: 'pink',  label: 'Pink',  onLight: '#D667AB', onDark: '#F3A6D2' },
  { id: 'amber', label: 'Amber', onLight: '#A6521A', onDark: '#F0A869' },
  { id: 'rose',  label: 'Rose',  onLight: '#A93D5A', onDark: '#F29AB0' },
  { id: 'moss',  label: 'Moss',  onLight: '#4B6E2E', onDark: '#A9D18A' },
  { id: 'sea',   label: 'Sea',   onLight: '#1D6878', onDark: '#7CCBDA' },
  { id: 'iris',  label: 'Iris',  onLight: '#5545B0', onDark: '#B3A8F5' },
  { id: 'clay',  label: 'Clay',  onLight: '#8F4A3A', onDark: '#E7A592' },
];

export const DEFAULT_THEME: ThemeId = 'blossom';
export const DEFAULT_ACCENT: AccentId = 'pink';

export function getTheme(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function getAccent(id: AccentId): Accent {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

/** Writes the theme + accent onto :root as CSS custom properties. */
export function applyTheme(themeId: ThemeId, accentId: AccentId) {
  const theme = getTheme(themeId);
  const accent = getAccent(accentId);
  const root = document.documentElement;
  const t = theme.tokens;
  const a = theme.dark ? accent.onDark : accent.onLight;
  const vars: Record<string, string> = {
    '--bg': t.bg,
    '--surface': t.surface,
    '--sunken': t.sunken,
    '--ink': t.ink,
    '--muted': t.muted,
    '--line': t.line,
    '--haze-1': t.haze1,
    '--haze-2': t.haze2,
    '--accent': a,
    '--accent-ink': theme.dark ? a : t.accentInk && accent.id === 'pink' ? t.accentInk : a,
    '--sidebar': t.sidebar ?? `color-mix(in srgb, ${t.surface} 72%, transparent)`,
    '--on-bg': t.onBg ?? t.ink,
    '--on-bg-soft': t.onBgSoft ?? t.muted,
    '--nav-muted': t.navMuted ?? t.muted,
    '--well': t.well ?? `color-mix(in srgb, ${a} 7%, ${t.surface})`,
    // Text that sits on a filled accent button
    '--on-accent': theme.dark ? t.bg : '#FFFFFF',
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.dataset.theme = theme.id;
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
}
