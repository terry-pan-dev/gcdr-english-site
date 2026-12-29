import { useState } from "react";
import { memberApi, type ImportResult } from "../../lib/admin-api";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

const format = (value: number) => value.toLocaleString("en-AU");

/** Copies the members of the old Chinese site and their mantra numbers. */
export function OldSiteImport({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [isLast, setIsLast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  // The import opens only for the data that the admin checked
  const [isChecked, setIsChecked] = useState(false);

  const edit = (change: () => void) => {
    change();
    setIsChecked(false);
    setResult(null);
  };

  const run = async (write: boolean) => {
    setError("");
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      setError("This is not the data of the old site.");
      return;
    }
    setBusy(true);
    const answer = await memberApi.import({
      members: data?.members,
      counters: data?.counters,
      isLast,
      write,
    });
    setBusy(false);
    setIsChecked(!write && Boolean(answer.data));
    setResult(answer.data ?? null);
    if (!answer.data) setError(answer.error ?? "The import failed.");
    else if (write) onDone();
  };

  return (
    <Card className="p-4 gap-4">
      <h2 className="font-semibold">Import from the old Chinese site</h2>
      <p className="text-sm text-muted-foreground">
        You can run this again: it adds new members, and replaces the old mantra
        totals. It sends no email.
      </p>
      <label className="block text-sm">
        Data of the old site
        <textarea
          value={text}
          onChange={(event) => edit(() => setText(event.target.value))}
          disabled={busy}
          rows={5}
          spellCheck={false}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2 font-mono text-xs"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isLast}
          onChange={(event) => edit(() => setIsLast(event.target.checked))}
          disabled={busy}
        />
        This is the last import: start the automatic numbers on the new site
      </label>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={busy || !text}
          onClick={() => void run(false)}
        >
          {busy ? "Please wait..." : "Check"}
        </Button>
        <Button disabled={busy || !isChecked} onClick={() => void run(true)}>
          Import
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="text-sm space-y-1">
          <p className="font-medium">
            {isChecked ? "The import will do this:" : "The import is complete:"}
          </p>
          <p>
            Members: {result.members.added} new, {result.members.approved}{" "}
            approved, {result.members.same} without a change
          </p>
          <p>
            Counters: {result.counters.added} new, {result.counters.changed}{" "}
            changed, {result.counters.same} without a change,{" "}
            {result.counters.automatic} automatic
          </p>
          <p>Total of the old site: {format(result.counters.total)}</p>
          {result.problems.length > 0 && (
            <>
              <p className="font-medium text-amber-800">
                Please look at these rows ({result.problems.length}):
              </p>
              <ul className="list-disc pl-5">
                {result.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
