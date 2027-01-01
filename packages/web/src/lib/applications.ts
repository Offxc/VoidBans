import type { Application, ApplicationAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit";
import { isBedrockName, bedrockPrefix, resolveBedrockGamertag, resolveBedrockLink } from "@/lib/bedrock";
import { resolveMojangUsername } from "@/lib/mojang";
import type { StaffPrincipal } from "@/lib/permissions";

/** The plugin reports every 30 seconds. */
const QUIET_AFTER_MS = 90_000;
const NEVER_JOINED_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
const REFUSED_SHOWN_MS = 7 * 24 * 60 * 60 * 1000;

export type Edition = "JAVA" | "BEDROCK";
export type ApplicationWithAccounts = Application & { accounts: ApplicationAccount[] };
export interface Answer {
  question: string;
  answer: string;
}

export const PLATFORM_LABELS: Record<string, string> = { JAVA: "Java", BEDROCK: "Bedrock", BOTH: "Java and Bedrock" };

export function answersOf(application: Application): Answer[] {
  const raw = application.answers;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const { question, answer } = item as Record<string, unknown>;
    return typeof question === "string" && typeof answer === "string" ? [{ question, answer }] : [];
  });
}

/** Why the bot may not be doing anything, or null when all is well. */
export async function getBotProblem(): Promise<string | null> {
  const bot = await prisma.applicationBot.findFirst({ orderBy: { lastSeenAt: "desc" } });
  if (!bot) return "VoidApply has never reported in. Applications can't arrive until the plugin is running.";
  if (Date.now() - bot.lastSeenAt.getTime() > QUIET_AFTER_MS) {
    return "The bot isn't reporting in. Decisions are saved and will be carried out when the server is back.";
  }
  return bot.problem;
}

/** Every UUID an account can join as: its own, and a linked Java account's. */
export const uuidsOf = (accounts: ApplicationAccount[]): string[] =>
  accounts.flatMap((a) => [a.uuid, a.linkedUuid].filter((u): u is string => u !== null));

/** A linked Bedrock player shows up in the server's records as their Java account. */
export const hasJoined = (account: ApplicationAccount, joined: Set<string>): boolean =>
  uuidsOf([account]).some((u) => joined.has(u));

/** Which of these accounts have ever been on the server. */
export async function joinedUuids(applications: ApplicationWithAccounts[]): Promise<Set<string>> {
  const uuids = applications.flatMap((a) => uuidsOf(a.accounts));
  if (uuids.length === 0) return new Set();
  const players = await prisma.player.findMany({ where: { uuid: { in: uuids }, hasJoined: true }, select: { uuid: true } });
  return new Set(players.map((p) => p.uuid));
}

/** What a member of staff ought to look at, in plain words. Empty when nothing is wrong. */
export function attentionReasons(application: ApplicationWithAccounts, joined: Set<string>): string[] {
  const reasons: string[] = [];
  if (application.problem) reasons.push(application.problem);
  const live = application.status === "PENDING" || application.status === "APPROVED";
  if (!live) return reasons;
  for (const account of application.accounts) {
    // An approved Bedrock account still unknown is already explained by the problem above.
    if (!account.uuid && (account.edition === "JAVA" || application.status === "PENDING")) {
      reasons.push(account.edition === "BEDROCK" ? `GeyserMC doesn't know ${account.username} yet` : `${account.username} hasn't been checked yet`);
    }
    if (account.requestedUsername) reasons.push(`Asked to change ${account.username} to ${account.requestedUsername}`);
    if (account.refusedAt && Date.now() - account.refusedAt.getTime() < REFUSED_SHOWN_MS) {
      reasons.push(`${account.refusedName ?? "Someone"} was turned away at the server`);
    }
  }
  const done = application.completedAt;
  if (application.status === "APPROVED" && done && Date.now() - done.getTime() > NEVER_JOINED_AFTER_MS) {
    for (const account of application.accounts) {
      if (account.uuid && !hasJoined(account, joined)) reasons.push(`${account.username} has never joined`);
    }
  }
  return reasons;
}

