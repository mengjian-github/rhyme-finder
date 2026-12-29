// The rhyme engine: pure ARPABET logic over CMUdict (public/data/rhyme-dict.json).
//
// How rhyming works here, the way poetry means it:
// - A word's "spoken ending" starts at its last primary-stressed vowel (or the
//   last vowel when nothing carries primary stress) and runs to the word's end.
//   Two words rhyme perfectly when those endings are identical sounds:
//   time /AY M/ and rhyme /AY M/ rhyme; time and team /IY M/ do not.
// - A "near rhyme" (slant rhyme) shares the final vowel sound but differs in
//   what follows: time/line /AY N/, night/life /AY F/. Spelling plays no part.
// - Syllables come from the stress marks in the dictionary itself.

export type Entry = {
  /** orthographic word */
  word: string;
  /** every pronunciation, ';'-separated ARPABET phone strings */
  pronunciations: string[];
};

export type RhymeWord = {
  word: string;
  /** the phones shared with the query, from its stressed vowel to the end */
  ending: string;
  syllables: number;
  /** frequency rank: lower is more common; large number for unknown words */
  rank: number;
};

export type SearchOutcome =
  | { status: "loading"; }
  | { status: "error"; }
  | { status: "unknown"; }
  | { status: "ok"; perfect: RhymeWord[]; near: RhymeWord[]; ending: string; endings: string[] };

type Dict = {
  /** word -> pronunciations (';'-separated) */
  words: Map<string, string[]>;
  /** word -> frequency rank */
  freq: Map<string, number>;
};

const VOWELS = new Set(["AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"]);

function isVowel(phone: string): boolean {
  return VOWELS.has(phone.replace(/[012]$/, ""));
}

/** Split one pronunciation string into phones, keep stress digits on vowels. */
function phones(pron: string): string[] {
  return pron.trim().split(/\s+/).filter(Boolean);
}

function syllableCount(pron: string): number {
  return phones(pron).filter((p) => /[012]$/.test(p)).length;
}

/** Phones from the last primary-stressed vowel (or last vowel) to the end. */
function spokenEnding(pron: string): string[] {
  const ps = phones(pron);
  let start = -1;
  for (let i = 0; i < ps.length; i++) {
    if (/[12]$/.test(ps[i])) start = i; // primary or secondary stress
  }
  if (start < 0) {
    for (let i = 0; i < ps.length; i++) {
      if (isVowel(ps[i])) start = i;
    }
  }
  return start < 0 ? ps : ps.slice(start);
}

function lastVowelPhone(ps: string[]): string {
  for (let i = ps.length - 1; i >= 0; i--) {
    if (isVowel(ps[i])) return ps[i].replace(/[012]$/, "");
  }
  return "";
}

/** The ending the query shares with a candidate, as a phone string. */
function sharedEnding(queryEnding: string[], candidate: string[]): string {
  // The query's ending maps onto the candidate's own spoken ending; near
  // rhymes differ from the first phone, so show the candidate's own tail
  // from its final vowel (strip stress digits for display).
  const start = (() => {
    let s = -1;
    for (let i = 0; i < candidate.length; i++) {
      if (/[12]$/.test(candidate[i])) s = i;
    }
    if (s < 0) {
      for (let i = 0; i < candidate.length; i++) if (isVowel(candidate[i])) s = i;
    }
    return s < 0 ? 0 : s;
  })();
  return candidate.slice(start).map((p) => p.replace(/[012]$/, "")).join(" ");
}

