import { hasPermission, type StaffPrincipal } from "@/lib/permissions";
import { getPunishmentModes } from "@/lib/punishment-modes";

export interface StaffTab {
  href: string;
  label: string;
}

/** The pages of the staff panel this person may open, in menu order. Paths are within this site. */
export async function staffTabs(principal: StaffPrincipal): Promise<StaffTab[]> {
  const modes = await getPunishmentModes();
  const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(principal, key);
  return [
    { href: "/staff/overview", label: "Overview", show: true },
    { href: "/staff/bans", label: "Punishments", show: can("bans.view") },
    { href: "/staff/appeals", label: "Appeals", show: can("appeals.view") },
    { href: "/staff/players", label: "Players", show: can("players.view_roster") },
    {
      href: "/staff/applications",
      label: "Applications",
      show: can("applications.view") || can("applications.review") || can("applications.questions"),
    },
    { href: "/staff/whitelist", label: "Whitelist", show: can("players.whitelist") },
    { href: "/staff/templates", label: "Templates", show: can("templates.view") && modes.templatesEnabled },
    { href: "/staff/rules", label: "Rules", show: can("rules.view") && modes.rulesEnabled },
    { href: "/staff/audit", label: "Audit log", show: can("audit.view") },
    // Owner-only, not permission-gated: /staff/settings itself turns anyone else away.
    { href: "/staff/settings", label: "Settings", show: principal.isOwner },
  ]
    .filter((tab) => tab.show)
    .map(({ href, label }) => ({ href, label }));
}
