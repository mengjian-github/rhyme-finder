"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import MobileNav, { type NavLink } from "./MobileNav";

type ChromeStrings = ReturnType<typeof uiStringsFor>;

function navLinks(config: SiteConfig, strings: ChromeStrings): NavLink[] {
  // The brand already links home; a nav entry repeating it is a duplicate action.
  const links: NavLink[] = config.nav
    .map((n) => ({ label: n.label, href: n.href }))
    .filter((l) => l.href !== "/");
  if (!links.some((l) => l.href === "/contact/")) {
    const contact =
      config.footerGroups?.flatMap((g) => g.links).find((l) => l.href === "/contact/");
    links.push({ label: contact?.label ?? "Contact", href: "/contact/" });
  }
  return links;
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const strings = uiStringsFor(config.language || "en");
  const links = navLinks(config, strings);
  const current = currentPath ?? pathname ?? "";
  return (
    <header className="ss-header">
      <div className="ss-header-inner">
        <Link href="/" className="brand" aria-label={`${strings.brand} — home`}>
          {config.brandLogo && <img className="brand-logo" src={config.brandLogo} alt="" width={26} height={26} />}
          <span className="brand-name">{strings.brand}</span>
        </Link>
        <nav className="ss-nav" aria-label="Site">
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={current === l.href || (l.href === "/" && current === "/") ? "page" : undefined}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <MobileNav links={links} openLabel={strings.menuOpen} closeLabel={strings.menuClose} />
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const strings = uiStringsFor(config.language || "en");
  const groups = config.footerGroups ?? [];
  return (
    <footer className="ss-footer">
      <div className="ss-footer-inner">
        <div className="ss-footer-cols">
          {groups.map((g) => (
            <div className="ss-footer-col" key={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="ss-footer-note">{strings.footerNote}</p>
      </div>
    </footer>
  );
}
