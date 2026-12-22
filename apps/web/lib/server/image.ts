/**
 * Uploaded photos (LH-06): the type is read from the bytes, never from the name, and everything that
 * isn't picture is dropped: location, device, thumbnails, comments, and data after the image's end.
 * Only a JPEG's rotation is kept, or phone photos would lie on their side.
 */
export type Mime = "image/jpeg" | "image/png" | "image/webp";

const ascii = (b: Buffer, at: number, n: number) => b.toString("latin1", at, at + n);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export class BadImage extends Error {}

/** The photo without its metadata. Throws BadImage when it isn't a whole JPEG, PNG or WebP. */
export function cleanImage(b: Buffer): { mime: Mime; bytes: Buffer } {
  try {
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return { mime: "image/jpeg", bytes: jpeg(b) };
    if (b.subarray(0, 8).equals(PNG)) return { mime: "image/png", bytes: png(b) };
    if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return { mime: "image/webp", bytes: webp(b) };
  } catch (e) {
    // Reading past the end: the file is cut off.
    if (!(e instanceof RangeError)) throw e;
  }
  throw new BadImage("Not a JPEG, PNG or WebP photo.");
}

/** The rotation (1 to 8) in an Exif block, or 1. */
function rotation(exif: Buffer): number {
  const le = ascii(exif, 0, 2) === "II";
  const u16 = (at: number) => (le ? exif.readUInt16LE(at) : exif.readUInt16BE(at));
  const u32 = (at: number) => (le ? exif.readUInt32LE(at) : exif.readUInt32BE(at));
  try {
    const dir = u32(4);
    for (let i = 0; i < u16(dir); i++) {
      const at = dir + 2 + i * 12;
      if (u16(at) === 0x0112) return u16(at + 8) >= 1 && u16(at + 8) <= 8 ? u16(at + 8) : 1;
    }
  } catch {
    // A broken block has no rotation worth keeping.
  }
  return 1;
}

/** An Exif segment that holds the rotation and nothing else. */
function rotationOnly(r: number): Buffer {
  const b = Buffer.alloc(36);
  b.writeUInt16BE(0xffe1, 0);
  b.writeUInt16BE(34, 2);
  b.write("Exif\0\0MM\0*", 4, "latin1");
  b.writeUInt32BE(8, 14); // first directory
  b.writeUInt16BE(1, 18); // one entry
  b.writeUInt16BE(0x0112, 20);
  b.writeUInt16BE(3, 22); // a short
  b.writeUInt32BE(1, 24);
  b.writeUInt16BE(r, 28);
  return b;
}

function jpeg(b: Buffer): Buffer {
  const out: Buffer[] = [b.subarray(0, 2)];
  let turn = 1;
  let picture = false;
  let at = 2;
  for (;;) {
    if (b.readUInt8(at) !== 0xff) throw new BadImage("Broken JPEG.");
    while (b.readUInt8(at + 1) === 0xff) at++; // padding
    const m = b.readUInt8(at + 1);
    if (m === 0xd9) {
      if (!picture) throw new BadImage("No picture in this JPEG.");
      if (turn !== 1) out.splice(1, 0, rotationOnly(turn));
      return Buffer.concat([...out, b.subarray(at, at + 2)]);
    }
    const end = at + 2 + b.readUInt16BE(at + 2);
    if (end > b.length) throw new RangeError();
    const app = m >= 0xe0 && m <= 0xef;
    if (m === 0xe1 && ascii(b, at + 4, 6) === "Exif\0\0") turn = rotation(b.subarray(at + 10, end));
    const keep =
      m === 0xe0 // JFIF header
        ? ascii(b, at + 4, 5) === "JFIF\0"
        : m === 0xe2 // colour profile
          ? ascii(b, at + 4, 12) === "ICC_PROFILE\0"
          : m === 0xee // Adobe colour transform
            ? ascii(b, at + 4, 5) === "Adobe"
            : !app && m !== 0xfe;
    if (keep) out.push(b.subarray(at, end));
    at = end;
    if (m === 0xda) {
      // Picture data runs to the next real marker (FF00 and FFD0 to FFD7 are part of it).
      picture = true;
      const from = at;
      for (;;) {
        at = b.indexOf(0xff, at);
        if (at < 0) throw new RangeError();
        const n = b.readUInt8(at + 1);
        if (n !== 0 && !(n >= 0xd0 && n <= 0xd7)) break;
        at += 2;
      }
      out.push(b.subarray(from, at));
    }
  }
}

const PNG_KEEP = new Set("IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP sBIT cICP bKGD pHYs".split(" "));

function png(b: Buffer): Buffer {
  const out: Buffer[] = [b.subarray(0, 8)];
  let picture = false;
  for (let at = 8; ;) {
    const end = at + 12 + b.readUInt32BE(at);
    if (end > b.length) throw new RangeError();
    const type = ascii(b, at + 4, 4);
    if (at === 8 && type !== "IHDR") throw new BadImage("Broken PNG.");
    if (PNG_KEEP.has(type)) out.push(b.subarray(at, end));
    picture ||= type === "IDAT";
    if (type === "IEND") {
      if (!picture) throw new BadImage("No picture in this PNG.");
      return Buffer.concat(out);
    }
    at = end;
  }
}

const WEBP_KEEP = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP", "ANIM", "ANMF"]);

function webp(b: Buffer): Buffer {
  const out: Buffer[] = [];
  const total = 8 + b.readUInt32LE(4);
  if (total > b.length) throw new RangeError();
  let picture = false;
  for (let at = 12; at + 8 <= total;) {
    const size = b.readUInt32LE(at + 4);
    const end = at + 8 + size + (size % 2);
    if (end > total) throw new RangeError();
    const type = ascii(b, at, 4);
    if (WEBP_KEEP.has(type)) {
      const chunk = Buffer.from(b.subarray(at, end));
      // The header's flags for the Exif (8) and XMP (4) parts that are dropped here.
      if (type === "VP8X") chunk[8] = chunk[8]! & ~0x0c;
      out.push(chunk);
    }
    picture ||= type === "VP8 " || type === "VP8L" || type === "ANMF";
    at = end;
  }
  if (!picture) throw new BadImage("No picture in this WebP.");
  const body = Buffer.concat(out);
  const head = Buffer.from("RIFF\0\0\0\0WEBP", "latin1");
  head.writeUInt32LE(4 + body.length, 4);
  return Buffer.concat([head, body]);
}
