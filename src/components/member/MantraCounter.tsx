import { useState, type FormEvent } from "react";
import type { MemberOverview } from "../../lib/members/mantra-service";
import { callApi } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

const format = (value: number) => value.toLocaleString("en-US");
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

type Way = "report" | "auto";
const WAYS: [Way, string][] = [
  ["report", "手動回報"],
  ["auto", "每日自動計數"],
];

export function MantraCounter({ initial }: { initial: MemberOverview }) {
  const [data, setData] = useState(initial);
  // Only one form is on the page, so that nobody fills in both by mistake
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
        <Figure name="總遍數" value={data.total} />
        <Figure name="今日遍數" value={data.today} />
        <Figure name="共修目標" value={data.goal} />
      </dl>
      <div className="mt-6">
        <div
          role="progressbar"
          aria-label="共修進度"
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
        <p className="mt-2 text-sm">已完成 {percent.toFixed(1)}%</p>
      </div>

      <section className="mt-12 max-w-xl">
        <h2 className="type-section-title mb-2">我的遍數</h2>
        <p className="mb-6">
          今天 {format(own?.today ?? 0)}，累計 {format(own?.total ?? 0)}
        </p>
        <fieldset disabled={busy} className="mb-6">
          <legend className="text-sm mb-2">選擇一種方式</legend>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--card)]">
            {WAYS.map(([value, label]) => (
              <label
                key={value}
                className={`min-h-11 px-3 flex items-center justify-center text-center rounded-md cursor-pointer ${way === value ? "bg-dark-bg text-dark-text" : ""} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:opacity-60`}
              >
                <input
                  type="radio"
                  name="way"
                  value={value}
                  checked={way === value}
                  onChange={() => choose(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {way === "report" ? (
          <div key="report">
            <p className="mb-6">
              {data.auto
                ? `您的每日自動計數（${format(data.auto.daily)} 遍）仍在進行。在這裡回報，只會取代今天的數字。`
                : "同一天再次回報，會取代先前的數字。"}
            </p>
            <form
              method="post"
              onSubmit={submitReport}
              aria-busy={busy}
              className="space-y-5"
            >
              <Field
                id="count"
                label="今天的遍數"
                type="number"
                inputMode="numeric"
                min={0}
                max={10_000}
                step={1}
                required
                disabled={busy}
              />
              <ErrorText>{error}</ErrorText>
              {saved && <p role="status">已儲存。</p>}
              <SubmitButton disabled={busy}>
                {busy ? "正在儲存…" : "儲存今天的遍數"}
              </SubmitButton>
            </form>
          </div>
        ) : (
          <div key="auto">
            <p className="mb-6">
              {data.auto
                ? `目前每天自動加 ${format(data.auto.daily)} 遍${data.auto.until ? `，到 ${data.auto.until} 為止` : ""}。您不需要每天回報。`
                : "設定一次，網站每天自動加上這個遍數。您不需要每天回報。"}
            </p>
            <form
              // New values from the server replace the ones in the inputs
              key={JSON.stringify(data.auto)}
              method="post"
              onSubmit={submitAuto}
              aria-busy={busy}
              className="space-y-5"
            >
              <Field
                id="daily"
                label="每天的遍數"
                type="number"
                inputMode="numeric"
                min={1}
                max={10_000}
                step={1}
                defaultValue={data.auto?.daily}
                required
                disabled={busy}
              />
              <Field
                id="until"
                label="結束日期（可以不填）"
                type="date"
                defaultValue={data.auto?.until}
                disabled={busy}
              />
              <ErrorText>{error}</ErrorText>
              {saved && <p role="status">已儲存。</p>}
              <SubmitButton disabled={busy}>
                {busy
                  ? "正在儲存…"
                  : data.auto
                    ? "更改自動計數"
                    : "開始自動計數"}
              </SubmitButton>
              {data.auto && (
                <TextButton
                  disabled={busy}
                  onClick={() => send({ daily: null })}
                >
                  停止自動計數
                </TextButton>
              )}
            </form>
          </div>
        )}
      </section>

      <section className="mt-14">
        <h2 className="type-section-title mb-4">共修名單</h2>
        {data.people.length === 0 ? (
          <p>還沒有人回報。您可以成為第一位。</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-sm border-b border-[var(--border)]">
              <tr>
                <th className="py-3 pr-3 font-medium">姓名</th>
                <th className="py-3 px-3 font-medium text-right">今日</th>
                <th className="py-3 pl-3 font-medium text-right">累計</th>
                <th className="py-3 pl-8 font-medium hidden sm:table-cell">
                  開始日期
                </th>
                <th className="py-3 pl-8 font-medium hidden sm:table-cell">
                  最近日期
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.people.map((person) => (
                <tr
                  key={person.id}
                  className={`border-b border-[var(--border)] ${person.id === data.id ? "bg-[var(--card)]" : ""}`}
                >
                  <td className="py-3 pr-3 break-words">
                    {person.name}
                    {person.id === data.id && "（您）"}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {format(person.today)}
                  </td>
                  <td className="py-3 pl-3 text-right">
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

const Figure = ({ name, value }: { name: string; value: number }) => (
  <div>
    <dt className="text-sm text-[var(--muted-foreground)]">{name}</dt>
    <dd className="mt-1 text-2xl sm:text-3xl tabular-nums">{format(value)}</dd>
  </div>
);
