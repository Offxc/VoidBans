import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/require-owner";
import { PageHeader } from "@/components/PageHeader";
import { RolePermissionEditor } from "@/components/RolePermissionEditor";
import { SettingSection } from "@/components/SettingSection";
import { WhitelistAccessEditor } from "@/components/WhitelistAccessEditor";

export default async function TeamAccessPage() {
  await requireOwner();

  const [roles, staffUsers] = await Promise.all([
    prisma.staffRole.findMany({ include: { permissions: true }, orderBy: { displayName: "asc" } }),
    prisma.staffUser.findMany({ where: { isOwner: false }, orderBy: { username: "asc" } }),
  ]);

  // Staff as things stand: holding a role that grants something.
  const staff = staffUsers.flatMap((user) => {
    const held = Array.isArray(user.discordRoles) ? (user.discordRoles as string[]) : [];
    const theirs = roles.filter((r) => held.includes(r.discordRoleId) && r.permissions.length > 0);
    return theirs.length > 0 ? [{ user, theirs }] : [];
  });
  /** Each person, and the role that already gives them this, if one does. */
  const people = (key: string, picked: "canWhitelist" | "canEditQuestions") =>
    staff.map(({ user, theirs }) => ({
      discordId: user.discordId,
      name: user.username,
      picked: user[picked],
      through: theirs.find((r) => r.permissions.some((p) => p.permissionKey === key))?.displayName ?? null,
    }));
  const rolesWith = (key: string) =>
    roles.map((r) => ({ id: r.id.toString(), name: r.displayName, allowed: r.permissions.some((p) => p.permissionKey === key) }));

  return (
    <div>
      <PageHeader title="Team access" meta="Who on the staff team can see and do what." />
      <div className="vb-settings">
        <SettingSection title="Roles & permissions" desc="Map Discord roles to what they can see and do. Re-checked on every login.">
          <RolePermissionEditor
            roles={roles.map((r) => ({
              id: r.id.toString(),
              discordRoleId: r.discordRoleId,
              displayName: r.displayName,
              permissions: r.permissions.map((p) => p.permissionKey),
            }))}
          />
        </SettingSection>

        <div className="vb-split">
          <SettingSection title="Whitelist access" desc="Who can open the Whitelist page and add or remove players. You always can.">
            <WhitelistAccessEditor roles={rolesWith("players.whitelist")} people={people("players.whitelist", "canWhitelist")} />
          </SettingSection>

          <SettingSection title="Application questions access" desc="Who can edit the questions under Applications. You always can.">
            <WhitelistAccessEditor
              endpoint="/api/staff/settings/question-access"
              roles={rolesWith("applications.questions")}
              people={people("applications.questions", "canEditQuestions")}
            />
          </SettingSection>
        </div>
      </div>
    </div>
  );
}
