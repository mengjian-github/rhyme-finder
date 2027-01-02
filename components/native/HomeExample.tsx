"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { countBySyllables, findRhymes, type RhymeWord } from "@/lib/rhyme-engine";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

type Filter = "any" | "1" | "2" | "3" | "4+";
type Status = "working" | "result" | "unknown" | "error" | "loading";
type ExampleEventKind = "start" | "complete" | "error";

const FILTERS: { key: Filter; labelKey: "syllableAny" | "syllableOne" | "syllableTwo" | "syllableThree" | "syllableFourPlus" }[] = [
  { key: "any", labelKey: "syllableAny" },
  { key: "1", labelKey: "syllableOne" },
  { key: "2", labelKey: "syllableTwo" },
  { key: "3", labelKey: "syllableThree" },
  { key: "4+", labelKey: "syllableFourPlus" },
];

function endingLabel(word: RhymeWord): string {
  return word.ending.replace(/\s+/g, " ").trim();
}

function queryToken(): string {
  try {
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function exampleEventName(kind: ExampleEventKind): string {
  return `example_task_${kind}`;
}

function exampleProps(
  token: string,
  extra: Record<string, string | number | boolean> = {},
): Record<string, string | number | boolean> {
  return {
    query_id: token,
    source: "example",
    sample: "example",
    ...extra,
  };
}

/**
 * A worked example under the main tool: a real, editable input pre-filled with
 * "love", running the same lib/rhyme-engine and showing the same output shape
 * (groups, syllable filter counts, ending, exact copy/TXT text).
 */
export default function HomeExample({ strings }: { strings: UiStrings }) {
  const [word, setWord] = useState("love");
  const [filter, setFilter] = useState<Filter>("any");
  const [status, setStatus] = useState<Status>("working");
  const [perfect, setPerfect] = useState<RhymeWord[]>([]);
  const [near, setNear] = useState<RhymeWord[]>([]);
  const [ending, setEnding] = useState("");
  const [counts, setCounts] = useState<{ perfect: Record<string, number>; near: Record<string, number> } | null>(null);
  const [searched, setSearched] = useState("love");
  const revision = useRef(0);

  const run = useCallback(async (raw: string, f: Filter, report = true) => {
    const ticket = ++revision.current;
    const queryId = report ? queryToken() : "";
    setStatus("working");
    setCounts(null);
    if (report) track(exampleEventName("start"), exampleProps(queryId), { transition: true });
    const [outcome, chipCounts] = await Promise.all([findRhymes(raw, f), countBySyllables(raw)]);
    if (ticket !== revision.current) return;
    setSearched(raw.trim().toLowerCase().replace(/\s+/g, " "));
    if (outcome.status !== "ok") {
      setStatus(outcome.status);
      setCounts(chipCounts);
      if (report) {
        const code = outcome.status === "unknown" ? "unknown-word" : "load-failed";
        track(exampleEventName("error"), exampleProps(queryId, { error: code }), { transition: true });
      }
      return;
    }
    setPerfect(outcome.perfect);
    setNear(outcome.near);
    setEnding(outcome.ending);
    setCounts(chipCounts);
    setStatus("result");
    if (report) track(exampleEventName("complete"), exampleProps(queryId), { transition: true });
  }, []);

  useEffect(() => { void run("love", "any", false); }, [run]);

  const changeWord = (next: string) => { setWord(next); };
  const submit = () => { if (word.trim()) void run(word, filter); };

  const pickFilter = (f: Filter) => {
    setFilter(f);
    if (word.trim()) void run(word, f);
  };

  const txt = () => {
    const lines = [
      formatMessage(strings.resultsHeading, { word: searched }),
      "",
      strings.perfectTitle,
      ...perfect.map((r) => `${r.word} — ${endingLabel(r)} (${r.syllables} ${strings.syllableSuffix})`),
      "",
      strings.nearTitle,
      ...near.map((r) => `${r.word} — ${endingLabel(r)} (${r.syllables} ${strings.syllableSuffix})`),
      "",
      "Shortlist: -",
    ];
    return lines.join("\n");
  };

  const shownPerfect = perfect.slice(0, 30);
  const shownNear = near.slice(0, 30);

  return (
    <div role="group" className="home-example" id="example" aria-label="Worked example">
      <form
        className="home-example-form"
        onSubmit={(e) => { e.preventDefault(); submit(); }}
      >
        <label htmlFor="example-word" className="home-example-label">Example word</label>
        <div className="home-example-controls">
          <input
            id="example-word"
            type="text"
            value={word}
            autoComplete="off"
            onChange={(e) => changeWord(e.target.value)}
          />
          <button type="submit">Find rhymes</button>
        </div>
        {counts && (
          <p className="home-example-status">
            Button counts show perfect / near matches within the original list.
            Each filter runs a new search and can return more words.
          </p>
        )}
        <div className="home-example-filters" role="group" aria-label={strings.syllableLabel}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              className={filter === f.key ? "home-example-chip is-active" : "home-example-chip"}
              disabled={!word.trim()}
              onClick={() => pickFilter(f.key)}
            >
              {strings[f.labelKey]}
              {counts ? <span className="home-example-count">{counts.perfect[f.key] ?? 0} / {counts.near[f.key] ?? 0}</span> : null}
            </button>
          ))}
        </div>
      </form>
      {status === "working" && <p className="home-example-status">Loading the rhyming dictionary…</p>}
      {status === "unknown" && <p className="home-example-status">No dictionary entry for “{searched}”. Try another spelling.</p>}
      {status === "error" && <p className="home-example-status">The dictionary could not be loaded. Reload the page and try again.</p>}
      {status === "result" && (
        <div className="home-example-result" data-tool-output>
          <p className="home-example-ending">
            <strong>{formatMessage(strings.resultsHeading, { word: searched })}</strong>
            {" · "}
            {strings.endingLabel}: <code>{ending}</code>
          </p>
          <div className="home-example-groups">
            <div>
              <h3>{strings.perfectTitle} ({perfect.length})</h3>
              <ul>
                {shownPerfect.map((r) => (
                  <li key={r.word}><strong>{r.word}</strong> — {endingLabel(r)} ({r.syllables} {strings.syllableSuffix})</li>
                ))}
              </ul>
              {perfect.length > shownPerfect.length && (
                <p>{formatMessage(strings.moreResults, { count: perfect.length - shownPerfect.length })}</p>
              )}
            </div>
            <div>
              <h3>{strings.nearTitle} ({near.length})</h3>
              <ul>
                {shownNear.map((r) => (
                  <li key={r.word}><strong>{r.word}</strong> — {endingLabel(r)} ({r.syllables} {strings.syllableSuffix})</li>
                ))}
              </ul>
              {near.length > shownNear.length && (
                <p>{formatMessage(strings.moreResults, { count: near.length - shownNear.length })}</p>
              )}
            </div>
          </div>
          <details className="home-example-txt">
            <summary>Example TXT for these results with an empty shortlist</summary>
            <pre>{txt()}</pre>
          </details>
          <p className="home-example-tool-link">
            <a href="#tool">Run your own word in the Rhyme Finder above</a>
          </p>
        </div>
      )}
    </div>
  );
}
