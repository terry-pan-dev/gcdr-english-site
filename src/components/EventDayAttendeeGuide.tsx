import { directionsUrl } from "@/lib/site-links";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/EventDayAttendeeGuide";

const { tr, rich } = pageText(isChinese ? zh : {});

// ─── Data ────────────────────────────────────────────────────────────────────

type Item = { title: string; body: React.ReactNode };

const PHONE = "+61 (07) 5522-8788";
const EMAIL = "gcdr.australia@gmail.com";

const dayItems: Item[] = [
  {
    title: tr("What to wear"),
    body: tr(
      "Please wear comfortable, modest clothing that covers your shoulders and knees.",
    ),
  },
  {
    title: tr("Lunch"),
    body: tr(
      "Some events include lunch. The ceremony begins at 10:30 am, followed by a vegetarian meal at 11 am, with vegan options available. Lunch and the cleanup afterwards finish at around 12:30 pm. To join, please register by the deadline on the event page so the kitchen knows how many people to prepare for. If your plans change, please let the monastery know as soon as possible.",
    ),
  },
  {
    title: tr("Cost"),
    body: tr(
      "Events and retreats are free for day visitors. Donations are welcome to support the monastery.",
    ),
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionRule() {
  return (
    <div
      className="sm:hidden"
      style={{
        width: 28,
        height: 2,
        backgroundColor: "var(--accent)",
        marginBottom: "1.75rem",
      }}
    />
  );
}

function Section({
  id,
  title,
  intro,
  muted = false,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="py-16 border-t"
      style={{
        borderColor: "var(--border)",
        backgroundColor: muted ? "var(--muted)" : undefined,
        scrollMarginTop: "4rem",
      }}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionRule />
        <h2 className="type-section-title" style={{ marginBottom: "1rem" }}>
          {title}
        </h2>
        {intro && (
          <p
            className="type-body"
            style={{ color: "var(--foreground)", marginBottom: "2rem" }}
          >
            {intro}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

function ItemList({
  items,
  narrow = false,
}: {
  items: Item[];
  narrow?: boolean;
}) {
  return (
    <div style={{ borderTop: "0.5px solid var(--border)" }}>
      {items.map((item) => (
        <div
          key={item.title}
          className={
            narrow
              ? "grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-6"
              : "grid gap-2 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8"
          }
          style={{
            paddingTop: "1.5rem",
            paddingBottom: "1.5rem",
            borderBottom: "0.5px solid var(--border)",
          }}
        >
          <h3 className="type-subtitle" style={{ margin: 0 }}>
            {item.title}
          </h3>
          <p
            className="type-body"
            style={{ color: "var(--foreground)", margin: 0 }}
          >
            {item.body}
          </p>
        </div>
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function DayAttendeeGuide() {
  return (
    <>
      {/* ── Intro ── */}
      <section style={{ backgroundColor: "var(--background)" }}>
        <div className="pt-nav pb-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="type-page-title mb-6">{tr("Day Attendee Guide")}</h1>
            <p
              className="type-body"
              style={{ color: "var(--foreground)", marginBottom: "0.75rem" }}
            >
              {tr(
                "This guide is for people attending a scheduled event or retreat at Gold Coast Dharma Realm for the day. Regular weekend visits are separate and do not include lunch.",
              )}
            </p>
          </div>
        </div>
      </section>

      {/* ── Planning your day ── */}
      <Section
        id="Planning-your-day"
        title={tr("Planning your day")}
        intro={tr("You are welcome to attend for some or all of the program.")}
      >
        <ItemList items={dayItems} />
      </Section>

      {/* ── Getting here ── */}
      <Section id="getting-here" title={tr("Getting here")}>
        <p
          className="type-body"
          style={{ color: "var(--foreground)", margin: 0 }}
        >
          {tr(
            "Ample parking is available on site. If the monastery gates are closed during an event, please ring the buzzer at the gate to be let in.",
          )}
        </p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="type-link inline-block font-medium"
          style={{ marginTop: "0.75rem" }}
        >
          {tr("Get Directions →")}
        </a>
      </Section>

      {/* ── Contact ── */}
      <Section
        id="contact"
        title={tr("Contact")}
        intro={tr(
          "If you have any questions about attending an event or retreat, please contact us.",
        )}
      >
        <ItemList
          narrow
          items={[
            {
              title: tr("Phone"),
              body: (
                <a href="tel:+61755228788" className="type-link">
                  {PHONE}
                </a>
              ),
            },
            {
              title: tr("Email"),
              body: (
                <a href={`mailto:${EMAIL}`} className="type-link">
                  {EMAIL}
                </a>
              ),
            },
            {
              title: tr("Address"),
              body: (
                <>
                  {rich(
                    "Gold Coast Dharma Realm<0/>106 Bonogin Road<1/>Bonogin, Queensland, 4213<2/><3>Get Directions →</3>",
                    <br />,
                    <br />,
                    <br />,
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="type-link inline-block font-medium"
                      style={{ marginTop: "0.5rem" }}
                    />,
                  )}
                </>
              ),
            },
          ]}
        />
      </Section>
    </>
  );
}
