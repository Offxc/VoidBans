"use client";

/**
 * The main site's header, footer and starry background, used when this site is
 * served from a folder of it (BASE_PATH), so these pages look and work like the
 * rest. The menu is read from the main site's own settings file
 * (/assets/js/config.js, same address), so it is edited in one place; the copy
 * below is only used until that file has loaded.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BASE_PATH, withBase } from "@/lib/base";
import { APP_VERSION } from "@/lib/version";

export interface Viewer {
  name: string;
  avatarUrl: string;
  isStaff: boolean;
  /** Runs the suggestion board, whose admin pages are part of the staff panel. */
  ownsBoard: boolean;
  unread: number;
}

interface NavEntry {
  label: string;
  href?: string;
  external?: boolean;
  children?: NavEntry[];
}
interface SiteConfig {
  serverName: string;
  serverIp: string;
  discordInvite: string;
  nav: NavEntry[];
}

const LOGO = "/assets/img/logo-180.png"; // the main site's, outside this app

const FALLBACK: SiteConfig = {
  serverName: "Home",
  serverIp: "",
  discordInvite: "",
  nav: [
    { label: "Home", href: "/" },
    { label: "Store", href: "/store/" },
    { label: "Vote", href: "/vote/" },
    { label: "Ban appeals", href: BASE_PATH || "/" },
  ],
};

const safeHref = (href: unknown): string => (typeof href === "string" && /^(\/(?!\/)|https?:\/\/)/.test(href) ? href : "#");
const isHere = (n: NavEntry) => !n.external && !!BASE_PATH && String(n.href).replace(/\/$/, "") === BASE_PATH;

const CONFIG_EVENT = "site-config";
let cached: { raw: unknown; config: SiteConfig } | null = null;

/** The main site's settings once its file has loaded; the fallback until then. */
function currentConfig(): SiteConfig {
  const raw = (window as unknown as { VOID_CONFIG?: Partial<SiteConfig> }).VOID_CONFIG;
  if (!raw || !Array.isArray(raw.nav)) return FALLBACK;
  if (cached?.raw !== raw) {
    cached = {
      raw,
      config: {
        serverName: String(raw.serverName || FALLBACK.serverName),
        serverIp: String(raw.serverIp || ""),
        discordInvite: raw.discordInvite ? safeHref(raw.discordInvite) : "",
        nav: raw.nav.filter((n) => n && typeof n === "object" && typeof n.label === "string"),
      },
    };
  }
  return cached.config;
}

function subscribeConfig(changed: () => void): () => void {
  window.addEventListener(CONFIG_EVENT, changed);
  return () => window.removeEventListener(CONFIG_EVENT, changed);
}

const useSiteConfig = (): SiteConfig => useSyncExternalStore(subscribeConfig, currentConfig, () => FALLBACK);

const Svg = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <svg className={`shell-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
const External = () => (
  <Svg>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Svg>
);
const DiscordMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.2.5c1.8.4 2.7 1 3.6 1.7a15.2 15.2 0 0 0-13.6 0c1-.8 2-1.4 3.7-1.7L8.6 3a19.6 19.6 0 0 0-4.9 1.4C.6 9 -.2 13.5.2 18a19.8 19.8 0 0 0 6 3l1.3-1.8a12.8 12.8 0 0 1-2-1l.5-.4a14.1 14.1 0 0 0 12 0l.5.4c-.6.4-1.3.7-2 1l1.3 1.8a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
  </svg>
);

function NavLink({ n }: { n: NavEntry }) {
  return (
    <a href={safeHref(n.href)} aria-current={isHere(n) ? "page" : undefined} {...(n.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {n.label}
      {n.external && <External />}
    </a>
  );
}

/** A menu that opens on click and closes on Escape, a click elsewhere or tabbing away. */
function Dropdown({ className, button, children, label }: { className: string; button: React.ReactNode; children: React.ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div
      ref={ref}
      className={`${className}${open ? " open" : ""}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button type="button" className={className === "account" ? "account-btn" : "nav-btn"} aria-expanded={open} aria-label={className === "account" ? label : undefined} onClick={() => setOpen((o) => !o)}>
        {button}
      </button>
      {className !== "account" && <span className="nav-head">{label}</span>}
      <div className={className === "account" ? "account-menu" : "nav-sub"} onClick={() => setOpen(false)}>
        {children}
      </div>
    </div>
  );
}

