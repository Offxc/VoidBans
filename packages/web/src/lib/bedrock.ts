/**
 * Bedrock (Geyser/Floodgate) players have no Mojang account. Floodgate gives
 * them a UUID made from their Xbox user ID, which GeyserMC's public API can
 * look up from the gamertag, so they can be added before they have ever joined.
 */
import { normalizeUuid, type MojangProfile } from "@/lib/mojang";

/** What Floodgate puts in front of Bedrock names (username-prefix in its config). */
export const bedrockPrefix = (): string => process.env.BEDROCK_PREFIX || ".";

export const isBedrockName = (name: string): boolean => name.startsWith(bedrockPrefix());

/**
 * The Java account a Bedrock player has linked with GeyserMC's global linking.
 * A linked player joins as that account, so it is the one the whitelist checks.
 */
export async function resolveBedrockLink(uuid: string): Promise<MojangProfile | null> {
  const xuid = BigInt(`0x${uuid.replace(/-/g, "")}`).toString();
  const res = await fetch(`https://api.geysermc.org/v2/link/bedrock/${xuid}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`GeyserMC API returned ${res.status}`);
  const body: { java_id?: string; java_name?: string } = await res.json();
  return body.java_id && body.java_name ? { uuid: normalizeUuid(body.java_id), username: body.java_name } : null;
}

/** Gamertags are letters, numbers and spaces; Floodgate shows the spaces as underscores. */
export async function resolveBedrockGamertag(input: string): Promise<MojangProfile | null> {
  const prefix = bedrockPrefix();
  const gamertag = (input.startsWith(prefix) ? input.slice(prefix.length) : input).replace(/_/g, " ").trim();
  if (!/^[A-Za-z0-9 ]{1,16}$/.test(gamertag)) return null;

  const res = await fetch(`https://api.geysermc.org/v2/xbox/xuid/${encodeURIComponent(gamertag)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 400) return null;
  if (!res.ok) throw new Error(`GeyserMC API returned ${res.status}`);

  // No such gamertag is a 200 with an empty object.
  const body: { xuid?: number | string } = await res.json();
  if (body.xuid === undefined || !/^\d{1,19}$/.test(String(body.xuid))) return null;
  const uuid = normalizeUuid(BigInt(body.xuid).toString(16).padStart(32, "0"));
  // The name Floodgate gives them in game: prefix, underscores, 16 characters at most.
  return { uuid, username: `${prefix}${gamertag.replace(/ /g, "_")}`.slice(0, 16) };
}
