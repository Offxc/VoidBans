"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base";
import {
  MAX_DESCRIPTION,
  MAX_LABEL,
  MAX_QUESTIONS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type QuestionType,
} from "@/lib/application-questions";

interface Question {
  id: string;
  label: string;
  description: string;
  type: QuestionType;
  required: boolean;
}

const BLANK: Omit<Question, "id"> = { label: "", description: "", type: "SHORT", required: true };
const ENDPOINT = "/api/staff/applications/questions";

/** The form as Discord shows it to someone on both platforms: usernames first, five fields a page. */
function Preview({ questions }: { questions: Question[] }) {
  const fields = [
    { id: "java", label: "Java username", description: "", type: "SHORT" as QuestionType, required: true },
    { id: "bedrock", label: "Bedrock gamertag", description: "In game it starts with . (a dot). We add it if you leave it off.", type: "SHORT" as QuestionType, required: true },
    ...questions,
  ];
  const pages = Array.from({ length: Math.ceil(fields.length / 5) }, (_, i) => fields.slice(i * 5, i * 5 + 5));
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start", marginTop: 12 }}>
      {pages.map((page, i) => (
        <div key={i} className="vb-card" style={{ width: 320, maxWidth: "100%", display: "flex", flexDirection: "column", gap: 12 }}>
          <strong style={{ fontSize: 14 }}>
            Your application{pages.length > 1 ? ` (${i + 1}/${pages.length})` : ""}
          </strong>
          {page.map((field) => (
            <div key={field.id} style={{ fontSize: 13, overflowWrap: "anywhere" }}>
              <div style={{ fontWeight: 600 }}>
                {field.label}
                {(field.required || field.type === "AGREE") && <span style={{ color: "var(--danger)" }}> *</span>}
              </div>
              {field.description && <div style={{ fontSize: 12, color: "var(--text-faint)", marginBottom: 4 }}>{field.description}</div>}
              {field.type === "YES_NO" ? (
                <div>○ Yes &nbsp; ○ No</div>
              ) : field.type === "AGREE" ? (
                <div>☐ I agree</div>
              ) : (
                <div style={{ border: "1px solid var(--border)", borderRadius: 6, height: field.type === "PARAGRAPH" ? 64 : 30 }} />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ApplicationQuestionsEditor({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The question being edited, "new" for one being added, or nothing.
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(BLANK);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  async function send(method: string, path: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase(path), {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        const reply = await res.json().catch(() => ({}));
        setError(typeof reply.error === "string" ? reply.error : "That didn't save.");
      }
      router.refresh();
      return res.ok;
    } catch {
      setError("Couldn't reach the site.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function open(id: string, from: Omit<Question, "id">) {
    setEditing(id);
    setDeleting(null);
    setDraft({ label: from.label, description: from.description, type: from.type, required: from.required });
  }

  async function save() {
    const ok = editing === "new" ? await send("POST", ENDPOINT, draft) : await send("PATCH", `${ENDPOINT}/${editing}`, draft);
    if (ok) setEditing(null);
  }

  const form = (
    <form
      className="vb-card"
      style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="vb-field">
        Question ({draft.label.length}/{MAX_LABEL})
        <input className="vb-input" autoFocus maxLength={MAX_LABEL} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
      </label>
      <label className="vb-field">
        Small print under it, optional
        <input
          className="vb-input"
          maxLength={MAX_DESCRIPTION}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </label>
      <label className="vb-field">
        Answered with
        <select className="vb-select" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as QuestionType })}>
          {QUESTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {QUESTION_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </label>
      {draft.type !== "AGREE" && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <input type="checkbox" checked={draft.required} onChange={(e) => setDraft({ ...draft, required: e.target.checked })} />
          Required
        </label>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="vb-btn vb-btn-primary" disabled={busy || !draft.label.trim()}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="vb-btn vb-btn-quiet" onClick={() => setEditing(null)}>
          Cancel
        </button>
      </div>
    </form>
  );

  return (
    <div>
      {questions.length === 0 && editing !== "new" && (
        <p style={{ color: "var(--text-dim)", fontSize: 14 }}>No questions. The form asks only for a username.</p>
      )}
      {questions.map((q, i) =>
        editing === q.id ? (
          <div key={q.id}>{form}</div>
        ) : (
          <div key={q.id} className="vb-card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{q.label}</div>
              <div style={{ fontSize: 12, color: "var(--text-faint)", overflowWrap: "anywhere" }}>
                {QUESTION_TYPE_LABELS[q.type]}
                {q.required ? "" : ", optional"}
                {q.description ? ` · ${q.description}` : ""}
              </div>
            </div>
            <button type="button" className="vb-btn vb-btn-quiet" aria-label="Move up" disabled={busy || i === 0} onClick={() => send("PATCH", `${ENDPOINT}/${q.id}`, { move: "up" })}>
              ↑
            </button>
            <button
              type="button"
              className="vb-btn vb-btn-quiet"
              aria-label="Move down"
              disabled={busy || i === questions.length - 1}
              onClick={() => send("PATCH", `${ENDPOINT}/${q.id}`, { move: "down" })}
            >
              ↓
            </button>
            <button type="button" className="vb-btn vb-btn-ghost" onClick={() => open(q.id, q)}>
              Edit
            </button>
            {deleting === q.id ? (
              <>
                <button type="button" className="vb-btn vb-btn-danger" disabled={busy} onClick={() => send("DELETE", `${ENDPOINT}/${q.id}`)}>
                  Delete it
                </button>
                <button type="button" className="vb-btn vb-btn-quiet" onClick={() => setDeleting(null)}>
                  Keep
                </button>
              </>
            ) : (
              <button type="button" className="vb-btn vb-btn-ghost" onClick={() => setDeleting(q.id)}>
                Delete
              </button>
            )}
          </div>
        ),
      )}
      {editing === "new" && form}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        {editing !== "new" && questions.length < MAX_QUESTIONS && (
          <button type="button" className="vb-btn vb-btn-primary" onClick={() => open("new", BLANK)}>
            Add question
          </button>
        )}
        <button type="button" className="vb-btn vb-btn-ghost" aria-expanded={preview} onClick={() => setPreview(!preview)}>
          {preview ? "Hide preview" : "Preview"}
        </button>
      </div>
      {error && <p style={{ color: "var(--danger)", fontSize: 13 }}>{error}</p>}
      {preview && <Preview questions={questions} />}
    </div>
  );
}
