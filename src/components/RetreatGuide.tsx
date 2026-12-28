import {
  CarSimpleIcon,
  TrainSimpleIcon,
  ArrowRightIcon,
  ClockIcon,
} from "@phosphor-icons/react";
import { directionsUrl } from "@/lib/site-links";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/RetreatGuide";

const { tr, rich } = pageText(isChinese ? zh : {});

// ─── Size settings ───────────────────────────────────────────────────────────
// Change these numbers to resize the transport icons.
const BADGE_SIZE = 68; // circle behind the icon
const ICON_SIZE = 36; // car and train icons, same size everywhere
const ARROW_SIZE = 18; // arrow between train and car

// ─── Data ────────────────────────────────────────────────────────────────────
// TODO: Every line marked "CONFIRM" is a best guess and needs checking with
// the monastery before this page goes live.

type Item = { title: string; body: React.ReactNode };

const PHONE = "+61 (07) 5522-8788";
const EMAIL = "gcdr.australia@gmail.com";

const dayItems: Item[] = [
  {
    title: tr("Lunch"),
    body: (
      <>
        {rich(
          "For those attending a retreat, a vegetarian lunch is served at 11 am with vegan options available. If you would like to join us for lunch, please register before noon the day before your visit so the kitchen knows how many people to prepare for. If you register for lunch and can no longer attend, please let the monastery know as soon as possible. See the <0>Meals section</0> for dietary information.",
          <a href="#meals" className="type-link" />,
        )}
      </>
    ),
  },
  {
    title: tr("Cost for day visitors"),
    body: tr(
      "Events and retreats are offered free of charge to day visitors. Donations are welcome to support the monastery.",
    ),
  },
  {
    title: tr("What to wear"),
    body: tr(
      "Please wear comfortable, modest clothing that covers your shoulders and knees.",
    ),
  },
];

const overnightItems: Item[] = [
  {
    title: tr("Accommodation"),
    body: tr(
      "Accommodation and bathrooms are simple and shared. Rooms are dormitory-style with bunk beds and basic mattresses. Sheets, pillows, blankets and doonas are provided.",
    ),
  },
  {
    title: tr("Living together"),
    body: tr(
      "Please come prepared for communal living, with consideration for one another's comfort, rest and privacy. Food and drinks are kept to the dining area and not the sleeping quarters, which helps keep the rooms clean and free of pests.",
    ),
  },
  {
    title: tr("Arriving early or staying longer"),
    body: tr(
      "If you'd like to stay extra nights before or after the retreat, ask the organisers about availability when you register.",
    ),
  },
  {
    title: tr("Contribution for overnight guests"),
    body: tr(
      "The requested contribution for accommodation and meals is listed on the page for each retreat.",
    ),
  },
];

const badgeIcons = {
  car: CarSimpleIcon,
  train: TrainSimpleIcon,
  arrow: ArrowRightIcon,
  clock: ClockIcon,
};

type BadgeIconName = keyof typeof badgeIcons;

type TravelOption = {
  label: string;
  icons: BadgeIconName[];
  airport: string;
  title: string;
  note?: string;
  time: string;
  cost: string;
};

const AIRTRAIN_URL = "https://www.airtrain.com.au/timetable/";

// Update this date whenever the times and costs below are re-checked.
const TRAVEL_LAST_UPDATED = tr("November 2026");

// Costs are rounded up and always shown as approximate.
const travelOptions: TravelOption[] = [
  {
    label: tr("Option A"),
    icons: ["car"],
    airport: tr("Brisbane Airport"),
    title: tr("Taxi or rideshare"),
    time: tr("About 1–2 hours"),
    cost: tr("About $150–$200 per car"),
  },
  {
    label: tr("Option B"),
    icons: ["train", "arrow", "car"],
    airport: tr("Brisbane Airport"),
    title: tr("Airtrain, then rideshare"),
    note: tr("Get off at Robina station or Varsity Lakes"),
    time: tr("About 2¼–2¾ hours"),
    // CONFIRM: does this include the rideshare, and does the fare differ between Varsity Lakes and Robina?
    cost: tr("About $50 for one adult"),
  },
  {
    label: tr("Option C"),
    icons: ["car"],
    airport: tr("Gold Coast Airport"),
    title: tr("Taxi or rideshare"),
    time: tr("About 25 minutes"),
    cost: tr("About $50 per car"),
  },
];

