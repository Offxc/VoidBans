"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface StaffTabLink {
  href: string;
  label: string;
  /** Served by the other app on this address, so next/link must not be used. */
  outside?: boolean;
}

/**
 * The staff panel's pages, as one row under the site's header. The suggestions
 * app draws the same row on its own admin pages (its StaffTabs): change both.
 */
export function StaffTabs({ items }: { items: StaffTabLink[] }) {
  const pathname = usePathname();
  const row = useRef<HTMLElement>(null);

  // On a narrow screen the row scrolls sideways; keep the page you're on in view.
  useEffect(() => {
    const nav = row.current;
    const here = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && here) nav.scrollLeft = here.offsetLeft - nav.offsetLeft - (nav.clientWidth - here.clientWidth) / 2;
  }, [pathname]);

  return (
    <nav className="staff-tabs" aria-label="Staff panel" ref={row}>
      {items.map((item) =>
        item.outside ? (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ) : (
          <Link key={item.href} href={item.href} aria-current={pathname.startsWith(item.href) ? "page" : undefined}>
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
}
