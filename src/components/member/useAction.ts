import { useState } from "react";

/** idle: the member can type. After "leaving", the browser opens a new page. */
export type Phase = "idle" | "busy" | "leaving";

/**
 * Runs one request at a time and keeps its error text. The form stays locked
 * from the submit until the answer, or until the next page opens.
 */
export function useAction() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");

  const run = async (action: () => Promise<void>) => {
    if (phase !== "idle") return;
    setPhase("busy");
    setError("");
    try {
      await action();
      setPhase((now) => (now === "busy" ? "idle" : now));
    } catch (problem) {
      setError((problem as Error).message);
      setPhase("idle");
    }
  };

  // A full page load, because the server must read the new session
  const open = (path: string) => {
    setPhase("leaving");
    window.location.replace(path);
  };

  return { phase, busy: phase !== "idle", error, setError, run, open };
}
