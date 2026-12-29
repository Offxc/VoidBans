import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit";
import { bedrockPrefix } from "@/lib/bedrock";
import type { StaffPrincipal } from "@/lib/permissions";

/** The first plugin version that applies whitelist changes. */
const SYNC_SINCE = [0, 8, 0];
/** The plugin reports every 30 seconds. */
const QUIET_AFTER_MS = 90_000;

/** A Java name, or a Floodgate one (prefix plus letters, numbers, underscores). */
export function isPlayerName(name: string): boolean {
  const prefix = bedrockPrefix();
  const bare = name.startsWith(prefix) ? name.slice(prefix.length) : name;
  return /^[A-Za-z0-9_]{1,16}$/.test(bare);
}

/**
 * Records what staff want. The plugin applies it to the server's own whitelist
 * within a couple of seconds, or when the server is next up.
 */
export async function setWhitelisted(principal: StaffPrincipal, uuid: string, username: string, whitelisted: boolean): Promise<void> {
  // Someone who has never joined still needs a profile to be found and noted on.
  await prisma.player.upsert({
    where: { uuid },
    create: {
      uuid,
      username: username.slice(0, 16),
      lastSeenUsername: username.slice(0, 16),
      firstJoined: new Date(),
      hasJoined: false,
    },
    update: {},
  });

  const change = { username, whitelisted, changedBy: principal.username, changedAt: new Date(), appliedAt: null, error: null };
  await prisma.whitelistEntry.upsert({
    where: { playerUuid: uuid },
    create: { playerUuid: uuid, ...change },
    update: { ...change, revision: { increment: 1 } },
  });

  await recordAudit(principal, {
    action: whitelisted ? "whitelist.add" : "whitelist.remove",
    targetType: "player",
    targetId: uuid,
    details: { username },
  });
}

export interface WhitelistServer {
  /** Why changes may not be taking effect, or null when all is well. */
  problem: string | null;
}

function atLeast(version: string, minimum: number[]): boolean {
  const parts = version.split(".").map((p) => parseInt(p, 10) || 0);
  for (let i = 0; i < minimum.length; i++) {
    if ((parts[i] ?? 0) !== minimum[i]) return (parts[i] ?? 0) > minimum[i]!;
  }
  return true;
}

export async function getWhitelistServer(): Promise<WhitelistServer> {
  const servers = await prisma.pluginInstance.findMany({ orderBy: { lastSeenAt: "desc" } });
  const live = servers.filter((s) => Date.now() - s.lastSeenAt.getTime() < QUIET_AFTER_MS);
  if (live.length === 0) {
    return { problem: "The server isn't reporting in. Changes are saved and will apply when it is back." };
  }
  if (!live.some((s) => atLeast(s.pluginVersion, SYNC_SINCE))) {
    return { problem: "The server is running an older VoidBans plugin. Changes wait until the plugin is updated." };
  }
  const synced = live.find((s) => s.whitelistEnabled !== null);
  if (synced && synced.whitelistEnabled === false) {
    return { problem: "The server's whitelist is switched off, so anyone can join. Run “whitelist on” in the server console." };
  }
  return { problem: null };
}
