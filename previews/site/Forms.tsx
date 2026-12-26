import { useRef, useState, useEffect } from "react";
import { getToday, type ScheduleEvent } from "../../src/data/events";
import "./forms.css";

const shift = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10);
const clock = (s: string) =>
  s
    ? (Number(s.slice(0, 2)) % 12 || 12) +
      s.slice(2) +
      (Number(s.slice(0, 2)) >= 12 ? " pm" : " am")
    : "";
export default function RetreatPage({
  retreats,
}: {
  retreats: ScheduleEvent[];
}) {
  const [id, setId] = useState(retreats.at(-1)?.id);
  const event = retreats.find((e) => e.id === id);
  if (!event) return <p>There are no open retreat applications.</p>;
  return (
    <>
      {retreats.length > 1 && (
        <label>
          Preview retreat
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {retreats.map((e) => (
              <option value={e.id} key={e.id}>
                {e.title} · {e.start}
              </option>
            ))}
          </select>
        </label>
      )}
      <Forms key={id} retreat={event} />
    </>
  );
}
function Forms({ retreat: r }: { retreat: ScheduleEvent }) {
  const [zh, language] = useState(false),
    [step, go] = useState(0),
    [done, finish] = useState(false);
  const [others, change] = useState<number[]>([]),
    nextId = useRef(1);
  const [receipt, view] = useState(false);
  const [arrival, arrive] = useState(r ? shift(r.start, -1) : ""),
    [departure, leave] = useState(r?.end ?? r?.start ?? "");
  const [photo, preview] = useState(""),
    [error, fail] = useState(""),
    [answers, save] = useState(new FormData());
  const form = useRef<HTMLFormElement>(null),
    top = useRef<HTMLDivElement>(null);
  const t = (a: string, b: string) => (zh ? b : a);
  const date = (iso: string) =>
    iso
      ? new Date(iso).toLocaleDateString(zh ? "zh-TW" : "en-AU", {
          weekday: "short",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : "";
  const text = (name: string) => String(answers.get(name) ?? "");
  const meals = [
    t("Breakfast", "早餐"),
    t("Lunch", "午餐"),
    t("Dinner", "晚餐"),
  ];
  const periods = [
    t("Arrival day", "抵達當日需用餐"),
    t("Each day between arrival and departure", "抵達與離開之間的每一天"),
    t("Departure day", "離開當日需用餐"),
  ];
  const steps = [
    t("Your stay", "住宿安排"),
    t("Your details", "個人資料"),
    t("Accompanying guests", "同行人員"),
    t("Health & background", "健康及佛教背景"),
    t("Emergency contact", "緊急聯絡人"),
    t("Review & apply", "確認及提交"),
  ];
  const title = t("Retreat application", "法會住宿申請");
  const names = [0, ...others];
  useEffect(() => {
    document.documentElement.lang = zh ? "zh-Hant" : "en";
    fail("");
  }, [zh]);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  function move(i: number) {
    fail("");
    go(i);
    top.current?.scrollIntoView({ block: "start" });
  }
  const optional = t(" (optional)", "（選填）");
  const field = (
    name: string,
    label: string,
    type = "text",
    required = true,
  ) => (
    <label>
      {label}
      {!required &&
        (["refuge", "five", "bodhi"].includes(name)
          ? t(" (if applicable)", "（如適用）")
          : optional)}
      <input
        name={name}
        type={type}
        required={required}
        max={type === "date" ? getToday() : undefined}
      />
    </label>
  );
  const notes = (name: string, label: string) => (
    <label>
      {label}
      {name !== "practice" ? (
        optional
      ) : (
        <small style={{ display: "block", marginTop: 6 }}>
          {t(
            "If you’re just starting out, you can simply write “I’m new to this”.",
            "若您是初學者，寫「我是初學者」就可以了。",
          )}
        </small>
      )}
      <textarea required={name === "practice"} name={name} rows={3} />
    </label>
  );
  function choices(id: number) {
    return (
      <div className="mealbox">
        <h3>{t("Meals", "用餐")}</h3>
        <p>
          {t(
            "Breakfast is usually 6–6:45 am, lunch 11 am–noon and dinner 4:30–5:15 pm. Choose meals that fit your arrival and departure times.",
            "早餐通常為上午六時至六時四十五分，午餐十一時至中午十二時，晚餐下午四時三十分至五時十五分。請按抵達及離開時間勾選餐次。",
          )}
        </p>
        {[0, 2, 1].map((i) =>
          i === 1 && departure <= shift(arrival || getToday(), 1) ? null : (
            <fieldset key={i}>
              <legend>{periods[i]}</legend>
              <div className="options">
                {meals.map((m, j) => (
                  <label key={j}>
                    <input type="checkbox" name={id + "meal" + i} value={j} />
                    {m}
                  </label>
                ))}
              </div>
            </fieldset>
          ),
        )}
      </div>
    );
  }
  function personal(id: number) {
    return (
      <>
        {field("name" + id, t("Full name in English or Chinese", "中英文姓名"))}
        <div className="two">
          <label>
            {t("Gender for room allocation", "性別（住宿安排）")}
            <select name={"gender" + id} required defaultValue="">
              <option value="">{t("Please select", "請選擇")}</option>
              <option value="f">{t("Female", "女")}</option>
              <option value="m">{t("Male", "男")}</option>
              <option value="o">{t("Other", "其他")}</option>
            </select>
          </label>
          {field("dob" + id, t("Date of birth", "出生日期"), "date")}
        </div>
      </>
    );
  }
  const [saving, setSaving] = useState(false);
  const [applicationId, setApplicationId] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const current = e.currentTarget;
    for (const input of current.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(
      "section:not([hidden]) input,section:not([hidden]) select,section:not([hidden]) textarea",
    )) {
      if (
        !input.checkValidity() ||
        (input.required && input.type !== "file" && !input.value.trim())
      ) {
        input.closest("details")?.setAttribute("open", "");
        input.focus();
        fail(
          t(
            "Please complete the highlighted field before continuing.",
            "請先填妥所選欄位。",
          ),
        );
        input.setAttribute("aria-invalid", "true");
        return;
      }
    }
    if (r && step === 1 && !photo) {
      fail(t("Please choose a photograph.", "請選擇照片。"));
      return;
    }
    const data = new FormData(current);
    data.delete("photo");
    save(data);
    if (step < steps.length - 1) move(step + 1);
    else {
      if (saving) return;
      setSaving(true);
      try {
        const read = (key: string) => String(data.get(key) ?? "").trim();
        const dayIndex = (date: string) =>
          (Date.parse(date) - Date.UTC(2026, 11, 5)) / 86400000;
        const record = {
          ...Object.fromEntries(
            [
              "email",
              "phone",
              "health",
              "practice",
              "remarks",
              "address",
              "occupation",
              "nationality",
              "dharma",
              "refuge",
              "five",
              "bodhi",
              "emergencyEmail",
            ].map((k) => [k, read(k)]),
          ),
          eventId: r.id,
          from: dayIndex(arrival),
          to: dayIndex(departure),
          time: clock(read("time")),
          leave: clock(read("leave")),
          contact: [read("contact"), read("relationship")].join(" · "),
          emergency: read("emergencyPhone"),
          guests: names.map((id) => [
            read("name" + id),
            ({ f: "Female", m: "Male", o: "Other" } as Record<string, string>)[
              read("gender" + id)
            ],
            new Date(read("dob" + id)).toLocaleDateString("en-AU", {
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
            ...[0, 1, 2].map((i) =>
              data
                .getAll(id + "meal" + i)
                .map((x) => "BLD"[Number(x)])
                .join(""),
            ),
            ["Photos permitted", "Group photos only", "No photos"][
              Number(read("consent" + id))
            ],
          ]),
        };
        const response = await fetch("/preview-stay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "apply", record }),
        });
        if (!response.ok) throw Error();
        setApplicationId((await response.json()).id);
      } catch {
        fail(
          t(
            "Couldn’t save the preview application. Please check the preview server and try again.",
            "未能儲存預覽申請，請檢查預覽伺服器並重試。",
          ),
        );
        return;
      } finally {
        setSaving(false);
      }
      finish(true);
      move(step);
    }
  }
  const consentOptions = [
    t("I consent to publication.", "同意刊登。"),
    t(
      "Group photos only, without naming or tagging me.",
      "只同意團體照，請勿公開姓名或標註。",
    ),
    t("I do not consent to publication.", "不同意刊登。"),
  ];
  const duties = t(
    "Helping with monastery duties for a short time each day is part of community life and spiritual practice. Guests are encouraged to help according to their health and physical ability.",
    "每天撥出少許時間護持道場，是共住生活與修行的一部分。鼓勵大家依健康狀況與體力隨分參與。",
  );
  const fee = t(
    "The accommodation and meals fee is A$50 per person per night, payable on arrival.",
    "住宿及膳食費為每人每晚澳幣五十元，於報到時繳付。",
  );
  const unknown = t("To be confirmed", "待確認");
  const review = (
    <div className="review-data">
      <h3>{t("Your stay", "住宿安排")}</h3>
      <p>
        {t("Arrival", "抵達")} · {date(arrival)} ·{" "}
        {clock(text("time")) || unknown}
        <br />
        {t("Departure", "離開")} · {date(departure)} ·{" "}
        {clock(text("leave")) || unknown}
      </p>
      {names.map((id) => (
        <div className="guest" key={id}>
          <h3>{text("name" + id)}</h3>
          <p>
            {date(text("dob" + id))} ·{" "}
            {
              (
                {
                  f: t("Female", "女"),
                  m: t("Male", "男"),
                  o: t("Other", "其他"),
                } as Record<string, string>
              )[text("gender" + id)]
            }
          </p>
          {id === 0 && photo && (
            <img
              className="portrait"
              src={photo}
              alt={t("Selected photo", "所選照片")}
            />
          )}
          {[0, 2, 1].map((i) =>
            i === 1 && departure <= shift(arrival || getToday(), 1) ? null : (
              <p key={i}>
                {periods[i]} ·{" "}
                {answers
                  .getAll(id + "meal" + i)
                  .map((v) => meals[Number(v)])
                  .join(", ") || t("None", "無")}
              </p>
            ),
          )}
          {done && (
            <p>
              {t("Photography", "攝影")} ·{" "}
              {consentOptions[Number(text("consent" + id))]}
            </p>
          )}
        </div>
      ))}
      <dl>
        {Object.entries({
          dharma: t("Dharma name", "法名"),
          email: t("Email", "電郵"),
          phone: t("Phone", "電話"),
          address: t("Address", "地址"),
          nationality: t("Nationality", "國籍"),
          occupation: t("Occupation", "職業"),
          health: t("Health and special needs", "健康及特殊需要"),
          refuge: t("Refuge", "皈依"),
          five: t("Five Precepts", "五戒"),
          bodhi: t("Bodhisattva Precepts", "菩薩戒"),
          practice: t("Buddhist background and practice", "佛教背景及修行"),
          remarks: t("Remarks", "備註"),
          contact: t("Emergency contact", "緊急聯絡人"),
          relationship: t("Relationship", "關係"),
          emergencyPhone: t("Emergency phone", "緊急電話"),
          emergencyEmail: t("Emergency email", "緊急電郵"),
        }).map(
          ([key, label]) =>
            text(key) && (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{text(key)}</dd>
              </div>
            ),
        )}
      </dl>
      {done && (
        <>
          <h3>{t("Acknowledged", "已確認")}</h3>
          <p>{duties}</p>
          <p>{fee}</p>
        </>
      )}
    </div>
  );
  return (
    <div className="gc-form" ref={top} lang={zh ? "zh-Hant" : "en"}>
      <div className="intro">
        <div className="bound">
          <div className="bar">
            <small>
              {t(
                "Preview only · Please use sample details",
                "僅供預覽 · 請使用虛構資料",
              )}
            </small>
            <button type="button" onClick={() => language(!zh)}>
              {t("繁體中文", "English")}
            </button>
          </div>
          <h1 className="type-page-title">{title}</h1>
          <p>
            {t(
              r.title,
              r.id.startsWith("amitabha-") ? "阿彌陀佛念佛七" : r.title,
            )}
          </p>
          <b>
            {date(r.start)} – {date(r.end ?? r.start)}
          </b>
        </div>
      </div>
      <div className="bound content">
        {done && (
          <div aria-live="polite">
            <h2>
              {receipt
                ? t("Application details", "申請資料")
                : t(
                    "Application preview · Awaiting approval",
                    "申請預覽 · 待審核",
                  )}
            </h2>
            <p>
              {t(
                "Saved in the local preview until restart. Your photo stays in this browser. No email was sent.",
                "申請暫存於本機，重啟後即清除。照片僅保留在此瀏覽器。未發送電郵。",
              )}
            </p>
            <a
              href={"/registration/#stay=" + applicationId}
              target="_blank"
              rel="noopener"
            >
              {t("Preview organiser review", "預覽主辦人審核頁面")}
            </a>
            {receipt ? (
              review
            ) : (
              <>
                <p>
                  {t(
                    "The monastery will review your application and contact you by email. Please wait for confirmation before making travel arrangements.",
                    "寺院將審核申請並以電郵通知您。請於收到確認後才安排交通。",
                  )}
                </p>
                <p>
                  {t(
                    "Please contact the monastery if your plans change.",
                    "如行程有變，請聯絡寺院。",
                  )}
                </p>
              </>
            )}
            <button
              onClick={() => {
                view(!receipt);
                move(step);
              }}
            >
              {receipt
                ? t("Back to confirmation", "返回確認頁")
                : t("View submitted details", "查看已提交資料")}
            </button>
          </div>
        )}
        {!done && (
          <form
            ref={form}
            hidden={done}
            noValidate
            onSubmit={submit}
            onChange={(e) => {
              if (e.target instanceof Element)
                e.target.removeAttribute("aria-invalid");
              fail("");
            }}
          >
            <>
              <small>
                {t("Step", "步驟")} {step + 1} / {steps.length}
              </small>
              <progress value={step + 1} max={steps.length} />
              <h2>{steps[step]}</h2>
              <section hidden={step !== 0}>
                <p>
                  {t(
                    "Retreats usually begin in the morning of the first day, so we recommend arriving the day before, unless the retreat page says otherwise. This gives you time to settle in and be ready for the start.",
                    "法會通常在第一天早上開始。除非法會網頁另有說明，建議您提前一天抵達，以便安頓並做好準備。",
                  )}
                </p>
                <p>
                  {t(
                    "For travel, accommodation and packing advice, see the ",
                    "交通、住宿與攜帶物品的資訊，請參閱",
                  )}
                  <a
                    target="_blank"
                    rel="noopener"
                    href="/overnight-guest-guide"
                  >
                    {t("Overnight Guest Guide", "住宿指南（英文）")}
                  </a>
                  {t(".", "。")}
                </p>
                <div className="two">
                  <label>
                    {t("Arrival date", "抵達日期")}
                    <input
                      type="date"
                      required
                      value={arrival}
                      onChange={(e) => arrive(e.target.value)}
                    />
                  </label>
                  {field("time", t("Arrival time", "抵達時間"), "time", false)}
                  <label>
                    {t("Departure date", "離開日期")}
                    <input
                      type="date"
                      min={arrival ? shift(arrival, 1) : undefined}
                      required
                      value={departure}
                      onChange={(e) => leave(e.target.value)}
                    />
                  </label>
                  {field(
                    "leave",
                    t("Departure time", "離開時間"),
                    "time",
                    false,
                  )}
                </div>
                <p>
                  {t(
                    "If you’re unsure of your arrival or departure time, leave it blank and let us know when you can.",
                    "如未確定抵達或離開時間，可暫時留空，確定後請通知我們。",
                  )}
                </p>
                {choices(0)}
              </section>
              <section hidden={step !== 1}>
                {personal(0)}
                {field("dharma", t("Dharma name", "法名"), "text", false)}
                <div className="two">
                  {field("email", t("Email address", "電郵地址"), "email")}
                  {field("phone", t("Phone", "電話"), "tel")}
                </div>
                {field("address", t("Address", "地址"))}
                <div className="two">
                  {field("nationality", t("Nationality", "國籍"))}
                  {field("occupation", t("Occupation", "職業"))}
                </div>
                <label>
                  {t(
                    "Recent photograph of the main applicant",
                    "主要申請人近照",
                  )}
                  <input
                    type="file"
                    name="photo"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      preview(
                        f &&
                          ["image/jpeg", "image/png", "image/webp"].includes(
                            f.type,
                          )
                          ? URL.createObjectURL(f)
                          : "",
                      );
                    }}
                  />
                </label>
                <small>
                  {t(
                    "JPG, PNG or WebP. For identification only. Use a sample image for this preview.",
                    "僅作識別用途。預覽時請使用 JPG、PNG 或 WebP 範例圖片。",
                  )}
                </small>
                {photo && (
                  <img
                    className="portrait"
                    src={photo}
                    alt={t("Selected photo", "所選照片")}
                    onError={() => preview("")}
                  />
                )}
              </section>
              <section hidden={step !== 2}>
                <p>
                  {t(
                    "If you’re coming alone, continue to the next step. Guests share your arrival and departure times and choose their own meals.",
                    "如您獨自參加，請繼續下一步。同行人員與您同時抵達及離開，餐次可個別選擇。",
                  )}
                </p>
                {others.map((id, i) => (
                  <div className="guest" key={id}>
                    <div className="bar">
                      <h3>
                        {t("Guest", "同行人員")} {i + 1}
                      </h3>
                      <button
                        type="button"
                        onClick={() => change(others.filter((n) => n !== id))}
                      >
                        {t("Remove", "移除")}
                      </button>
                    </div>
                    {personal(id)}
                    {choices(id)}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => change([...others, nextId.current++])}
                >
                  + {t("Add another guest", "新增同行人員")}
                </button>
              </section>
              <section hidden={step !== 3}>
                {notes(
                  "health",
                  t(
                    "Is there anything about your health or your group’s needs we should be aware of during your stay?",
                    "住宿期間有甚麼健康或特殊需要是我們應了解的？",
                  ),
                )}
                <h3>{t("Buddhist background", "佛教背景")}</h3>
                {field(
                  "refuge",
                  t("When and where did you take refuge?", "皈依日期及地點"),
                  "text",
                  false,
                )}
                {field(
                  "five",
                  t(
                    "When and where did you receive the Five Precepts?",
                    "受五戒日期及地點",
                  ),
                  "text",
                  false,
                )}
                {field(
                  "bodhi",
                  t(
                    "When and where did you receive the Bodhisattva Precepts?",
                    "受菩薩戒日期及地點",
                  ),
                  "text",
                  false,
                )}
                {notes(
                  "practice",
                  t(
                    "Could you tell us a little about your experience with Buddhism or meditation?",
                    "請簡單分享您接觸佛法或禪修的經歷。",
                  ),
                )}
                <div className="mealbox">
                  <h3>{t("Anything else?", "其他事項")}</h3>
                  {notes("remarks", t("Questions or concerns", "問題或備註"))}
                </div>
              </section>
              <section hidden={step !== 4}>
                {field(
                  "contact",
                  t("Emergency contact name", "緊急聯絡人姓名"),
                )}
                {field("relationship", t("Relationship to you", "與您的關係"))}
                {field(
                  "emergencyPhone",
                  t("Contact phone", "聯絡人電話"),
                  "tel",
                )}
                {field(
                  "emergencyEmail",
                  t("Contact email", "聯絡人電郵"),
                  "email",
                )}
              </section>
              <section hidden={step !== 5}>
                <p>
                  {t(
                    "Please check your details and go back if you need to make changes. After submitting, please contact the monastery for any corrections.",
                    "請於提交前核對資料。如需更改可返回上一步，提交後請聯絡寺院。",
                  )}
                </p>
                {(!text("time") || !text("leave")) && (
                  <p>
                    {t(
                      "Please let the monastery know your arrival and departure times once you know them.",
                      "確定抵達及離開時間後，請通知寺院。",
                    )}
                  </p>
                )}
                {step === 5 && review}
                <h3>{t("Acknowledgements", "確認")}</h3>
                <label className="check">
                  <input type="checkbox" required />
                  <span>
                    {duties}{" "}
                    {t(
                      "I understand and will help as I’m able.",
                      "我明白並願意量力參與。",
                    )}
                  </span>
                </label>
                <label className="check">
                  <input type="checkbox" required />
                  {fee}
                </label>
                <h3>{t("Photography and media", "攝影及影像使用")}</h3>
                <p>
                  {t(
                    "Retreat photos may appear on our website and social media. To change your consent, email gcdr.staff@gmail.com.",
                    "法會照片可能於本寺網站及社交媒體刊登。如需更改意願，請電郵至 gcdr.staff@gmail.com。",
                  )}
                </p>
                {names.map((id) => (
                  <fieldset key={id}>
                    <legend>{text("name" + id)}</legend>
                    {consentOptions.map((v, i) => (
                      <label className="check" key={i}>
                        <input
                          name={"consent" + id}
                          type="radio"
                          value={i}
                          required
                        />
                        {v}
                      </label>
                    ))}
                  </fieldset>
                ))}
              </section>
            </>
            <p role="alert">{error}</p>
            <div className="bar">
              {step > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => move(step - 1)}
                >
                  {t("Back", "上一步")}
                </button>
              )}
              <button className="primary" type="submit" disabled={saving}>
                {step < steps.length - 1
                  ? t("Continue", "下一步")
                  : t("Submit application (preview)", "提交申請（預覽）")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
