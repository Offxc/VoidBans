import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PLATFORM_LABELS, answersOf, attentionReasons, getBotProblem, hasJoined, joinedUuids, uuidsOf } from "@/lib/applications";
import { PageHeader } from "@/components/PageHeader";
import { PlayerHead } from "@/components/PlayerHead";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LocalTime } from "@/components/LocalTime";
import { ApplicationDecision, ApplicationRetry, ApplicationUsername } from "@/components/ApplicationActions";

const STATUS_PILL: Record<string, string> = {
  PENDING: "vb-pill-warn",
  APPROVED: "vb-pill-success",
  DENIED: "vb-pill-danger",
  CANCELLED: "vb-pill-neutral",
};

export default async function ApplicationPage({ params }: { params: { id: string } }) {
  const principal = await getStaffPrincipal();
  if (!principal || !(hasPermission(principal, "applications.view") || hasPermission(principal, "applications.review"))) {
    await recordDenied(principal);
    redirect("/staff");
  }
  if (!/^\d{1,18}$/.test(params.id)) notFound();
  const application = await prisma.application.findUnique({
    where: { id: BigInt(params.id) },
    include: { accounts: { orderBy: { edition: "desc" } } },
  });
  if (!application) notFound();

  const uuids = uuidsOf(application.accounts);
  const pending = application.status === "PENDING";
  const [joined, bans, botProblem, listedEntries] = await Promise.all([
    joinedUuids([application]),
    prisma.punishment.findMany({
      where: { playerUuid: { in: uuids }, type: "BAN", active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      select: { playerUuid: true },
    }),
    getBotProblem(),
    pending ? prisma.whitelistEntry.findMany({ where: { playerUuid: { in: uuids }, whitelisted: true }, select: { playerUuid: true } }) : [],
  ]);
  const banned = new Set(bans.map((b) => b.playerUuid));
  // Anyone can type anyone's name, so say when an account is already in use here before it is approved.
  const listed = new Set(listedEntries.map((e) => e.playerUuid));

  const id = application.id.toString();
  const canReview = hasPermission(principal, "applications.review");
  const canViewPlayers = hasPermission(principal, "players.view_roster");
  const open = application.status === "PENDING" || application.status === "APPROVED";
  const reasons = attentionReasons(application, joined);
  const working = application.revision !== application.handledRevision;

  return (
    <div>
      <PageHeader
        title={application.discordName}
        meta={<Link href="/staff/applications">All applications</Link>}
        actions={<span className={`vb-pill ${STATUS_PILL[application.status] ?? "vb-pill-neutral"}`}>{application.status.toLowerCase()}</span>}
      />
      <AutoRefresh seconds={5} />

      {botProblem && (
        <p className="vb-notice" role="status" style={{ marginBottom: 16 }}>
          {botProblem}
        </p>
      )}

      {(reasons.length > 0 || application.dmFailed) && (
        <div className="vb-panel" style={{ padding: 16, marginBottom: 12 }}>
          {reasons.map((r) => (
            <p key={r} className="vb-whitelist-error" style={{ margin: "0 0 4px" }}>
              {r}
            </p>
          ))}
          {application.dmFailed && (
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-dim)" }}>Their DMs are closed, so the bot couldn&apos;t message them.</p>
          )}
          {application.problem && canReview && (
            <div style={{ marginTop: 10 }}>
              <ApplicationRetry id={id} />
            </div>
          )}
        </div>
      )}

      <div className="vb-detail">
        <div>
          {application.accounts.map((account) => (
            <div key={account.id.toString()} className="vb-card" style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 8 }}>
              {account.uuid && <PlayerHead uuid={account.uuid} size={40} />}
              <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {account.uuid && canViewPlayers && account.confirmed ? (
                    <Link href={`/staff/players/${account.uuid}`}>
                      <strong>{account.username}</strong>
                    </Link>
                  ) : (
                    <strong>{account.username}</strong>
                  )}
                  <span className="vb-pill vb-pill-neutral">{account.edition === "JAVA" ? "Java" : "Bedrock"}</span>
                  {!account.uuid && (
                    <span className="vb-pill vb-pill-warn">{account.edition === "BEDROCK" ? "Picked up when they join" : "Not checked yet"}</span>
                  )}
                  {uuidsOf([account]).some((u) => banned.has(u)) && <span className="vb-pill vb-pill-danger">Has an active ban</span>}
                  {pending && uuidsOf([account]).some((u) => listed.has(u)) ? (
                    <span className="vb-pill vb-pill-warn">Already on the whitelist: check it&apos;s theirs</span>
                  ) : (
                    pending && hasJoined(account, joined) && <span className="vb-pill vb-pill-warn">Has played here: check it&apos;s theirs</span>
                  )}
                  {account.uuid && application.status === "APPROVED" && (
                    <span className={`vb-pill ${hasJoined(account, joined) ? "vb-pill-success" : "vb-pill-neutral"}`}>
                      {hasJoined(account, joined) ? "Has joined" : "Not joined yet"}
                    </span>
                  )}
                </div>
                {account.uuid && <div style={{ fontSize: 11.5, color: "var(--text-faint)", fontFamily: "ui-monospace, monospace" }}>{account.uuid}</div>}
                {account.linkedName && (
                  <div style={{ fontSize: 12.5, color: "var(--text-dim)" }}>
                    Linked to the Java account {account.linkedName}, which they join as. Both are whitelisted.
                  </div>
                )}
                {account.refusedAt && (
                  <div className="vb-whitelist-error">
                    {account.refusedName} was turned away at the server, <LocalTime iso={account.refusedAt.toISOString()} smart />
                  </div>
                )}
                {open && canReview && (
                  <ApplicationUsername id={id} edition={account.edition} username={account.username} requested={account.requestedUsername} />
                )}
              </div>
            </div>
          ))}
          <div className="vb-panel" style={{ padding: "18px 20px 4px", marginTop: 12 }}>
            {answersOf(application).map((a, i) => (
              <div key={i} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12.5, color: "var(--text-faint)" }}>{a.question}</div>
                <div style={{ fontSize: 14.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{a.answer || "(left blank)"}</div>
              </div>
            ))}
          </div>
        </div>
        <aside className="vb-detail-side">
          <div className="vb-panel" style={{ padding: 18 }}>
            <dl className="vb-kv">
              <dt>Discord ID</dt>
              <dd>{application.discordId}</dd>
              <dt>Discord account made</dt>
              <dd>
                <LocalTime iso={application.accountCreatedAt.toISOString()} />
              </dd>
              <dt>Region</dt>
              <dd>{application.region}</dd>
              <dt>Platform</dt>
              <dd>{PLATFORM_LABELS[application.platform] ?? application.platform}</dd>
              <dt>Sent</dt>
              <dd>
                <LocalTime iso={application.submittedAt.toISOString()} />
              </dd>
              {application.decidedByName && application.decidedAt && (
                <>
                  <dt>Decided</dt>
                  <dd>
                    {application.decidedByName}, <LocalTime iso={application.decidedAt.toISOString()} />
                    {application.status === "APPROVED" && (application.completedAt ? "" : working ? " (being carried out)" : " (not finished)")}
                  </dd>
                </>
              )}
              {application.reason && (
                <>
                  <dt>{application.status === "APPROVED" ? "Message to them" : "Reason"}</dt>
                  <dd>{application.reason}</dd>
                </>
              )}
            </dl>
          </div>
          {application.status === "PENDING" && canReview && <ApplicationDecision id={id} />}
        </aside>
      </div>
    </div>
  );
}
