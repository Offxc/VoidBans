import { redirect } from "next/navigation";
import Link from "next/link";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getWhitelistServer } from "@/lib/whitelist";
import { PageHeader } from "@/components/PageHeader";
import { PlayerHead } from "@/components/PlayerHead";
import { PreBanLookup } from "@/components/PreBanLookup";
import { WhitelistButton } from "@/components/WhitelistButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LocalTime } from "@/components/LocalTime";

export default async function WhitelistPage() {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, "players.whitelist")) {
    await recordDenied(principal);
    redirect("/staff");
  }
  const canViewPlayers = hasPermission(principal, "players.view_roster");

  // On the list, on their way on or off it, or a change that didn't work.
  const [entries, server] = await Promise.all([
    prisma.whitelistEntry.findMany({
      where: { OR: [{ whitelisted: true }, { appliedAt: null }, { error: { not: null } }] },
      orderBy: { username: "asc" },
    }),
    getWhitelistServer(),
  ]);
  const waiting = entries.some((e) => e.appliedAt === null);
  const count = entries.filter((e) => e.whitelisted && e.appliedAt !== null).length;

  return (
    <div>
      <PageHeader title="Whitelist" />
      {waiting && <AutoRefresh />}

      {server.problem && (
        <p className="vb-notice" role="status" style={{ marginBottom: 16 }}>
          {server.problem}
        </p>
      )}

      <PreBanLookup canCreate={canViewPlayers && hasPermission(principal, "players.pre_ban")} canView={canViewPlayers} canWhitelist startOpen />

      <div className="vb-section-label">
        {count} {count === 1 ? "player" : "players"}
      </div>
      {entries.length === 0 ? (
        <div className="vb-panel" style={{ padding: 18 }}>
          <p style={{ color: "var(--text-dim)", fontSize: 14, margin: 0 }}>Nobody is on the whitelist yet.</p>
        </div>
      ) : (
        <ul className="vb-whitelist vb-whitelist-grid">
          {entries.map((e) => {
            const pending = e.appliedAt === null;
            return (
              <li key={e.playerUuid} className="vb-card">
                <PlayerHead uuid={e.playerUuid} size={28} />
                <div className="vb-whitelist-who">
                  {canViewPlayers ? (
                    <Link href={`/staff/players/${e.playerUuid}`}>{e.username || e.playerUuid}</Link>
                  ) : (
                    <strong>{e.username || e.playerUuid}</strong>
                  )}
                  <span>
                    {e.changedBy ? `${e.changedBy}, ` : "On the server, "}
                    <LocalTime iso={e.changedAt.toISOString()} smart />
                  </span>
                  {e.error && <span className="vb-whitelist-error">{e.error}</span>}
                </div>
                {pending && <span className="vb-pill vb-pill-warn">{e.whitelisted ? "Adding…" : "Removing…"}</span>}
                {!(pending && !e.whitelisted) && (
                  <WhitelistButton
                    uuid={e.playerUuid}
                    username={e.username}
                    whitelisted={e.whitelisted}
                    className="vb-btn vb-btn-quiet"
                    label={e.whitelisted ? "Remove" : "Try again"}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
