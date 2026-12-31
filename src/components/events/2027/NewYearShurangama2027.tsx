import { newYearLunchEndpoint } from "@/data/newYearLunch";
import shurangamaBellFile from "@/assets/ShurangamaBell.webp";
import { getEvent, formatDateRange, formatLongDateRange } from "@/data/events";
import { directionsUrl } from "@/lib/site-links";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/NewYearShurangama2027";
import { responsiveImage } from "@/lib/responsive-image";

const shurangamaBell = await responsiveImage(shurangamaBellFile);

const { tr, rich } = pageText(isChinese ? zh : {});

// Dates and the recitation time come from src/data/events.ts. Do not type them in by hand. Keep this note in future files.
const event = getEvent("shurangama-12-hour-2027");

// The recitation time is read from events.ts. The bell tower hours are not stored there,
// so they live here. Confirm them each year.
const BELL_TOWER_HOURS = tr("8:00 am – 3:00 pm");

const ZOOM_HREF =
  "https://drba-org.zoom.us/j/127598942?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1";
const MANTRA_HREF = "/shurangama-mantra";
const PLAQUE_EMAIL = "gcdrpaiwei@gmail.com";

// Keeps am/pm lowercase so the schedule is consistent.
function normaliseAmPm(text: string) {
  return text.replace(/\b(am|pm)\b/gi, (match) => match.toLowerCase());
}

const recitationTime = normaliseAmPm(
  Array.isArray(event.time) ? event.time.join(", ") : (event.time ?? ""),
);

const headingStyle = {
  color: "var(--heading-foreground)",
  fontSize: "clamp(1.5rem, 3vw, 2rem)",
  marginBottom: "1.25rem",
};

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="25"
      height="25"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="27"
      height="27"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 21s6-5.1 6-11a6 6 0 1 0-12 0c0 5.9 6 11 6 11Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="10" r="2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="27"
      height="27"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m3 6 5-2 8 3 5-2v13l-5 2-8-3-5 2V6Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M8 4v13M16 7v13" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

const lunchDeadline = tr(
  "Please register before 1 pm on 31 December. After that, a limited number of places will be available until 9 pm or until filled.",
);

function EventButton({ lunch = false }: { lunch?: boolean }) {
  return (
    <a
      href={lunch ? "/register/new-year-lunch/" : ZOOM_HREF}
      target={lunch ? undefined : "_blank"}
      rel={lunch ? undefined : "noopener noreferrer"}
      className="type-body inline-block"
      style={{
        backgroundColor: "var(--color-accent)",
        color: "var(--primary-foreground)",
        padding: "0.7rem 1rem",
        borderRadius: "var(--radius)",
        fontWeight: 500,
      }}
    >
      {lunch ? tr("Register for lunch") : tr("Join on Zoom")} {"\u2192"}
    </a>
  );
}

