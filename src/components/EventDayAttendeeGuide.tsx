// ─── Data ────────────────────────────────────────────────────────────────────

type Item = { title: string; body: React.ReactNode };

const PHONE = "+61 (07) 5522-8788";
const EMAIL = "gcdr.australia@gmail.com";
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Gold+Coast+Dharma+Realm+Bonogin+Road+Bonogin+QLD+4213";

const dayItems: Item[] = [
  {
    title: "What to wear",
    body: "Please wear comfortable, modest clothing that covers your shoulders and knees.",
  },
  {
    title: "Lunch",
    body: "Some events include lunch. The ceremony begins at 10:30 am, followed by a vegetarian meal at 11 am, with vegan options available. Lunch and the cleanup afterwards finish at around 12:30 pm. To join, please register by the deadline on the event page so the kitchen knows how many people to prepare for. If your plans change, please let the monastery know as soon as possible.",
  },
  {
    title: "Cost",
    body: "Events and retreats are free for day visitors. Donations are welcome to support the monastery.",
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
            <h1 className="type-page-title mb-6">Day Attendee Guide</h1>
            <p
              className="type-body"
              style={{ color: "var(--foreground)", marginBottom: "0.75rem" }}
            >
              This guide is for people attending a scheduled event or retreat at
              Gold Coast Dharma Realm for the day. Regular weekend visits are
              separate and do not include lunch.
            </p>
          </div>
        </div>
      </section>

      {/* ── Planning your day ── */}
      <Section
        id="Planning-your-day"
        title="Planning your day"
        intro="You are welcome to attend for some or all of the program."
      >
        <ItemList items={dayItems} />
      </Section>

      {/* ── Getting here ── */}
      <Section id="getting-here" title="Getting here">
        <p
          className="type-body"
          style={{ color: "var(--foreground)", margin: 0 }}
        >
          Ample parking is available on site. If the monastery gates are closed
          during an event, please ring the buzzer at the gate to be let in.
        </p>
        <a
          href={MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="type-link inline-block font-medium"
          style={{ marginTop: "0.75rem" }}
        >
          Get Directions {"\u2192"}
        </a>
      </Section>

      {/* ── Contact ── */}
      <Section
        id="contact"
        title="Contact"
        intro="If you have any questions about attending an event or retreat, please contact us."
      >
        <ItemList
          narrow
          items={[
            {
              title: "Phone",
              body: (
                <a href="tel:+61755228788" className="type-link">
                  {PHONE}
                </a>
              ),
            },
            {
              title: "Email",
              body: (
                <a href={`mailto:${EMAIL}`} className="type-link">
                  {EMAIL}
                </a>
              ),
            },
            {
              title: "Address",
              body: (
                <>
                  Gold Coast Dharma Realm
                  <br />
                  106 Bonogin Road
                  <br />
                  Bonogin, Queensland, 4213
                  <br />
                  <a
                    href={MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="type-link inline-block font-medium"
                    style={{ marginTop: "0.5rem" }}
                  >
                    Get Directions {"\u2192"}
                  </a>
                </>
              ),
            },
          ]}
        />
      </Section>
    </>
  );
}