const bringItems: string[] = [
  tr("Comfortable, modest clothing that covers your shoulders and knees"),
  tr("Clothing suitable for both warm and cooler weather"),
  tr("Water-resistant, comfortable walking shoes"),
  tr("Hat and sunscreen"),
  tr("Waterproof jacket or umbrella in case of rain (umbrellas are available)"),
  tr("Water bottle or thermos"),
  tr("Torch or headlamp"),
  tr("Towel"),
  tr("Toiletries and other personal necessities"),
  tr("Earplugs"),
  tr("Optional: your own meditation cushion"),
];

const mealParagraphs: string[] = [
  tr(
    "We provide one main vegetarian meal each day at 11am. Meals are prepared without meat, fish, eggs or alliums such as onion, garlic, chives and leeks, or asafoetida (also called 'hing'). Vegan options are readily available.",
  ),
  tr(
    "Breakfast is simple and usually includes oats, cereal and bread. Times may vary during retreats.",
  ),
  tr(
    "We encourage participants to follow the Eight Precepts to the best of their ability, which generally includes not eating after midday. Those who wish to have evening meals can request them on the registration form. This is a portion of lunch that you pack and take with you to eat later. If your plans change during the retreat, please let the retreat organisers know by noon the day before.",
  ),
  tr(
    "Please bring your own food only when needed for health reasons, and make sure it follows the monastery's dietary guidelines. If you have food allergies or other health-related dietary needs, please contact us before the retreat so we can discuss what is possible. The kitchen is simple, and we may not be able to meet every need.",
  ),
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

function SubHeading({
  children,
  first = false,
}: {
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <h3
      className="type-subtitle"
      style={{ marginTop: first ? 0 : "2.5rem", marginBottom: "1rem" }}
    >
      {children}
    </h3>
  );
}

function InfoIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.01" />
    </svg>
  );
}

