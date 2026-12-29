import Link from "next/link";
import { redirect } from "next/navigation";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PLATFORM_LABELS, attentionReasons, getBotProblem, joinedUuids } from "@/lib/applications";
import { PageHeader } from "@/components/PageHeader";
import { PlayerHead } from "@/components/PlayerHead";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LocalTime } from "@/components/LocalTime";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "attention", label: "Needs attention" },
  { key: "approved", label: "Approved" },
  { key: "denied", label: "Denied" },
  { key: "cancelled", label: "Cancelled" },
] as const;

export default async function ApplicationsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const principal = await getStaffPrincipal();
  const canView = principal && (hasPermission(principal, "applications.view") || hasPermission(principal, "applications.review"));
  if (!principal || !canView) {
    if (principal && hasPermission(principal, "applications.questions")) redirect("/staff/applications/questions");
    await recordDenied(principal);
    redirect("/staff");
  }

  const tab = TABS.find((t) => t.key === searchParams.tab)?.key ?? "pending";
  const [live, botProblem] = await Promise.all([
    // Everything that could need attention, which also gives the tab its count.
    prisma.application.findMany({
      where: { OR: [{ status: { in: ["PENDING", "APPROVED"] } }, { problem: { not: null } }] },
      include: { accounts: true },
      orderBy: { submittedAt: "desc" },
    }),
    getBotProblem(),
  ]);
  const joined = await joinedUuids(live);
  const flagged = live.filter((a) => attentionReasons(a, joined).length > 0);
  const pending = live.filter((a) => a.status === "PENDING");

  const shown =
    tab === "pending"
      ? pending
      : tab === "attention"
        ? flagged
        : await prisma.application.findMany({
            where: { status: tab.toUpperCase() },
            include: { accounts: true },
            orderBy: { submittedAt: "desc" },
            take: 200,
          });

  return (
    <div>
      <PageHeader
        title="Applications"
        actions={
          <>
            {principal.isOwner && (
              <Link className="vb-btn vb-btn-ghost" href="/staff/settings/apply">
                Apply message
              </Link>
            )}
            {hasPermission(principal, "applications.questions") && (
              <Link className="vb-btn vb-btn-ghost" href="/staff/applications/questions">
                Questions
              </Link>
            )}
          </>
        }
      />
      <AutoRefresh seconds={5} />

      {botProblem && (
        <p className="vb-notice" role="status" style={{ marginBottom: 16 }}>
          {botProblem}
        </p>
      )}

      <nav className="vb-tabs" style={{ flexWrap: "wrap" }}>
        {TABS.map((t) => {
          const count = t.key === "pending" ? pending.length : t.key === "attention" ? flagged.length : 0;
          return (
            <Link key={t.key} className="vb-tab" href={`/staff/applications?tab=${t.key}`} aria-current={t.key === tab ? "page" : undefined}>
              {t.label}
              {count > 0 && ` (${count})`}
            </Link>
          );
        })}
      </nav>

      {shown.length === 0 ? (
        <div className="vb-panel" style={{ padding: 18 }}>
          <p style={{ color: "var(--text-dim)", fontSize: 14, margin: 0 }}>Nothing here.</p>
        </div>
      ) : (
        <ul className="vb-whitelist">
          {shown.map((a) => {
            const reasons = attentionReasons(a, joined);
            const uuid = a.accounts.find((c) => c.uuid)?.uuid;
            return (
              <li key={a.id.toString()} className="vb-card">
                {uuid && <PlayerHead uuid={uuid} size={28} />}
                <div className="vb-whitelist-who">
                  <Link href={`/staff/applications/${a.id}`}>
                    {a.discordName}: {a.accounts.map((c) => c.username).join(", ")}
                  </Link>
                  <span>
                    {PLATFORM_LABELS[a.platform] ?? a.platform}, {a.region}, <LocalTime iso={a.submittedAt.toISOString()} smart />
                    {a.decidedByName && ` · ${a.status.toLowerCase()} by ${a.decidedByName}`}
                  </span>
                  {reasons.map((r) => (
                    <span key={r} className="vb-whitelist-error">
                      {r}
                    </span>
                  ))}
                </div>
                <Link className="vb-btn vb-btn-ghost" href={`/staff/applications/${a.id}`}>
                  {a.status === "PENDING" ? "Review" : "View"}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
