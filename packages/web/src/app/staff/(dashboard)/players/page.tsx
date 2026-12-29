import { redirect } from "next/navigation";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { LivePlayerRoster } from "@/components/LivePlayerRoster";
import { PreBanLookup } from "@/components/PreBanLookup";
import { PageHeader } from "@/components/PageHeader";

export default async function PlayersPage() {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, "players.view_roster")) {
    await recordDenied(principal);
    redirect("/staff");
  }

  const [online, offline] = await Promise.all([
    prisma.player.findMany({
      where: { isOnline: true },
      orderBy: { username: "asc" },
      select: { uuid: true, username: true, lastLogout: true },
    }),
    prisma.player.findMany({
      where: { isOnline: false },
      orderBy: { lastLogout: "desc" },
      take: 100,
      select: { uuid: true, username: true, lastLogout: true },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Players" />

      {(hasPermission(principal, "players.pre_ban") || hasPermission(principal, "players.whitelist")) && (
        <PreBanLookup
          canCreate={hasPermission(principal, "players.pre_ban")}
          canWhitelist={hasPermission(principal, "players.whitelist")}
        />
      )}

      <LivePlayerRoster
        initialOnline={online.map((p) => ({ ...p, lastLogout: p.lastLogout?.toISOString() ?? null }))}
        initialOffline={offline.map((p) => ({ ...p, lastLogout: p.lastLogout?.toISOString() ?? null }))}
      />
    </div>
  );
}
