import { galleryImage, OG_SIZE } from "@/lib/tour/og-card";

/** v6.17: the preview picture for /tour (the gallery). Public, no data. */
export const alt = "Take a little tour of YuleRSVP";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return galleryImage();
}
