import sutrasImageFile from "@/assets/Sutras.webp";
import masterHsuYunImageFile from "@/assets/MasterHsuYun.webp";
import EbookChanFile from "@/assets/EbookChan.webp";
import EbookDeepKindnessFile from "@/assets/EbookDeepKindness.webp";
import EbookHeartSutraFile from "@/assets/EbookHeartSutra.webp";
import EbookKindMonkFile from "@/assets/EbookKindMonk.webp";
import EbookListenToYourselfFile from "@/assets/EbookListenToYourself.webp";
import EbookMeditationHandbookFile from "@/assets/EbookMeditationHandbook.webp";
import EbookOneThoughtFile from "@/assets/EbookOneThought.webp";
import EbookPathWithinFile from "@/assets/EbookPathWithin.webp";
import EbookSixthPatriarchFile from "@/assets/EbookSixthPatriarch.webp";
import EbookShurangamaFile from "@/assets/EbookShurangama.webp";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/Resources";
import { responsiveImage, type ResponsiveImage } from "@/lib/responsive-image";

const sutrasImage = await responsiveImage(sutrasImageFile);
const masterHsuYunImage = await responsiveImage(masterHsuYunImageFile);
const EbookChan = await responsiveImage(EbookChanFile);
const EbookDeepKindness = await responsiveImage(EbookDeepKindnessFile);
const EbookHeartSutra = await responsiveImage(EbookHeartSutraFile);
const EbookKindMonk = await responsiveImage(EbookKindMonkFile);
const EbookListenToYourself = await responsiveImage(EbookListenToYourselfFile);
const EbookMeditationHandbook = await responsiveImage(
  EbookMeditationHandbookFile,
);
const EbookOneThought = await responsiveImage(EbookOneThoughtFile);
const EbookPathWithin = await responsiveImage(EbookPathWithinFile);
const EbookSixthPatriarch = await responsiveImage(EbookSixthPatriarchFile);
const EbookShurangama = await responsiveImage(EbookShurangamaFile);

const { tr, rich } = pageText(isChinese ? zh : {});

// ─── Data ────────────────────────────────────────────────────────────────────

type TextEntry = {
  title: string;
  description: string;
  href: string;
  linkLabel?: string;
  image?: ResponsiveImage;
  imageFit?: "cover" | "contain";
  imageAspectRatio?: string;
};

type ShurangamaVolume = {
  vol: number;
  href: string;
};

const shurangamaVolumes: ShurangamaVolume[] = [
  { vol: 1, href: "/resources/shurangama-vol-1.pdf" },
  { vol: 2, href: "/resources/shurangama-vol-2.pdf" },
  { vol: 3, href: "/resources/shurangama-vol-3.pdf" },
  { vol: 4, href: "/resources/shurangama-vol-4.pdf" },
  { vol: 5, href: "/resources/shurangama-vol-5.pdf" },
  { vol: 6, href: "/resources/shurangama-vol-6.pdf" },
  { vol: 7, href: "/resources/shurangama-vol-7.pdf" },
  { vol: 8, href: "/resources/shurangama-vol-8.pdf" },
];

const sutras: TextEntry[] = [
  {
    title: tr("The Heart of Prajna Paramita Sutra"),
    description: tr(
      "One of the most recited sutras in Mahayana Buddhism, on the nature of emptiness and the perfection of wisdom.",
    ),
    href: "/resources/heart-sutra.pdf",
    image: EbookHeartSutra,
  },
  {
    title: tr("The Sixth Patriarch's Dharma Jewel Platform Sutra"),
    description: tr(
      "The recorded teachings of Chan Master Hui Neng, the only Chinese text to carry the designation of sutra.",
    ),
    href: "/resources/the-sixth-patriarchs-dharma-jewel-platform-sutra.pdf",
    image: EbookSixthPatriarch,
  },
  {
    title: tr(
      "The Buddha Speaks the Sutra on the Deep Kindness of Parents and the Difficulty of Repaying It",
    ),
    description: tr(
      "A sutra on the immeasurable kindness of parents and the Buddhist understanding of filial piety.",
    ),
    href: "/resources/sutra-on-the-deep-kindness-of-parents.pdf",
    image: EbookDeepKindness,
  },
];

