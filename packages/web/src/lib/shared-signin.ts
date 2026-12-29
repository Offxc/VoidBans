import { createHash } from "crypto";
import { cookies } from "next/headers";

/**
 * Reuses another app's Discord sign-in when both are on the same address, so
 * people sign in once. That app is asked who the cookie belongs to; it is only
 * ever told that one cookie. This says who someone is, never what they may do:
 * staff access still comes from their Discord roles and this site's settings.
 */
export interface SharedSignIn {
  /** The other app's folder, e.g. "/suggestions". Browser links are built on it. */
  path: string;
  cookie: string;
  checkUrl: string;
}

export interface SharedPerson {
  /** A fingerprint of the session, never the session itself. */
  key: string;
  discordId: string;
  name: string;
  avatarHash: string | null;
  avatarUrl: string;
  /** Whether they run the other app. */
  isOwner: boolean;
  /** Its notices they haven't read. */
  unread: number;
  /** For whoever runs it: how much is waiting for them there. */
  pending: number;
}

export function sharedSignIn(): SharedSignIn | null {
  const path = (process.env.SHARED_SIGNIN_PATH ?? "").replace(/\/+$/, "");
  if (!/^(\/[a-z0-9-]+)+$/.test(path)) return null;
  const checkUrl =
    process.env.SHARED_SIGNIN_CHECK_URL || (process.env.SITE_URL ? new URL(`${path}/api/me`, process.env.SITE_URL).href : "");
  if (!checkUrl) return null;
  return { path, checkUrl, cookie: process.env.SHARED_SIGNIN_COOKIE || "__Host-vs_session" };
}

// Long enough that one page view asks once, short enough that signing out takes effect almost at once.
const CACHE_MS = 30_000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; person: SharedPerson | null }>();

/** The answer is treated as untrusted: anything that isn't the expected shape counts as signed out. */
function parsePerson(key: string, body: unknown): SharedPerson | null {
  const data = (body ?? {}) as { signedIn?: unknown; discordId?: unknown; name?: unknown; avatarUrl?: unknown; isOwner?: unknown; unread?: unknown; pending?: unknown };
  if (data.signedIn !== true || typeof data.discordId !== "string" || !/^\d{17,20}$/.test(data.discordId)) return null;
  const avatarUrl =
    typeof data.avatarUrl === "string" && data.avatarUrl.startsWith("https://cdn.discordapp.com/") ? data.avatarUrl : "";
  return {
    key,
    discordId: data.discordId,
    name: (typeof data.name === "string" && data.name ? data.name : "Discord user").slice(0, 64),
    avatarHash: /\/avatars\/\d+\/([a-z0-9_]{1,64})\./i.exec(avatarUrl)?.[1] ?? null,
    avatarUrl,
    isOwner: data.isOwner === true,
    unread: Math.max(0, Math.min(99, Math.trunc(Number(data.unread)) || 0)),
    pending: Math.max(0, Math.trunc(Number(data.pending)) || 0),
  };
}

export async function sharedPerson(): Promise<SharedPerson | null> {
  const shared = sharedSignIn();
  if (!shared) return null;
  const value = cookies().get(shared.cookie)?.value;
  // A session token is plain ASCII; anything else is not forwarded.
  if (!value || value.length > 2048 || !/^[A-Za-z0-9._~-]+$/.test(value)) return null;

  const key = createHash("sha256").update(value).digest("hex");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.person;

  try {
    const res = await fetch(shared.checkUrl, {
      headers: { Cookie: `${shared.cookie}=${value}`, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`answered ${res.status}`);
    const person = parsePerson(key, await res.json());
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(key, { at: Date.now(), person });
    return person;
  } catch (err) {
    console.error("Couldn't check the shared sign-in:", err instanceof Error ? err.message : err);
    return null;
  }
}
