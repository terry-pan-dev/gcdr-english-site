import masterHuaImageFile from "@/assets/MasterHuaBW.webp";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/HomeMasterHua";
import { responsiveImage } from "@/lib/responsive-image";

const masterHuaImage = await responsiveImage(masterHuaImageFile);

const { tr } = pageText(isChinese ? zh : {});

export function HomeMasterHua() {
  return (
    <section style={{ backgroundColor: "var(--background)" }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 md:pt-12 md:pb-20">
        {" "}
        <div className="grid gap-8 md:gap-x-12 lg:gap-x-16 md:grid-cols-[minmax(280px,420px)_1fr] md:grid-rows-[auto_1fr] items-start">
          {/* Heading */}
          <h2
            className="type-section-title mb-0 ml-0 pl-0 md:col-start-2 md:row-start-1"
            style={{
              fontSize: "clamp(1.75rem, 3vw, 2.25rem)",
              marginLeft: 0,
              paddingLeft: 0,
            }}
          >
            {tr("The Venerable Master Hsuan Hua")}
          </h2>

          {/* Photo */}
          <a
            href="/master-hua"
            className="block mx-auto md:mx-0 md:col-start-1 md:row-start-1 md:row-span-2"
            aria-label={tr("Read more about Master Hua")}
          >
            <img
              {...masterHuaImage}
              sizes="420px"
              loading="lazy"
              alt={tr("The Venerable Master Hsuan Hua")}
              className="w-full"
              style={{
                maxWidth: "420px",
                display: "block",
                borderRadius: 2,
                filter: "grayscale(100%)",
              }}
            />
          </a>

          {/* Body text */}
          <div
            className="type-body md:col-start-2 md:row-start-2"
            style={{
              color: "var(--foreground)",
              fontSize: "1.0625rem",
              maxWidth: "42rem",
            }}
          >
            <p>
              {tr(
                "Gold Coast Dharma Realm is part of the Dharma Realm Buddhist Association, founded by the Venerable Master Hsuan Hua (1918-1995). A disciple of Master Empty Cloud (Xū Yún), Master Hua dedicated his life to bringing the Buddhist teachings to the Western world.",
              )}
            </p>

            <a
              href="/master-hua"
              className="type-link inline-block font-medium"
              style={{ marginTop: "1rem" }}
            >
              {tr("Read more about Master Hua →")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
