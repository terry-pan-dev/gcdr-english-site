import { Pencil, Repeat } from "lucide-react";
import { useState, type FormEvent } from "react";
import { fill, t } from "../../i18n";
import { MAX_COUNT } from "../../lib/members/mantra";
import type { MemberOverview } from "../../lib/members/mantra-service";
import { callApi } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

const format = (value: number) => value.toLocaleString("en-US");
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

type Way = "report" | "auto";
const WAYS: Way[] = ["report", "auto"];
const OWN_ROW = "my-count";
const text = t.mantra;
const visibleIf = (isVisible: boolean) =>
  isVisible ? undefined : ({ visibility: "hidden" } as const);

export function MantraCounter({
  initial,
  name,
}: {
  initial: MemberOverview;
  name: string;
}) {
  const [data, setData] = useState(initial);
  // Only one form is visible, so that nobody fills in both by mistake
  const [way, setWay] = useState<Way>(initial.auto ? "auto" : "report");
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useAction();

  const own = data.people.find((person) => person.id === data.id);
  const percent = Math.min(100, (data.total / data.goal) * 100);

  const choose = (next: Way) => {
    setWay(next);
    setSaved(false);
    setError("");
  };

  const send = (input: object) => {
    setSaved(false);
    void run(async () => {
      const result = await callApi<MemberOverview>(`mantra-${way}`, {
        ...input,
        zone: zone(),
      });
      setData(result);
      setSaved(true);
    });
  };

  const submitReport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send({ count: Number(form.get("count")) });
  };

  const submitAuto = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send({
      daily: Number(form.get("daily")),
      until: form.get("until"),
    });
  };

  return (
    <>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-6">
        <Figure name={text.total} value={data.total} />
        <Figure name={text.today} value={data.today} />
        <Figure name={text.goal} value={data.goal} />
      </dl>
      <div className="mt-6">
        <div
          role="progressbar"
          aria-label={text.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Number(percent.toFixed(1))}
          className="h-3 rounded-full bg-[var(--card)] overflow-hidden"
        >
          <div
            className="h-full bg-[var(--accent)]"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-sm">
          {fill(text.done, { percent: percent.toFixed(1) })}
        </p>
      </div>

      <section className="heading-flush mt-14 mx-auto max-w-xl">
        <h2 className="type-section-title mb-2 text-center break-words">
          {fill(text.greeting, { name })}
        </h2>
        <p className="mb-6 text-center">
          {fill(text.ownNumbers, {
            today: format(own?.today ?? 0),
            total: format(own?.total ?? 0),
          })}
          {own ? (
            <a
              href={`#${OWN_ROW}`}
              className="block py-2 underline underline-offset-4"
            >
              {text.findName}
            </a>
          ) : (
            <span className="block py-2">{text.notInList}</span>
          )}
        </p>
        <fieldset disabled={busy} className="mb-6">
          <legend className="sr-only">{text.choose}</legend>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--card)]">
            {WAYS.map((value) => (
              <label
                key={value}
                className={`min-h-11 px-3 py-1 flex items-center justify-center text-center rounded-md cursor-pointer ${way === value ? "bg-dark-bg text-dark-text" : ""} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:opacity-60`}
              >
                <input
                  type="radio"
                  name="way"
                  value={value}
                  checked={way === value}
                  onChange={() => choose(value)}
                  className="sr-only"
                />
                {text[value]}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Both forms are in one place of the grid, and one is hidden. So the
            height is always the height of the longer form. */}
        <div className="grid *:[grid-area:1/1]">
          <form
            method="post"
            onSubmit={submitReport}
            aria-busy={busy}
            className="space-y-5"
            style={visibleIf(way === "report")}
          >
            <p>
              {data.auto
                ? fill(text.reportHelpAuto, { daily: format(data.auto.daily) })
                : text.reportHelp}
            </p>
            <Field
              id="count"
              label={text.reportCount}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_COUNT}
              step={1}
              required
              disabled={busy}
            />
            <SubmitButton disabled={busy}>
              {busy ? text.saving : text.saveReport}
            </SubmitButton>
          </form>

          <form
            // New values from the server replace the ones in the inputs
            key={JSON.stringify(data.auto)}
            method="post"
            onSubmit={submitAuto}
            aria-busy={busy}
            className="space-y-5"
            style={visibleIf(way === "auto")}
          >
            <p>
              {data.auto
                ? fill(data.auto.until ? text.autoOnUntil : text.autoOn, {
                    daily: format(data.auto.daily),
                    until: data.auto.until ?? "",
                  })
                : text.autoHelp}
            </p>
            <Field
              id="daily"
              label={text.autoCount}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_COUNT}
              step={1}
              defaultValue={data.auto?.daily}
              required
              disabled={busy}
            />
            <Field
              id="until"
              label={text.until}
              type="date"
              defaultValue={data.auto?.until}
              disabled={busy}
            />
            <SubmitButton disabled={busy}>
              {busy
                ? text.saving
                : data.auto
                  ? text.changeAuto
                  : text.startAuto}
            </SubmitButton>
            {data.auto && (
              <div className="text-center">
                <TextButton
                  disabled={busy}
                  onClick={() => send({ daily: null })}
                >
                  {text.stopAuto}
                </TextButton>
              </div>
            )}
          </form>
        </div>
        <div className="mt-4 min-h-[1lh] text-center">
          <ErrorText>{error}</ErrorText>
          {saved && <p role="status">{text.saved}</p>}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="type-section-title mb-4">{text.people}</h2>
        {data.people.length === 0 ? (
          <p>{text.nobody}</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-sm border-b border-[var(--border)]">
              <tr>
                <th className="py-3 px-3 font-medium">{text.name}</th>
                <th className="py-3 px-3 font-medium text-right">
                  {text.today}
                </th>
                <th className="py-3 px-3 font-medium text-right">{text.sum}</th>
                <th className="py-3 pl-8 font-medium hidden sm:table-cell">
                  {text.since}
                </th>
                <th className="py-3 pl-8 font-medium hidden sm:table-cell">
                  {text.last}
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.people.map((person) => (
                <tr
                  key={person.id}
                  id={person === own ? OWN_ROW : undefined}
                  className={`border-b border-[var(--border)] ${person === own ? "scroll-mt-40 font-semibold bg-[color-mix(in_srgb,var(--accent)_25%,transparent)] shadow-[inset_4px_0_0_var(--accent)]" : ""}`}
                >
                  <td className="py-3 px-3 break-words">
                    {person.name}
                    {person === own && text.you}{" "}
                    <WayBadge isAuto={person.isAuto} />
                  </td>
                  <td className="py-3 px-3 text-right">
                    {format(person.today)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {format(person.total)}
                  </td>
                  <td className="py-3 pl-8 hidden sm:table-cell">
                    {person.since}
                  </td>
                  <td className="py-3 pl-8 hidden sm:table-cell">
                    {person.last}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

/** How the numbers of a person come: from the website, or by hand. */
const WayBadge = ({ isAuto }: { isAuto: boolean }) => {
  const Icon = isAuto ? Repeat : Pencil;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-current text-xs font-normal whitespace-nowrap align-middle">
      <Icon aria-hidden="true" className="size-3" />
      {isAuto ? text.isAuto : text.isManual}
    </span>
  );
};

const Figure = ({ name, value }: { name: string; value: number }) => (
  <div>
    <dt className="text-sm text-[var(--muted-foreground)]">{name}</dt>
    <dd className="mt-1 text-2xl sm:text-3xl tabular-nums">{format(value)}</dd>
  </div>
);
