"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base";

/** Adds one player to the whitelist or removes them. Removing asks first. */
export function WhitelistButton({
  uuid,
  username,
  whitelisted,
  className = "vb-btn vb-btn-ghost",
  label,
  onDone,
}: {
  uuid: string;
  username: string;
  /** What they are now; the button does the opposite. */
  whitelisted: boolean;
  className?: string;
  label?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase("/api/staff/whitelist"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uuid, username, whitelisted: !whitelisted }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "That didn't work.");
        return;
      }
      setConfirming(false);
      router.refresh();
      onDone?.();
    } catch {
      setError("Couldn't reach the site.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      {confirming ? (
        <>
          <button type="button" className="vb-btn vb-btn-danger" disabled={busy} onClick={send}>
            {busy ? "Removing…" : `Remove ${username}`}
          </button>
          <button type="button" className="vb-btn vb-btn-quiet" disabled={busy} onClick={() => setConfirming(false)}>
            Keep
          </button>
        </>
      ) : (
        <button type="button" className={className} disabled={busy} onClick={() => (whitelisted ? setConfirming(true) : send())}>
          {busy ? "Saving…" : (label ?? (whitelisted ? "Remove from whitelist" : "Add to whitelist"))}
        </button>
      )}
      {error && <span style={{ color: "var(--danger)", fontSize: 12.5 }}>{error}</span>}
    </span>
  );
}
