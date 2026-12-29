import type { ReactNode } from "react";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import { SiteEvents } from "@/components/SiteEvents";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** Render the approved copy's inline `[text](/href/)` links as real anchors
 *  and `**marked**` phrases as strong elements. */
export function renderInline(body: string): ReactNode[] {
  const parts = body.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) {
      return (
        <a key={i} href={m[2]}>
          {m[1]}
        </a>
      );
    }
    const b = part.match(/^\*\*([^*]+)\*\*$/);
    if (b) return <strong key={i}>{b[1]}</strong>;
    return part;
  });
}

/** Render one approved section (body text, items, steps, table) in order. */
export function renderSection(s: PageContent["sections"][number]) {
  return (
    <section key={s.id} id={s.id} className="doc-section">
      <h2>{s.title}</h2>
      <p className="doc-body-text">{renderInline(s.body)}</p>
      {s.steps && s.steps.length > 0 && (
        <ol className="doc-steps">
          {s.steps.map((st) => (
            <li key={st.title}>
              <strong className="doc-item-title">{st.title}</strong>
              <p>{renderInline(st.body)}</p>
            </li>
          ))}
        </ol>
      )}
      {s.items && s.items.length > 0 && (
        <ul className="doc-items">
          {s.items.map((it) => (
            <li key={it.title}>
              <strong className="doc-item-title">{it.title}</strong>
              <p>{renderInline(it.body)}</p>
            </li>
          ))}
        </ul>
      )}
      {s.table && (
        <div className="ss-scroll doc-table-wrap">
          <table className="doc-table">
            <caption className="sr-only">{s.table.caption ?? s.title}</caption>
            <thead>
              <tr>
                {s.table.columns.map((c) => (
                  <th key={c} scope="col">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.cells.map((cell, j) =>
                    j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{renderInline(cell)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Shared layout for the site's document pages (privacy, terms, cookies, and
 * the readable half of contact): the site's chrome, one reading column, the
 * approved sections in the copy's own order.
 */
export default function DocBody({
  content,
  children,
}: {
  content: PageContent;
  children?: ReactNode;
}) {
  const t = uiStringsFor("en");
  return (
    <div className="doc-shell">
      <a href="#main" className="skip-link">
        {t.skipToContent}
      </a>
      <SiteEvents />
      <SiteHeader config={siteConfig} />
      <main id="main" className="doc-main">
        <div className="doc-column">
          <h1 className="doc-h1">{content.h1}</h1>
          <p className="doc-lede">{content.heroText}</p>
          {children}
          {content.sections.map((s) => (
            <section key={s.id} id={s.id} className="doc-section">
              <h2>{s.title}</h2>
              <p className="doc-body-text">{renderInline(s.body)}</p>
              {s.items && s.items.length > 0 && (
                <ul className="doc-items">
                  {s.items.map((it) => (
                    <li key={it.title}>
                      <strong className="doc-item-title">{it.title}</strong>
                      <p>{renderInline(it.body)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          {content.faq && content.faq.length > 0 && (
            <section className="doc-section doc-faq" id="faq">
              <h2>{t.faqTitle}</h2>
              <dl className="doc-faq-list">
                {content.faq.map((f) => (
                  <div key={f.question} className="doc-faq-item">
                    <dt>{f.question}</dt>
                    <dd>{renderInline(f.answer)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <p className="doc-back">
            <a href="/#tool">{t.backToTool}</a>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </div>
  );
}