/** How many things are in the store's cart (saved by the main site on this address). */
function savedCartCount(): number {
  try {
    const saved = JSON.parse(localStorage.getItem("void.cart.v1") ?? "null") as { items?: { qty?: number }[] } | null;
    return (saved?.items ?? []).reduce((n, i) => n + (Number(i?.qty) || 0), 0);
  } catch {
    return 0;
  }
}

function subscribeStorage(changed: () => void): () => void {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

const useCartCount = (): number => useSyncExternalStore(subscribeStorage, savedCartCount, () => 0);

/** Ends the sign-in shared with the rest of the site. Quietly does nothing if there isn't one. */
export async function sharedSignOut(sharedPath: string): Promise<void> {
  if (!sharedPath) return;
  await fetch(`${sharedPath}/api/auth/logout`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => undefined);
}

function Account({ viewer, sharedPath }: { viewer: Viewer | null; sharedPath: string }) {
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  if (!viewer) {
    const back = withBase(pathname && pathname !== "/" && pathname !== "/staff/login" ? pathname : "/staff");
    return (
      <a className="signin-btn" href={sharedPath ? `${sharedPath}/api/auth/login?back=${encodeURIComponent(back)}` : withBase("/staff/login")}>
        <DiscordMark />
        <span className="signin-label">Sign in with Discord</span>
      </a>
    );
  }
  return (
    <>
      <Dropdown
        className="account"
        label={`Account: ${viewer.name}`}
        button={
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {viewer.avatarUrl && <img src={viewer.avatarUrl} alt="" width={26} height={26} referrerPolicy="no-referrer" />}
            <span className="account-name">{viewer.name}</span>
            {viewer.unread > 0 && <span className="badge-dot">{viewer.unread > 9 ? "9+" : viewer.unread}</span>}
          </>
        }
      >
        {/* One way in for everyone: the site and the suggestion board offer the same single link. */}
        {viewer.isStaff ? <Link href="/staff">Staff panel</Link> : viewer.ownsBoard && sharedPath && <a href={`${sharedPath}/admin`}>Staff panel</a>}
        {sharedPath && <a href={`${sharedPath}/me`}>My Suggestions</a>}
        <button
          type="button"
          onClick={async () => {
            await sharedSignOut(sharedPath);
            form.current?.submit();
          }}
        >
          Sign out
        </button>
      </Dropdown>
      {/* Outside the menu, which closes (and would take the form with it) on click. */}
      <form ref={form} action={withBase("/api/auth/logout")} method="post" hidden />
    </>
  );
}

export function MainHeader({ viewer, sharedPath, nonce }: { viewer: Viewer | null; sharedPath: string; nonce?: string }) {
  const config = useSiteConfig();
  const [menu, setMenu] = useState(false);
  const cart = useCartCount();
  return (
    <div id="site-header">
      <Script src="/assets/js/config.js" strategy="afterInteractive" nonce={nonce} onReady={() => void window.dispatchEvent(new Event(CONFIG_EVENT))} />
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label={`${config.serverName} home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} alt={config.serverName} width={61} height={42} />
          </a>
          <nav className={`nav${menu ? " open" : ""}`} id="nav" aria-label="Main">
            {config.nav.map((n) =>
              n.children ? (
                <Dropdown
                  key={n.label}
                  className="nav-group"
                  label={n.label}
                  button={
                    <>
                      {n.label}
                      <Svg>
                        <path d="m6 9 6 6 6-6" />
                      </Svg>
                    </>
                  }
                >
                  {n.children.map((c) => (
                    <NavLink key={c.label} n={c} />
                  ))}
                </Dropdown>
              ) : (
                <NavLink key={n.label} n={n} />
              ),
            )}
          </nav>
          <div className="header-actions">
            <Account viewer={viewer} sharedPath={sharedPath} />
            <a className="cart-btn" href="/store/?cart=open">
              <Svg>
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
                <path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L21 7H6" />
              </Svg>
              <span className="cart-label">Cart</span>
              <span className="badge">{cart}</span>
            </a>
            <button className="menu-btn" type="button" aria-label="Menu" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu((m) => !m)}>
              <Svg>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </Svg>
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}

/** Column heights of the pixel skyline along the top of the footer: the same shape the main site draws. */
function skylineHeights(cols: number, rows: number): number[] {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const h = new Array<number>(cols).fill(1);
  for (let k = 0; k < 44; k++) {
    const c = Math.floor(rnd() * cols);
    const w = 2 + Math.floor(rnd() * 4);
    const top = 3 + Math.floor(rnd() * 3);
    for (let i = Math.max(0, c - w); i <= Math.min(cols - 1, c + w); i++) h[i] = Math.max(h[i]!, Math.min(rows, top - Math.abs(i - c) + 1));
  }
  for (let k = 0; k < 14; k++) {
    const b = Math.floor(rnd() * (cols - 2));
    h[b] = Math.max(h[b]!, 3);
    h[b + 1] = Math.max(h[b + 1]!, 3);
  }
  return h;
}
const SKYLINE = skylineHeights(240, 6);

function Skyline() {
  return (
    <div className="skyline" aria-hidden="true">
      <svg viewBox={`0 0 ${SKYLINE.length} 6`} width={SKYLINE.length * 10} height={60} fill="currentColor" shapeRendering="crispEdges">
        {SKYLINE.map((v, i) => (
          <g key={i}>
            <rect x={i} y={6 - v} width={1} height={v} />
            {v > 1 && <rect className="hl" x={i} y={6 - v} width={1} height={1} />}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function MainFooter({ year, rulesEnabled }: { year: number; rulesEnabled: boolean }) {
  const config = useSiteConfig();
  const [copied, setCopied] = useState(false);
  const plain = config.nav.filter((n) => !n.children);
  const columns = [{ title: "Navigate", links: plain }, ...config.nav.filter((n) => n.children?.length).map((n) => ({ title: n.label, links: n.children! }))];
  return (
    <div id="site-footer">
      <footer className="site-footer">
        <Skyline />
        <div className="footer-main">
          <div className="footer-width footer-in">
            <div className="footer-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO} alt={config.serverName} width={70} height={48} />
              <p className="footer-sub">Java + Bedrock</p>
              <div className="footer-actions">
                {config.serverIp && (
                  <button
                    className="ip-chip"
                    type="button"
                    title="Copy server address"
                    onClick={() => {
                      void navigator.clipboard?.writeText(config.serverIp).then(() => setCopied(true));
                    }}
                  >
                    {copied ? "Copied" : config.serverIp}
                  </button>
                )}
                {config.discordInvite && (
                  <a className="vb-btn vb-btn-ghost" href={config.discordInvite} target="_blank" rel="noopener noreferrer">
                    <DiscordMark />
                    Discord
                  </a>
                )}
              </div>
            </div>
            {columns.map((c) => (
              <nav key={c.title} className="footer-col" aria-label={c.title}>
                <h2>{c.title}</h2>
                <ul>
                  {c.links.map((n) => (
                    <li key={n.label}>
                      <a href={safeHref(n.href)} {...(n.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {n.label}
                        {n.external && <External />}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="footer-legal">
          <div className="footer-width">
            <span>
              © {year} {config.serverName}.
            </span>
            <span className="legal-links">
              {rulesEnabled && <Link href="/rules">Rulebook</Link>}
              <Link href="/privacy">Ban site privacy</Link>
              <Link href="/terms">Ban site terms</Link>
              <span>VoidBans {APP_VERSION}</span>
              <span>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stars: { x: number; y: number; s: number; v: number; p: number; c: string }[] = [];
    let W = 0;
    let H = 0;
    let last = 0;
    let raf = 0;
    const draw = (ts: number) => {
      ctx.clearRect(0, 0, W, H);
      for (const st of stars) {
        ctx.globalAlpha = 0.18 + 0.42 * (0.5 + 0.5 * Math.sin(ts / 1100 + st.p));
        ctx.fillStyle = st.c;
        ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
      }
      ctx.globalAlpha = 1;
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: Math.min(220, Math.round((W * H) / 9500)) }, () => {
        const roll = Math.random();
        return { x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.8, v: Math.random() * 0.12 + 0.02, p: Math.random() * 6.28, c: roll < 0.16 ? "#c4b5fd" : roll < 0.24 ? "#f0abfc" : "#ffffff" };
      });
      draw(performance.now());
    };
    const frame = (ts: number) => {
      if (!document.hidden && ts - last > 40) {
        for (const st of stars) {
          st.y -= st.v;
          if (st.y < -2) {
            st.y = H + 2;
            st.x = Math.random() * W;
          }
        }
        draw(ts);
        last = ts;
      }
      raf = requestAnimationFrame(frame);
    };
    resize();
    window.addEventListener("resize", resize);
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={ref} id="void-bg" aria-hidden="true" />;
}
