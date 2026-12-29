import { NextRequest, NextResponse } from "next/server";
import { denyAccess } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { resolveMojangUsername, resolveMojangUuid, isUuidLike, normalizeUuid } from "@/lib/mojang";
import { isBedrockName, resolveBedrockGamertag } from "@/lib/bedrock";

/**
 * Resolves a UUID or username to a player for the pre-ban flow, a player
 * this server has never seen has no local `players` row to look up, so
 * this falls back to Mojang (or, for a ".name", GeyserMC) once the local lookup misses. Read-only: it
 * never creates anything, so it doesn't need the stronger
 * players.pre_ban permission that creating the placeholder row does.
 */
export async function GET(req: NextRequest) {
  const principal = await getStaffPrincipal();
  if (!principal || !(hasPermission(principal, "players.view_roster") || hasPermission(principal, "players.whitelist"))) {
    return denyAccess(principal);
  }

  const query = req.nextUrl.searchParams.get("q")?.trim();
  if (!query) return NextResponse.json({ error: "Missing q" }, { status: 400 });

  // No `mode: "insensitive"` needed here (that's a Postgres-only Prisma
  // option), this schema's MySQL columns already use a case-insensitive
  // collation (utf8mb4_unicode_ci) throughout, so a plain equals already
  // matches regardless of case.
  // A Bedrock gamertag with spaces is stored the way Floodgate shows it: underscores, 16 characters.
  const name = isBedrockName(query) ? query.replace(/ /g, "_").slice(0, 16) : query;
  const local = await prisma.player.findFirst({
    where: isUuidLike(query) ? { uuid: normalizeUuid(query) } : { username: name },
    select: { uuid: true, username: true, hasJoined: true },
  });

  if (local) {
    const entry = await prisma.whitelistEntry.findUnique({ where: { playerUuid: local.uuid }, select: { whitelisted: true } });
    return NextResponse.json({ found: "local", uuid: local.uuid, username: local.username, whitelisted: entry?.whitelisted ?? false });
  }

  try {
    if (!isUuidLike(query) && isBedrockName(query)) {
      const bedrock = await resolveBedrockGamertag(query);
      if (!bedrock) return NextResponse.json({ found: "none", hint: "No Xbox account found with that gamertag." });
      return NextResponse.json({ found: "xbox", ...(await knownOr(bedrock)) });
    }
    const profile = isUuidLike(query) ? await resolveMojangUuid(query) : await resolveMojangUsername(query);
    if (!profile) return NextResponse.json({ found: "none" });
    return NextResponse.json({ found: "mojang", ...(await knownOr(profile)) });
  } catch (err) {
    console.error("Player lookup failed:", err);
    return NextResponse.json({ error: "The account lookup failed. Try again shortly." }, { status: 502 });
  }
}

/** Someone found by account but already whitelisted (added in game before they ever joined) says so. */
async function knownOr({ uuid, username }: { uuid: string; username: string }) {
  const entry = await prisma.whitelistEntry.findUnique({ where: { playerUuid: uuid }, select: { whitelisted: true } });
  return { uuid, username, whitelisted: entry?.whitelisted ?? false };
}
