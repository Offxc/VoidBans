import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { denyAccess } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { isUuidLike, normalizeUuid } from "@/lib/mojang";
import { isPlayerName, setWhitelisted } from "@/lib/whitelist";

const schema = z.object({
  uuid: z.string().max(36),
  username: z.string().max(32),
  whitelisted: z.boolean(),
});

/** Adds a player to the server's whitelist, or takes them off it. */
export async function POST(req: NextRequest) {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, "players.whitelist")) {
    return denyAccess(principal);
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isUuidLike(parsed.data.uuid)) {
    return NextResponse.json({ error: "Not a valid player." }, { status: 400 });
  }
  const { username, whitelisted } = parsed.data;
  // Removal is by UUID, so an odd name already on the server's list can still be taken off.
  if (whitelisted && !isPlayerName(username)) {
    return NextResponse.json({ error: "That isn't a Minecraft username." }, { status: 400 });
  }

  await setWhitelisted(principal, normalizeUuid(parsed.data.uuid), username, whitelisted);
  return NextResponse.json({ ok: true });
}