export function NewYearShurangama() {
  const schedule = [
    {
      time: recitationTime,
      en: tr("12-hour Shurangama Mantra recitation"),
    },
    {
      time: BELL_TOWER_HOURS,
      en: tr(
        "Shurangama Bell Tower open to the public to ring the bell and make a New Year’s wish",
      ),
    },
  ];

  return (
    <section style={{ backgroundColor: "var(--background)" }}>
      {/* Hero */}
      <div
        className="pt-nav py-12 md:py-16"
        style={{
          backgroundColor: "var(--muted)",
          borderBottom: "0.5px solid var(--border)",
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-[0.9fr_1.1fr] gap-x-10 md:gap-x-12 gap-y-6 items-start">
            <div>
              <h1
                className="type-page-title heading-flush"
                style={{
                  color: "var(--heading-foreground)",
                  marginBottom: "0.6rem",
                  fontSize: "clamp(1.8rem, 3.2vw, 2.8rem)",
                  lineHeight: 1.12,
                }}
              >
                <span style={{ display: "block" }}>
                  {tr("Making Wishes and Ringing the Bell")}
                </span>{" "}
                <span style={{ display: "block", fontSize: "0.85em" }}>
                  {tr("12-Hour Shurangama Mantra Recitation")}
                </span>
              </h1>

              <p
                className="type-subtitle"
                style={{
                  color: "var(--heading-foreground)",
                  opacity: 0.9,
                  marginBottom: "1.25rem",
                }}
              >
                <span lang="zh-Hant">元旦楞嚴咒法會</span>
              </p>

              <div
                aria-hidden="true"
                style={{
                  width: "2.1rem",
                  height: "2px",
                  backgroundColor: "var(--color-accent)",
                  marginBottom: "1.25rem",
                }}
              />

              <p
                className="type-body"
                style={{
                  color: "var(--foreground)",
                  fontSize: "1.04rem",
                  lineHeight: 1.7,
                  marginBottom: "1.5rem",
                }}
              >
                {rich(
                  "Begin the new year with twelve hours of Shurangama Mantra recitation together with the community, and ring the Shurangama Bell to make a New Year's wish.<0>Pray for world peace and an end to disasters and calamities (<1>祈求世界和平，消弭天災人禍</1>).</0>",
                  <span
                    style={{
                      display: "block",
                      marginTop: "0.75rem",
                      fontSize: "0.94rem",
                    }}
                  />,
                  <span lang="zh-Hant" />,
                )}
              </p>

              <div
                style={{
                  border: "1px solid var(--border)",
                  padding: "1rem",
                }}
              >
                <div className="grid grid-cols-[26px_1fr] gap-x-3 gap-y-4 items-start">
                  <div style={{ color: "var(--color-icon-accent)" }}>
                    <CalendarIcon />
                  </div>

                  <div>
                    <p
                      className="type-body"
                      style={{
                        margin: 0,
                        color: "var(--heading-foreground)",
                        fontWeight: 600,
                      }}
                    >
                      {formatLongDateRange(event)}
                    </p>

                    <p
                      className="type-body"
                      style={{
                        margin: "0.15rem 0 0",
                        color: "var(--foreground)",
                        fontSize: "0.94rem",
                      }}
                    >
                      {recitationTime}
                    </p>
                  </div>

                  <div style={{ color: "var(--color-icon-accent)" }}>
                    <PinIcon />
                  </div>

                  <div>
                    <p
                      className="type-body"
                      style={{
                        margin: 0,
                        color: "var(--heading-foreground)",
                        fontWeight: 600,
                      }}
                    >
                      {tr("Gold Coast Dharma Realm")}
                    </p>

                    <p
                      className="type-body"
                      style={{
                        margin: "0.15rem 0 0",
                        color: "var(--foreground)",
                        fontSize: "0.94rem",
                      }}
                    >
                      {tr("106 Bonogin Road, Bonogin QLD 4213")}
                    </p>
                  </div>

                  <div style={{ color: "var(--color-icon-accent)" }}>
                    <MapIcon />
                  </div>

                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="type-link"
                    style={{
                      alignSelf: "center",
                      width: "fit-content",
                    }}
                  >
                    {tr("Get Directions →")}
                  </a>
                </div>
              </div>

              <div className="mt-6">
                <EventButton />
              </div>
            </div>

            <div className="md:relative md:self-stretch overflow-hidden rounded-sm">
              <img
                {...shurangamaBell}
                sizes="(min-width: 768px) 480px, 100vw"
                alt={tr(
                  "Ringing the Shurangama Bell at Gold Coast Dharma Realm",
                )}
                className="w-full h-auto block md:absolute md:inset-0 md:h-full md:object-cover"
                style={{ objectPosition: "center" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* About the Day */}
      <div
        className="pt-10 pb-14 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="type-section-title" style={headingStyle}>
            {tr("About the Day")}
          </h2>

          <div
            className="type-body space-y-5"
            style={{ color: "var(--foreground)" }}
          >
            <p>
              {tr("On ")}
              {formatDateRange(event)}
              {tr(
                ", the community recites the Shurangama Mantra for twelve hours, offering the merit for world peace and for the Buddha's teachings to remain in the world. Everyone is welcome to join in the recitation.",
              )}
            </p>

            <p>
              {tr(
                "During the day, the Shurangama Bell Tower is open to the public from ",
              )}
              {BELL_TOWER_HOURS}
              {tr(
                ". Everyone is welcome to ring the bell and make their New Year's wish.",
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Schedule */}
      <div className="pt-10 pb-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="type-section-title" style={headingStyle}>
            {tr("Schedule")}
          </h2>

          <ul
            className="list-none p-0 m-0"
            style={{ borderBottom: "0.5px solid var(--border)" }}
          >
            {schedule.map((item) => (
              <li
                key={item.en}
                className="grid grid-cols-1 sm:grid-cols-[11rem_1fr] gap-x-6 gap-y-1 py-4"
                style={{ borderTop: "0.5px solid var(--border)" }}
              >
                <p
                  className="type-body"
                  style={{
                    margin: 0,
                    color: "var(--heading-foreground)",
                    fontWeight: 600,
                  }}
                >
                  {item.time}
                </p>

                <p
                  className="type-body"
                  style={{ margin: 0, color: "var(--foreground)" }}
                >
                  {item.en}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* The Shurangama Mantra */}
      <div
        className="pt-10 pb-14 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="type-section-title" style={headingStyle}>
            {tr("The Shurangama Mantra")}
          </h2>

          <div
            className="type-body space-y-5"
            style={{ color: "var(--foreground)" }}
          >
            <p>
              {rich(
                "The Shurangama Mantra (<0>楞嚴咒</0>) comes from the Shurangama Sutra and is recited in the Chinese Buddhist tradition.",
                <span lang="zh-Hant" />,
              )}
            </p>

            <p>
              {rich(
                "To learn more about the mantra, including its background, visit our <0>Shurangama Mantra page</0>.",
                <a href={MANTRA_HREF} className="type-link" />,
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Join */}
      <div
        className="pt-10 pb-14 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="type-section-title" style={headingStyle}>
            {tr("Join Us")}
          </h2>

          <p
            className="type-body"
            style={{
              color: "var(--foreground)",
              marginTop: "1.25rem",
            }}
          >
            {tr("Blessings or memorial plaques can be arranged. Please email")}{" "}
            <a href={`mailto:${PLAQUE_EMAIL}`} className="type-link">
              {PLAQUE_EMAIL}
            </a>{" "}
            {tr("for details.")}
          </p>

          <h3
            className="type-subtitle"
            style={{
              color: "var(--heading-foreground)",
              marginTop: "1.75rem",
              marginBottom: "1rem",
            }}
          >
            {tr("In Person")}
          </h3>

          <div
            className="type-body space-y-5"
            style={{ color: "var(--foreground)" }}
          >
            <p>
              {tr(
                "Everyone is welcome to attend, and there is no charge. The monastery is grateful for the generosity of all those who help sustain its activities.",
              )}
            </p>

            <p>
              <a href="/day-attendee-guide" className="type-link">
                {tr("Day Attendee Guide")} →
              </a>
            </p>

            <div
              className="space-y-3 border-t pt-6"
              style={{ borderColor: "var(--border)" }}
            >
              <h4
                className="font-semibold"
                style={{ color: "var(--heading-foreground)" }}
              >
                {tr("Lunch")}
              </h4>
              <p>
                {tr(
                  "Whether you join us for all or part of the recitation, you’re welcome to stay for lunch.",
                )}
              </p>
              {newYearLunchEndpoint && <p>{lunchDeadline}</p>}
              <div className="flex flex-wrap items-center gap-4">
                {newYearLunchEndpoint ? (
                  <>
                    <EventButton lunch />
                    <a href="/register/new-year-lunch/" className="type-link">
                      {tr("Check your booking")}
                    </a>
                  </>
                ) : (
                  tr("The lunch registration form will be available here soon.")
                )}
              </div>
            </div>

            <div
              className="space-y-2 border-t pt-6"
              style={{ borderColor: "var(--border)" }}
            >
              <h4
                className="font-semibold"
                style={{ color: "var(--heading-foreground)" }}
              >
                {tr("Photography and filming")}
              </h4>
              <p>
                {tr(
                  "The ceremony will be livestreamed on Zoom, and there may be some photography and filming throughout the day. You may appear in the livestream or in photos and videos shared on our social media channels.",
                )}
              </p>
              <details className="space-y-3">
                <summary className="type-link cursor-pointer">
                  {tr("More details")}
                </summary>
                <p>
                  {tr(
                    "The camera will be focused on the ceremony, but some attendees may be visible in the background. If you’d prefer to stay out of view, please keep the camera’s position in mind when choosing where to sit. You’re also welcome to speak to one of our volunteers or let anyone taking photos or videos know that you’d prefer not to be included.",
                  )}
                </p>
                <p>{tr("Thank you for your understanding.")}</p>
              </details>
            </div>
          </div>

          <h3
            className="type-subtitle"
            style={{
              color: "var(--heading-foreground)",
              marginTop: "1.75rem",
              marginBottom: "1rem",
            }}
          >
            {tr("Joining Online")}
          </h3>

          <p className="type-body" style={{ color: "var(--foreground)" }}>
            {tr("The recitation will be livestreamed on Zoom.")}
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <EventButton />
          </div>
        </div>
      </div>
    </section>
  );
}
