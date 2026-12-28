import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";

/** Props for an <img>. Always add `sizes`, so the browser can choose a copy. */
export type ResponsiveImage = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
};

const WIDTHS = [400, 600, 800, 1200, 1600, 2000];

/**
 * Makes WebP copies of an image from src/assets/ in some widths, at build time.
 *
 * This works on the server only. A component without a `client:` directive can
 * call it at the top of its file. For a component with one, call it in the
 * Astro page and give the result to the component as a prop.
 */
export async function responsiveImage(
  image: ImageMetadata,
): Promise<ResponsiveImage> {
  const largest = Math.min(image.width, WIDTHS[WIDTHS.length - 1]);
  const widths = [...WIDTHS.filter((width) => width < largest), largest];
  const copies = await getImage({
    src: image,
    width: Math.min(largest, 800),
    widths,
    format: "webp",
  });
  return {
    src: copies.src,
    srcSet: copies.srcSet.attribute,
    width: image.width,
    height: image.height,
  };
}
