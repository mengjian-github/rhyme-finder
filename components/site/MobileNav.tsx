"use client";

import { useState } from "react";

export type NavLink = { label: string; href: string };

/** The phone drawer: one menu button, the links in a list below the bar. */
export default function MobileNav({ links, openLabel, closeLabel }: { links: NavLink[]; openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mobile-nav">
      <button
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true" className="menu-glyph" />
        <span className="menu-text">{open ? closeLabel : openLabel}</span>
      </button>
      {open && (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Site">
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
