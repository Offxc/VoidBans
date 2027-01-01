"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base";

/** Sends one change and re-reads the page. Gives back what to show if it was refused. */
function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(path: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase(path), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        const reply = await res.json().catch(() => ({}));
        setError(typeof reply.error === "string" ? reply.error : "That didn't work.");
      }
      // Refreshed either way: a refusal usually means someone else got there first.
      router.refresh();
      return res.ok;
    } catch {
      setError("Couldn't reach the site.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, send };
}

const Problem = ({ text }: { text: string | null }) =>
  text ? <p style={{ color: "var(--danger)", fontSize: 13, margin: "8px 0 0" }}>{text}</p> : null;

export function ApplicationDecision({ id }: { id: string }) {
  const { busy, error, send } = useSend();
  const [step, setStep] = useState<"approve" | "deny" | null>(null);
  const [text, setText] = useState("");
  const approving = step === "approve";
  const open = (next: "approve" | "deny") => {
    setText("");
    setStep(next);
  };

  return (
    <div>
      {step ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 520 }}>
          <label className="vb-field">
            {approving ? "Message to the applicant (optional)" : "Reason, sent to the applicant"}
            <textarea className="vb-textarea" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={`vb-btn ${approving ? "vb-btn-success" : "vb-btn-danger"}`}
              disabled={busy || (!approving && !text.trim())}
              onClick={() =>
                send(`/api/staff/applications/${id}/decision`, approving ? { approve: true, message: text } : { approve: false, reason: text })
              }
            >
              {busy ? "Saving…" : approving ? "Approve application" : "Deny application"}
            </button>
            <button type="button" className="vb-btn vb-btn-quiet" disabled={busy} onClick={() => setStep(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="vb-btn vb-btn-success" onClick={() => open("approve")}>
            Approve
          </button>
          <button type="button" className="vb-btn vb-btn-ghost" onClick={() => open("deny")}>
            Deny
          </button>
        </div>
      )}
      <Problem text={error} />
    </div>
  );
}

export function ApplicationRetry({ id }: { id: string }) {
  const { busy, error, send } = useSend();
  return (
    <div>
      <button type="button" className="vb-btn vb-btn-ghost" disabled={busy} onClick={() => send(`/api/staff/applications/${id}/retry`)}>
        {busy ? "Saving…" : "Retry"}
      </button>
      <Problem text={error} />
    </div>
  );
}

export function ApplicationUsername({
  id,
  edition,
  username,
  requested,
}: {
  id: string;
  edition: string;
  username: string;
  requested: string | null;
}) {
  const { busy, error, send } = useSend();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(username);
  const path = `/api/staff/applications/${id}/username`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {requested && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="vb-pill vb-pill-warn">Asks to change to {requested}</span>
          <button type="button" className="vb-btn vb-btn-success" disabled={busy} onClick={() => send(path, { edition, accept: true })}>
            Accept
          </button>
          <button type="button" className="vb-btn vb-btn-quiet" disabled={busy} onClick={() => send(path, { edition, accept: false })}>
            Turn down
          </button>
        </div>
      )}
      {editing ? (
        <form
          style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send(path, { edition, username: name })) setEditing(false);
          }}
        >
          <input className="vb-input" style={{ maxWidth: 220 }} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="vb-btn vb-btn-primary" disabled={busy || !name.trim()}>
            {busy ? "Checking…" : "Save"}
          </button>
          <button type="button" className="vb-btn vb-btn-quiet" disabled={busy} onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <div>
          <button
            type="button"
            className="vb-btn vb-btn-quiet"
            onClick={() => {
              setName(username);
              setEditing(true);
            }}
          >
            Change username
          </button>
        </div>
      )}
      <Problem text={error} />
    </div>
  );
}
