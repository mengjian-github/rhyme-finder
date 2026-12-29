// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`.

/** Every string the site's code uses, in the primary language. */
const primary = {
  brand: "Rhyme Finder",
  skipToContent: "Skip to the rhyme finder",
  navHome: "Rhyme Finder",
  menuOpen: "Open menu",
  menuClose: "Close menu",

  toolTitle: "Find rhymes",
  toolHint: "Type any English word — no upload, no account, nothing leaves your browser.",
  inputLabel: "Word to rhyme",
  inputPlaceholder: "Type a word…",
  syllableLabel: "Syllables",
  syllableAny: "Any",
  syllableOne: "1",
  syllableTwo: "2",
  syllableThree: "3",
  syllableFourPlus: "4+",
  findRhymes: "Find rhymes",
  notReadyHint: "Type a word first",
  loadingDictionary: "Loading the rhyme dictionary…",
  sample: "Try:",
  perfectTitle: "Perfect rhymes",
  nearTitle: "Near rhymes",
  perfectCaption: "Same vowel and everything after it — these rhyme exactly.",
  nearCaption: "Same final vowel sound, a different consonant — usable as slant rhymes.",
  endingLabel: "spoken ending",
  syllableSuffix: "syll.",
  noPerfect: "No perfect rhymes — the near rhymes below are your usable options.",
  unknownWord: "That word is not in the dictionary. Check the spelling, or try a simpler form.",
  loadingFailed: "The rhyme dictionary failed to load. Check your connection and try again.",
  copyWord: "Copy {word}",
  copied: "Copied",
  copyAll: "Copy results",
  copiedAll: "Results copied",
  addToShortlist: "Add {word} to shortlist",
  pickShortlist: "Pick for shortlist",
  donePicking: "Done picking",
  stepsDetails: "Show all {count} steps in detail",
  notesDetails: "Show all {count} notes in detail",
  removeFromShortlist: "Remove {word} from shortlist",
  inShortlist: "In shortlist",
  shortlistTitle: "Your shortlist",
  shortlistEmpty: "Words you add while browsing land here.",
  shortlistClear: "Clear shortlist",
  pickHint: "Pick words to add or remove them from your shortlist.",
  exportTxt: "Download .txt",
  moreResults: "and {count} more — narrow with the syllable filter",
  statusFound: "{perfect} perfect · {near} near",
  statusFilter: "Showing syllables: {filter}",
  resultsHeading: "Rhymes for {word}",
  moreOptions: "More options",
  // sample area
  trySample: "Try a sample",
  sampleLabel: "Sample word",
  // contact form
  formName: "Your name",
  formEmail: "Email for the reply",
  formMessage: "Message",
  formMessagePlaceholder: "What did you find? A link or the word you searched helps us reproduce it.",
  formSubmit: "Send message",
  formSending: "Sending…",
  formThanks: "Thanks — your message is stored. We reply by email.",
  formFail: "That didn't go through. Check your connection and try again.",
  formStatusInitial: "",
  // footer
  footerGroupsTitle: "Rhyme Finder",
  footerPrivacyTitle: "Privacy and terms",
  footerNote: "Rhyme Finder is an independent site run by its owner, not affiliated with or endorsed by Carnegie Mellon University; pronunciation data comes from CMUdict under its own license. Free to use with no account and no paywall, and rhymes are a writing aid provided as is.",
  backToTool: "Back to the rhyme finder",
  contactFormLegend: "Send a message",
  faqTitle: "Frequently asked questions",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
