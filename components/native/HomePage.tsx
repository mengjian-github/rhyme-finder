import { loadPageContent } from "@/lib/content-loader";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import { renderSection, renderInline } from "@/components/site/DocBody";
import { siteConfig } from "@/lib/site-config";
import RhymeFinder from "@/components/native/RhymeFinder";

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
            <div className="home-tool">
              <RhymeFinder strings={t} />
            </div>
            <p className="home-answer">{content.heroText}</p>
          </div>
        </section>
        <div className="home-body">
          {content.sections.map((s) => renderSection(s))}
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
            <a href="#tool">{t.backToTool}</a>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </div>
  );
}

function renderInlineAnswer(text: string) {
  return text;
}