const books: TextEntry[] = [
  {
    title: tr("The Chan Handbook"),
    description: tr("Master Hua's instructions on Chan meditation."),
    href: "/resources/chan-handbook.pdf",
    image: EbookChan,
  },
  {
    title: tr("Ten Dharma Realms Are Not Beyond a Single Thought"),
    description: tr(
      "Verses composed and explained by Master Hua on the ten realms of existence, from the Buddha realm to the hells.",
    ),
    href: "/resources/one-thought-ten-dharma-realms.pdf",
    image: EbookOneThought,
  },
  {
    title: tr("Listen to Yourself, Think Everything Over: Amitabha Recitation"),
    description: tr(
      "Dharma talks by Master Hua on Amitabha Buddha recitation and the practice of mindfulness of the Buddha.",
    ),
    href: "/resources/listen-to-yourself.pdf",
    image: EbookListenToYourself,
  },
  {
    title: tr("The Path Within"),
    description: tr(
      "Talks by teachers of the Dharma Realm Buddhist Association on practice, precepts, and cultivation.",
    ),
    href: "/resources/the-path-within.pdf",
    image: EbookPathWithin,
  },

  {
    title: tr("The Kind Monk"),
    description: tr(
      "A biography of Venerable Master Hsuan Hua written for young readers, tracing his life from Manchuria to the West.",
    ),
    href: "/resources/the-kind-monk.pdf",
    image: EbookKindMonk,
  },
  {
    title: tr("Meditation Handbook"),
    description: tr(
      "An introduction to Buddhist meditation by Rev. Heng Sure and Chin He.",
    ),
    href: "/resources/meditation-handbook.pdf",
    image: EbookMeditationHandbook,
    imageFit: "contain",
    imageAspectRatio: "1 / 1",
  },
];

const showEmptyCloudBooks = false;
const emptyCloudBooks: TextEntry[] = [
  {
    title: tr("Empty Cloud: The Autobiography of Xu Yun"),
    description: tr(
      "Master Hsu Yun's account of his own life: his years of wandering practice and the experience of sudden enlightenment at the age of fifty-six.",
    ),
    href: "http://www.thezensite.com/ZenTeachings/Translations/Empty-Cloud_The_Autobiography_of_Xu_Yun.pdf",
  },
  {
    title: tr("Remembrance of a Great Chinese Zen Master"),
    description: tr(
      "Teachings and accounts from Master Hsu Yun's students, compiled as a memorial to his life and practice.",
    ),
    href: "https://archive.org/download/emptycloudteachingsofzenmasterxuyunremembranceofgreatchinesezenmasterjydinshakyaminzenshakya_698_V/Empty%20Cloud%20Teachings%20of%20Zen%20Master%20Xu%20Yun%20Remembrance%20of%20Great%20Chinese%20Zen%20Master%20Jy%20Din%20Shakya%20Min%20Zen%20Shakya.pdf",
  },
];

const links: { title: string; description: string; href: string }[] = [
  {
    title: tr("Buddhist Text Translation Society"),
    description: tr(
      "Publisher of Master Hua's sutra commentaries and Dharma talks, with many titles available in print, as ebooks, and free of charge.",
    ),
    href: "https://www.buddhisttexts.org",
  },
  {
    title: tr("City of Ten Thousand Buddhas"),
    description: tr(
      "The principal monastery of the Dharma Realm Buddhist Association, with an extensive archive of Master Hua's sutra commentaries and Dharma talks.",
    ),
    href: "https://www.cttbusa.org",
  },
  {
    title: tr("Dharma Realm Buddhist Association"),
    description: tr(
      "The parent organisation founded by Master Hua, with monasteries and centres across the United States, Canada, and Asia.",
    ),
    href: "https://www.drba.org",
  },
  {
    title: tr("Dharma Realm Buddhist University"),
    description: tr(
      "A liberal arts university at the City of Ten Thousand Buddhas offering programmes in Buddhist studies, languages, and the humanities.",
    ),
    href: "https://www.drbu.edu",
  },
  {
    title: tr("Gold Coast Dharma Realm YouTube Channel"),
    description: tr(
      "Dharma talks, ceremonies, and recordings from Gold Coast Dharma Realm.",
    ),
    href: "https://www.youtube.com/channel/UCLPAX1ehGG67tc655xVYy3Q",
  },
  {
    title: tr("Vajra Bodhi Sea"),
    description: tr(
      "A monthly journal of orthodox Buddhism published by the Buddhist Text Translation Society since 1970, with Dharma talks, biographies, and translations.",
    ),
    href: "http://www.drbachinese.org/vbs/publish/main_index.htm",
  },
  {
    title: tr("Online Dharma Talks"),
    description: tr(
      "An archive of Dharma talks given at the City of Ten Thousand Buddhas, available to read online.",
    ),
    href: "http://www.cttbusa.org/dharmatalks.asp",
  },
  {
    title: tr("Venerable Master Hua's Talks on Dharma"),
    description: tr(
      "Master Hua's Dharma talks available to read online through the DRBA Chinese website.",
    ),
    href: "https://www.drbachinese.org/online_reading_simplified/dharma_talks/kaishrlu-1/contents.htm",
  },
  {
    title: tr("Dharma Radio"),
    description: tr(
      "Online radio and podcast featuring Dharma talks, Chan Chronicles, and recordings from DRBA monasteries.",
    ),
    href: "https://www.dharmaradio.org",
  },
];

