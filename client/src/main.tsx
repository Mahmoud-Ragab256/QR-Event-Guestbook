import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { Brand } from "../../shared/Brand";
import { Notebook, Invite } from "./notebook";
import { Public } from "./guest";
import { Auth, Protected, Dashboard, Editor, Manage } from "./host";
import { api, useAction, entrance } from "./ui";
import "../../shared/base.css";
import "./style.css";
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
function App() {
  const loc = useLocation(),
    nav = useNavigate(),
    act = useAction();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="bar">
        <div className="wrap">
          <Brand />
          {loc.pathname.startsWith("/dashboard") ? (
            <button
              onClick={() =>
                act.run(async () => {
                  await api("auth/logout", "POST");
                  qc.clear();
                  nav("/login");
                })
              }
            >
              Sign out
            </button>
          ) : (
            <a href="/" className="quiet">
              Home
            </a>
          )}
        </div>
      </header>
      {act.error && <p role="alert">{act.error}</p>}
      <motion.main
        key={loc.pathname}
        {...entrance}
        className="workspace wrap"
        id="main"
      >
        <Routes>
          <Route path="/register" element={<Auth key="register" register />} />
          <Route
            path="/login"
            element={<Auth key="login" register={false} />}
          />
          <Route element={<Protected />}>
            <Route path="/invite/:token" element={<Invite />} />
            <Route path="/dashboard/memories" element={<Notebook />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/events/new" element={<Editor />} />
            <Route path="/dashboard/events/:id" element={<Manage />} />
          </Route>
          {["/demo", "/demo/wall", "/e/:slug", "/e/:slug/wall"].map((p) => (
            <Route
              key={p}
              path={p}
              element={
                <Public
                  demo={p.startsWith("/demo")}
                  wall={p.endsWith("/wall")}
                />
              }
            />
          ))}
          <Route
            path="*"
            element={
              <section>
                <span className="label">404</span>
                <h1>Page not found</h1>
                <a href="/">Back to GatherNote</a>
              </section>
            }
          />
        </Routes>
      </motion.main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={qc}>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </BrowserRouter>
  </QueryClientProvider>,
);
