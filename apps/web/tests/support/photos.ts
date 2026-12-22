import { PNG } from "pngjs";

/** A small real photo to upload: the server refuses files that aren't images. */
export const photo = (name: string) => {
  const png = new PNG({ width: 8, height: 6 });
  png.data.forEach((_, i) => (png.data[i] = i % 4 === 3 ? 255 : (i * 7) % 256));
  return { name, mimeType: "image/png", buffer: PNG.sync.write(png) };
};