const navSections = [
  {
    id: "sutras",
    label: tr("Sutras"),
    //description: "Free PDFs with Master Hua's commentary",
  },
  {
    id: "books",
    label: tr("Books"),
    //description: "Practice guides and biographies",
  },
  {
    id: "links",
    label: tr("Links"),
    //description: "Monasteries and online archives",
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

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="type-section-title"
      style={{
        color: "var(--heading-foreground)",
        fontSize: "clamp(2rem, 4vw, 2.6rem)",
        marginBottom: "0.5rem",
      }}
    >
      {children}
    </h2>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className="type-subtitle"
      style={{
        color: "var(--heading-foreground)",
        fontSize: "1.25rem",
        textTransform: "uppercase" as const,
        marginTop: "2.5rem",
        marginBottom: "1rem",
      }}
    >
      {children}
    </h3>
  );
}

function PDFLink({
  href,
  label = tr("Download PDF"),
}: {
  href: string;
  label?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="type-link"
      style={{
        display: "inline-block",
        marginTop: "0.5rem",
        fontSize: "0.9rem",
      }}
    >
      {label} {"\u2192"}
    </a>
  );
}

function TextRow({ entry }: { entry: TextEntry }) {
  return (
    <div
      className="flex flex-col sm:flex-row gap-5 items-start"
      style={{
        paddingTop: "1.25rem",
        paddingBottom: "1.25rem",
        borderBottom: "0.5px solid var(--border)",
      }}
    >
      {entry.image && (
        <a
          href={entry.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${tr("Download")} ${entry.title} PDF`}
          className="block shrink-0 w-36 sm:w-[200px]"
        >
          <img
            {...entry.image}
            sizes="200px"
            loading="lazy"
            alt=""
            style={{
              width: "100%",
              aspectRatio: entry.imageAspectRatio ?? "200 / 289",
              objectFit: entry.imageFit ?? "cover",
              objectPosition: "top",
              display: "block",
              borderRadius: "2px",
            }}
          />
        </a>
      )}
      <div>
        <p
          className="type-subtitle"
          style={{
            color: "var(--heading-foreground)",
            fontSize: "1.2rem",
            marginBottom: "0.4rem",
          }}
        >
          {entry.title}
        </p>
        <p
          className="type-body"
          style={{
            color: "var(--foreground)",
            fontSize: "0.92rem",
          }}
        >
          {entry.description}
        </p>
        <PDFLink
          href={entry.href}
          label={entry.linkLabel ?? tr("Download PDF")}
        />
      </div>
    </div>
  );
}

function LinkRow({ item }: { item: (typeof links)[0] }) {
  return (
    <div
      style={{
        paddingTop: "1.25rem",
        paddingBottom: "1.25rem",
        borderBottom: "0.5px solid var(--border)",
      }}
    >
      <p
        className="type-subtitle"
        style={{
          color: "var(--heading-foreground)",
          fontSize: "1.2rem",
          marginBottom: "0.4rem",
        }}
      >
        {item.title}
      </p>
      <p
        className="type-body"
        style={{
          color: "var(--foreground)",
          fontSize: "0.92rem",
        }}
      >
        {item.description}
      </p>
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className="type-link"
        style={{
          display: "inline-block",
          marginTop: "0.5rem",
          fontSize: "0.9rem",
        }}
      >
        {tr("Visit →")}
      </a>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function Resources() {
  return (
    <>
      {/* ── Intro ── */}
      <section style={{ backgroundColor: "var(--background)" }}>
        <div className="pt-nav pb-10">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1
              className="type-page-title"
              style={{
                color: "var(--heading-foreground)",
                marginBottom: "1.25rem",
              }}
            >
              {tr("Resources")}
            </h1>
            <p
              className="type-body"
              style={{
                color: "var(--foreground)",
                marginBottom: "0.75rem",
              }}
            >
              {rich(
                "A small selection of texts and links for those wishing to explore further. The <0>Buddhist Text Translation Society</0> has many more titles available for free as print editions and ebooks, as well as through their online bookstore.",
                <a
                  href="https://www.buddhisttexts.org/collections/free-english-ebooks"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="type-link"
                />,
              )}
            </p>

            {/* ── Banner image ── */}
            <div
              style={{
                overflow: "hidden",
                borderRadius: "2px",
                marginTop: "1.75rem",
              }}
            >
              <img
                {...sutrasImage}
                sizes="(min-width: 896px) 832px, (min-width: 480px) 100vw, 480px"
                alt={tr("Sutra canon volumes at Gold Coast Dharma Realm")}
                style={{
                  width: "100%",
                  height: "260px",
                  objectFit: "cover",
                  objectPosition: "center 40%",
                  display: "block",
                }}
              />
            </div>

            {/* ── Section nav cards ── */}
            <div
              className="grid md:grid-cols-3 gap-4"
              style={{ marginTop: "2.5rem" }}
            >
              {navSections.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="resource-nav-card"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "var(--card)",
                    borderTop: "2px solid var(--accent)",
                    padding: "1.25rem 1.5rem",
                    minHeight: "5.25rem",
                    textDecoration: "none",
                    transition: "border-color 0.15s",
                  }}
                >
                  <p
                    className="type-subtitle"
                    style={{
                      color: "var(--heading-foreground)",
                      fontSize: "1.4rem",
                      marginBottom: 0,
                      textAlign: "center" as const,
                    }}
                  >
                    {label}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Sutras ── */}
      <div
        id="sutras"
        className="py-16 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionRule />
          <SectionHeading>{tr("Sutras")}</SectionHeading>
          <p
            className="type-body"
            style={{
              color: "var(--foreground)",
              fontSize: "0.92rem",
              marginBottom: "2.5rem",
              fontStyle: "italic",
            }}
          >
            {tr(
              "These sutras include commentary by the Venerable Master Hsuan Hua unless noted otherwise.",
            )}
          </p>

          {/* Shurangama — special treatment */}
          <div
            className="flex flex-col sm:flex-row gap-5 items-start"
            style={{
              paddingTop: "1.25rem",
              paddingBottom: "1.25rem",
              borderTop: "0.5px solid var(--border)",
              borderBottom: "0.5px solid var(--border)",
            }}
          >
            <a
              href="/resources/shurangama-sutra-2017.pdf"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={tr("Download The Shurangama Sutra 2017 edition PDF")}
              className="block shrink-0 w-36 sm:w-[200px]"
            >
              <img
                {...EbookShurangama}
                sizes="200px"
                loading="lazy"
                alt=""
                style={{
                  width: "100%",
                  aspectRatio: "200 / 289",
                  objectFit: "cover",
                  display: "block",
                  borderRadius: "2px",
                }}
              />
            </a>
            <div>
              <p
                className="type-subtitle"
                style={{
                  color: "var(--heading-foreground)",
                  fontSize: "1.2rem",
                  marginBottom: "0.4rem",
                }}
              >
                {tr("The Shurangama Sutra")}
              </p>
              <p
                className="type-body"
                style={{
                  color: "var(--foreground)",
                  fontSize: "0.92rem",
                  marginBottom: "0.75rem",
                }}
              >
                {tr(
                  "Covering the nature of the mind, the origin of delusion, and the path to liberation. The 2017 edition with selected commentary excerpts is the best starting point; the complete commentary is available in eight volumes for deeper study.",
                )}
              </p>
              <PDFLink
                href="/resources/shurangama-sutra-2017.pdf"
                label={tr("Download 2017 edition (with commentary excerpts)")}
              />
              <div style={{ marginTop: "0.6rem" }}>
                <PDFLink
                  href="/resources/shurangama-sutra.pdf"
                  label={tr("Download sutra text only (no commentary)")}
                />
              </div>
              <div style={{ marginTop: "1.25rem" }}>
                <p
                  className="type-body"
                  style={{
                    color: "var(--foreground)",
                    fontSize: "0.85rem",
                    marginBottom: "0.6rem",
                    fontStyle: "italic",
                  }}
                >
                  {tr("Complete commentary in eight volumes:")}
                </p>
                <div className="flex flex-wrap gap-2 sm:gap-x-4">
                  {shurangamaVolumes.map(({ vol, href }) => (
                    <a
                      key={vol}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="type-link"
                      style={{
                        fontSize: "0.88rem",
                      }}
                    >
                      {tr("Volume {n}").replace("{n}", String(vol))}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {sutras.map((entry) => (
            <TextRow key={entry.title} entry={entry} />
          ))}
        </div>
      </div>

      {/* ── Books ── */}
      <div
        id="books"
        className="py-16 border-t"
        style={{
          borderColor: "var(--border)",
          backgroundColor: "var(--muted)",
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionRule />
          <SectionHeading>{tr("Books")}</SectionHeading>
          <p
            className="type-body"
            style={{
              color: "var(--foreground)",
              fontSize: "0.92rem",
              marginBottom: "2.5rem",
            }}
          >
            {tr(
              "Dharma talks, practice guides, and introductory texts from the Dharma Realm Buddhist Association tradition.",
            )}
          </p>

          <div style={{ borderTop: "0.5px solid var(--border)" }}>
            {books.map((entry) => (
              <TextRow key={entry.title} entry={entry} />
            ))}
          </div>

          {showEmptyCloudBooks && (
            <>
              <SubHeading>
                {tr("Venerable Master Hsu Yun (Empty Cloud)")}
              </SubHeading>
              <div className="grid items-start gap-8 md:grid-cols-[minmax(0,0.36fr)_minmax(0,0.64fr)]">
                <figure className="mx-auto w-full max-w-72 md:max-w-none">
                  <img
                    {...masterHsuYunImage}
                    sizes="288px"
                    alt={tr("Venerable Master Hsu Yun (Empty Cloud)")}
                    loading="lazy"
                    style={{
                      width: "auto",
                      height: "auto",
                      maxWidth: "100%",
                      maxHeight: "480px",
                      display: "block",
                      margin: "0 auto",
                      borderRadius: "2px",
                    }}
                  />
                </figure>
                <div>
                  <p
                    className="type-body"
                    style={{
                      color: "var(--foreground)",
                      fontSize: "0.92rem",
                      marginBottom: "1.25rem",
                    }}
                  >
                    {tr(
                      "Few figures in modern Buddhism lived as completely within the tradition as Master Hsu Yun: decades of solitary practice, pilgrimage on foot across China, and awakenings that drew students from across the country. Venerable Master Hsuan Hua received Dharma transmission from him at Nanhua Monastery in 1948.",
                    )}
                  </p>
                  <div style={{ borderTop: "0.5px solid var(--border)" }}>
                    {emptyCloudBooks.map((entry) => (
                      <TextRow key={entry.title} entry={entry} />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Links ── */}
      <div
        id="links"
        className="py-16 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionRule />
          <SectionHeading>{tr("Links")}</SectionHeading>
          <p
            className="type-body"
            style={{
              color: "var(--foreground)",
              fontSize: "0.92rem",
              marginBottom: "2.5rem",
            }}
          >
            {tr(
              "Monasteries, organisations, and online archives within the Dharma Realm Buddhist Association network.",
            )}
          </p>
          <div style={{ borderTop: "0.5px solid var(--border)" }}>
            {links.map((item) => (
              <LinkRow key={item.title} item={item} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
