import Link from "next/link";
import { headers } from "next/headers";
import { APP_VERSION } from "@/lib/version";
import { getSiteIconUrl } from "@/lib/site-icon";
import { isRulesPageEnabled } from "@/lib/rules";
import { BASE_PATH } from "@/lib/base";
import { getStaffPrincipal } from "@/lib/auth";
import { discordAvatarUrl } from "@/lib/discord-avatar";
import { sharedPerson, sharedSignIn } from "@/lib/shared-signin";
import { Brand } from "@/components/Brand";
import { MainFooter, MainHeader, Starfield, type Viewer } from "@/components/MainShell";

/** Whether this site is served as part of a bigger one, and so wears its header and footer. */
export const PART_OF_SITE = BASE_PATH !== "";

/** The bigger site's header, with who is signed in. */
export async function SiteHeader() {
  const [principal, person] = await Promise.all([getStaffPrincipal(), sharedPerson()]);
  let viewer: Viewer | null = null;
  const shared = { ownsBoard: person?.isOwner ?? false, unread: person?.unread ?? 0 };
  if (principal) {
    viewer = {
      name: principal.username,
      avatarUrl: discordAvatarUrl(principal.discordId, principal.avatarHash, 64),
      isStaff: true,
      ...shared,
    };
  } else if (person) {
    viewer = { name: person.name, avatarUrl: person.avatarUrl, isStaff: false, ...shared };
  }
  return <MainHeader viewer={viewer} sharedPath={sharedSignIn()?.path ?? ""} nonce={headers().get("x-nonce") ?? undefined} />;
}

export async function SiteShell({ children }: { children: React.ReactNode }) {
  const rulesEnabled = await isRulesPageEnabled();

  if (PART_OF_SITE) {
    return (
      <div className="vb-site vb-part">
        <Starfield />
        <SiteHeader />
        <main className="vb-site-main">
          <nav className="vb-subnav" aria-label="Ban appeals">
            <Link href="/">Punishment lookup</Link>
            {rulesEnabled && <Link href="/rules">Rulebook</Link>}
          </nav>
          {children}
        </main>
        <MainFooter year={new Date().getFullYear()} rulesEnabled={rulesEnabled} />
      </div>
    );
  }

  const iconUrl = await getSiteIconUrl();
  return (
    <div className="vb-site">
      <header className="vb-site-nav">
        <Brand iconUrl={iconUrl} />
        <nav className="vb-site-links">
          {rulesEnabled && (
            <Link href="/rules" className="vb-btn vb-btn-quiet">
              Rules
            </Link>
          )}
          <Link href="/staff/login" className="vb-btn vb-btn-ghost">
            Staff login
          </Link>
        </nav>
      </header>

      <main className="vb-site-main">{children}</main>

      <footer className="vb-site-footer">
        <div className="vb-site-footer-inner">
          <span>© VoidSMP · v{APP_VERSION}</span>
          <div style={{ display: "flex", gap: 20 }}>
            {rulesEnabled && <Link href="/rules">Rules</Link>}
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
