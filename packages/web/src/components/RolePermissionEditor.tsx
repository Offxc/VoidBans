"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PERMISSION_GROUPS, PERMISSION_LABELS, type PermissionKey } from "@/lib/permissions";
import { withBase } from "@/lib/base";

interface DiscordRole {
  id: string;
  name: string;
  color: string | null;
}

interface MappedRole {
  id: string;
  discordRoleId: string;
  displayName: string;
  permissions: string[];
}

function labelFor(key: string): string {
  return PERMISSION_LABELS[key as PermissionKey] ?? key;
}

export function RolePermissionEditor({ roles }: { roles: MappedRole[] }) {
  const router = useRouter();
  const [discordRoles, setDiscordRoles] = useState<DiscordRole[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDiscordRoleId, setSelectedDiscordRoleId] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(withBase("/api/staff/settings/discord-roles"))
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.detail || body.error || `HTTP ${r.status}`);
        return body as DiscordRole[];
      })
      .then(setDiscordRoles)
      .catch((err) => setLoadError(String(err.message || err)));
  }, []);

  // Whitelist access can also be changed further down the page; keep this tick
  // in step so "Save role" doesn't put the old answer back.
  const savedWhitelist = roles.find((r) => r.discordRoleId === selectedDiscordRoleId)?.permissions.includes("players.whitelist") ?? false;
  useEffect(() => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (savedWhitelist) next.add("players.whitelist");
      else next.delete("players.whitelist");
      return next;
    });
  }, [savedWhitelist]);

  function selectRole(discordRoleId: string) {
    setSelectedDiscordRoleId(discordRoleId);
    const existing = roles.find((r) => r.discordRoleId === discordRoleId);
    setChecked(new Set(existing?.permissions ?? []));
    // Clicking "Edit" on a row further down the already-mapped-roles
    // table otherwise leaves the checkbox editor off-screen above it.
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function toggleGroup(keys: readonly string[]) {
    setChecked((prev) => {
      const next = new Set(prev);
      const allOn = keys.every((k) => next.has(k));
      for (const k of keys) {
        if (allOn) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  }

  function toggle(key: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  async function save() {
    const discordRole = discordRoles?.find((r) => r.id === selectedDiscordRoleId);
    if (!discordRole) return;
    setSaving(true);
    try {
      await fetch(withBase("/api/staff/settings/roles"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordRoleId: discordRole.id,
          discordRoleName: discordRole.name,
          displayName: discordRole.name,
          color: discordRole.color,
          permissions: Array.from(checked),
        }),
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <select
          className="vb-select"
          value={selectedDiscordRoleId}
          onChange={(e) => selectRole(e.target.value)}
          disabled={!!loadError}
          style={{ minWidth: 240 }}
        >
          <option value="">
            {loadError
              ? "Failed to load Discord roles"
              : discordRoles === null
                ? "Loading Discord roles…"
                : "Select a Discord role"}
          </option>
          {discordRoles?.map((r) => {
            const mapped = roles.find((role) => role.discordRoleId === r.id);
            return (
              <option key={r.id} value={r.id}>
                {r.name} {mapped ? `(${mapped.permissions.length} perms)` : ""}
              </option>
            );
          })}
        </select>
      </div>

      {loadError && (
        <p style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>
          Couldn&apos;t load Discord roles: {loadError}. Check <code>DISCORD_BOT_TOKEN</code> and{" "}
          <code>DISCORD_GUILD_ID</code>, and that the bot is actually a member of the server.
        </p>
      )}

      {selectedDiscordRoleId && (
        <div ref={editorRef}>
          <div className="vb-panel" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 12 }}>
            {PERMISSION_GROUPS.map((group) => {
              const allOn = group.keys.every((k) => checked.has(k));
              return (
                <section key={group.title}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{group.title}</h3>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.keys)}
                      className="vb-btn vb-btn-quiet"
                      style={{ padding: "2px 8px", fontSize: 12 }}
                    >
                      {allOn ? "Clear" : "Select all"}
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "0 12px" }}>
                    {group.keys.map((key) => (
                      <label
                        key={key}
                        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "3px 0", cursor: "pointer" }}
                      >
                        <input type="checkbox" checked={checked.has(key)} onChange={() => toggle(key)} style={{ width: 14, height: 14, flexShrink: 0 }} />
                        <span>{labelFor(key)}</span>
                      </label>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
          <button onClick={save} disabled={saving} className="vb-btn vb-btn-primary" style={{ marginTop: 10 }}>
            {saving ? "Saving…" : "Save role"}
          </button>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
      <table className="vb-table">
        <thead>
          <tr>
            <th>Role</th>
            <th>Permissions</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.id}>
              <td>{r.displayName}</td>
              <td style={{ color: "var(--text-dim)", maxWidth: 420 }}>
                {r.permissions.length === 0 ? (
                  "none"
                ) : (
                  <span title={r.permissions.map(labelFor).join("\n")}>
                    {r.permissions.length} permission{r.permissions.length === 1 ? "" : "s"}
                  </span>
                )}
              </td>
              <td>
                <button
                  onClick={() => selectRole(r.discordRoleId)}
                  className="vb-btn vb-btn-quiet"
                  style={{ fontSize: 12, padding: "3px 10px" }}
                >
                  Edit
                </button>
              </td>
            </tr>
          ))}
          {roles.length === 0 && (
            <tr>
              <td colSpan={3} style={{ color: "var(--text-dim)" }}>
                No roles mapped yet. Select one above to grant it permissions.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}
