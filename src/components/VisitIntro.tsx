import pathImageFile from "@/assets/PathOffice.webp";
import { directionsUrl } from "@/lib/site-links";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/VisitIntro";
import { responsiveImage } from "@/lib/responsive-image";

const pathImage = await responsiveImage(pathImageFile);

const { tr, rich } = pageText(isChinese ? zh : {});

export function VisitIntro() {
  return (
    <section id="visit" style={{ backgroundColor: "var(--background)" }}>
      <div className="pt-nav pb-4">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="type-page-title heading-flush mb-6">
            {tr("Visiting the Monastery")}
          </h1>
          <p className="type-body" style={{ color: "var(--foreground)" }}>
            {rich(
              "Visitors are welcome to come during visiting hours, to attend activities, or just be here as the monastery goes about its day. For Dharma talks, ceremonies, or retreats, please see the <0>Events page</0> for current offerings.",
              <a href="/events" className="type-link" />,
            )}
          </p>
        </div>
      </div>

      {/* ── Grounds Photo ────────────────────────────────────── */}
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 pb-4"
        style={{ maxWidth: "72rem" }}
      >
        <div
          style={{
            margin: "2.5rem 0",
            overflow: "hidden",
            borderRadius: 2,
          }}
        >
          <img
            {...pathImage}
            sizes="(min-width: 1152px) 1088px, (min-width: 480px) 100vw, 480px"
            alt={tr("Garden path and grounds of Gold Coast Dharma Realm")}
            style={{
              width: "100%",
              height: "clamp(260px, 40vw, 420px)",
              objectFit: "cover",
              objectPosition: "center 100%",
              display: "block",
            }}
          />
        </div>
      </div>

      {/* ── Visiting Hours & Location ────────────────────────── */}
      <div
        className="pt-10 pb-14 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-10">
            {/* Visiting Hours */}
            <div>
              <h3 className="type-subtitle mb-5">{tr("Visiting Hours")}</h3>
              <div
                style={{
                  borderTop: "0.5px solid var(--border)",
                }}
              >
                <div
                  className="type-body"
                  style={{
                    color: "var(--foreground)",
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "0.5rem 0",
                    borderBottom: "0.5px solid var(--border)",
                  }}
                >
                  <span style={{ color: "var(--foreground)" }}>
                    {tr("Saturday")}
                  </span>
                  <span>{tr("7:30 AM – 3:00 PM")}</span>
                </div>
                <div
                  className="type-body"
                  style={{
                    color: "var(--foreground)",
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "0.5rem 0",
                  }}
                >
                  <span style={{ color: "var(--foreground)" }}>
                    {tr("Sunday")}
                  </span>
                  <span>{tr("7:30 AM – 11:30 AM")}</span>
                </div>
              </div>
            </div>

            {/* Location */}
            <div>
              <h3 className="type-subtitle mb-5">{tr("Location")}</h3>
              <p className="type-body" style={{ color: "var(--foreground)" }}>
                {rich(
                  "Gold Coast Dharma Realm<0/>106 Bonogin Road<1/>Bonogin, Queensland, 4213",
                  <br />,
                  <br />,
                )}
              </p>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="type-link inline-block font-medium"
                style={{
                  marginTop: "0.85rem",
                }}
              >
                {tr("Get Directions →")}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
