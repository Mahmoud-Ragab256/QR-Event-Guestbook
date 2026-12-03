import React, { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import QRCode from "qrcode";
import { ArrowRight, BookHeart, Plus, Copy, Download } from "lucide-react";
import {
  types,
  themes,
  eventSchema,
  registerSchema,
  loginSchema,
  type Host,
  type Guestbook,
  type EventInput,
} from "../../shared/contracts";
import {
  api,
  ApiError,
  Field,
  useAction,
  State,
  Burst,
  entrance,
  usePages,
} from "./ui";
import { Card } from "./guest";
export function Auth({ register }: { register: boolean }) {
  const nav = useNavigate(),
    qc = useQueryClient(),
    act = useAction();
  const next = new URLSearchParams(location.search).get("next") || "";
  const resume =
    /^(?:\/invite\/[\da-f-]{36}|\/dashboard\/memories(?:\?mode=note)?)$/.test(
      next,
    )
      ? next
      : "";
  const providers = useQuery({
    queryKey: ["social"],
    queryFn: () => api<Record<string, boolean>>("auth/social"),
  });
  const socialMessage: Record<string, string> = {
    missing:
      "No GatherNote account is linked to this profile yet. Choose Sign up to create one.",
    linked:
      "This profile already has a GatherNote account. Choose Sign in to open it.",
    retry: "Sign-in was canceled or expired. Try again.",
    email: "Allow email access to create your account.",
    existing:
      "An account already uses this email. Use its original sign-in method.",
    unavailable: "Social sign-in is unavailable on this server.",
  };
  const f = useForm<{
    name?: string;
    username?: string;
    email: string;
    password: string;
  }>({
    resolver: zodResolver(register ? registerSchema : loginSchema),
  });
  return (
    <section className="narrow">
      <nav className="auth-switch" aria-label="Account access">
        {[
          ["/login", "Sign in"],
          ["/register", "Sign up"],
        ].map(([url, label]) => (
          <Link
            key={url}
            aria-current={
              url === (register ? "/register" : "/login") ? "page" : undefined
            }
            to={url + (resume ? "?next=" + encodeURIComponent(resume) : "")}
          >
            {label}
          </Link>
        ))}
      </nav>
      <h1>{register ? "Create your account" : "Sign in to GatherNote"}</h1>
      <p className="auth-intro">
        {register
          ? "Choose a username so friends can send you memories."
          : "Open your notebook, shared memories, and invitations."}
      </p>
      <div className="row">
        {["google", "facebook"]
          .filter((p) => providers.data?.[p])
          .map((p) => (
            <a
              className="action alt"
              key={p}
              href={
                "/api/auth/social/" +
                p +
                "?mode=" +
                (register ? "register" : "login") +
                "&next=" +
                encodeURIComponent(resume)
              }
            >
              {register ? "Sign up" : "Sign in"} with{" "}
              {p === "google" ? "Google" : "Facebook"}
            </a>
          ))}
      </div>
      {providers.isSuccess &&
        Object.values(providers.data).every((v) => !v) && (
          <p className="auth-hint">
            Google and Facebook sign-in aren’t configured here yet. You can{" "}
            {register ? "create an account" : "sign in"} with email below.
          </p>
        )}
      {socialMessage[
        new URLSearchParams(location.search).get("social") || ""
      ] && (
        <p role="alert">
          {socialMessage[new URLSearchParams(location.search).get("social")!]}
        </p>
      )}
      <form
        className="panel"
        onSubmit={f.handleSubmit((values) =>
          act.run(async () => {
            const me = await api<Host>(
              "auth/" + (register ? "register" : "login"),
              "POST",
              values,
            );
            qc.clear();
            qc.setQueryData(["me"], me);
            nav(resume || "/dashboard");
          }),
        )}
      >
        {register && (
          <Field label="Your name" error={f.formState.errors.name?.message}>
            <input dir="auto" autoComplete="name" {...f.register("name")} />
          </Field>
        )}
        {register && (
          <Field label="Username" error={f.formState.errors.username?.message}>
            <input
              autoComplete="username"
              maxLength={24}
              {...f.register("username")}
            />
            <small>
              3–24 letters, numbers or underscores. Friends use this to send you
              memories.
            </small>
          </Field>
        )}
        <Field label="Email address" error={f.formState.errors.email?.message}>
          <input type="email" autoComplete="email" {...f.register("email")} />
        </Field>
        <Field
          label={register ? "Password (at least 8 characters)" : "Password"}
          error={f.formState.errors.password?.message}
        >
          <input
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            {...f.register("password")}
          />
        </Field>
        {act.error && <p role="alert">{act.error}</p>}
        <button className="action" disabled={act.busy}>
          {act.busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
          <ArrowRight size={16} />
        </button>
        <Link
          className="quiet"
          to={
            (register ? "/login" : "/register") +
            (resume ? "?next=" + encodeURIComponent(resume) : "")
          }
        >
          {register
            ? "Already have an account? Sign in"
            : "New to GatherNote? Sign up"}
        </Link>
      </form>
    </section>
  );
}
export function Protected() {
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => api<Host>("auth/me"),
    retry: false,
  });
  if (q.error instanceof ApiError && q.error.status === 401)
    return (
      <Navigate
        to={
          "/login?next=" +
          encodeURIComponent(location.pathname + location.search)
        }
        replace
      />
    );
  if (q.error || !q.data) return <State error={q.error} retry={q.refetch} />;
  return <Outlet />;
}
export function Dashboard() {
  const q = useQuery({
    queryKey: ["events"],
    queryFn: () => api<Guestbook[]>("events"),
  });
  return (
    <section>
      <span className="label">HOST DASHBOARD</span>
      <div>
        <Link className="action alt" to="/dashboard/memories">
          Open my notebook →
        </Link>
      </div>
      <div className="tools">
        <h1>Your guestbooks</h1>
        <Link className="action" to="/dashboard/events/new">
          <Plus size={17} />
          Create event
        </Link>
      </div>
      {q.error || !q.data ? (
        <State error={q.error} retry={q.refetch} />
      ) : q.data.length ? (
        <div className="grid">
          {q.data.map((e) => (
            <motion.article
              {...entrance}
              key={e._id}
              className={"panel theme" + e.theme}
            >
              <span className="label">
                {e.type} · {e.submissionsOpen ? "Open" : "Closed"}
              </span>
              <h2 dir="auto">{e.title}</h2>
              <p>{e.eventDate}</p>
              <p>
                {e.pending} pending · {e.approved} approved
              </p>
              <Link to={"/dashboard/events/" + e._id}>Manage event →</Link>
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="panel empty">
          <BookHeart />
          <h2>Your first guestbook starts here.</h2>
          <p>Create an event to get a guest link and printable QR code.</p>
        </div>
      )}
    </section>
  );
}
export function Editor({
  event,
  onSaved,
}: {
  event?: Guestbook;
  onSaved?: () => void;
}) {
  const nav = useNavigate(),
    qc = useQueryClient(),
    act = useAction();
  const f = useForm<EventInput>({
    resolver: zodResolver(eventSchema),
    defaultValues: event || {
      title: "",
      eventDate: "",
      theme: "Lavender",
      type: "Birthday",
      welcomeMessage: "",
    },
  });
  const [open, setOpen] = useState(event?.submissionsOpen ?? true);
  return (
    <section className="narrow">
      {!event && (
        <>
          <Link to="/dashboard">← Your guestbooks</Link>
          <h1>Create an event</h1>
        </>
      )}
      <form
        className="panel"
        onSubmit={f.handleSubmit((data) =>
          act.run(async () => {
            const saved = await api<Guestbook>(
              event ? "events/" + event._id : "events",
              event ? "PATCH" : "POST",
              event ? { ...data, submissionsOpen: open } : data,
            );
            await qc.invalidateQueries({ queryKey: ["events"] });
            qc.setQueryData(["event", saved._id], saved);
            if (event) onSaved?.();
            else
              nav("/dashboard/events/" + saved._id, {
                state: { created: true },
              });
          }),
        )}
      >
        <Field label="Event title" error={f.formState.errors.title?.message}>
          <input dir="auto" maxLength={80} {...f.register("title")} />
        </Field>
        <Field label="Event type">
          <select {...f.register("type")}>
            {types.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Event date" error={f.formState.errors.eventDate?.message}>
          <input type="date" {...f.register("eventDate")} />
        </Field>
        <Field
          label="Welcome message (optional)"
          error={f.formState.errors.welcomeMessage?.message}
        >
          <textarea
            rows={3}
            dir="auto"
            maxLength={300}
            {...f.register("welcomeMessage")}
          />
        </Field>
        <Field label="Guestbook theme">
          <select {...f.register("theme")}>
            {themes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        {event && (
          <label>
            <input
              type="checkbox"
              checked={open}
              onChange={(e) => setOpen(e.target.checked)}
            />{" "}
            Accept guest submissions
          </label>
        )}
        {act.error && <p role="alert">{act.error}</p>}
        <button className="action" disabled={act.busy}>
          {act.busy ? "Saving…" : event ? "Save settings" : "Create guestbook"}
        </button>
      </form>
    </section>
  );
}
function Sharing({ event }: { event: Guestbook }) {
  const path = "/e/" + event.slug,
    url = new URL(path, import.meta.env.VITE_PUBLIC_URL || location.origin)
      .href;
  const [qr, setQr] = useState(""),
    [toast, setToast] = useState("");
  const act = useAction();
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, {
      width: 1200,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#21172eff", light: "#ffffffff" },
    })
      .then((result) => {
        if (live) setQr(result);
      })
      .catch(() => {
        if (live) setToast("QR generation failed.");
      });
    return () => {
      live = false;
    };
  }, [url]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 2400);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  return (
    <div className="panel share">
      {qr && (
        <img
          width={165}
          height={165}
          src={qr}
          alt={"QR code for " + event.title}
        />
      )}
      <div>
        <h2>Share your guestbook</h2>
        <p className="url">{url}</p>
        <div className="row">
          <button
            onClick={() =>
              act.run(async () => {
                await navigator.clipboard.writeText(url);
                setToast("Guest link copied");
              })
            }
          >
            <Copy size={15} />
            Copy link
          </button>
          {qr && (
            <a
              className="action alt"
              download={event.slug + "-qr.png"}
              href={qr}
            >
              <Download size={16} />
              Download PNG
            </a>
          )}
        </div>
        <div className="row">
          <Link to={path}>Open guest page</Link>
          <Link to={path + "/wall"}>Open memory wall</Link>
        </div>
        {act.error && <p role="alert">{act.error}</p>}
        <AnimatePresence>
          {toast && (
            <motion.div
              {...entrance}
              exit={{ opacity: 0 }}
              className="toast"
              role="status"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
function Messages({ id }: { id: string }) {
  const [status, setStatus] = useState("pending");
  const q = usePages("events/" + id + "/messages?status=" + status),
    act = useAction(),
    qc = useQueryClient();
  async function update(mid: string, del: boolean) {
    if (del && !confirm("Delete this memory permanently?")) return;
    await act.run(async () => {
      await api(
        "events/" + id + "/messages/" + mid,
        del ? "DELETE" : "PATCH",
        del
          ? undefined
          : { status: status === "pending" ? "approved" : "pending" },
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["notes"] }),
        qc.invalidateQueries({ queryKey: ["events"] }),
      ]);
    });
  }
  return (
    <>
      <div className="row filters">
        {["pending", "approved"].map((s) => (
          <button
            key={s}
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
          >
            {s === "pending" ? "Pending" : "Approved"}
          </button>
        ))}
      </div>
      {act.error && <p role="alert">{act.error}</p>}
      {q.error || !q.data ? (
        <State error={q.error} retry={q.refetch} />
      ) : (
        <>
          {q.data.pages[0].items.length === 0 && (
            <div className="panel">No {status} messages yet.</div>
          )}
          <div className="grid">
            <AnimatePresence>
              {q.data.pages
                .flatMap((p) => p.items)
                .map((n) => (
                  <Card key={n._id} note={n}>
                    <div className="row">
                      <button
                        disabled={act.busy}
                        onClick={() => update(n._id, false)}
                      >
                        {status === "pending" ? "Approve" : "Return to pending"}
                      </button>
                      <button
                        disabled={act.busy}
                        onClick={() => update(n._id, true)}
                      >
                        Delete
                      </button>
                    </div>
                  </Card>
                ))}
            </AnimatePresence>
          </div>
          {q.hasNextPage && (
            <button onClick={() => q.fetchNextPage()}>Load more</button>
          )}
        </>
      )}
    </>
  );
}
export function Manage() {
  const { id } = useParams(),
    location = useLocation();
  const q = useQuery({
    queryKey: ["event", id],
    queryFn: () => api<Guestbook>("events/" + id),
  });
  const [tab, setTab] = useState("Overview");
  if (q.error || !q.data) return <State error={q.error} retry={q.refetch} />;
  const e = q.data;
  return (
    <section>
      <Link to="/dashboard">← Your guestbooks</Link>
      <h1 dir="auto">{e.title}</h1>
      <p>
        {e.type} · {e.eventDate} · Submissions{" "}
        {e.submissionsOpen ? "open" : "closed"}
      </p>
      {location.state?.created && <Burst />}
      <div className="row tabs">
        {["Overview", "Messages", "Sharing", "Settings"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <motion.div key={tab} {...entrance}>
        {tab === "Messages" ? (
          <Messages id={e._id} />
        ) : tab === "Settings" ? (
          <Editor event={e} onSaved={() => setTab("Overview")} />
        ) : (
          <>
            {tab === "Overview" && (
              <div className={"panel theme" + e.theme}>
                <span className="label">{e.theme} guestbook</span>
                <h2>Welcome note</h2>
                <p dir="auto">
                  {e.welcomeMessage ||
                    "Guests can leave a memory for your event."}
                </p>
              </div>
            )}
            <Sharing event={e} />
          </>
        )}
      </motion.div>
    </section>
  );
}
