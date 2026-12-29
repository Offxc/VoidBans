import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getLockdown } from "@/lib/lockdown";
import { LocalTime } from "@/components/LocalTime";
import { LockdownControl } from "@/components/LockdownControl";
import { PageHeader } from "@/components/PageHeader";
import { TYPE_LABELS } from "@/lib/punishment-labels";
import { getBotProblem } from "@/lib/applications";
import { getWhitelistServer } from "@/lib/whitelist";
import { PANEL_ID } from "@/lib/apply-panel";
import { PunishmentStatus } from "@/components/PunishmentStatus";
import { withBase } from "@/lib/base";

// The plugin reports every 30s; two missed beats and it counts as offline.
const ONLINE_WITHIN_MS = 90_000;

export default async function OverviewPage() {
  const principal = await getStaffPrincipal();
  if (!principal) redirect("/staff/login");

  const canViewBans = hasPermission(principal, "bans.view");
  const canViewAppeals = hasPermission(principal, "appeals.view");
  const canViewPlayers = hasPermission(principal, "players.view_roster");
  const canLockdown = hasPermission(principal, "server.lockdown");
  const canViewApplications = hasPermission(principal, "applications.view") || hasPermission(principal, "applications.review");
  const canWhitelist = hasPermission(principal, "players.whitelist");

  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const inForce = { active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };

  const [onlineCount, pendingApplications, pendingAppeals, issuedToday, activeBans, recent, instances, lockdown] = await Promise.all([
    canViewPlayers ? prisma.player.count({ where: { isOnline: true } }) : null,
    canViewApplications ? prisma.application.count({ where: { status: "PENDING" } }) : null,
    canViewAppeals ? prisma.appeal.count({ where: { status: "PENDING" } }) : null,
    canViewBans ? prisma.punishment.count({ where: { issuedAt: { gte: dayAgo } } }) : null,
    canViewBans ? prisma.punishment.count({ where: { type: "BAN", ...inForce } }) : null,
    canViewBans
      ? prisma.punishment.findMany({
          orderBy: { issuedAt: "desc" },
          take: 8,
          include: { player: { select: { username: true } } },
        })
      : [],
    prisma.pluginInstance.findMany({ orderBy: { serverId: "asc" } }),
    getLockdown(),
  ]);

  const isConnected = (lastSeenAt: Date) => now.getTime() - lastSeenAt.getTime() <= ONLINE_WITHIN_MS;
  const serverConnected = instances.some((i) => isConnected(i.lastSeenAt));

  // Things someone should act on or know about, each leading to where it is dealt with.
  const [whitelistServer, botProblem, panel] = await Promise.all([
    canWhitelist ? getWhitelistServer() : null,
    canViewApplications ? getBotProblem() : null,
    principal.isOwner ? prisma.applicationPanel.findUnique({ where: { id: PANEL_ID } }) : undefined,
  ]);
  const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
  const attention = [
    pendingApplications
      ? { text: `${many(pendingApplications, "application is", "applications are")} waiting for an answer.`, href: "/staff/applications" }
      : null,
    pendingAppeals ? { text: `${many(pendingAppeals, "appeal is", "appeals are")} waiting for an answer.`, href: "/staff/appeals" } : null,
    instances.length > 0 && !serverConnected ? { text: "No server is reporting in.", href: principal.isOwner ? "/staff/settings/server" : null } : null,
    whitelistServer?.problem ? { text: whitelistServer.problem, href: "/staff/whitelist" } : null,
    botProblem ? { text: botProblem, href: "/staff/applications" } : null,
    panel?.error ? { text: `The Apply message couldn't be posted: ${panel.error}`, href: "/staff/settings/apply" } : null,
    panel === null ? { text: "The Apply message hasn't been posted from this site yet.", href: "/staff/settings/apply" } : null,
  ].filter((a): a is { text: string; href: string | null } => a !== null);

  const stats = [
    { label: "Players online", value: onlineCount, href: "/staff/players" },
    { label: "Applications waiting", value: pendingApplications, href: "/staff/applications" },
    { label: "Pending appeals", value: pendingAppeals, href: "/staff/appeals" },
    { label: "Punishments in 24h", value: issuedToday, href: "/staff/bans" },
    { label: "Active bans", value: activeBans, href: "/staff/bans?type=BAN&status=active" },
  ].filter((s): s is { label: string; value: number; href: string } => s.value !== null);

  return (
    <div>
      <PageHeader
        title="Overview"
        actions={canLockdown ? <LockdownControl enabled={lockdown.enabled} serverConnected={serverConnected} /> : undefined}
      />

      {stats.length > 0 && (
        <div className="vb-stats">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="vb-card vb-stat">
              <span className="vb-stat-value">{s.value.toLocaleString()}</span>
              <span className="vb-stat-label">{s.label}</span>
            </Link>
          ))}
        </div>
      )}

      {attention.length > 0 && (
        <div className="vb-section">
          <div className="vb-section-label">Needs attention</div>
          <ul className="vb-attention">
            {attention.map((a) => (
              <li key={a.text}>{a.href ? <Link href={a.href}>{a.text}</Link> : <span>{a.text}</span>}</li>
            ))}
          </ul>
        </div>
      )}

      {canViewBans && (
        <div className="vb-section">
          <div className="vb-section-label">Recent punishments</div>
          <div className="vb-panel" style={{ overflowX: "auto" }}>
            <table className="vb-table">
              <tbody>
                {recent.map((p) => (
                  <tr key={p.id.toString()}>
                    <td>
                      <a href={withBase(`/${p.publicBanId}`)} className="vb-pill" style={{ textDecoration: "none" }}>
                        {p.publicBanId}
                      </a>
                    </td>
                    <td>
                      <Link href={`/staff/players/${p.playerUuid}`} style={{ color: "inherit", fontWeight: 600, textDecoration: "none" }}>
                        {p.player.username}
                      </Link>
                    </td>
                    <td>{TYPE_LABELS[p.type] ?? p.type}</td>
                    <td style={{ maxWidth: 280, color: "var(--text-dim)" }}>{p.reason}</td>
                    <td style={{ color: "var(--text-dim)" }}>{p.staffUsername ?? "-"}</td>
                    <td>
                      <LocalTime iso={p.issuedAt.toISOString()} smart />
                    </td>
                    <td>
                      <PunishmentStatus
                        active={p.active}
                        expiresAt={p.expiresAt?.toISOString() ?? null}
                        type={p.type}
                        delivered={p.deliveredAt !== null}
                      />
                    </td>
                  </tr>
                ))}
                {recent.length === 0 && (
                  <tr>
                    <td style={{ color: "var(--text-dim)" }}>No punishments yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="vb-section">
        <div className="vb-section-label">Servers</div>
        <div className="vb-panel" style={{ padding: instances.length === 0 ? 18 : 0, overflowX: "auto" }}>
          {instances.length === 0 ? (
            <p style={{ margin: 0, color: "var(--text-dim)", fontSize: 14 }}>No server has connected yet.</p>
          ) : (
            <table className="vb-table vb-table-compact">
              <tbody>
                {instances.map((i) => (
                  <tr key={i.serverId}>
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }}>{i.serverId}</td>
                    <td>
                      {isConnected(i.lastSeenAt) ? (
                        <span className="vb-pill vb-pill-success">Connected</span>
                      ) : (
                        <span className="vb-pill vb-pill-danger">Not reporting</span>
                      )}
                    </td>
                    <td style={{ color: "var(--text-dim)", textAlign: "right" }}>Plugin {i.pluginVersion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