export type Result = { ok: true } | { ok: false; status: number; error: string };
const fail = (status: number, error: string): Result => ({ ok: false, status, error });
const OK: Result = { ok: true };

/** Another live application, by someone else, that already has one of these accounts. */
async function claimedBy(discordId: string, uuids: string[]): Promise<string | null> {
  if (uuids.length === 0) return null;
  const other = await prisma.applicationAccount.findFirst({
    where: {
      OR: [{ uuid: { in: uuids } }, { linkedUuid: { in: uuids } }],
      application: { discordId: { not: discordId }, status: { in: ["PENDING", "APPROVED"] } },
    },
    include: { application: { select: { discordName: true } } },
  });
  return other ? `${other.username} is already on ${other.application.discordName}'s application.` : null;
}

/** `reason` is why it was denied, or the optional message to someone approved. */
export async function decide(principal: StaffPrincipal, id: bigint, approve: boolean, reason: string): Promise<Result> {
  const application = await prisma.application.findUnique({ where: { id }, include: { accounts: true } });
  if (!application) return fail(404, "No such application.");

  if (approve) {
    // An unknown Bedrock gamertag is picked up when they try to join, so it needn't hold up approval.
    const unchecked = application.accounts.find((a) => !a.uuid && a.edition === "JAVA");
    if (unchecked) return fail(409, `${unchecked.username} hasn't been checked yet, so it can't be whitelisted.`);
    const taken = await claimedBy(application.discordId, uuidsOf(application.accounts));
    if (taken) return fail(409, taken);
  }

  // Conditional on PENDING, so of two people deciding at once only one wins.
  const { count } = await prisma.application.updateMany({
    where: { id, status: "PENDING", ...(approve ? { accounts: { none: { uuid: null, edition: "JAVA" } } } : {}) },
    data: {
      status: approve ? "APPROVED" : "DENIED",
      decidedById: principal.discordId,
      decidedByName: principal.username,
      decidedAt: new Date(),
      reason: reason || null,
      problem: null,
      revision: { increment: 1 },
    },
  });
  if (count === 0) {
    const now = await prisma.application.findUnique({ where: { id }, select: { status: true, decidedByName: true } });
    return fail(409, now?.decidedByName ? `${now.decidedByName} already decided this.` : "This application is no longer pending.");
  }

  await recordAudit(principal, {
    action: approve ? "application.approve" : "application.deny",
    targetType: "application",
    targetId: id.toString(),
    details: { applicant: application.discordName, ...(reason ? (approve ? { message: reason } : { reason }) : {}) },
  });
  return OK;
}

/** Has the plugin try the unfinished steps again. */
export async function retry(principal: StaffPrincipal, id: bigint): Promise<Result> {
  const application = await prisma.application.findUnique({ where: { id } });
  if (!application) return fail(404, "No such application.");
  await prisma.$transaction([
    // With no write time the plugin writes it again.
    prisma.applicationAccount.updateMany({ where: { applicationId: id, confirmed: false }, data: { writtenAt: null } }),
    prisma.application.update({ where: { id }, data: { problem: null, alertedProblem: null, revision: { increment: 1 } } }),
  ]);
  await recordAudit(principal, { action: "application.retry", targetType: "application", targetId: id.toString() });
  return OK;
}

interface Found {
  /** Null for a Bedrock gamertag nothing could look up: the server picks it up when they join. */
  uuid: string | null;
  username: string;
  linked: { uuid: string; username: string } | null;
}

/** Looks a username up the same way the profile and whitelist pages do. */
async function resolve(edition: Edition, input: string): Promise<Found | null> {
  if (edition === "BEDROCK") {
    try {
      const found = await resolveBedrockGamertag(input);
      return found && { ...found, linked: await resolveBedrockLink(found.uuid) };
    } catch (err) {
      // GeyserMC answers an error for any gamertag it hasn't seen, so the name is kept as typed.
      console.error("Gamertag lookup failed:", err);
      const prefix = bedrockPrefix();
      const tag = (input.startsWith(prefix) ? input.slice(prefix.length) : input).replace(/_/g, " ").trim();
      return { uuid: null, username: `${prefix}${tag.replace(/ /g, "_")}`.slice(0, 16), linked: null };
    }
  }
  if (isBedrockName(input)) return null;
  const found = await resolveMojangUsername(input);
  return found && { ...found, linked: null };
}

