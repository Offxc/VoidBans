import { hasPermission, type StaffPrincipal } from "@/lib/permissions";
import { getPunishmentModes } from "@/lib/punishment-modes";
import { prisma } from "@/lib/prisma";

export interface StaffLink {
  href: string;
  label: string;
  /** Which drawing StaffNav (and the suggestion board's copy of it) puts beside it. */
  icon: string;
  /** How many things here are waiting on staff. */
  badge?: number;
  /** Served by the other app on this address, so next/link must not be used. */
  outside?: boolean;
  /** Pages listed beneath this one. Only the other app's have them. */
  under?: { href: string; label: string }[];
}

export interface StaffGroup {
  label: string;
  items: StaffLink[];
}

/** The staff panel's sidebar for this person. Paths are within this site. */
export async function staffMenu(principal: StaffPrincipal): Promise<StaffGroup[]> {
  const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(principal, key);
  const applications = can("applications.view") || can("applications.review") || can("applications.questions");
  const [modes, pendingApplications, pendingAppeals] = await Promise.all([
    getPunishmentModes(),
    applications ? prisma.application.count({ where: { status: "PENDING" } }) : 0,
    can("appeals.view") ? prisma.appeal.count({ where: { status: "PENDING" } }) : 0,
  ]);

  const item = (show: boolean, href: string, label: string, icon: string, badge = 0): StaffLink[] =>
    show ? [badge > 0 ? { href, label, icon, badge } : { href, label, icon }] : [];

  return [
    { label: "", items: item(true, "/staff/overview", "Overview", "overview") },
    {
      label: "Members",
      items: [
        ...item(applications, "/staff/applications", "Applications", "applications", pendingApplications),
        ...item(can("players.view_roster"), "/staff/players", "Players", "players"),
        ...item(can("players.whitelist"), "/staff/whitelist", "Whitelist", "whitelist"),
      ],
    },
    {
      label: "Moderation",
      items: [
        ...item(can("bans.view"), "/staff/bans", "Punishments", "punishments"),
        ...item(can("appeals.view"), "/staff/appeals", "Appeals", "appeals", pendingAppeals),
        ...item(can("rules.view") && modes.rulesEnabled, "/staff/rules", "Rules", "rules"),
        ...item(can("templates.view") && modes.templatesEnabled, "/staff/templates", "Templates", "templates"),
        ...item(can("audit.view"), "/staff/audit", "Audit log", "audit"),
      ],
    },
    // Owner-only, not permission-gated: the settings pages turn anyone else away.
    {
      label: "Settings",
      items: principal.isOwner
        ? [
            ...item(true, "/staff/settings/access", "Team access", "team"),
            ...item(true, "/staff/settings/apply", "Apply message", "apply"),
            ...item(true, "/staff/settings/punishments", "Punishment setup", "setup"),
            ...item(true, "/staff/settings/log", "Discord log", "log"),
            ...item(true, "/staff/settings/lookup", "Lookup page", "lookup"),
            ...item(true, "/staff/settings/server", "Server", "server"),
          ]
        : [],
    },
  ].filter((group) => group.items.length > 0);
}

/**
 * Whoever runs the suggestion board gets its admin pages in the same sidebar,
 * above the settings: all of them, so the menu is the same on every page. The
 * board draws this list on its own pages (its StaffNav): change both.
 */
export function withSuggestions(menu: StaffGroup[], sharedPath: string, pending = 0): StaffGroup[] {
  const admin = `${sharedPath}/admin`;
  const page = (href: string, label: string, icon: string): StaffLink => ({ href, label, icon, outside: true });
  const group: StaffGroup = {
    label: "Suggestions",
    items: [
      { ...page(admin, "Queue", "queue"), ...(pending > 0 ? { badge: pending } : {}) },
      page(`${admin}/suggestions`, "All suggestions", "all"),
      page(`${admin}/users`, "People", "players"),
      page(`${admin}/audit`, "Activity", "activity"),
      {
        ...page(`${admin}/settings`, "Board settings", "server"),
        under: [
          { href: `${admin}/settings`, label: "General" },
          { href: `${admin}/settings/statuses`, label: "Statuses" },
          { href: `${admin}/settings/types`, label: "Types" },
          { href: `${admin}/settings/tags`, label: "Tags" },
          { href: `${admin}/settings/guidelines`, label: "Guidelines" },
          { href: `${admin}/settings/notifications`, label: "Notifications" },
          { href: `${admin}/settings/discord`, label: "Discord board" },
        ],
      },
    ],
  };
  const at = menu.findIndex((g) => g.label === "Settings");
  return at === -1 ? [...menu, group] : [...menu.slice(0, at), group, ...menu.slice(at)];
}
