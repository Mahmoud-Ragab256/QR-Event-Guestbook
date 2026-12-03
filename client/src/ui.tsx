import React, { useState } from "react";
import { motion } from "motion/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { Page } from "../../shared/contracts";
export const entrance = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.2 },
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-GatherNote": "1" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(
      err.message || "Could not complete the request.",
      res.status,
    );
  }
  return res.json();
}
export function usePages(path: string, poll = false) {
  return useInfiniteQuery({
    queryKey: ["notes", path],
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      api<Page>(
        path + (path.includes("?") ? "&" : "?") + "cursor=" + pageParam,
      ),
    getNextPageParam: (last) => last.next ?? undefined,
    refetchInterval: poll ? 8000 : false,
    refetchIntervalInBackground: false,
  });
}
export function State({
  error,
  retry,
}: {
  error?: Error | null;
  retry?: () => void;
}) {
  return (
    <div className="panel" role="status">
      {error ? (
        <>
          <p>{error.message}</p>
          {retry && <button onClick={retry}>Try again</button>}
        </>
      ) : (
        "Loading your guestbook…"
      )}
    </div>
  );
}
export function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small role="alert">{error}</small>}
    </label>
  );
}
export function Burst() {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <motion.i
          key={i}
          style={{ background: ["#8b5cf6", "#ff8a78", "#c29b24"][i % 3] }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{
            x: Math.cos(i) * 78,
            y: Math.sin(i) * 65 - 20,
            rotate: i * 40,
            opacity: 0,
          }}
          transition={{ duration: 0.7 }}
        />
      ))}
    </span>
  );
}
export function useAction() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = React.useRef(false);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error };
}
