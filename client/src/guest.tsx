import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "motion/react";
import { Check, Maximize2, ArrowLeft, Send, Heart } from "lucide-react";
import {
  emojis,
  noteSchema,
  type Guestbook,
  type Note,
} from "../../shared/contracts";
import { api, useAction, Field, State, Burst, usePages } from "./ui";
const sample: Guestbook = {
  _id: "demo",
  slug: "demo",
  type: "Friends gathering",
  theme: "Lavender",
  title: "A night to remember",
  welcomeMessage:
    "What made you smile tonight? Leave a little memory from our evening together.",
  eventDate: "",
  submissionsOpen: true,
};
const examples: Note[] = [
  {
    _id: "jules",
    guestName: "Jules",
    emoji: "💜",
    body: "My favorite kind of night, with my favorite people.",
  },
  {
    _id: "maya",
    guestName: "Maya",
    emoji: "🪩",
    body: "Still smiling about that dance floor!",
  },
  {
    _id: "sam",
    guestName: "Sam",
    emoji: "✨",
    body: "More nights like this, please!",
  },
];
type LocalNote = Note & { approved: boolean };
function local(): LocalNote[] {
  try {
    return JSON.parse(localStorage.getItem("gathernote.demo") || "[]");
  } catch {
    return [];
  }
}
export function Public({
  demo = false,
  wall = false,
}: {
  demo?: boolean;
  wall?: boolean;
}) {
  const { slug } = useParams();
  const event = useQuery({
    queryKey: ["public", slug],
    queryFn: () => api<Guestbook>("public/" + slug),
    enabled: !demo,
  });
  const data = demo ? sample : event.data;
  if (!data) return <State error={event.error} retry={event.refetch} />;
  const path = demo ? "/demo" : "/e/" + slug;
  return (
    <section className={"public theme" + data.theme}>
      <span className="label">
        {demo ? "INTERACTIVE DEMO · " : ""}
        {data.type}
      </span>
      <h1 dir="auto">{wall ? "Memory wall" : data.title}</h1>
      <p dir="auto">{wall ? data.title : data.welcomeMessage}</p>
      {wall ? (
        <Wall demo={demo} path={path} slug={slug} />
      ) : (
        <GuestForm event={data} demo={demo} path={path} />
      )}
    </section>
  );
}
function GuestForm({
  event,
  demo,
  path,
}: {
  event: Guestbook;
  demo: boolean;
  path: string;
}) {
  const f = useForm({
    resolver: zodResolver(noteSchema),
    defaultValues: {
      guestName: "",
      body: "",
      emoji: emojis[0] as (typeof emojis)[number],
      website: "",
    },
  });
  const [id] = useState(() => crypto.randomUUID()),
    [done, setDone] = useState(false);
  const act = useAction();
  if (done)
    return (
      <motion.div
        className="panel success"
        initial={{ scale: 0.97 }}
        animate={{ scale: 1 }}
      >
        <Burst />
        <motion.span
          className="check"
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
        >
          <Check />
        </motion.span>
        <h2>Memory received!</h2>
        <p>Your note is waiting for host approval.</p>
        <Link className="action" to={path + "/wall"}>
          Open memory wall
        </Link>
      </motion.div>
    );
  if (!event.submissionsOpen)
    return (
      <div className="panel">
        <h2>Guestbook closed</h2>
        <p>You can still enjoy the approved memories.</p>
        <Link to={path + "/wall"}>Visit the memory wall</Link>
      </div>
    );
  return (
    <form
      className="panel"
      onSubmit={f.handleSubmit((values) =>
        act.run(async () => {
          if (demo) {
            const notes = local();
            if (!notes.some((n) => n._id === id))
              localStorage.setItem(
                "gathernote.demo",
                JSON.stringify([
                  { ...values, _id: id, approved: false },
                  ...notes,
                ]),
              );
          } else
            await api("public/" + event.slug + "/messages", "POST", {
              ...values,
              submissionId: id,
            });
          setDone(true);
        }),
      )}
    >
      <Field label="Your name" error={f.formState.errors.guestName?.message}>
        <input
          dir="auto"
          autoComplete="given-name"
          maxLength={50}
          {...f.register("guestName")}
        />
      </Field>
      <Field label="Your memory" error={f.formState.errors.body?.message}>
        <textarea dir="auto" rows={4} maxLength={500} {...f.register("body")} />
      </Field>
      <small className="counter">{f.watch("body").length} / 500</small>
      <fieldset>
        <legend>Choose an emoji</legend>
        <div className="row">
          {emojis.map((e) => (
            <button
              type="button"
              key={e}
              aria-pressed={f.watch("emoji") === e}
              onClick={() => f.setValue("emoji", e)}
            >
              {e}
            </button>
          ))}
        </div>
      </fieldset>
      <input
        hidden
        tabIndex={-1}
        autoComplete="off"
        aria-label="Website"
        {...f.register("website")}
      />
      {act.error && <p role="alert">{act.error}</p>}
      <button className="action" disabled={act.busy}>
        <Send size={16} />
        {act.busy ? "Sending…" : "Leave a memory"}
      </button>
      <Link className="quiet" to={path + "/wall"}>
        View memory wall
      </Link>
    </form>
  );
}
export function Card({
  note,
  children,
}: {
  note: Note;
  children?: React.ReactNode;
}) {
  const hash = Array.from(note._id).reduce(
    (n, c) => (n * 31 + c.charCodeAt(0)) >>> 0,
    0,
  );
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: "spring", duration: 0.35 }}
      className="note"
      style={{
        background: [
          "var(--lavender)",
          "var(--peach)",
          "var(--mint)",
          "var(--butter)",
        ][hash % 4],
        rotate: ((hash % 5) - 2) * 0.5,
      }}
    >
      <b>{note.emoji}</b>
      <p dir="auto">{note.body}</p>
      <strong dir="auto">{note.guestName}</strong>
      {children}
    </motion.article>
  );
}
function LiveNotes({ slug }: { slug: string }) {
  const q = usePages("public/" + slug + "/messages", true);
  if (q.error || !q.data) return <State error={q.error} retry={q.refetch} />;
  const notes = q.data.pages.flatMap((p) => p.items);
  return (
    <>
      {notes.length === 0 && (
        <div className="panel">
          <Heart />
          <h2>The first memory goes here.</h2>
          <p>Approved notes will appear here automatically.</p>
        </div>
      )}
      <div className="grid">
        <AnimatePresence>
          {notes.map((n) => (
            <Card key={n._id} note={n} />
          ))}
        </AnimatePresence>
      </div>
      {q.hasNextPage && (
        <button
          onClick={() => q.fetchNextPage()}
          disabled={q.isFetchingNextPage}
        >
          Load more memories
        </button>
      )}
    </>
  );
}
function Wall({
  demo,
  path,
  slug,
}: {
  demo: boolean;
  path: string;
  slug?: string;
}) {
  const [notes, setNotes] = useState(local),
    [full, setFull] = useState(false);
  const act = useAction();
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return (
    <>
      <div className="tools">
        <Link to={path}>
          <ArrowLeft size={15} /> Back to guestbook
        </Link>
        {document.fullscreenEnabled && (
          <button
            onClick={() =>
              act.run(async () => {
                if (full) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              })
            }
          >
            <Maximize2 size={15} />
            {full ? "Exit fullscreen" : "Fullscreen"}
          </button>
        )}
      </div>
      {act.error && <p role="alert">{act.error}</p>}
      {demo ? (
        <>
          {notes.some((n) => !n.approved) && (
            <div className="panel">
              <h2>Try host moderation</h2>
              {notes
                .filter((n) => !n.approved)
                .map((n) => (
                  <p key={n._id}>
                    <b dir="auto">{n.guestName}</b> ·{" "}
                    <span dir="auto">{n.body}</span>{" "}
                    <button
                      onClick={() => {
                        const updated = local().map((x) =>
                          x._id === n._id ? { ...x, approved: true } : x,
                        );
                        localStorage.setItem(
                          "gathernote.demo",
                          JSON.stringify(updated),
                        );
                        setNotes(updated);
                      }}
                    >
                      Approve
                    </button>
                  </p>
                ))}
            </div>
          )}
          <div className="grid">
            {[...notes.filter((n) => n.approved), ...examples].map((n) => (
              <Card key={n._id} note={n} />
            ))}
          </div>
        </>
      ) : (
        <LiveNotes slug={slug!} />
      )}
    </>
  );
}
