"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findRhymes, type RhymeWord } from "@/lib/rhyme-engine";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

type Filter = "any" | "1" | "2" | "3" | "4";
type Status = "idle" | "working" | "result" | "error";
type QuerySource = "user" | "example";

const TRY_WORDS = ["love", "orange", "storm"];

function queryToken(): string {
  try {
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function queryEventName(kind: "start" | "complete" | "error", source: QuerySource): string {
  return source === "example" ? `example_task_${kind}` : `task_${kind}`;
}

function queryProps(
  token: string,
  source: QuerySource,
  extra: Record<string, string | number | boolean> = {},
): Record<string, string | number | boolean> {
  return {
    query_id: token,
    ...(source === "example" ? { source: "example", sample: "example" } : {}),
    ...extra,
  };
}

function spokenEndingLabel(word: RhymeWord): string {
  return word.ending.replace(/\s+/g, " ").trim();
}

function endingParts(word: string): { stem: string; tail: string } {
  const w = word.toLowerCase();
  const m = /[aeiouy]+[^aeiouy]*$/.exec(w);
  let start = m ? m.index : Math.max(0, w.length - 2);
  if (w.length - start <= 1 && start > 0) {
    const prev = /[aeiouy]+[^aeiouy]*e$/.exec(w);
    if (prev) start = prev.index;
  }
  if (w.length - start < 2) start = Math.max(0, w.length - 2);
  return { stem: word.slice(0, start), tail: word.slice(start) };
}

export default function RhymeFinder({ strings }: { strings: UiStrings }) {
  const [word, setWord] = useState("");
  const [filter, setFilter] = useState<Filter>("any");
  const [status, setStatus] = useState<Status>("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [perfect, setPerfect] = useState<RhymeWord[]>([]);
  const [near, setNear] = useState<RhymeWord[]>([]);
  const [ending, setEnding] = useState("");
  const [endings, setEndings] = useState<string[]>([]);
  const [searched, setSearched] = useState("");
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [pickMode, setPickMode] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [pickFocus, setPickFocus] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const revision = useRef(0);
  const copyTimer = useRef<number | null>(null);
  useEffect(() => () => {
    revision.current++;
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  function editWord(next: string) {
    revision.current++;
    setWord(next);
    setPickFocus(0);
    setErrorCode(null);
    setStatus("idle");
    setPerfect([]);
    setNear([]);
    setEnding("");
    setEndings([]);
    setSearched("");
    setCopied(null);
  }

  const counts = useMemo(() => {
    if (status !== "result") return null;
    return { perfect: perfect.length, near: near.length };
  }, [status, perfect, near]);

  const run = useCallback(
    (raw: string, f: Filter, preferredEnding = "", source: QuerySource = "user") => {
      const w = raw.trim().toLowerCase();
      if (!w) {
        inputRef.current?.focus();
        return;
      }
      const queryId = queryToken();
      const ticket = ++revision.current;
      setPickFocus(0);
      setCopied(null);
      setStatus("working");
      setErrorCode(null);
      track(queryEventName("start", source), queryProps(queryId, source), { transition: true });
      findRhymes(w, f === "4" ? "4+" : f === "any" ? "any" : f, preferredEnding)
        .then((outcome) => {
          if (ticket !== revision.current) return;
          if (outcome.status === "ok") {
            setPerfect(outcome.perfect);
            setNear(outcome.near);
            setEnding(outcome.ending);
            setEndings(outcome.endings);
            setSearched(w);
            setStatus("result");
            track(queryEventName("complete", source), queryProps(queryId, source), { transition: true });
            requestAnimationFrame(() => {
              if (ticket === revision.current) outputRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            });
          } else {
            const code = outcome.status === "unknown" ? "unknown-word" : "load-failed";
            setErrorCode(code);
            setStatus("error");
            track(queryEventName("error", source), queryProps(queryId, source, { error: code }), { transition: true });
          }
        })
        .catch(() => {
          if (ticket !== revision.current) return;
          const code = "load-failed";
          setErrorCode(code);
          setStatus("error");
          track(queryEventName("error", source), queryProps(queryId, source, { error: code }), { transition: true });
        });
    },
    [],
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    run(word, filter, ending);
  };

  const toggleKeep = (w: string) => {
    setShortlist((list) => (list.includes(w) ? list.filter((x) => x !== w) : [...list, w]));
  };

  const copy = async (text: string, key: string) => {
    const ticket = revision.current;
    try {
      await navigator.clipboard.writeText(text);
      if (ticket !== revision.current) return;
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      setCopied(key);
      copyTimer.current = window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      if (ticket === revision.current) setCopied(null);
    }
  };

  const copyAll = () => {
    const lines = [
      formatMessage(strings.resultsHeading, { word: searched }),
      ...(endings.length > 1 ? [strings.endingLabel + " — " + ending] : []),
      ...perfect.map((r) => `${r.word} — perfect (${r.syllables} ${strings.syllableSuffix})`),
      ...near.map((r) => `${r.word} — near (${r.syllables} ${strings.syllableSuffix})`),
    ].join("\n");
    copy(lines, "all");
  };

  const downloadTxt = () => {
    const lines = [
      formatMessage(strings.resultsHeading, { word: searched }),
      ...(endings.length > 1 ? [strings.endingLabel + " — " + ending] : []),
      "",
      strings.perfectTitle,
      ...perfect.map((r) => `${r.word} — ${spokenEndingLabel(r)} (${r.syllables} ${strings.syllableSuffix})`),
      "",
      strings.nearTitle,
      ...near.map((r) => `${r.word} — ${spokenEndingLabel(r)} (${r.syllables} ${strings.syllableSuffix})`),
      "",
      "Shortlist: " + (shortlist.join(", ") || "-"),
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rhymes-${searched.replace(/[^a-z0-9]+/g, "-") || "word"}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const shownPerfect = perfect.slice(0, 30);
  const shownNear = near.slice(0, 30);

  const movePickFocus = (flatIndex: number, delta: number) => {
    const rows = Array.from(outputRef.current?.querySelectorAll<HTMLElement>("[data-pick-index]") ?? []);
    if (rows.length === 0) return;
    const next = Math.max(0, Math.min(rows.length - 1, flatIndex + delta));
    const target = rows.find((el) => Number(el.dataset.pickIndex) === next) ?? rows[rows.length - 1];
    target.focus();
    setPickFocus(next);
  };

  const onPickKeyDown = (event: React.KeyboardEvent, flatIndex: number) => {
    if (event.key === "ArrowDown") { event.preventDefault(); movePickFocus(flatIndex, 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); movePickFocus(flatIndex, -1); }
    else if (event.key === "Home") { event.preventDefault(); movePickFocus(-flatIndex, 0); }
    else if (event.key === "End") { event.preventDefault(); movePickFocus(999, 0); }
    else if (event.key === " " || event.key === "Enter") { event.preventDefault(); }
  };

  const renderGroup = (title: string, caption: string, rows: RhymeWord[], total: number, empty?: string, pickOffset = 0) => (
    <section className="rhyme-group">
      <h3 className="group-title">
        {title} <span className="group-count">({total})</span>
      </h3>
      <p className="group-caption">{caption}</p>
      {rows.length === 0 ? (
        empty ? (
          <p className="group-empty">{empty}</p>
        ) : null
      ) : (
        <ul className={`word-list${pickMode ? " picking" : ""}`} role={pickMode ? "listbox" : undefined} aria-multiselectable={pickMode ? true : undefined} aria-label={pickMode ? title : undefined}>
          {rows.map((r, i) => (
            <li
              className={`word-row${r.syllables > 1 ? " multi" : ""}`}
              key={`${r.word}-${i}`}
              style={{ animationDelay: `${Math.min(i * 6, 300)}ms` }}
              role={pickMode ? "option" : undefined}
              aria-selected={pickMode ? shortlist.includes(r.word) : undefined}
              aria-label={pickMode ? (shortlist.includes(r.word) ? formatMessage(strings.removeFromShortlist, { word: r.word }) : formatMessage(strings.addToShortlist, { word: r.word })) : undefined}
              tabIndex={pickMode ? (pickFocus === pickOffset + i ? 0 : -1) : undefined}
              data-pick-index={pickMode ? pickOffset + i : undefined}
              onClick={pickMode ? () => toggleKeep(r.word) : undefined}
              onKeyDown={
                pickMode
                  ? (e) => {
                      onPickKeyDown(e, pickOffset + i);
                      if (e.key === " " || e.key === "Enter") toggleKeep(r.word);
                    }
                  : undefined
              }
            >
              <span className="word">
                {endingParts(r.word).stem}
                <span className={`end${title === strings.nearTitle ? " near" : ""}`}>
                  {endingParts(r.word).tail}
                </span>
              </span>
              <span className="syll-count">
                {r.syllables} {strings.syllableSuffix}
              </span>
              {pickMode && <span aria-hidden="true" className={`keep${shortlist.includes(r.word) ? " kept" : ""}`} />}
            </li>
          ))}
        </ul>
      )}
      {total > rows.length && (
        <p className="more-results">{formatMessage(strings.moreResults, { count: total - rows.length })}</p>
      )}
    </section>
  );

  return (
    <div
      className="ss-tool"
      id="tool"
      data-capability="rhyme-finder"
      data-operation="tool-spec"
      data-state={status === "idle" ? "idle" : status === "working" ? "working" : status}
      data-error={errorCode ?? undefined}
      data-shipsite-manual-tasks="true"
    >
      <form className="tool-form" onSubmit={onSubmit}>
        <div className="tool-fields">
          <div className="field field-word">
            <label htmlFor="rhyme-word">{strings.inputLabel}</label>
            <input
              id="rhyme-word"
              ref={inputRef}
              data-tool-input="word"
              type="text"
              className="word-input"
              value={word}
              placeholder={strings.inputPlaceholder}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              required
              onChange={(e) => editWord(e.target.value)}
            />
            <div className="try-words">
              <span className="try-label">{strings.sample}</span>
              {TRY_WORDS.map((w) => (
                <button type="button" key={w} className="try-word" data-shipsite-sample onClick={() => { setWord(w); run(w, filter, "", "example"); }}>
                  {w}
                </button>
              ))}
            </div>
          </div>
          <div className="field field-syll">
            <label htmlFor="rhyme-syll">{strings.syllableLabel}</label>
            <select
              id="rhyme-syll"
              data-tool-input="syllables"
              className="syll-select"
              value={filter}
              onChange={(e) => {
                const f = e.target.value as Filter;
                setFilter(f);
                if (word.trim()) run(word, f, ending);
              }}
            >
              <option value="any">{strings.syllableAny}</option>
              <option value="1">{strings.syllableOne}</option>
              <option value="2">{strings.syllableTwo}</option>
              <option value="3">{strings.syllableThree}</option>
              <option value="4">{strings.syllableFourPlus}</option>
            </select>
          </div>
          <div className="field field-action">
            <button
              type="submit"
              className="ss-primary capability-actions-button"
              data-jtbd-action="find-rhymes"
              aria-busy={status === "working"}
            >
              {strings.findRhymes}
            </button>
          </div>
        </div>
        {status === "idle" && <p className="tool-hint">{strings.toolHint}</p>}
        {status === "working" && (
          <div className="tool-progress">
            <p className="tool-progress-text" role="status">
              {strings.loadingDictionary}
            </p>
            <div className="progress-bar" role="progressbar" aria-label={strings.loadingDictionary}>
              <span className="progress-fill" />
            </div>
          </div>
        )}
      </form>

      <div className="tool-output" ref={outputRef} data-tool-output>
        {status === "error" && (
          <p className="tool-error" role="alert">
            {errorCode === "unknown-word" ? strings.unknownWord : strings.loadingFailed}
          </p>
        )}
        {status === "result" && (
          <>
            <h2 className="results-heading">{formatMessage(strings.resultsHeading, { word: searched })}</h2>
            {endings.length > 1 && (
              <div className="field">
                <label htmlFor="rhyme-pronunciation">{strings.endingLabel}</label>
                <select
                  id="rhyme-pronunciation"
                  className="syll-select"
                  value={ending}
                  onChange={(event) => run(searched, filter, event.target.value)}
                >
                  {endings.map((sound) => (
                    <option key={sound} value={sound}>{sound}</option>
                  ))}
                </select>
              </div>
            )}
            <p className="results-status">
              {counts && formatMessage(strings.statusFound, { perfect: counts.perfect, near: counts.near })}
              {filter !== "any" && ` · ${formatMessage(strings.statusFilter, { filter: filter === "4" ? strings.syllableFourPlus : filter })}`}
            </p>
            <div className="result-groups">
              {renderGroup(strings.perfectTitle, strings.perfectCaption, shownPerfect, perfect.length, perfect.length === 0 ? strings.noPerfect : undefined, 0)}
              {renderGroup(strings.nearTitle, strings.nearCaption, shownNear, near.length, undefined, shownPerfect.length)}
            </div>
            {pickMode && <p className="pick-hint">{strings.pickHint}</p>}
            <div className="shortlist-bar result-export-bar">
              <button type="button" className="bar-btn" aria-expanded={pickMode} onClick={() => setPickMode((v) => !v)}>
                {pickMode ? strings.donePicking : strings.pickShortlist}
              </button>
              <button type="button" className="bar-btn" onClick={copyAll}>
                {copied === "all" ? strings.copiedAll : strings.copyAll}
              </button>
              <button type="button" className="bar-btn" onClick={downloadTxt}>
                {strings.exportTxt}
              </button>
            </div>
            {shortlist.length > 0 && (
              <section className="shortlist" aria-label={strings.shortlistTitle}>
                <h3 className="group-title">{strings.shortlistTitle}</h3>
                <ul className="shortlist-words">
                  {shortlist.map((w) => (
                    <li key={w}>
                      <button type="button" className="shortlist-word" aria-label={formatMessage(strings.removeFromShortlist, { word: w })} onClick={() => toggleKeep(w)}>
                        {w} <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="shortlist-bar">
                  <button type="button" className="bar-btn bar-btn-quiet" onClick={() => setShortlist([])}>
                    {strings.shortlistClear}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
