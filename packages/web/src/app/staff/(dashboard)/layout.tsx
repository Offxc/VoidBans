import { redirect } from "next/navigation";
import { getStaffPrincipal, signedIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteIconUrl } from "@/lib/site-icon";
import { isRulesPageEnabled } from "@/lib/rules";
import { staffMenu, withSuggestions } from "@/lib/staff-menu";
import { sharedPerson, sharedSignIn } from "@/lib/shared-signin";
import { getLockdown } from "@/lib/lockdown";
import { StaffNav } from "@/components/StaffNav";
import { PART_OF_SITE, SiteHeader } from "@/components/SiteShell";
import { StaffFooter } from "@/components/StaffFooter";
import { Starfield } from "@/components/MainShell";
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

  const [menu, lockdown] = await Promise.all([staffMenu(principal), getLockdown()]);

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

  // As part of the main site: its header, with the panel's sidebar under it. A one-line
  // footer rather than the site's full one, which would bury the tools.
  if (PART_OF_SITE) {
    const [person, rulesEnabled] = await Promise.all([sharedPerson(), isRulesPageEnabled()]);
    const sharedPath = sharedSignIn()?.path;
    return (
      <div className="vb-shell vb-part">
        <Starfield />
        <SiteHeader />
        <StaffNav groups={person?.isOwner && sharedPath ? withSuggestions(menu, sharedPath, person.pending) : menu} />
        <div className="vb-shell-main">
          {banners}
          <main className="vb-main">{children}</main>
          <StaffFooter rulesEnabled={rulesEnabled} />
        </div>
      </div>
    );
  }

  return (
    <div className="vb-shell">
      <StaffNav
        sharedPath={sharedSignIn()?.path ?? ""}
        groups={menu}
        brand={{ iconUrl: await getSiteIconUrl() }}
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
