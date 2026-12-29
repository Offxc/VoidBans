import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { denyAccess, recordAudit } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getChannels, getPanelState, PANEL_ID } from "@/lib/apply-panel";

export const dynamic = "force-dynamic";

/** Discord's own limits for an embed and a button. */
const schema = z.object({
  channelId: z.string().regex(/^\d{15,21}$/, "Choose a channel."),
  title: z.string().trim().min(1, "Write a title.").max(256, "The title is too long."),
  body: z.string().trim().min(1, "Write a message.").max(4000, "The message is too long."),
  buttonLabel: z.string().trim().min(1, "Name the button.").max(80, "The button name is too long."),
});

export async function GET() {
  const principal = await getStaffPrincipal();
  if (!principal?.isOwner) return denyAccess(principal);
  return NextResponse.json(await getPanelState(), { headers: { "Cache-Control": "no-store" } });
}

/** Saves the message and asks the bot to post it, or to update the one already there. */
export async function POST(req: NextRequest) {
  const principal = await getStaffPrincipal();
  if (!principal?.isOwner) return denyAccess(principal);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the values and try again." }, { status: 400 });
  }
  const data = parsed.data;

  // Until the bot has reported its channels, an ID typed by hand is all there is to go on.
  const channels = await getChannels();
  const channel = channels.find((c) => c.id === data.channelId);
  if (channels.length > 0 && !channel?.canPost) {
    return NextResponse.json({ error: "The bot can't post in that channel." }, { status: 400 });
  }

  const saved = { ...data, error: null, updatedByName: principal.username.slice(0, 64), updatedAt: new Date() };
  await prisma.applicationPanel.upsert({
    where: { id: PANEL_ID },
    create: { id: PANEL_ID, ...saved },
    update: { ...saved, revision: { increment: 1 } },
  });

  await recordAudit(principal, {
    action: "settings.apply_message.update",
    targetType: "site_setting",
    targetId: "apply_message",
    details: { channel: channel?.name ?? data.channelId, title: data.title },
  });

  return NextResponse.json(await getPanelState());
}
