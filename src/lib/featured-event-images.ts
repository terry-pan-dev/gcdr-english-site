import { featuredEvents } from "@/data/featuredEvents";
import { responsiveImage, type ResponsiveImage } from "./responsive-image";

/** The images of the featured event cards, by event id */
export type FeaturedEventImages = Record<
  string,
  { image: ResponsiveImage; mobileImage?: ResponsiveImage }
>;

/** Server only. Give the result to <FeaturedEvent> in the Astro page. */
export async function featuredEventImages(): Promise<FeaturedEventImages> {
  const entries = await Promise.all(
    featuredEvents.map(async ({ eventId, image, mobileImage }) => [
      eventId,
      {
        image: await responsiveImage(image),
        mobileImage: mobileImage && (await responsiveImage(mobileImage)),
      },
    ]),
  );
  return Object.fromEntries(entries);
}