function normalize(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

let dictPromise: Promise<Dict> | null = null;

export function loadDictionary(): Promise<Dict> {
  if (!dictPromise) {
    dictPromise = (async () => {
      try {
        const [wordsRes, freqRes] = await Promise.all([
          fetch("/data/rhyme-dict.json"),
          fetch("/data/freq.json"),
        ]);
        if (!wordsRes.ok) throw new Error("dictionary_fetch_failed");
        const wordsJson: Record<string, string> = await wordsRes.json();
        let freqJson: unknown = [];
        if (freqRes.ok) freqJson = await freqRes.json();
        const freqList: string[] = Array.isArray(freqJson)
          ? (freqJson as string[])
          : Array.isArray((freqJson as { freq?: string[] }).freq)
            ? (freqJson as { freq: string[] }).freq
            : [];
        const words = new Map<string, string[]>();
        // Numbered CMUdict keys are alternate sounds of the same spelling.
        for (const [key, phones] of Object.entries(wordsJson)) {
          const spelling = key.replace(/\(\d+\)$/, "");
          const options = words.get(spelling) ?? [];
          const values = phones.split(";").map((value) => value.trim()).filter(Boolean);
          const combined = key === spelling ? [...values, ...options] : [...options, ...values];
          if (combined.length) words.set(spelling, [...new Set(combined)]);
        }
        const freq = new Map<string, number>();
        freqList.forEach((w, i) => freq.set(w, i));
        return { words, freq };
      } catch (e) {
        dictPromise = null;
        throw e;
      }
    })();
  }
  return dictPromise;
}

const MAX_PER_GROUP = 60;

export async function findRhymes(rawWord: string, syllableFilter: "any" | "1" | "2" | "3" | "4+", preferredEnding = ""): Promise<SearchOutcome> {
  const word = normalize(rawWord);
  if (!word) return { status: "unknown" };
  let dict: Dict;
  try {
    dict = await loadDictionary();
  } catch {
    return { status: "error" };
  }
  const pronunciations = dict.words.get(word);
  if (!pronunciations) return { status: "unknown" };

  const families = pronunciations.map((pronunciation) => {
    const tail = spokenEnding(pronunciation);
    return { pronunciation, tail, key: tail.map((p) => p.replace(/[012]$/, "")).join(" ") };
  });
  const endings = [...new Set(families.map((family) => family.key))];
  const selected = families.find((family) => family.key === preferredEnding) ?? families[0];
  const queryPhones = phones(selected.pronunciation);
  const queryEnding = selected.tail;
  const endingKey = selected.key;
  const queryLastVowel = lastVowelPhone(queryPhones);

  const perfect: RhymeWord[] = [];
  const near: RhymeWord[] = [];

  for (const [candidate, candProns] of dict.words) {
    if (candidate === word) continue;
    const queryFiltered = dict.freq.get(candidate) === undefined ? 900_000 : (dict.freq.get(candidate) as number);
    let bestPerfect: RhymeWord | null = null;
    let bestNear: RhymeWord | null = null;
    for (const pron of candProns) {
      const ps = phones(pron);
      const syllables = syllableCount(pron);
      if (syllableFilter !== "any") {
        if (syllableFilter === "4+") {
          if (syllables < 4) continue;
        } else if (syllables !== Number(syllableFilter)) continue;
      }
      const candEnding = spokenEnding(pron);
      const candKey = candEnding.map((p) => p.replace(/[012]$/, "")).join(" ");
      const entry: RhymeWord = {
        word: candidate,
        ending: sharedEnding(queryEnding, ps),
        syllables,
        rank: queryFiltered,
      };
      if (candKey === endingKey) {
        if (!bestPerfect || entry.rank < bestPerfect.rank) bestPerfect = entry;
      } else if (queryLastVowel && lastVowelPhone(ps) === queryLastVowel) {
        if (!bestNear || entry.rank < bestNear.rank) bestNear = entry;
      }
    }
    if (bestPerfect) perfect.push(bestPerfect);
    else if (bestNear) near.push(bestNear);
  }

  const byCommon = (a: RhymeWord, b: RhymeWord) => a.rank - b.rank || a.word.localeCompare(b.word);
  perfect.sort(byCommon);
  near.sort(byCommon);

  return {
    status: "ok",
    perfect: perfect.slice(0, MAX_PER_GROUP),
    near: near.slice(0, MAX_PER_GROUP),
    ending: endingKey,
    endings,
  };
}

/** Syllable counts for the filter chips, over the full unfiltered match sets. */
export async function countBySyllables(rawWord: string): Promise<{ perfect: Record<string, number>; near: Record<string, number> } | null> {
  const outcome = await findRhymes(rawWord, "any");
  if (outcome.status !== "ok") return null;
  const bucket = (list: RhymeWord[]) => {
    const counts: Record<string, number> = { any: list.length, "1": 0, "2": 0, "3": 0, "4+": 0 };
    for (const w of list) {
      const key = w.syllables >= 4 ? "4+" : String(w.syllables);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  };
  return { perfect: bucket(outcome.perfect), near: bucket(outcome.near) };
}
