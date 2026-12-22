import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/lib/server/db";
import { IDS } from "@/lib/server/db/seed";
import { BadImage, cleanImage } from "@/lib/server/image";
import { addPhoto, openPhoto, photoLink } from "@/lib/server/photos";
import { raiseDemand, type Actor } from "@/lib/server/rules";
import { diskStorage, getStorage } from "@/lib/server/storage";
import { flatView } from "@/lib/server/view";
import { seededDb } from "./open";

vi.stubEnv("SESSION_SECRET", "test-only-".repeat(4));
const fixture = (f: string) => readFileSync(path.join(process.cwd(), "tests/server/fixtures", f));
const FILES = { "gps.jpg": "jpeg", "gps-progressive.jpg": "jpeg", "gps.png": "png", "gps.webp": "webp" };

describe("metadata is removed from stored photos", () => {
  for (const [f, type] of Object.entries(FILES))
    it(f, () => {
      const raw = fixture(f);
      expect(raw.toString("latin1")).toMatch(/SECRETGPS/);
      const { mime, bytes } = cleanImage(raw);
      expect(mime).toBe(`image/${type}`);
      expect(bytes.toString("latin1")).not.toMatch(/SECRET|2026:12:16|xmpmeta/);
      // Nothing left to remove the second time.
      expect(cleanImage(bytes).bytes.equals(bytes)).toBe(true);
    });

  it("a JPEG keeps its rotation, and only that; a PNG keeps every pixel", () => {
    const { bytes } = cleanImage(fixture("gps.jpg"));
    const exif = bytes.indexOf("Exif\0\0", 0, "latin1");
    expect(bytes.readUInt16BE(exif - 2)).toBe(34);
    expect(bytes.readUInt16BE(exif + 6 + 18)).toBe(6);
    const raw = fixture("gps.png");
    expect(PNG.sync.read(cleanImage(raw).bytes).data.equals(PNG.sync.read(raw).data)).toBe(true);
  });

  it("refuses files that aren't photos, whatever they're called, and ones cut off anywhere", () => {
    for (const bad of [
      "",
      "<svg onload=alert(1)>",
      "GIF89a",
      "%PDF-1.7",
      "\xff\xd8\xff\xd9",
      "RIFF\x04\0\0\0WEBP",
    ])
      expect(() => cleanImage(Buffer.from(bad, "latin1")), bad).toThrow(BadImage);
    for (const f of ["gps.jpg", "gps.png", "gps.webp"]) {
      const good = f === "gps.jpg" ? cleanImage(fixture(f)).bytes : fixture(f);
      for (let n = 0; n < good.length; n += 7)
        expect(() => cleanImage(good.subarray(0, n)), `${f} cut at ${n}`).toThrow(BadImage);
    }
  });
});

describe("LH-06: photos are private and links expire", () => {
  const engineer: Actor = { id: IDS.engineer, name: "Vikram", role: "engineer" };
  const dir = mkdtempSync(path.join(tmpdir(), "livehome-photos-"));
  const storage = diskStorage(dir);
  let db: Db;
  let id: string;
  beforeAll(async () => {
    db = await seededDb();
    id = await addPhoto(db, storage, engineer, IDS.flat, fixture("gps.jpg"));
  });
  afterAll(async () => {
    await db.close();
    rmSync(dir, { recursive: true });
  });
  const open = (link: string, now?: number) => {
    const url = new URL(link, "http://x");
    return openPhoto(db, storage, url.pathname.split("/").at(-1)!, url, now);
  };

  it("a fresh link opens the cleaned photo", async () => {
    const res = await open(photoLink(id));
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(Buffer.from(await res.arrayBuffer()).equals(cleanImage(fixture("gps.jpg")).bytes)).toBe(true);
  });

  it("an expired, changed or missing signature opens nothing", async () => {
    const link = photoLink(id);
    const until = Number(new URL(link, "http://x").searchParams.get("until"));
    const other = await addPhoto(db, storage, engineer, IDS.flat, fixture("gps.png"));
    const refused = expect.objectContaining({ rule: "LH-06" });
    await expect(open(link, until - 1)).resolves.toBeTruthy();
    await expect(open(link, until)).rejects.toEqual(refused);
    for (const bad of [
      link.replace(String(until), String(until + 60_000)),
      link.replace(id, other),
      link.replace(/sig=.*/, "sig="),
      `/api/photos/${id}`,
    ])
      await expect(open(bad), bad).rejects.toEqual(refused);
  });

  it("a demand's proof photos reach the owner as links that open", async () => {
    await raiseDemand(db, engineer, { flatId: IDS.flat, photoIds: [id], stageComplete: true });
    const d = (await flatView(db, IDS.flat)).decisions.find((x) => x.kind === "pay")!;
    expect(d).toMatchObject({ proof: "1 site photo", photos: [expect.stringContaining(id)] });
    expect((await open(d.photos![0]!)).status).toBe(200);
    expect((await flatView(db, IDS.neighbourFlat)).decisions).toEqual([]);
  });

  it("limits size and unused uploads; a refused file leaves nothing behind", async () => {
    const files = readdirSync(dir).length;
    await expect(
      addPhoto(db, storage, engineer, IDS.flat, Buffer.alloc(10 * 1024 * 1024 + 1)),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/10 MB/),
    });
    await expect(addPhoto(db, storage, engineer, IDS.flat, Buffer.from("no"))).rejects.toMatchObject({
      rule: "input",
    });
    expect(readdirSync(dir)).toHaveLength(files);
    await db.query(
      `insert into photo (flat_id, storage_key, mime, bytes, uploaded_by)
       select $1, 'k' || n, 'image/png', 1, $2 from generate_series(1, 50) n`,
      [IDS.flat, IDS.engineer],
    );
    await expect(addPhoto(db, storage, engineer, IDS.flat, fixture("gps.png"))).rejects.toMatchObject({
      rule: "state",
    });
  });

  it("storage keys can't leave the folder; a hosted database has no storage yet", async () => {
    await expect(storage.put("../../evil", Buffer.from("x"))).rejects.toThrow(/key/);
    vi.stubEnv("DATABASE_URL", "postgres://x");
    expect(() => getStorage()).toThrow(/isn't set up/);
    vi.stubEnv("DATABASE_URL", undefined);
  });
});
