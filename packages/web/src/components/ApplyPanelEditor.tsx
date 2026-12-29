"use client";

import { useEffect, useState } from "react";
import { LocalTime } from "@/components/LocalTime";
import { withBase } from "@/lib/base";
import type { DiscordChannel, PanelState } from "@/lib/apply-panel";

const URL_PATH = "/api/staff/settings/apply-panel";

const nameOf = (channels: DiscordChannel[], id: string): string => {
  const found = channels.find((c) => c.id === id);
  return found ? `#${found.name}` : "the chosen channel";
};

/** Where the message stands, in one line. */
function Status({ state }: { state: PanelState }) {
  if (state.waiting) {
    return (
      <div className="vb-status" data-tone="wait" role="status">
        <strong>{state.botProblem?.startsWith("The bot isn't reporting") || state.botProblem?.startsWith("VoidApply has never") ? "Saved, waiting for the bot." : "Posting…"}</strong>
        <span>The bot picks it up within a few seconds of being online.</span>
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="vb-status" data-tone="bad" role="alert">
        <strong>Discord refused it.</strong>
        <span>{state.error}</span>
      </div>
    );
  }
  if (state.postedChannelId) {
    return (
      <div className="vb-status" data-tone="ok" role="status">
        <strong>Live in {nameOf(state.channels, state.postedChannelId)}.</strong>
        {state.postedAt && (
          <span>
            Last posted <LocalTime iso={state.postedAt} smart />.
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="vb-status" role="status">
      <strong>Not posted yet.</strong>
      <span>Choose a channel, check the wording, then press Post to Discord.</span>
    </div>
  );
}

export function ApplyPanelEditor({ initial }: { initial: PanelState }) {
  const [state, setState] = useState(initial);
  const [form, setForm] = useState({
    channelId: initial.channelId,
    title: initial.title,
    body: initial.body,
    buttonLabel: initial.buttonLabel,
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  // While the bot hasn't answered, ask again every few seconds.
  useEffect(() => {
    if (!state.waiting) return;
    const timer = setInterval(async () => {
      const res = await fetch(withBase(URL_PATH), { cache: "no-store" }).catch(() => null);
      if (res?.ok) setState((await res.json()) as PanelState);
    }, 3000);
    return () => clearInterval(timer);
  }, [state.waiting]);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailed(null);
    const res = await fetch(withBase(URL_PATH), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok) setState(data as PanelState);
    else setFailed((data as { error?: string } | null)?.error ?? "That didn't save. Try again.");
    setBusy(false);
  }

  const moving = state.postedChannelId !== null && form.channelId !== "" && form.channelId !== state.postedChannelId;
  const updating = state.postedChannelId !== null && !moving;
  const categories = [...new Set(state.channels.map((c) => c.category))];

  return (
    <div>
      <Status state={state} />
      {state.botProblem && <p className="vb-hint vb-hint-warn">{state.botProblem}</p>}

      <div className="vb-split">
        <form className="vb-card-block" onSubmit={post}>
          <label className="vb-field">
            <span>Channel</span>
            {state.channels.length > 0 ? (
              <select className="vb-select" value={form.channelId} onChange={(e) => set("channelId")(e.target.value)} required>
                <option value="">Choose a channel</option>
                {categories.map((category) => (
                  <optgroup key={category} label={category || "No category"}>
                    {state.channels
                      .filter((c) => c.category === category)
                      .map((c) => (
                        <option key={c.id} value={c.id} disabled={!c.canPost}>
                          #{c.name}
                          {c.canPost ? "" : " (bot can't post here)"}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <>
                <input
                  className="vb-input"
                  value={form.channelId}
                  onChange={(e) => set("channelId")(e.target.value.trim())}
                  inputMode="numeric"
                  pattern="\d{15,21}"
                  placeholder="Channel ID"
                  required
                />
                <small className="vb-hint">
                  The bot hasn&apos;t sent its channel list yet, so paste the ID: in Discord, right-click the channel and choose Copy Channel ID.
                </small>
              </>
            )}
          </label>
          <label className="vb-field">
            <span>Title</span>
            <input className="vb-input" value={form.title} onChange={(e) => set("title")(e.target.value)} maxLength={256} required />
          </label>
          <label className="vb-field">
            <span>Message</span>
            <textarea className="vb-input" rows={8} value={form.body} onChange={(e) => set("body")(e.target.value)} maxLength={4000} required />
            <small className="vb-hint">
              Discord formatting works, such as **bold** and links. {form.body.length} of 4000.
            </small>
          </label>
          <label className="vb-field">
            <span>Button</span>
            <input className="vb-input" value={form.buttonLabel} onChange={(e) => set("buttonLabel")(e.target.value)} maxLength={80} required />
          </label>

          {moving && <p className="vb-hint vb-hint-warn">The old message in {nameOf(state.channels, state.postedChannelId!)} will be removed.</p>}
          {failed && (
            <p className="vb-hint vb-hint-bad" role="alert">
              {failed}
            </p>
          )}
          <button type="submit" className="vb-btn vb-btn-primary" disabled={busy || state.waiting}>
            {updating ? "Update the message" : "Post to Discord"}
          </button>
        </form>

        <div className="vb-card-block">
          <div className="vb-section-label">Preview</div>
          <div className="vb-discord">
            <div className="vb-discord-name">
              VoidApply <span>APP</span>
            </div>
            <div className="vb-discord-embed">
              <strong>{form.title}</strong>
              {/* Bold is the one bit of Discord formatting worth showing; the rest appears as typed. */}
              <p>{form.body.split(/\*\*([^*\n]+)\*\*/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</p>
            </div>
            <span className="vb-discord-button">{form.buttonLabel || "Apply"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
