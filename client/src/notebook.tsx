import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { BookHeart, Mail, Send, Plus, Check } from "lucide-react";
import {
  emojis,
  usernameSchema,
  type Host,
  type PersonalNote,
} from "../../shared/contracts";
import { api, useAction, State, Field, entrance } from "./ui";
const folders = {
  mine: {
    name: "My memories",
    icon: BookHeart,
    empty: "Save your first memory below.",
  },
  sent: {
    name: "Sent by me",
    icon: Send,
    empty: "Share a saved memory with a friend to see it here.",
  },
  received: {
    name: "Sent to me",
    icon: Mail,
    empty: "Give a friend your username so they can send you a memory.",
  },
} as const;
type Folder = keyof typeof folders;
function HandleForm() {
  const [value, set] = useState("");
  const act = useAction(),
    qc = useQueryClient();
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(async () => {
          const username = usernameSchema.parse(value);
          const me = await api<Host>("auth/username", "PATCH", { username });
          qc.setQueryData(["me"], me);
        });
      }}
    >
      <Field label="Choose your username">
        <input
          minLength={3}
          maxLength={24}
          required
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <small>Friends can send you memories using this name.</small>
      </Field>
      <button className="action" disabled={act.busy}>
        Save username
      </button>
      {act.error && <p role="alert">{act.error}</p>}
    </form>
  );
}
function Composer({ saved }: { saved: () => Promise<void> }) {
  const [body, setBody] = useState(""),
    [emoji, setEmoji] = useState<string>(emojis[0]),
    [id, setId] = useState(() => crypto.randomUUID());
  const act = useAction();
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(async () => {
          await api("memories", "POST", { body, emoji, submissionId: id });
          setBody("");
          setId(crypto.randomUUID());
          await saved();
        });
      }}
    >
      <Field label="What do you want to remember?">
        <textarea
          dir="auto"
          required
          maxLength={500}
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <details>
        <summary>Choose an emoji · {emoji}</summary>
        <div className="row emojiPalette">
          {emojis.map((v) => (
            <motion.button
              whileTap={{ scale: 0.88 }}
              type="button"
              key={v}
              aria-pressed={emoji === v}
              onClick={() => setEmoji(v)}
            >
              {v}
            </motion.button>
          ))}
        </div>
      </details>
      <button className="action" disabled={act.busy || !body.trim()}>
        <Plus size={16} />
        {act.busy ? "Saving…" : "Save to my memories"}
      </button>
      {act.error && <p role="alert">{act.error}</p>}
    </form>
  );
}
function Share({ id }: { id: string }) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [sent, setSent] = useState("");
  const act = useAction(),
    qc = useQueryClient();
  return (
    <div>
      {open ? (
        <motion.form
          {...entrance}
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              const username = name.trim().replace(/^@/, "");
              await api("memories/" + id + "/share", "POST", { username });
              setSent(username);
              setOpen(false);
              setName("");
              await qc.invalidateQueries({ queryKey: ["personal", "sent"] });
            });
          }}
        >
          <Field label="Recipient username">
            <input
              autoFocus
              required
              maxLength={25}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="@username"
            />
          </Field>
          <div className="row">
            <button disabled={act.busy}>Send memory</button>
            <button type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          {act.error && <p role="alert">{act.error}</p>}
        </motion.form>
      ) : (
        <button
          onClick={() => {
            setOpen(true);
            setSent("");
          }}
        >
          <Send size={15} />
          Share memory
        </button>
      )}
      {sent && (
        <motion.p {...entrance} role="status">
          <Check size={15} /> Shared with @{sent}
        </motion.p>
      )}
    </div>
  );
}
export function Notebook() {
  const qc = useQueryClient(),
    me = qc.getQueryData<Host>(["me"]);
  const [folder, setFolder] = useState<Folder>("mine"),
    [compose, setCompose] = useState(false);
  const q = useInfiniteQuery({
    queryKey: ["personal", folder, me?.id],
    enabled: !!me?.username,
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      api<{ items: PersonalNote[]; next: string | null }>(
        "memories?folder=" + folder + "&cursor=" + pageParam,
      ),
    getNextPageParam: (last) => last.next ?? undefined,
    refetchInterval: folder === "received" ? 8000 : false,
  });
  const notes = q.data?.pages.flatMap((p) => p.items) || [];
  return (
    <section>
      <Link to="/dashboard">← Your guestbooks</Link>
      <h1>My notebook</h1>
      {!me?.username ? (
        <HandleForm />
      ) : (
        <>
          <div className="tools">
            <strong dir="auto">@{me.username}</strong>
            <button
              className="action"
              onClick={() => {
                setFolder("mine");
                setCompose(!compose || folder !== "mine");
              }}
            >
              <Plus size={17} />
              {compose && folder === "mine" ? "Close editor" : "Write a memory"}
            </button>
          </div>
          <nav aria-label="Memory folders" className="row tabs">
            {(Object.keys(folders) as Folder[]).map((key) => {
              const Icon = folders[key].icon;
              return (
                <button
                  aria-pressed={folder === key}
                  key={key}
                  onClick={() => setFolder(key)}
                >
                  <Icon size={16} />
                  {folders[key].name}
                </button>
              );
            })}
          </nav>
          <AnimatePresence>
            {compose && folder === "mine" && (
              <motion.div {...entrance} exit={{ opacity: 0, y: -5 }}>
                <Composer
                  saved={async () => {
                    await qc.invalidateQueries({
                      queryKey: ["personal", "mine"],
                    });
                    setCompose(false);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <motion.div key={folder} {...entrance}>
            {q.error || !q.data ? (
              <State error={q.error} retry={q.refetch} />
            ) : notes.length ? (
              <div className="grid">
                {notes.map((n, i) => (
                  <motion.article
                    key={n._id}
                    className="note"
                    style={{
                      background: [
                        "var(--butter)",
                        "var(--lavender)",
                        "var(--mint)",
                        "var(--peach)",
                      ][i % 4],
                    }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 5) * 0.035 }}
                  >
                    <b>{n.emoji}</b>
                    <p dir="auto">{n.body}</p>
                    {folder === "mine" ? (
                      <Share id={n._id} />
                    ) : (
                      <strong>
                        {folder === "sent" ? "To" : "From"}{" "}
                        <bdi>@{folder === "sent" ? n.recipient : n.sender}</bdi>
                      </strong>
                    )}
                  </motion.article>
                ))}
              </div>
            ) : (
              <div className="panel">
                <h2>{folders[folder].name}</h2>
                <p>
                  {folder === "mine"
                    ? "Use “Write a memory” to save a private note."
                    : folders[folder].empty}
                </p>
              </div>
            )}
            {q.hasNextPage && (
              <button
                disabled={q.isFetchingNextPage}
                onClick={() => q.fetchNextPage()}
              >
                Load more
              </button>
            )}
          </motion.div>
        </>
      )}
    </section>
  );
}
