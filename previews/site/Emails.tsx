import { useState } from "react";
import type { ScheduleEvent } from "../../src/data/events";

export default function Emails({
  single,
  retreat,
}: {
  single: ScheduleEvent;
  retreat: ScheduleEvent;
}) {
  const [zh, toggle] = useState(false),
    [kind, select] = useState("mixed"),
    [decision, choose] = useState("");
  const t = (en: string, cn: string) => (zh ? cn : en);
  const staff = [
    "late",
    "cancel",
    "application",
    "volunteer",
    "addition",
  ].includes(kind);
  const overnight = kind === "application";
  const multi = ["mixed", "declined", "application"].includes(kind);
  const event = multi ? retreat : single;
  const title = t(
    event.title,
    multi ? "阿彌陀佛念佛七" : "新年祈願撞鐘暨十二小時持誦楞嚴咒",
  );
  const date = (offset: number) =>
    new Date(Date.parse(event.start) + offset * 86400000).toLocaleDateString(
      zh ? "zh-TW" : "en-AU",
      {
        timeZone: "UTC",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      },
    );
  const variants = {
    confirmed: t("Lunch confirmed", "午餐已確認"),
    pending: t("Lunch request received", "已收到午餐申請"),
    mixed: t(
      "Your lunches · 2 dates confirmed, 1 pending",
      "午餐登記 · 兩天已確認，一天待確認",
    ),
    approved: t("Your lunch request is confirmed", "您的午餐申請已確認"),
    declined: t("An update about your lunch request", "午餐申請通知"),

    late: t("Lunch request for 3 people", "三人午餐申請"),
    cancel: t("Lunch cancellation · 3 fewer lunches", "取消午餐 · 減少三份"),
    addition: t(
      "Volunteer lunch added · 1 more lunch",
      "義工新增午餐 · 增加一份",
    ),
    volunteer: t(
      "Volunteer lunch cancellation · 1 fewer lunch",
      "義工取消午餐 · 減少一份",
    ),
    application: t("Retreat application awaiting review", "法會住宿申請待審核"),
  };
  const [time, setTime] = useState("12:15");
  const change = ["cancel", "volunteer", "addition"].includes(kind);
  const subject = variants[kind as keyof typeof variants];
  const confirmed = multi
    ? [1, 2]
    : ["confirmed", "approved"].includes(kind)
      ? [0]
      : [];
  const pending = kind === "pending" || kind === "mixed";
  return (
    <main lang={zh ? "zh-Hant" : "en"}>
      <header>
        <h1>{t("Email previews", "電郵預覽")}</h1>
        <button onClick={() => toggle(!zh)}>{t("繁體中文", "English")}</button>
      </header>
      <nav>
        <select
          aria-label={t("Choose a sample", "選擇範例")}
          value={kind}
          onChange={(e) => {
            choose("");
            select(e.target.value);
          }}
        >
          {[false, true].map((isStaff) => (
            <optgroup
              key={String(isStaff)}
              label={
                isStaff
                  ? t("Organiser", "主辦人員")
                  : t("Day visitor", "日間訪客")
              }
            >
              {Object.entries(variants)
                .filter(
                  ([key]) =>
                    [
                      "late",
                      "cancel",
                      "application",
                      "volunteer",
                      "addition",
                    ].includes(key) === isStaff,
                )
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </nav>
      {change && (
        <p>
          <label>
            {t("Change made the day before lunch at ", "午餐前一天更改時間 ")}
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </p>
      )}
      <p>
        <small>
          {t(
            "Sample details only. No messages are sent and decisions are simulated.",
            "僅供預覽。未寄出任何電郵，所有操作均為模擬。",
          )}
        </small>
      </p>
      {change && time < "12:00" ? (
        <article>
          <div className="message" role="status">
            {t(
              "Before noon, the kitchen totals update without emailing the organiser.",
              "中午前的變更只更新廚房餐數，不會發送電郵給負責人。",
            )}
          </div>
        </article>
      ) : (
        <article>
          <div className="envelope">
            <strong>
              {subject}
              {staff && !overnight ? " · " + date(0) : ""}
            </strong>
            <small>
              {t("To", "收件人")} ·{" "}
              {staff ? t("Registration organiser", "登記負責人") : "Sarah Chen"}
            </small>
          </div>
          <div className="brand">Gold Coast Dharma Realm</div>
          <div className="message">
            {!staff ? (
              <>
                <p>{t("Dear Sarah,", "Sarah 您好，")}</p>
                <p>
                  {title}
                  <br />
                  <b>{t("3 people, including you", "包括您共三人")}</b>
                </p>
                {pending && (
                  <div className="summary waiting">
                    <strong>{t("Pending approval", "待確認")}</strong>
                    <div>{date(0)}</div>
                    <p>
                      {t(
                        "We’ll check with the kitchen and email you as soon as we know whether we can provide lunch that day.",
                        "我們會與廚房確認當天能否為您準備午餐，並盡快以電郵通知您。",
                      )}
                    </p>
                  </div>
                )}
                {kind === "declined" && (
                  <p>
                    {t(
                      "We’re sorry we can’t provide lunch on ",
                      "很抱歉，以下日期無法為您安排午餐：",
                    )}
                    {date(0)}.{" "}
                    {t(
                      "You’re still welcome to join the retreat that day. Your other lunches are confirmed.",
                      "當天仍歡迎您來參加法會。其他已確認的午餐不受影響。",
                    )}
                  </p>
                )}
                {confirmed.length > 0 && (
                  <>
                    <div className="summary">
                      <strong>{t("Lunch confirmed", "午餐已確認")}</strong>
                      {confirmed.map((i) => (
                        <div key={i}>{date(i)}</div>
                      ))}
                    </div>
                    <p>
                      {t(
                        "We look forward to welcoming you. Vegetarian lunch begins at 11 am. Please stay to help with clean-up until about 12:30 pm.",
                        "歡迎您蒞臨。素食午餐於上午十一時開始，餐後請協助清理，約中午十二時三十分結束。",
                      )}
                    </p>
                  </>
                )}
                <p>
                  {t(
                    "If your plans change, please let us know as early as you can so the kitchen can adjust the meal numbers.",
                    "如行程有變，請盡早通知我們，以便廚房調整餐食份數。",
                  )}
                </p>
                <a href={"/lunch/#manage=" + kind + (zh ? "&zh" : "")}>
                  {t("Manage my lunches", "管理午餐登記")}
                </a>
                <p>
                  <small>
                    {t(
                      "This link lets you change or cancel your lunches.",
                      "此連結可用來修改或取消登記。",
                    )}
                  </small>
                </p>
              </>
            ) : overnight ? (
              <>
                <h2>{t("New overnight application", "新住宿申請")}</h2>
                <p>{title}</p>
                <p>
                  {t(
                    "An application for two guests is ready to review.",
                    "有一份兩位來賓的住宿申請待審核。",
                  )}
                </p>
                <a href="/registration/#registrations">
                  {t("Review applications", "查看申請")}
                </a>
              </>
            ) : (
              <>
                <h2>{date(0)}</h2>
                {kind === "late" ? (
                  <>
                    <p>
                      {t(
                        "Sarah Chen has requested lunch for 3 people after the usual registration time.",
                        "Sarah Chen 在一般登記時間後申請三份午餐。",
                      )}
                    </p>
                    <div className="summary">
                      <div>{t("Confirmed portions", "已確認份數")} · 76</div>
                      <b>{t("If approved", "批准後")} · 79</b>
                    </div>
                    {!decision ? (
                      <>
                        <button
                          className="main"
                          onClick={() => choose("approve")}
                        >
                          {t("Approve", "批准")}
                        </button>
                        <button onClick={() => choose("decline")}>
                          {t("Decline", "婉拒")}
                        </button>
                      </>
                    ) : decision === "done" ? (
                      <p role="status">
                        {t(
                          "Preview complete. No changes were made.",
                          "預覽完成，未作任何更改。",
                        )}
                      </p>
                    ) : (
                      <div className="decision">
                        <p>
                          {decision === "approve"
                            ? t(
                                "Confirm 3 lunches and email Sarah?",
                                "確認三份午餐並通知 Sarah？",
                              )
                            : t(
                                "Decline 3 lunches and email Sarah?",
                                "婉拒三份午餐並通知 Sarah？",
                              )}
                        </p>
                        <button className="main" onClick={() => choose("done")}>
                          {t("Confirm", "確認")}
                        </button>
                        <button onClick={() => choose("")}>
                          {t("Cancel", "取消")}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="summary">
                    <p>{subject}</p>
                    <strong>
                      {t("Updated portions to prepare", "更新後應備份數")} ·{" "}
                      {kind === "cancel" ? 73 : kind === "addition" ? 77 : 75}
                    </strong>
                  </div>
                )}
                <p>
                  <a href="/registration/">
                    {t("View kitchen", "查看廚房餐數")}
                  </a>
                </p>
              </>
            )}
            <p>
              {staff
                ? t("Amituofo,", "阿彌陀佛，")
                : t("With thanks,", "感恩，")}
              <br />
              Gold Coast Dharma Realm
            </p>
          </div>
        </article>
      )}
    </main>
  );
}
