//import templeDuskImage from "@/assets/BuddhaHallDusk.webp";
import templeDayImageFile from "@/assets/BuddhaHallExteriorDay.webp";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/HomeIntro";
import { responsiveImage } from "@/lib/responsive-image";

const templeDayImage = await responsiveImage(templeDayImageFile);

const { tr } = pageText(isChinese ? zh : {});

export function HomeIntro() {
  return (
    <section style={{ backgroundColor: "var(--background)" }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-nav pb-8 text-center">
        <h1
          className="type-page-title heading-flush"
          style={{ marginBottom: "0.75rem" }}
        >
          {tr("Gold Coast Dharma Realm")}
        </h1>
        <p
          style={{
            fontFamily: "var(--font-body)",
            fontStyle: "italic",
            fontSize: "1.25rem",
            color: "var(--foreground)",
          }}
        >
          {tr("A Mahayana Buddhist monastery in the Gold Coast hinterland")}
        </p>
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
        <div style={{ overflow: "hidden", borderRadius: 2 }}>
          <img
            {...templeDayImage}
            sizes="(min-width: 1152px) 1088px, 100vw"
            alt={tr("Buddha Hall at Gold Coast Dharma Realm]")}
            style={{ width: "100%", display: "block" }}
          />
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12">
        <div
          className="type-body"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1.25rem",
            color: "var(--foreground)",
            fontSize: "1.0625rem",
          }}
        >
          <p>
            {tr(
              "Gold Coast Dharma Realm is a Mahayana Buddhist monastery in Bonogin, home to resident monastics who practise the teachings in full.",
            )}
          </p>
          <p>
            {tr(
              "Dharma talks, ceremonies, and retreats are held throughout the year and open to all. Visitors are welcome to attend, observe, or walk the grounds.",
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
