"use client";
import React, { useRef } from "react";
import {
  motion,
  useInView,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import {
  ArrowRight,
  Play,
  BookHeart,
  ScanLine,
  PanelsTopLeft,
  Star,
  Sparkles,
  Heart,
  ArrowDownRight,
  Feather,
} from "lucide-react";
import { Brand } from "../../shared/Brand";
const samples = [
  ["Maya", "Still smiling about that dance floor!", "🪩"],
  ["Jules", "My favorite kind of night, with my favorite people.", "💜"],
  ["Sam", "More nights like this, please!", "✨"],
];
const steps = [
  [
    BookHeart,
    "Create your guestbook",
    "Pick a theme and add a welcome note for your guests.",
  ],
  [
    ScanLine,
    "Share your QR code",
    "Put it on a table or send the link. Guests can write right away.",
  ],
  [
    PanelsTopLeft,
    "Collect the memories",
    "Approve your favorites and watch your memory wall fill up.",
  ],
] as const;
export default function Home() {
  const ref = useRef(null),
    visible = useInView(ref),
    reduced = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="bar">
        <div className="wrap">
          <Brand />
          <nav>
            <a href="#how">How it works</a>
            <a href="/demo/wall">Demo wall</a>
            <a className="action alt" href="/login">
              Sign in <ArrowRight size={16} />
            </a>
          </nav>
        </div>
      </header>
      <main id="main">
        <section className="hero wrap">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="pitch"
          >
            <motion.span
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="pill"
            >
              <Sparkles size={15} /> YOUR PERSONAL MEMORY NOTEBOOK
            </motion.span>
            <h1>
              Keep a moment.
              <br />
              Send a <em>little note.</em>
            </h1>
            <p>
              Save your stories with photos, invite friends into a shared
              memory, or write someone a note in your own words.
            </p>
            <div className="row">
              <a className="action" href="/register">
                Start my notebook <ArrowRight size={18} />
              </a>
              <a className="action alt" href="/demo">
                <Play size={16} /> Try the demo
              </a>
            </div>
            <small>
              <ScanLine size={15} /> Share memories by invitation
            </small>
          </motion.div>
          <div className="art" ref={ref} aria-label="Demo memory wall">
            <motion.div
              className="sheet"
              initial={{ opacity: 0, scale: 0.92, rotate: -3 }}
              animate={{ opacity: 1, scale: 1, rotate: 2 }}
              transition={{ type: "spring", duration: 0.75 }}
            >
              <div className="rings">
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
              <div className="sheetTop">
                <span className="label">THE MEMORY WALL</span>
                <span className="demoTag">DEMO</span>
              </div>
              <div className="sheetTitle">
                A night to remember <Heart size={19} />
              </div>
              <div className="dotGrid">
                {samples.map(([name, body, emoji], i) => (
                  <div key={name} className={"scrap s" + i}>
                    <motion.div
                      animate={{ y: visible && !reduced ? [0, -4, 0] : 0 }}
                      transition={{
                        duration: 4 + i,
                        repeat: visible ? Infinity : 0,
                      }}
                    >
                      <i className="tape" />
                      <b>{emoji}</b>
                      <p className="hand">{body}</p>
                      <span>— {name}</span>
                    </motion.div>
                  </div>
                ))}
                <Star className="doodle" size={43} />
              </div>
            </motion.div>
            <span className="artCaption hand">
              <ArrowDownRight size={24} /> Little notes, big feelings.
            </span>
          </div>
        </section>
        <section className="paths wrap">
          <div className="steps">
            {(
              [
                [
                  BookHeart,
                  "My memory notebook",
                  "Keep the photos, the date, and the story. Share a QR invitation when you want someone to keep it too.",
                  "Open my notebook",
                  "/dashboard/memories",
                ],
                [
                  Feather,
                  "A note for someone",
                  "Write to a friend by username. Your words arrive as a paper note they can accept and keep.",
                  "Write a personal note",
                  "/dashboard/memories?mode=note",
                ],
              ] as const
            ).map(([Icon, title, body, cta, href], i) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 22, rotate: i ? 2 : -2 }}
                whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
              >
                <motion.div
                  whileHover={{ rotate: 10, scale: 1.1 }}
                  className={"stepIcon bg" + i}
                >
                  <Icon />
                </motion.div>
                <h2>{title}</h2>
                <p>{body}</p>
                <a className="action alt" href={href}>
                  {cta} <ArrowRight size={16} />
                </a>
              </motion.article>
            ))}
          </div>
        </section>
        <section id="how" className="how">
          <div className="wrap">
            <span className="label">HOW IT WORKS</span>
            <h2>From party to keepsake.</h2>
            <div className="steps">
              {steps.map(([Icon, title, desc], i) => (
                <motion.article
                  initial={{ opacity: 0.5, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  transition={{ delay: i * 0.08 }}
                  viewport={{ once: true }}
                  key={title}
                >
                  <div className={"stepIcon bg" + i}>
                    <Icon size={25} />
                  </div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>
        <section className="preview wrap">
          <Feather />
          <h2>Leave a little note of your own.</h2>
          <p>Try the guest experience in our sample guestbook.</p>
          <a className="action" href="/demo">
            Open demo guestbook <ArrowRight size={16} />
          </a>
        </section>
      </main>
      <footer className="footer wrap">
        <Brand />
        <small>QR event guestbooks</small>
      </footer>
    </MotionConfig>
  );
}
