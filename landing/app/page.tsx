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
            <span className="pill">
              <Sparkles size={15} /> THE DIGITAL EVENT GUESTBOOK
            </span>
            <h1>
              Every guest.
              <br />A little <em>memory.</em>
            </h1>
            <p>
              Turn the words from your favorite people into a guestbook you can
              keep. One QR code, a few heartfelt notes, and a wall full of
              memories.
            </p>
            <div className="row">
              <a className="action" href="/register">
                Create your guestbook <ArrowRight size={18} />
              </a>
              <a className="action alt" href="/demo">
                <Play size={16} /> Try the demo
              </a>
            </div>
            <small>
              <ScanLine size={15} /> No guest sign-up needed
            </small>
          </motion.div>
          <div className="art" ref={ref} aria-label="Demo memory wall">
            <div className="sheet">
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
            </div>
            <span className="artCaption hand">
              <ArrowDownRight size={24} /> Little notes, big feelings.
            </span>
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
