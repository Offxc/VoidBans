"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base";

interface Role {
  id: string;
  name: string;
  allowed: boolean;
}

interface Person {
  discordId: string;
  name: string;
  picked: boolean;
  /** The role that already lets them in, if one does. */
  through: string | null;
}

/** Who is let into one part of the panel, by role or by person. A tick saves straight away. */
export function WhitelistAccessEditor({
  roles,
  people,
  endpoint = "/api/staff/settings/whitelist-access",
}: {
  roles: Role[];
  people: Person[];
  endpoint?: string;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function set(body: { roleId: string; allowed: boolean } | { discordId: string; allowed: boolean }) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(withBase(endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) setError("That didn't save. Try again.");
      router.refresh();
    } catch {
      setError("That didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const row = { display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, padding: "6px 4px", minHeight: 36 };
  const box = { width: 16, height: 16, flexShrink: 0 };
  const heading = { margin: "0 0 6px", fontSize: 13, fontWeight: 600 };
  const none = { color: "var(--text-dim)", fontSize: 13, margin: 0 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h3 style={heading}>Whole roles</h3>
        {roles.length === 0 && <p style={none}>Add a role under Roles &amp; permissions first.</p>}
        {roles.map((r) => (
          <label key={r.id} style={{ ...row, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={r.allowed}
              disabled={saving}
              onChange={(e) => set({ roleId: r.id, allowed: e.target.checked })}
              style={box}
            />
            <span>{r.name}</span>
          </label>
        ))}
      </div>

      <div>
        <h3 style={heading}>Individual staff</h3>
        {people.length === 0 && <p style={none}>Staff appear here once they have signed in to the staff panel.</p>}
        {people.map((p) => (
          <label key={p.discordId} style={{ ...row, cursor: p.through ? "default" : "pointer" }}>
            <input
              type="checkbox"
              checked={p.through !== null || p.picked}
              disabled={saving || p.through !== null}
              onChange={(e) => set({ discordId: p.discordId, allowed: e.target.checked })}
              style={box}
            />
            <span>{p.name}</span>
            {p.through && <span style={{ color: "var(--text-faint)", fontSize: 12 }}>through {p.through}</span>}
          </label>
        ))}
        {people.length > 0 && <p style={{ ...none, marginTop: 6 }}>Someone missing? They appear after their first sign-in.</p>}
      </div>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{error}</p>}
    </div>
  );
}
