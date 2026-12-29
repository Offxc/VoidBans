/**
 * The Discord message with the Apply button. The site stores what it should say
 * and where; the VoidApply plugin posts it, so the site never needs that bot's
 * token.
 */
import { prisma } from "@/lib/prisma";
import { getBotProblem } from "@/lib/applications";

export const PANEL_ID = "apply";

export const PANEL_DEFAULTS = {
  title: "Apply to join Void SMP",
  body: "Press Apply, pick your region and platform, then answer a few questions. Staff will review it.",
  buttonLabel: "Apply",
};

export interface DiscordChannel {
  id: string;
  name: string;
  category: string;
  canPost: boolean;
}

export interface PanelState {
  channelId: string;
  title: string;
  body: string;
  buttonLabel: string;
  /** Where the message is now, or null if it has never been posted. */
  postedChannelId: string | null;
  postedAt: string | null;
  /** Saved, and the bot hasn't acted on it yet. */
  waiting: boolean;
  error: string | null;
  channels: DiscordChannel[];
  botProblem: string | null;
}

/** The bot writes this list; only well-formed entries are used. */
export function channelsOf(raw: unknown): DiscordChannel[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const { id, name, category, canPost } = item as Record<string, unknown>;
    if (typeof id !== "string" || !/^\d{15,21}$/.test(id) || typeof name !== "string") return [];
    return [{ id, name, category: typeof category === "string" ? category : "", canPost: canPost === true }];
  });
}

export async function getChannels(): Promise<DiscordChannel[]> {
  const bot = await prisma.applicationBot.findFirst({ orderBy: { lastSeenAt: "desc" } });
  return channelsOf(bot?.channels);
}

export async function getPanelState(): Promise<PanelState> {
  const [panel, bot, botProblem] = await Promise.all([
    prisma.applicationPanel.findUnique({ where: { id: PANEL_ID } }),
    prisma.applicationBot.findFirst({ orderBy: { lastSeenAt: "desc" } }),
    getBotProblem(),
  ]);
  return {
    channelId: panel?.channelId ?? bot?.panelChannelId ?? "",
    title: panel?.title ?? PANEL_DEFAULTS.title,
    body: panel?.body ?? PANEL_DEFAULTS.body,
    buttonLabel: panel?.buttonLabel ?? PANEL_DEFAULTS.buttonLabel,
    postedChannelId: bot?.panelMessageId ? bot.panelChannelId : null,
    postedAt: panel?.postedAt?.toISOString() ?? null,
    waiting: panel !== null && panel.revision > panel.handledRevision,
    error: panel?.error ?? null,
    channels: channelsOf(bot?.channels),
    botProblem,
  };
}
