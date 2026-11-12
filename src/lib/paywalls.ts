/** Sites that ask for a subscription (or cap free reads) before you can read a piece.
 *  Whim never suggests them: free search skips them, and saved pieces from them are cleared. */
const PAYWALLED = [
  'theatlantic.com', 'newyorker.com', 'nytimes.com', 'washingtonpost.com', 'wsj.com', 'ft.com', 'economist.com',
  'bloomberg.com', 'nymag.com', 'vanityfair.com', 'vogue.com', 'gq.com', 'latimes.com', 'bostonglobe.com',
  'theathletic.com', 'foreignaffairs.com', 'thetimes.co.uk', 'telegraph.co.uk', 'hbr.org', 'medium.com',
  'businessinsider.com', 'theinformation.com', 'nautil.us', 'theparisreview.org', 'nybooks.com', 'lrb.co.uk',
  'harpers.org', 'granta.com', 'scientificamerican.com', 'nationalgeographic.com', 'newscientist.com', 'wired.com',
  'technologyreview.com', 'popularmechanics.com', 'theverge.com', 'bbc.com', 'newstatesman.com', 'spectator.co.uk',
  'time.com', 'fastcompany.com', 'inc.com', 'forbes.com', 'thenation.com', 'newrepublic.com', 'slate.com',
];

export function isPaywalled(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return PAYWALLED.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}