function IconBadge({
  icons,
  // Slightly lighter than before. Use "var(--muted)" to keep the original fill.
  background = "color-mix(in srgb, var(--muted) 55%, var(--background))",
}: {
  icons: BadgeIconName[];
  background?: string;
}) {
  const combined = icons.length > 1;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{
        minWidth: BADGE_SIZE,
        height: BADGE_SIZE,
        padding: combined ? "0 16px" : 0,
        gap: 8,
        borderRadius: "9999px",
        backgroundColor: background,
        color: "var(--accent)",
      }}
    >
      {icons.map((name, i) => {
        const BadgeIcon = badgeIcons[name];
        return (
          <BadgeIcon
            key={`${name}-${i}`}
            size={name === "arrow" ? ARROW_SIZE : ICON_SIZE}
            weight="thin"
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}

function InfoBlock({
  icon,
  title,
  children,
}: {
  icon: BadgeIconName;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex items-start gap-5"
      style={{ backgroundColor: "var(--muted)", padding: "1.5rem" }}
    >
      <IconBadge icons={[icon]} background="var(--background)" />
      <div>
        <p
          className="type-subtitle"
          style={{
            color: "var(--heading-foreground)",
            fontSize: "1.35rem",
            marginBottom: "0.4rem",
          }}
        >
          {title}
        </p>
        <div
          className="type-body"
          style={{ color: "var(--foreground)", fontSize: "0.95rem" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function TravelStyles() {
  return (
    <style>{`
      .eg-option {
        display: grid;
        grid-template-columns: 1fr;
        overflow: hidden;
        border: 0.5px solid var(--border);
        border-radius: 4px;
        background-color: var(--background);
      }
      .eg-option-label {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        text-align: center;
        padding: 1.25rem 1.5rem;
        background-color: var(--muted);
      }
      .eg-option-mode {
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 1rem;
        padding: 1.25rem 1.5rem;
      }
      .eg-option-meta {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        padding: 1.25rem 1.5rem;
        border-top: 0.5px solid var(--border);
      }
      .eg-option-meta-inner {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      @media (min-width: 880px) {
        .eg-option { grid-template-columns: 10rem minmax(0, 1fr) 18rem; }
        .eg-option-label { padding: 1.5rem; }
        .eg-option-mode { padding: 1.5rem 1.25rem; }
        .eg-option-meta {
          padding: 1.5rem;
          border-top: 0;
          border-left: 0.5px solid var(--border);
        }
      }
    `}</style>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="grid items-baseline gap-4"
      style={{ gridTemplateColumns: "2.5rem minmax(0, 1fr)" }}
    >
      <span
        className="type-body"
        style={{
          color: "var(--medium-foreground)",
          fontSize: "0.95rem",
        }}
      >
        {label}
      </span>
      <span
        className="type-body"
        style={{ color: "var(--foreground)", fontSize: "0.95rem" }}
      >
        {value}
      </span>
    </div>
  );
}

function TravelOptionRow({ option }: { option: TravelOption }) {
  return (
    <div className="eg-option">
      <div className="eg-option-label">
        <p
          className="type-subtitle"
          style={{
            color: "var(--foreground)",
            fontSize: "0.95rem",
            margin: "0 0 0.5rem",
          }}
        >
          {option.label}
        </p>
        <p
          className="type-body"
          style={{
            color: "var(--heading-foreground)",
            fontSize: "1.25rem",
            lineHeight: 1.3,
            margin: 0,
          }}
        >
          {option.airport}
        </p>
      </div>

      <div className="eg-option-mode">
        <IconBadge icons={option.icons} />
        <div>
          <p
            className="type-subtitle"
            style={{
              color: "var(--heading-foreground)",
              fontSize: "1.4rem",
              margin: 0,
            }}
          >
            {option.title}
          </p>
          {option.note && (
            <p
              className="type-body"
              style={{
                color: "var(--foreground)",
                fontSize: "0.95rem",
                margin: 0,
                marginTop: "0.25rem",
              }}
            >
              {option.note}
            </p>
          )}
        </div>
      </div>

      <div className="eg-option-meta">
        <div className="eg-option-meta-inner">
          <MetaRow label={tr("Time")} value={option.time} />
          <MetaRow label={tr("Cost")} value={option.cost} />
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function RetreatGuide() {
  return (
    <>
      {/* ── Intro ── */}
      <section style={{ backgroundColor: "var(--background)" }}>
        <div className="pt-nav pb-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="type-page-title mb-6">{tr("Retreat Guide")}</h1>
            <p
              className="type-body"
              style={{ color: "var(--foreground)", marginBottom: "0.75rem" }}
            >
              {tr(
                "Information for visitors attending a retreat at Gold Coast Dharma Realm, whether you are coming for the day or staying at the monastery.",
              )}
            </p>
          </div>
        </div>
      </section>

      {/* ── Coming for the day ── */}
      <Section
        id="day"
        title={tr("Coming for the day")}
        intro={tr(
          "If you are joining a retreat but not staying overnight, you are welcome to attend as a day visitor for some or all of the program. Check the retreat page for registration details.",
        )}
        muted
      >
        <ItemList items={dayItems} />
      </Section>

      {/* ── Staying overnight ── */}
      <Section id="overnight" title={tr("Staying overnight")}>
        <ItemList items={overnightItems} />
      </Section>

      {/* ── Getting here ── */}
      <Section id="getting-here" title={tr("Travel options")}>
        <TravelStyles />

        <SubHeading first>{tr("Via car")}</SubHeading>
        <p
          className="type-body"
          style={{ color: "var(--foreground)", margin: 0 }}
        >
          {tr(
            "Ample parking is available on site. The monastery gates are closed on retreat evenings, but you can still leave whenever you need to. Please don’t leave any valuables in your car.",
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

        <SubHeading>{tr("Via plane")}</SubHeading>
        <p className="type-body mb-5">
          {tr(
            "If you are flying in, you can arrive at either Brisbane Airport or Gold Coast Airport. Here are three common ways to reach the monastery from either airport without a car.",
          )}
        </p>

        <div className="grid gap-4">
          {travelOptions.map((option) => (
            <TravelOptionRow key={option.label} option={option} />
          ))}
        </div>

        {/* Approximate times and costs, then rideshare options */}
        <div
          className="flex items-start gap-3"
          style={{ marginTop: "1.25rem" }}
        >
          <span
            style={{ color: "var(--accent)", display: "flex", marginTop: 2 }}
          >
            <InfoIcon />
          </span>
          <div
            className="type-body"
            style={{ color: "var(--foreground)", fontSize: "0.92rem" }}
          >
            <p style={{ margin: "0 0 0.5rem" }}>
              <strong>
                {tr(
                  "Times and costs are approximate and are for reference only.",
                )}
              </strong>{" "}
              {tr(
                "They are not updated and vary widely through the day, depending on traffic, demand, and when you travel. Last updated",
              )}{" "}
              {TRAVEL_LAST_UPDATED}.
            </p>
            <p style={{ margin: 0 }}>
              {tr(
                "Uber and DiDi are the common rideshare options in Australia. Taxis are also available.",
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-4" style={{ marginTop: "2rem" }}>
          {/* Airtrain notice */}
          <InfoBlock icon="clock" title={tr("Airtrain times")}>
            <p style={{ margin: 0 }}>
              {rich(
                "The last Airtrain from Brisbane Airport leaves at around 10 pm. Please check the <0>Airtrain timetable</0> to confirm the departure time for your trip.",
                <a
                  href={AIRTRAIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="type-link"
                />,
              )}
            </p>
          </InfoBlock>
        </div>
      </Section>

      {/* ── What to bring ── */}
      <Section id="bring" title={tr("What to bring")}>
        <p
          className="type-body"
          style={{ color: "var(--foreground)", marginBottom: "1.75rem" }}
        >
          {tr(
            "A few things to bring with you when staying for a retreat. Please pack for the weather and the season. Note that it can get quite cool in the mornings and evenings, even in the warmer months.",
          )}
        </p>
        <ul
          className="type-body"
          style={{
            color: "var(--foreground)",
            paddingLeft: "1.25rem",
            margin: 0,
            listStyle: "disc",
          }}
        >
          {bringItems.map((item) => (
            <li key={item} style={{ marginBottom: "0.4rem" }}>
              {item}
            </li>
          ))}
        </ul>
      </Section>

      {/* ── Meals ── */}
      <Section id="meals" title={tr("Meals")}>
        {mealParagraphs.map((text) => (
          <p
            key={text}
            className="type-body"
            style={{ color: "var(--foreground)", marginBottom: "1rem" }}
          >
            {text}
          </p>
        ))}
      </Section>

      {/* ── Mindful service ── */}
      <Section id="service" title={tr("Mindful service")}>
        <p
          className="type-body"
          style={{ color: "var(--foreground)", margin: 0 }}
        >
          {tr(
            "In addition to cleaning up after meals, guests may be asked to spend a short time each day helping with tasks such as cleaning shared spaces or gardening. These tasks are an opportunity to practise mindfulness while caring for the monastery.",
          )}
        </p>
      </Section>

      {/* ── Contact ── */}
      <Section
        id="contact"
        title={tr("Contact")}
        intro={tr(
          "If you have any questions about joining a retreat, please contact us.",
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
