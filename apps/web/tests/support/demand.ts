import { expect, type Page } from "@playwright/test";
import { photo } from "./photos";

/** The site engineer raises the plaster demand with `n` photos; the page is then signed in as the owner. */
export async function withDemand(page: Page, n = 3) {
  const api = page.context().request;
  const post = async (path: string, data: object | Buffer) => {
    const res = await api.post(`/api/${path}`, { data });
    expect(res.status(), await res.text()).toBe(200);
    return (await res.json()) as { id: string };
  };
  await post("demo/session", { role: "engineer" });
  const { flats } = (await (await api.get("/api/flats")).json()) as {
    flats: { id: string; number: string }[];
  };
  const flat = flats.find((f) => f.number === "1204")!.id;
  const photoIds = [];
  for (let i = 0; i < n; i++) photoIds.push((await post(`flats/${flat}/photos`, photo("p.png").buffer)).id);
  await post(`flats/${flat}/demands`, { photoIds, stageComplete: true });
  await post("demo/session", { role: "owner" });
}
