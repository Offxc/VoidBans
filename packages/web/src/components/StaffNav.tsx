"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { discordAvatarUrl } from "@/lib/discord-avatar";
import { APP_VERSION } from "@/lib/version";
import { sharedSignOut } from "@/components/MainShell";
import { withBase } from "@/lib/base";

import type { StaffGroup } from "@/lib/staff-menu";

interface NavUser {
  username: string;
  discordId: string;
  avatarHash: string | null;
  isOwner: boolean;
}

// The suggestion board draws the same sidebar on its admin pages: keep these names in step with its copy.
const ICON_PATHS: Record<string, React.ReactNode> = {
  overview: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M10 21v-6h4v6" />
    </>
  ),
  punishments: (
    <>
      <path d="m14 12-8.5 8.5a2.12 2.12 0 1 1-3-3L11 9" />
      <path d="M15 13 9 7l4-4 6 6h3a8 8 0 0 1-7 7z" />
    </>
  ),
  appeals: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </>
  ),
  players: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  templates: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  rules: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </>
  ),
  applications: (
    <>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </>
  ),
  whitelist: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="m16 11 2 2 4-4" />
    </>
  ),
  audit: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  server: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  team: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.85 12.15 8.15-8.15M18 5l2.5 2.5M15 8l2 2" />
    </>
  ),
  apply: (
    <>
      <path d="m22 2-11 11" />
      <path d="M22 2 15 22l-4-9-9-4z" />
    </>
  ),
  setup: (
    <>
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
    </>
  ),
  log: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  lookup: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  queue: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" />
    </>
  ),
  all: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  activity: (
    <>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </>
  ),
};

const SCROLL_KEY = "staff-nav-scroll";

/** Puts the menu back where it was, makes sure the current page can be seen, and remembers from then on. */
function keepPlace(list: HTMLElement): () => void {
  const save = () => {
    try {
      sessionStorage.setItem(SCROLL_KEY, String(list.scrollTop));
    } catch {
      /* no storage: it just starts at the top */
    }
  };
  try {
    list.scrollTop = Number(sessionStorage.getItem(SCROLL_KEY)) || 0;
  } catch {
    /* as above */
  }
  const here = list.querySelector('[aria-current="page"]');
  if (here) {
    const box = list.getBoundingClientRect();
    const item = here.getBoundingClientRect();
    if (item.top < box.top) list.scrollTop -= box.top - item.top;
    else if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom;
  }
  save();
  list.addEventListener("scroll", save, { passive: true });
  return () => list.removeEventListener("scroll", save);
}

function Icon({ children, size = 18 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function BrandMark({ iconUrl }: { iconUrl: string | null }) {
  return (
    <Link href="/staff" className="vb-brand">
      {iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconUrl} alt="" className="vb-brand-mark" />
      ) : (
        <span className="vb-brand-mark vb-brand-fallback">V</span>
      )}
      VoidBans
    </Link>
  );
}

export function StaffNav({
  groups,
  brand,
  user,
  sharedPath = "",
}: {
  groups: StaffGroup[];
  /** The site's own name and account. Left out as part of a bigger site, whose header has both. */
  brand?: { iconUrl: string | null };
  user?: NavUser;
  /** Folder of the app whose sign-in is shared, "" if none. */
  sharedPath?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const here = groups.flatMap((g) => g.items).find((item) => pathname.startsWith(item.href));

  // The menu is longer than many screens, and moving between this app and the
  // suggestion board loads a new page: keep its place. The board does the same.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => (list.current ? keepPlace(list.current) : undefined), []);

  // Close the drawer on every navigation, otherwise picking a page from
  // the mobile menu leaves the overlay covering the page it just opened.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <div className="vb-topbar">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="vb-nav-toggle vb-btn vb-btn-quiet"
          aria-label="Open the staff menu"
          aria-expanded={open}
          style={{ padding: 6 }}
        >
          <Icon size={20}>
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </Icon>
        </button>
        {brand ? <BrandMark iconUrl={brand.iconUrl} /> : <strong>{here?.label ?? "Staff panel"}</strong>}
      </div>

      <div className="vb-nav-backdrop" data-open={open} onClick={() => setOpen(false)} />

      <nav className="vb-nav" data-open={open} aria-label="Staff panel">
        <div className="vb-nav-brand">
          {brand ? <BrandMark iconUrl={brand.iconUrl} /> : <span className="vb-nav-title">Staff panel</span>}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="vb-nav-close vb-btn vb-btn-quiet"
            aria-label="Close the staff menu"
            style={{ padding: 6 }}
          >
            <Icon size={16}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </Icon>
          </button>
        </div>

        <div className="vb-nav-links" ref={list}>
          {groups.map((group) => (
            <div key={group.label} className="vb-nav-group">
              {group.label && <div className="vb-nav-group-label">{group.label}</div>}
              {group.items.map((item) => {
                const inside = (
                  <>
                    <Icon>{ICON_PATHS[item.icon]}</Icon>
                    {item.label}
                    {item.badge ? <span className="badge-dot">{item.badge > 99 ? "99+" : item.badge}</span> : null}
                  </>
                );
                if (item.under) {
                  return (
                    <Fragment key={item.href}>
                      <a href={item.href} className="vb-nav-link">
                        {inside}
                      </a>
                      <div className="vb-nav-under">
                        {item.under.map((page) => (
                          <a key={page.href} href={page.href} className="vb-nav-link">
                            {page.label}
                          </a>
                        ))}
                      </div>
                    </Fragment>
                  );
                }
                return item.outside ? (
                  <a key={item.href} href={item.href} className="vb-nav-link">
                    {inside}
                  </a>
                ) : (
                  <Link key={item.href} href={item.href} className="vb-nav-link" aria-current={pathname.startsWith(item.href) ? "page" : undefined}>
                    {inside}
                  </Link>
                );
              })}
            </div>
          ))}
          <div className="vb-nav-version">VoidBans v{APP_VERSION}</div>
        </div>

        {user && (
          <div className="vb-nav-user">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={discordAvatarUrl(user.discordId, user.avatarHash, 64)} alt="" width={32} height={32} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="vb-nav-user-name">{user.username}</div>
              <div className="vb-nav-user-role">{user.isOwner ? "Owner" : "Staff"}</div>
            </div>
            <form
              action={withBase("/api/auth/logout")}
              method="post"
              onSubmit={async (e) => {
                if (!sharedPath) return;
                e.preventDefault();
                const form = e.currentTarget;
                await sharedSignOut(sharedPath);
                form.submit();
              }}
            >
              <button type="submit" className="vb-btn vb-btn-quiet" aria-label="Log out" title="Log out" style={{ padding: 6 }}>
                <Icon size={17}>
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </Icon>
              </button>
            </form>
          </div>
        )}
      </nav>
    </>
  );
}