async function setAccount(application: Application, edition: Edition, found: Found): Promise<Result> {
  const taken = await claimedBy(application.discordId, [found.uuid, found.linked?.uuid].filter((u): u is string => !!u));
  if (taken) return fail(409, taken);
  await prisma.$transaction([
    prisma.applicationAccount.update({
      where: { applicationId_edition: { applicationId: application.id, edition } },
      // The applied UUIDs stay: they tell the plugin which entries to take off the whitelist.
      data: {
        uuid: found.uuid,
        username: found.username,
        linkedUuid: found.linked?.uuid ?? null,
        linkedName: found.linked?.username ?? null,
        confirmed: false,
        writtenAt: null,
        requestedUsername: null,
        requestedUuid: null,
        requestedLinkedUuid: null,
        requestedLinkedName: null,
        refusedName: null,
        refusedAt: null,
        refusedAlertedAt: null,
      },
    }),
    prisma.application.update({
      where: { id: application.id },
      data: { problem: null, alertedProblem: null, completedAt: null, notifiedAt: null, revision: { increment: 1 } },
    }),
  ]);
  return OK;
}

export async function changeUsername(principal: StaffPrincipal, id: bigint, edition: Edition, input: string): Promise<Result> {
  const application = await prisma.application.findUnique({ where: { id }, include: { accounts: true } });
  const account = application?.accounts.find((a) => a.edition === edition);
  if (!application || !account) return fail(404, "No such account.");
  if (application.status !== "PENDING" && application.status !== "APPROVED") return fail(409, "This application is closed.");

  let found: Found | null;
  try {
    found = await resolve(edition, input.trim());
  } catch (err) {
    console.error("Username lookup failed:", err);
    return fail(502, "The account lookup is unavailable. Try again shortly.");
  }
  if (!found) {
    const hint = edition === "BEDROCK" ? "No Xbox account with that gamertag." : `No Java account with that name. Bedrock names start with "${bedrockPrefix()}".`;
    return fail(400, hint);
  }

  const result = await setAccount(application, edition, found);
  if (result.ok) {
    await recordAudit(principal, {
      action: "application.username",
      targetType: "application",
      targetId: id.toString(),
      details: { from: account.username, to: found.username },
    });
  }
  return result;
}

/** Accepts or turns down the correction an applicant asked for. */
export async function answerRequest(principal: StaffPrincipal, id: bigint, edition: Edition, accept: boolean): Promise<Result> {
  const application = await prisma.application.findUnique({ where: { id }, include: { accounts: true } });
  const account = application?.accounts.find((a) => a.edition === edition);
  if (!application || !account?.requestedUsername) return fail(404, "There's no request to answer.");
  if (application.status !== "PENDING" && application.status !== "APPROVED") return fail(409, "This application is closed.");

  if (accept) {
    const { requestedLinkedUuid, requestedLinkedName } = account;
    const result = await setAccount(application, edition, {
      uuid: account.requestedUuid,
      username: account.requestedUsername,
      linked: requestedLinkedUuid && requestedLinkedName ? { uuid: requestedLinkedUuid, username: requestedLinkedName } : null,
    });
    if (!result.ok) return result;
  } else {
    await prisma.$transaction([
      prisma.applicationAccount.update({ where: { id: account.id }, data: { requestedUsername: null, requestedUuid: null, requestedLinkedUuid: null, requestedLinkedName: null } }),
      prisma.application.update({ where: { id }, data: { revision: { increment: 1 } } }),
    ]);
  }
  await recordAudit(principal, {
    action: accept ? "application.username" : "application.username_rejected",
    targetType: "application",
    targetId: id.toString(),
    details: { from: account.username, to: account.requestedUsername },
  });
  return OK;
}
