"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base";
import { WhitelistButton } from "@/components/WhitelistButton";

type LookupResult =
  | { found: "local" | "mojang" | "xbox"; uuid: string; username: string; whitelisted: boolean }
  | { found: "none"; hint?: string }
  | null;

/**
 * Lets staff find a player, including one who has never joined, to add their
 * profile (so notes or punishments can be put on it ahead of time) or to
 * whitelist them. Accepts a Java username (resolved by Mojang), a Bedrock
 * ".gamertag" (resolved by GeyserMC) or a UUID.
 */
export function PreBanLookup({
  canCreate,
  canWhitelist,
  canView = true,
  startOpen = false,
}: {
  canCreate: boolean;
  canWhitelist: boolean;
  /** Whether they may open player profiles. */
  canView?: boolean;
  /** Always open, as on the Whitelist page. */
  startOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<LookupResult>(null);
  const [manualUsername, setManualUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    setDone(null);
    setResult(null);
    try {
      const res = await fetch(withBase(`/api/staff/players/lookup?q=${encodeURIComponent(query.trim())}`));
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Lookup failed.");
        return;
      }
      setResult(body);
      setManualUsername("");
    } finally {
      setSearching(false);
    }
  }

  async function createAndGo(uuid: string, username: string) {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(withBase("/api/staff/players/pre-ban"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uuid, username }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Failed to add the profile.");
        return;
      }
      router.push(`/staff/players/${body.uuid}`);
    } finally {
      setCreating(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="vb-btn vb-btn-ghost" style={{ marginBottom: 16 }}>
        Find a player who hasn&apos;t joined
      </button>
    );
  }

  const whitelist = (uuid: string, username: string, whitelisted: boolean) =>
    canWhitelist &&
    (whitelisted ? (
      <span className="vb-pill vb-pill-success">On the whitelist</span>
    ) : (
      <WhitelistButton
        key={uuid}
        uuid={uuid}
        username={username}
        whitelisted={false}
        className="vb-btn vb-btn-primary"
        onDone={() => {
          setResult(null);
          setQuery("");
          setDone(`${username} added to the whitelist.`);
        }}
      />
    ));

  return (
    <div className="vb-panel" style={{ padding: 18, marginBottom: 16, maxWidth: 520 }}>
      <form onSubmit={search} style={{ display: "flex", gap: 8 }}>
        <input
          className="vb-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Username or .BedrockGamertag"
          aria-label="Username, Bedrock gamertag or UUID"
          autoComplete="off"
          spellCheck={false}
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="submit" disabled={searching || !query.trim()} className="vb-btn vb-btn-ghost">
          {searching ? "Searching…" : "Search"}
        </button>
        {!startOpen && (
          <button type="button" onClick={() => setOpen(false)} className="vb-btn vb-btn-quiet">
            Close
          </button>
        )}
      </form>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 10 }}>{error}</p>}
      {done && (
        <p role="status" style={{ color: "var(--success)", fontSize: 13, marginTop: 10, marginBottom: 0 }}>
          {done}
        </p>
      )}

      {result && result.found !== "none" && (
        <div style={{ marginTop: 12, fontSize: 13 }}>
          <p style={{ margin: "0 0 8px" }}>
            {result.found === "local" ? (
              <>
                <strong>{result.username}</strong> already has a profile.
              </>
            ) : (
              <>
                Found on {result.found === "xbox" ? "Xbox" : "Mojang"}: <strong>{result.username}</strong> ({result.uuid}). They haven&apos;t
                joined this server yet.
              </>
            )}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {result.found === "local" ? (
              canView && (
                <button onClick={() => router.push(`/staff/players/${result.uuid}`)} className="vb-btn vb-btn-ghost">
                  Open profile
                </button>
              )
            ) : (
              canCreate && (
                <button onClick={() => createAndGo(result.uuid, result.username)} disabled={creating} className="vb-btn vb-btn-ghost">
                  {creating ? "Adding…" : "Add profile"}
                </button>
              )
            )}
            {whitelist(result.uuid, result.username, result.whitelisted)}
          </div>
        </div>
      )}

      {result?.found === "none" && (
        <div style={{ marginTop: 12, fontSize: 13 }}>
          <p style={{ margin: "0 0 8px", color: "var(--text-dim)" }}>{result.hint ?? "No Mojang account found with that name."}</p>
          {canCreate && query.trim() && (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                className="vb-input"
                placeholder="Username to record for this UUID"
                value={manualUsername}
                onChange={(e) => setManualUsername(e.target.value)}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button
                onClick={() => createAndGo(query.trim(), manualUsername.trim())}
                disabled={creating || !manualUsername.trim()}
                className="vb-btn vb-btn-ghost"
                title="Only works if what you searched was a UUID"
              >
                {creating ? "Adding…" : "Add profile with this UUID"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
