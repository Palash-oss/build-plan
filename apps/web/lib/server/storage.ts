import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/** Where photos are kept. Nothing here is ever served directly; see lib/server/photos.ts. */
export type Storage = {
  put(key: string, bytes: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
};

/** A private folder, for local use. Keys are made by the server, but are checked all the same. */
export function diskStorage(dir: string): Storage {
  const file = (key: string) => {
    if (!/^[a-f0-9-]{36}$/.test(key)) throw new Error("Bad storage key");
    return path.join(dir, key);
  };
  return {
    async put(key, bytes) {
      await mkdir(dir, { recursive: true });
      await writeFile(file(key), bytes, { flag: "wx" });
    },
    get: (key) =>
      readFile(file(key)).catch((e: NodeJS.ErrnoException) => {
        if (e.code === "ENOENT") return null;
        throw e;
      }),
  };
}

/** A hosted app has no lasting disk: the Supabase Storage version of this is needed before going live. */
export function getStorage(): Storage {
  if (process.env.DATABASE_URL) throw new Error("Photo storage for a hosted database isn't set up yet.");
  return diskStorage(path.join(process.env.DATA_DIR ?? path.join(process.cwd(), ".data"), "photos"));
}
