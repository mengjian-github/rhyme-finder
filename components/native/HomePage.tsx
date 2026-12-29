import { loadPageContent } from "@/lib/content-loader";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import { renderInline } from "@/components/site/DocBody";
import { siteConfig } from "@/lib/site-config";
import RhymeFinder from "@/components/native/RhymeFinder";
import HomeExample from "@/components/native/HomeExample";

type HomeSection = Awaited<ReturnType<typeof loadPageContent>>["sections"][number];

function renderTable(s: HomeSection) {
  if (!s.table) return null;
  return (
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
  );
}

function renderHomeSection(s: HomeSection, t: ReturnType<typeof uiStringsFor>) {
  const hasDepth = (s.steps && s.steps.length > 0) || (s.items && s.items.length > 0);
  return (
    <section key={s.id} id={s.id} className="doc-section">
      <h2>{s.title}</h2>
      <p className="doc-body-text">{renderInline(s.body)}</p>
      {renderTable(s)}
      {s.steps && s.steps.length > 0 && (
        <details className="doc-depth">
          <summary>{formatMessage(t.stepsDetails, { count: s.steps.length })}</summary>
          <ol className="doc-steps">
            {s.steps.map((st) => (
              <li key={st.title}>
                <strong className="doc-item-title">{st.title}</strong>
                <p>{renderInline(st.body)}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      {s.items && s.items.length > 0 && (
        <details className="doc-depth">
          <summary>{formatMessage(t.notesDetails, { count: s.items.length })}</summary>
          <ul className="doc-items">
            {s.items.map((it) => (
              <li key={it.title}>
                <strong className="doc-item-title">{it.title}</strong>
                <p>{renderInline(it.body)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {hasDepth && (
        <p className="doc-section-link">
          <a href="#faq">{t.faqTitle}</a>
        </p>
      )}
    </section>
  );
}

export default async function HomePage() {
  const content = await loadPageContent("home");
  const t = uiStringsFor("en");
  return (
    <div className="home-shell">
      <SiteEvents />
      <a href="#main" className="skip-link">
        {t.skipToContent}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="home-band">
          <div className="home-band-inner">
            <h1 className="home-h1">{content.h1}</h1>
            <p className="home-hint">{content.hint ? renderInline(content.hint) : null}</p>
            <div className="home-tool">
              <RhymeFinder strings={t} />
            </div>
            <p className="home-answer">{renderInline(content.heroText)}</p>
            <HomeExample strings={t} />
          </div>
        </section>
        <div className="home-body">
          {content.sections.map((s) => renderHomeSection(s, t))}
          {content.faq && content.faq.length > 0 && (
            <section className="doc-section doc-faq" id="faq">
              <h2>{t.faqTitle}</h2>
              <div className="doc-faq-list">
                {content.faq.map((f) => (
                  <details key={f.question} className="doc-faq-item">
                    <summary>{f.question}</summary>
                    <p>{renderInline(f.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
          <p className="doc-back">
            <a href="#tool">{t.backToTool}</a>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </div>
  );
}
