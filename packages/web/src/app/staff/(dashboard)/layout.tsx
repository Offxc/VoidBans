import { redirect } from "next/navigation";
import { getStaffPrincipal, signedIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteIconUrl } from "@/lib/site-icon";
import { isRulesPageEnabled } from "@/lib/rules";
import { staffTabs } from "@/lib/staff-tabs";
import { sharedPerson, sharedSignIn } from "@/lib/shared-signin";
import { getLockdown } from "@/lib/lockdown";
import { StaffNav } from "@/components/StaffNav";
import { StaffTabs, type StaffTabLink } from "@/components/StaffTabs";
import { PART_OF_SITE, SiteHeader } from "@/components/SiteShell";
import { MainFooter, Starfield } from "@/components/MainShell";
import Link from "next/link";

export default async function StaffDashboardLayout({ children }: { children: React.ReactNode }) {
  const principal = await getStaffPrincipal();

  if (!principal) {
    // A valid session with no access (their role was removed) gets the refusal
    // message; someone who simply isn't signed in gets the plain sign-in page.
    redirect((await signedIn()) ? "/staff/login?error=no_access" : "/staff/login");
  }

  // Enforced for every staff member, including one who logged in before
  // this requirement existed, there is no minecraftUuid backfill, so the
  // gate is "does this row have one yet", checked on every dashboard load.
  // minecraftLinkSkippedAt lets someone who has never actually joined the
  // server (so linking is genuinely impossible right now) through once
  // they've tried and explicitly chosen to continue without it, they
  // still get nudged to finish linking from the dashboard header.
  const staffUser = await prisma.staffUser.findUnique({
    where: { discordId: principal.discordId },
    select: { minecraftUuid: true, minecraftLinkSkippedAt: true },
  });
  if (!staffUser?.minecraftUuid && !staffUser?.minecraftLinkSkippedAt) {
    redirect("/staff/link-account");
  }

  const [tabs, lockdown] = await Promise.all([staffTabs(principal), getLockdown()]);

  const banners = (
    <>
      {lockdown.enabled && (
        <div className="vb-banner">
          <span>
            The server is locked down{lockdown.by ? ` by ${lockdown.by}` : ""}. Only staff can be online.
          </span>
          <Link href="/staff/overview">Manage</Link>
        </div>
      )}
      {!staffUser?.minecraftUuid && (
        <div className="vb-banner">
          <span>Your Minecraft account isn&apos;t linked yet.</span>
          <Link href="/staff/link-account">Link it now</Link>
        </div>
      )}
    </>
  );

  // As part of the main site: its header and footer, with the panel's pages in a row under the header.
  if (PART_OF_SITE) {
    const [person, rulesEnabled] = await Promise.all([sharedPerson(), isRulesPageEnabled()]);
    const items: StaffTabLink[] = [...tabs];
    // Whoever runs the suggestion board gets its admin pages here too.
    const sharedPath = sharedSignIn()?.path;
    if (person?.isOwner && sharedPath) {
      const at = items.findIndex((t) => t.href === "/staff/audit" || t.href === "/staff/settings");
      items.splice(at === -1 ? items.length : at, 0, { href: `${sharedPath}/admin`, label: "Suggestions", outside: true });
    }
    return (
      <div className="vb-site vb-part">
        <Starfield />
        <SiteHeader />
        <main className="vb-staff">
          <StaffTabs items={items} />
          {banners}
          {children}
        </main>
        <MainFooter year={new Date().getFullYear()} rulesEnabled={rulesEnabled} />
      </div>
    );
  }

  return (
    <div className="vb-shell">
      <StaffNav
        sharedPath={sharedSignIn()?.path ?? ""}
        items={tabs}
        iconUrl={await getSiteIconUrl()}
        user={{
          username: principal.username,
          discordId: principal.discordId,
          avatarHash: principal.avatarHash,
          isOwner: principal.isOwner,
        }}
      />
      <div className="vb-shell-main">
        {banners}
        <main className="vb-main">{children}</main>
      </div>
    </div>
  );
}
