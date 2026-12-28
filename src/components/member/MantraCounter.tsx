import { useState, type FormEvent } from "react";
import type { MemberOverview } from "../../lib/members/mantra-service";
import { callApi } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

const format = (value: number) => value.toLocaleString("en-US");
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function MantraCounter({ initial }: { initial: MemberOverview }) {
  const [data, setData] = useState(initial);
  const [saved, setSaved] = useState<"report" | "auto" | null>(null);
  const report = useAction();
  const auto = useAction();
  const busy = report.busy || auto.busy;

  const own = data.people.find((person) => person.id === data.id);
  const percent = Math.min(100, (data.total / data.goal) * 100);

  const send = (form: "report" | "auto", input: object) => {
    setSaved(null);
    void (form === "report" ? report : auto).run(async () => {
      const result = await callApi<MemberOverview>(`mantra-${form}`, {
        ...input,
        zone: zone(),
      });
      setData(result);
      setSaved(form);
    });
  };

  const submitReport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send("report", { count: Number(form.get("count")) });
  };

  const submitAuto = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send("auto", {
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

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section>
          <h2 className="type-section-title mb-2">回報今天的遍數</h2>
          <p className="mb-6">
            您今天的遍數是 {format(own?.today ?? 0)}，累計{" "}
            {format(own?.total ?? 0)}。同一天再次回報，會取代先前的數字。
          </p>
          <form
            method="post"
            onSubmit={submitReport}
            aria-busy={report.busy}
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
            <ErrorText>{report.error}</ErrorText>
            {saved === "report" && <p role="status">已儲存。</p>}
            <SubmitButton disabled={busy}>
              {report.busy ? "正在儲存…" : "儲存今天的遍數"}
            </SubmitButton>
          </form>
        </section>

        <section>
          <h2 className="type-section-title mb-2">每日自動計數</h2>
          <p className="mb-6">
            {data.auto
              ? `目前每天自動加 ${format(data.auto.daily)} 遍${data.auto.until ? `，到 ${data.auto.until} 為止` : ""}。`
              : "設定一次，網站每天自動加上這個遍數。您回報當天的遍數時，以回報的數字為準。"}
          </p>
          <form
            // New values from the server replace the ones in the inputs
            key={JSON.stringify(data.auto)}
            method="post"
            onSubmit={submitAuto}
            aria-busy={auto.busy}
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
            <ErrorText>{auto.error}</ErrorText>
            {saved === "auto" && <p role="status">已儲存。</p>}
            <SubmitButton disabled={busy}>
              {auto.busy
                ? "正在儲存…"
                : data.auto
                  ? "更改自動計數"
                  : "開始自動計數"}
            </SubmitButton>
            {data.auto && (
              <TextButton
                disabled={busy}
                onClick={() => send("auto", { daily: null })}
              >
                停止自動計數
              </TextButton>
            )}
          </form>
        </section>
      </div>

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
