import { loadPageContent } from "@/lib/content-loader";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import { renderSection, renderInline } from "@/components/site/DocBody";

export default async function LegalPage({
  keyName,
  related,
}: {
  keyName: string;
  related?: { label: string; href: string }[];
}) {
  const content = await loadPageContent(keyName);
  const t = uiStringsFor("en");
  return (
    <div className="doc-shell">
      <SiteEvents />
      <a href="#main" className="skip-link">
        {t.skipToContent}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main" className="doc-main">
        <div className="doc-column">
          <h1 className="doc-h1">{content.h1}</h1>
          <p className="doc-lede">{renderCopy(content.heroText)}</p>
          {content.sections.map((s) => renderSection(s))}
          {content.ctas?.map((c) => (
            <p key={c.href} className="doc-back">
              <a href={c.href}>{c.label}</a>
            </p>
          ))}
          {related?.map((r) => (
            <p key={r.href} className="doc-back">
              <a href={r.href}>{r.label}</a>
            </p>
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
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </div>
  );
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
