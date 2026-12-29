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
            <p className="home-answer">{renderCopy(content.heroText)}</p>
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


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
