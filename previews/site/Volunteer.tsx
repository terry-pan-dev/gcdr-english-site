import { useEffect, useState } from "react";
import "./forms.css";

type Plan = {
  name: string;
  last: string;
  version: number;
  guests: Record<string, number>;
  dates: string[];
  weekly: number[];
  start: string;
  end?: string;
  stay?: { from: number; until: number | null; meals: number[] };
  away: [string, string][];
  zh: boolean;
};
const storageKey = "gcdr.preview.volunteer.v1";
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
const weekday = (day: string) => (new Date(day).getUTCDay() + 6) % 7;
function regular(p: Plan, d: string) {
  const i = (Date.parse(d) - Date.UTC(2026, 11, 5)) / 86400000;
  return Boolean(
    (d >= p.start && (!p.end || d <= p.end) && p.weekly.includes(weekday(d))) ||
    (p.stay &&
      i >= p.stay.from &&
      (p.stay.until === null || i <= p.stay.until) &&
      p.stay.meals.includes(0)),
  );
}
function active(p: Plan, d: string) {
  return (
    (p.dates.includes(d) || regular(p, d)) &&
    !p.away.some(([a, b]) => a && a <= d && d <= (b || a))
  );
}
export default function Volunteer() {
  const today = "2026-12-05";
  const [deadline, setDeadline] = useState({ cutoff: 720, before: 1 });
  useEffect(() => {
    if (!document.documentElement.dataset.connected) return;
    fetch("/preview-book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "settings" }),
    })
      .then((r) => r.json())
      .then(setDeadline)
      .catch(() => {});
  }, []);
  const cutoffText =
    String(Math.floor(deadline.cutoff / 60)).padStart(2, "0") +
    ":" +
    String(deadline.cutoff % 60).padStart(2, "0");
  const empty: Plan = {
    name: "",
    last: "",
    version: 0,
    guests: {},
    dates: [],
    weekly: [],
    start: today,
    away: [],
    zh: false,
  };
  const [plan, set] = useState(empty),
    [saved, store] = useState<Plan | null>(null),
    [edit, editing] = useState(true);
  const [adding, showCalendar] = useState(false);
  const [busy, waiting] = useState(false);
  const [access, unlock] = useState(false),
    [remember, rememberMe] = useState(false),
    [error, warn] = useState(""),
    [week, page] = useState(0);
  const t = (a: string, b: string) => (plan.zh ? b : a);
  const update = (p: Partial<Plan>) => {
    set({ ...plan, ...p });
    warn("");
  };
  async function request(name: string, last: string, record?: Plan) {
    const response = await fetch("/preview-volunteer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        last,
        plan: record,
        version: record?.version,
      }),
    });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
  async function lookup(
    name: string,
    last: string,
    zh: boolean,
    previous?: Plan,
  ) {
    if (!name.trim() || !last.trim()) {
      warn(t("Please enter both names.", "請輸入名字及姓氏。"));
      return;
    }
    waiting(true);
    try {
      const found = await request(name, last);
      const source: Plan = found ?? previous ?? empty;
      const current = {
        ...source,
        name: name.trim(),
        last: last.trim(),
        zh,
        version: found?.version ?? 0,
        guests: Object.fromEntries(
          Object.entries(source.guests ?? {}).filter(([d]) => d >= today),
        ),
        dates: source.dates.filter((d) => d >= today),
        away: source.away.filter(([a, b]) => (b || a) >= today),
      };
      set(current);
      store(found || previous ? current : null);
      editing(!found && !previous);
      unlock(true);
      warn("");
    } catch {
      warn(
        t(
          "We couldn’t check your lunches. Please try again.",
          "暫時無法查詢午餐，請再試。",
        ),
      );
    } finally {
      waiting(false);
    }
  }
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (value?.name && typeof value.name === "string") {
        if (
          value.last &&
          [value.dates, value.weekly, value.away].every(Array.isArray)
        ) {
          rememberMe(true);
          void lookup(value.name, value.last, value.zh, value);
        } else set({ ...empty, name: value.name });
      }
    } catch {}
  }, []);
  const format = (d: string) =>
    new Date(d).toLocaleDateString(plan.zh ? "zh-TW" : "en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const days = Array.from({ length: 7 }, (_, i) => shift(today, 7 * week + i));
  const names = t("Mon Tue Wed Thu Fri Sat Sun", "一 二 三 四 五 六 日").split(
    " ",
  );
  function toggle(d: string) {
    const away = plan.away.flatMap(([a, b]): [string, string][] => {
      if (!a || d < a || d > (b || a)) return [[a, b]];
      const parts: [string, string][] = [];
      if (a < d) parts.push([a, shift(d, -1)]);
      if (d < (b || a)) parts.push([shift(d, 1), b]);
      return parts;
    });
    const dates = plan.dates.filter((x) => x !== d);
    const recurring = regular(plan, d);
    if (active(plan, d)) {
      if (recurring) away.push([d, ""]);
    } else if (!recurring) dates.push(d);
    const guests = { ...plan.guests };
    if (active(plan, d)) delete guests[d];
    update({ dates: dates.sort(), away, guests });
  }
  function forget() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      warn(
        t(
          "Please clear this browser’s saved site data.",
          "請清除此瀏覽器的網站資料。",
        ),
      );
      return;
    }
    set({ ...empty, zh: plan.zh });
    store(null);
    editing(true);
    unlock(false);
    rememberMe(false);
    showCalendar(false);
    page(0);
    warn("");
  }
  async function save() {
    const current = {
      ...plan,
      name: plan.name.trim(),
      start: plan.start || today,
    };
    if (!current.name) {
      warn(t("Please enter your first name.", "請輸入名字。"));
      return;
    }
    const missing = guestDays.find((d) => !active({ ...current, away: [] }, d));
    if (missing) {
      warn(
        t(
          "Please select your own lunch or remove guests for ",
          "請選擇自己的午餐或移除訪客 ",
        ) + format(missing),
      );
      return;
    }
    if (
      !saved &&
      !current.weekly.length &&
      !current.dates.some((d) => active(current, d))
    ) {
      warn(
        t(
          "Please choose a lunch date or regular day.",
          "請選擇用餐日期或固定日子。",
        ),
      );
      return;
    }
    waiting(true);
    try {
      const result = await request(current.name, current.last, current);
      current.version = result.version;
    } catch (e) {
      warn(
        e instanceof Error && e.message === "409"
          ? t(
              "This schedule changed elsewhere. Please reload before editing.",
              "其他裝置已修改此安排，請重新載入。",
            )
          : t(
              "Your changes weren’t saved. Please try again.",
              "未能儲存，請再試。",
            ),
      );
      return;
    } finally {
      waiting(false);
    }
    try {
      if (remember) localStorage.setItem(storageKey, JSON.stringify(current));
      else localStorage.removeItem(storageKey);
      warn("");
    } catch {
      warn(
        t(
          "This browser couldn’t save your details. You can still use this page until you close it.",
          "此瀏覽器未能儲存資料。您仍可使用本頁直至關閉。",
        ),
      );
    }
    showCalendar(false);
    set(current);
    store(current);
    editing(false);
    window.scrollTo(0, 0);
  }
  const navigation = (
    <div className="bar">
      <button
        type="button"
        disabled={!week}
        onClick={() => page(week - 1)}
        aria-label={t("Previous week", "上週")}
      >
        ‹
      </button>
      <b className="week-range">
        {format(days[0])} – {format(days[6])}
      </b>
      <button
        type="button"
        aria-label={t("Next week", "下週")}
        onClick={() => page(week + 1)}
      >
        ›
      </button>
    </div>
  );
  const guestDays = Object.keys(plan.guests).sort();
  const guestDaysCount = (d: string) =>
    t(
      plan.guests[d] + (plan.guests[d] === 1 ? " guest" : " guests"),
      plan.guests[d] + " 位訪客",
    );
  const upcoming = plan.dates.filter(
    (d) => active(plan, d) && !regular(plan, d),
  );
  return (
    <main className="gc-form" lang={plan.zh ? "zh-Hant" : "en"}>
      <div className="intro">
        <div className="bound">
          <div className="bar">
            <small>
              {t(
                "Preview · Today is 5 December 2026 · Use a fictional name",
                "預覽 · 今天為2026年12月5日 · 請使用虛構姓名",
              )}
            </small>
            <button onClick={() => update({ zh: !plan.zh })}>
              {t("繁體中文", "English")}
            </button>
          </div>
          <h1 className="type-page-title">
            {t("Volunteer lunches", "義工午餐")}
          </h1>
          <p>
            {t(
              "Let us know when you’ll join us so the kitchen can prepare the right amount of food.",
              "請告知我們您會在哪些日子留下用午餐，以便廚房準備適量的餐食。",
            )}
          </p>
        </div>
      </div>
      <div className="bound content">
        {!access ? (
          <form
            key="lookup"
            onSubmit={(e) => {
              e.preventDefault();
              void lookup(plan.name, plan.last, plan.zh);
            }}
          >
            <div className="two">
              <label>
                {t("First name", "名字")}
                <input
                  name="first"
                  required
                  maxLength={100}
                  autoComplete="given-name"
                  value={plan.name}
                  disabled={busy}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <label>
                {t("Last name", "姓氏")}
                <input
                  name="last"
                  required
                  maxLength={100}
                  autoComplete="family-name"
                  value={plan.last}
                  disabled={busy}
                  onChange={(e) => update({ last: e.target.value })}
                />
              </label>
            </div>
            <p>
              {t(
                "Use the same name each time to find your lunches.",
                "請每次使用相同姓名查詢午餐安排。",
              )}
            </p>
            <button className="primary" disabled={busy}>
              {busy ? t("Checking…", "查詢中…") : t("Continue", "繼續")}
            </button>
          </form>
        ) : (
          <form
            key="schedule"
            onSubmit={(e) => {
              e.preventDefault();
              if (edit) save();
            }}
          >
            <div className="bar">
              <h2>
                {plan.name} {plan.last}
              </h2>
              {edit ? (
                <button type="button" disabled={busy} onClick={forget}>
                  {t("Back", "返回")}
                </button>
              ) : (
                <button
                  type="button"
                  className="primary"
                  onClick={() => editing(true)}
                >
                  {t("Edit registration", "修改登記")}
                </button>
              )}
            </div>
            <fieldset
              style={{ border: 0, padding: 0, minWidth: 0 }}
              disabled={busy}
            >
              {edit && (
                <p>
                  {deadline.cutoff !== 720 || deadline.before !== 1
                    ? t(
                        "Please add or change lunches before " +
                          cutoffText +
                          (deadline.before
                            ? " (" + deadline.before + " days in advance)."
                            : " on the day."),
                        "請於用餐前 " +
                          deadline.before +
                          " 天 " +
                          cutoffText +
                          " 之前登記或修改。",
                      )
                    : t(
                        "Please add or change lunches before noon the day before so the kitchen knows how much to prepare.",
                        "請於用餐前一天中午前登記或修改，以便廚房準備。",
                      )}
                </p>
              )}
              {navigation}
              <div className="lunch-week">
                {days.map((d) => (
                  <button
                    type="button"
                    key={d}
                    disabled={!edit}
                    aria-label={format(d)}
                    aria-pressed={active(plan, d)}
                    onClick={() => toggle(d)}
                  >
                    <span>{names[weekday(d)]}</span>
                    <b>{Number(d.slice(-2))}</b>
                    <span>{active(plan, d) ? "✓" : " "}</span>
                  </button>
                ))}
              </div>
              {edit && (
                <small>
                  {t(
                    "Tap a date to add or remove lunch.",
                    "點選日期以登記或取消午餐。",
                  )}
                </small>
              )}
              {week > 0 && (
                <button type="button" onClick={() => page(0)}>
                  {t("Today", "今天")}
                </button>
              )}
              {upcoming.length > 0 && (
                <p>
                  {t("Individual dates", "個別日期")} ·{" "}
                  {upcoming.map(format).join(", ")}
                </p>
              )}
              {edit ? (
                <>
                  <details open={plan.weekly.length > 0 || undefined}>
                    <summary>{t("Regular days", "固定日子")}</summary>
                    <div className="options">
                      {names.map((name, i) => (
                        <label key={i}>
                          <input
                            type="checkbox"
                            checked={plan.weekly.includes(i)}
                            onChange={(e) =>
                              update({
                                weekly: e.target.checked
                                  ? [...plan.weekly, i].sort()
                                  : plan.weekly.filter((n) => n !== i),
                              })
                            }
                          />
                          {name}
                        </label>
                      ))}
                    </div>
                    {!!plan.weekly.length && (
                      <label>
                        {t("Starting from", "開始日期")}
                        <input
                          type="date"
                          required
                          value={plan.start}
                          onChange={(e) => update({ start: e.target.value })}
                        />
                      </label>
                    )}
                  </details>
                  <details open={plan.away.length > 0 || undefined}>
                    <summary>{t("Dates away", "外出日期")}</summary>
                    {plan.away.map(([a, b], i) => (
                      <div key={i}>
                        <div className="two">
                          <label>
                            {t("From", "由")}
                            <input
                              type="date"
                              required
                              value={a}
                              onChange={(e) =>
                                update({
                                  away: plan.away.map((x, j) =>
                                    j === i ? [e.target.value, b] : x,
                                  ),
                                })
                              }
                            />
                          </label>
                          <label>
                            {t("Until (optional)", "至（選填）")}
                            <input
                              type="date"
                              min={a}
                              value={b}
                              onChange={(e) =>
                                update({
                                  away: plan.away.map((x, j) =>
                                    j === i ? [a, e.target.value] : x,
                                  ),
                                })
                              }
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              away: plan.away.filter((_, j) => j !== i),
                            })
                          }
                        >
                          {t("Remove", "移除")}
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => update({ away: [...plan.away, ["", ""]] })}
                    >
                      + {t("Add dates away", "新增外出日期")}
                    </button>
                  </details>
                  <details open={guestDays.length > 0 || undefined}>
                    <summary>{t("Bringing guests", "攜帶訪客")}</summary>
                    {!adding ? (
                      <>
                        {guestDays.map((d) => (
                          <p key={d}>
                            {format(d)} · {guestDaysCount(d)}
                          </p>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            if (guestDays.length)
                              page(
                                Math.floor(
                                  (Date.parse(guestDays[0]) -
                                    Date.parse(today)) /
                                    604800000,
                                ),
                              );
                            showCalendar(true);
                          }}
                        >
                          +{" "}
                          {guestDays.length
                            ? t("Add or change guests", "新增或修改訪客")
                            : t("Add guests", "新增訪客")}
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          {t(
                            "Enter the number of guests for each day, excluding yourself. Clear a number to remove guests.",
                            "請填寫每天的訪客人數，不包括自己。清空數字即可取消。",
                          )}
                        </p>
                        {navigation}
                        <div className="lunch-week guest-days">
                          {days.map((d) => (
                            <label key={d}>
                              {names[weekday(d)]}
                              <b>{Number(d.slice(-2))}</b>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                aria-label={
                                  t("Guests on ", "訪客人數 ") + format(d)
                                }
                                value={plan.guests[d] ?? ""}
                                onChange={(e) => {
                                  const guests = { ...plan.guests };
                                  const n = e.target.valueAsNumber;
                                  if (Number.isSafeInteger(n) && n > 0)
                                    guests[d] = n;
                                  else if (!e.target.value || n === 0)
                                    delete guests[d];
                                  else return;
                                  update({ guests });
                                }}
                              />
                            </label>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => showCalendar(false)}
                        >
                          {t("Done", "完成")}
                        </button>
                      </>
                    )}
                  </details>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => rememberMe(e.target.checked)}
                    />
                    {t(
                      "Remember my name and lunch dates on this device. Leave unticked on a shared device.",
                      "在此裝置記住我的名字和午餐日期。共用裝置請勿勾選。",
                    )}
                  </label>
                  <div className="bar">
                    {saved && (
                      <button
                        type="button"
                        onClick={() => {
                          set(saved);
                          try {
                            rememberMe(!!localStorage.getItem(storageKey));
                          } catch {
                            rememberMe(false);
                          }
                          editing(false);
                          warn("");
                        }}
                      >
                        {t("Cancel", "取消")}
                      </button>
                    )}
                    <button className="primary" type="submit">
                      {t("Save lunches", "儲存午餐安排")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {plan.weekly.length > 0 && (
                    <p>
                      {t("Every week", "每週")} ·{" "}
                      {plan.weekly.map((i) => names[i]).join(", ")} ·{" "}
                      {format(plan.start)}
                    </p>
                  )}
                  {plan.away.map(([a, b], i) => (
                    <p key={i}>
                      {t("Away", "外出")} · {format(a)}
                      {b && " – " + format(b)}
                    </p>
                  ))}
                  {guestDays.map((d) => (
                    <p key={d}>
                      {format(d)} · {guestDaysCount(d)}
                    </p>
                  ))}
                  {(plan.weekly.length > 0 || upcoming.length > 0) && (
                    <p>
                      {t(
                        "We look forward to seeing you soon!",
                        "期待很快與您見面！",
                      )}
                    </p>
                  )}
                </>
              )}
            </fieldset>
          </form>
        )}
        <p role="alert">{error}</p>
      </div>
    </main>
  );
}
