import React, { useState } from "react";
import QRCode from "qrcode";
import { Photos, preparePhoto } from "./photos";
import { Link, useParams } from "react-router-dom";
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
  invitations: {
    name: "Invitations",
    icon: Mail,
    empty: "Incoming invitations stay here until you decide.",
  },
  shared: {
    name: "Shared memories",
    icon: BookHeart,
    empty: "Memories you accept from friends appear here.",
  },
  sent: {
    name: "Sent by me",
    icon: Send,
    empty: "Share a saved memory with a friend to see it here.",
  },
  received: {
    name: "Notes to me",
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
function Composer({
  saved,
  letter,
}: {
  saved: () => Promise<void>;
  letter: boolean;
}) {
  const [photos, setPhotos] = useState<string[]>([]),
    [recipient, setRecipient] = useState("");
  const upload = useAction();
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
          await api(letter ? "notes" : "memories", "POST", {
            body,
            emoji,
            submissionId: id,
            ...(letter
              ? { username: recipient.trim().replace(/^@/, "") }
              : { photos }),
          });
          setBody("");
          setId(crypto.randomUUID());
          await saved();
        });
      }}
    >
      {letter && (
        <Field label="Write to">
          <input
            required
            placeholder="@username"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          />
        </Field>
      )}
      <Field
        label={letter ? "Your personal note" : "What do you want to remember?"}
      >
        <textarea
          dir="auto"
          required
          maxLength={500}
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      {!letter && (
        <>
          <Field label="Attach photos">
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              disabled={upload.busy || act.busy}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                upload.run(async () => {
                  if (files.length + photos.length > 10)
                    throw Error("Choose up to 10 photos.");
                  const next: string[] = [];
                  for (const file of files) next.push(await preparePhoto(file));
                  setPhotos((old) => [...old, ...next]);
                });
              }}
            />
          </Field>
          {upload.error && <p role="alert">{upload.error}</p>}
          <div className="row">
            {photos.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={"Remove photo " + (i + 1)}
                onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
              >
                <img
                  width={44}
                  height={44}
                  src={"data:image/jpeg;base64," + p}
                  alt=""
                />{" "}
                ×
              </button>
            ))}
          </div>
        </>
      )}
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
      <button
        className="action"
        disabled={act.busy || upload.busy || !body.trim()}
      >
        <Plus size={16} />
        {act.busy ? "Saving…" : letter ? "Send note" : "Save to my memories"}
      </button>
      {act.error && <p role="alert">{act.error}</p>}
    </form>
  );
}
function Share({ id }: { id: string }) {
  const [qr, setQr] = useState(""),
    [link, setLink] = useState("");
  const qrAction = useAction();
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
          <button
            type="button"
            disabled={qrAction.busy}
            onClick={() =>
              qrAction.run(async () => {
                const { path } = await api<{ path: string }>(
                  "memories/" + id + "/qr",
                  "POST",
                );
                const url = new URL(
                  path,
                  import.meta.env.VITE_PUBLIC_URL || location.origin,
                ).href;
                setQr(await QRCode.toDataURL(url, { width: 480, margin: 4 }));
                setLink(url);
              })
            }
          >
            Create group QR invite
          </button>
          {qr && (
            <div>
              <img
                width="180"
                height="180"
                src={qr}
                alt="Scan to join this memory"
              />
              <p>
                <a href={link}>Open invitation link</a>
              </p>
              <small>
                Anyone with this QR can request to keep this memory.
              </small>
            </div>
          )}
          {qrAction.error && <p role="alert">{qrAction.error}</p>}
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
          <Check size={15} /> Invitation sent to @{sent}
        </motion.p>
      )}
    </div>
  );
}
function Decision({ id }: { id: string }) {
  const qc = useQueryClient(),
    act = useAction();
  return (
    <div className="row">
      {(["accepted", "declined"] as const).map((status) => (
        <button
          key={status}
          disabled={act.busy}
          onClick={() =>
            act.run(async () => {
              await api("invitations/" + id, "PATCH", { status });
              await qc.invalidateQueries({ queryKey: ["personal"] });
              await qc.invalidateQueries({ queryKey: ["invite"] });
            })
          }
        >
          {status === "accepted" ? "Accept" : "Decline"}
        </button>
      ))}
      {act.error && <p role="alert">{act.error}</p>}
    </div>
  );
}
export function Invite() {
  const { token } = useParams();
  const qc = useQueryClient();
  const me = qc.getQueryData<Host>(["me"]);
  const q = useQuery({
    queryKey: ["invite", token, me?.id],
    enabled: !!me?.username,
    queryFn: () =>
      api<{ _id: string; sender: string; status: string }>(
        "invitations/" + token + "/open",
        "POST",
      ),
  });
  return (
    <section className="narrow">
      <h1>A shared memory</h1>
      {!me?.username ? (
        <HandleForm />
      ) : q.error || !q.data ? (
        <State error={q.error} retry={q.refetch} />
      ) : (
        <div className="panel">
          <h2>
            Invitation from <bdi>@{q.data.sender}</bdi>
          </h2>
          {q.data.status === "pending" ? (
            <>
              <p>
                Accept to keep this memory. You can also decide later from
                Invitations in your notebook.
              </p>
              <Decision id={q.data._id} />
            </>
          ) : (
            <p>Invitation {q.data.status}.</p>
          )}
          <Link to="/dashboard/memories">Open my notebook</Link>
        </div>
      )}
    </section>
  );
}
export function Notebook() {
  const qc = useQueryClient(),
    me = qc.getQueryData<Host>(["me"]);
  const [letter, setLetter] = useState(
    new URLSearchParams(location.search).get("mode") === "note",
  );
  const [folder, setFolder] = useState<Folder>("mine"),
    [compose, setCompose] = useState(
      new URLSearchParams(location.search).get("mode") === "note",
    );
  const q = useInfiniteQuery({
    queryKey: ["personal", folder, me?.id],
    enabled: !!me?.username,
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      api<{ items: PersonalNote[]; next: string | null }>(
        "memories?folder=" + folder + "&cursor=" + pageParam,
      ),
    getNextPageParam: (last) => last.next ?? undefined,
    refetchInterval: folder === "mine" ? false : 8000,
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
                setLetter(false);
                setFolder("mine");
                setCompose(!compose || letter || folder !== "mine");
              }}
            >
              <Plus size={17} />
              {compose && !letter && folder === "mine"
                ? "Close editor"
                : "Write a memory"}
            </button>
            <button
              onClick={() => {
                setLetter(true);
                setFolder("mine");
                setCompose(true);
              }}
            >
              <Mail size={16} />
              Write someone a note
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
                  key={String(letter)}
                  letter={letter}
                  saved={async () => {
                    await qc.invalidateQueries({
                      queryKey: ["personal"],
                    });
                    setCompose(false);
                    if (letter) setFolder("sent");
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
                    <time dateTime={n.memoryDate || n.createdAt}>
                      {new Date(n.memoryDate || n.createdAt).toLocaleDateString(
                        undefined,
                        { year: "numeric", month: "short", day: "numeric" },
                      )}
                    </time>
                    <p dir="auto">
                      {folder === "invitations"
                        ? n.kind === "note"
                          ? "A personal note for you"
                          : "An invitation to keep a memory"
                        : n.body}
                    </p>
                    {(folder === "mine" ||
                      folder === "shared" ||
                      folder === "sent") && (
                      <Photos
                        id={n.memory || n._id}
                        count={n.photoCount || 0}
                      />
                    )}
                    {folder === "invitations" && <Decision id={n._id} />}{" "}
                    {folder === "sent" && n.status && <small>{n.status}</small>}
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
