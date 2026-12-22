import { expect, type APIRequestContext } from "@playwright/test";
import { photo } from "./photos";

type Job = { id: string; token: string; kind: string; plan: { rooms: Record<string, unknown> } };

/**
 * Stand in for the render worker: take one job and hand in a small picture. The queue is shared by every
 * test, so the job may belong to another one, which is fine: it gets its picture too.
 */
export async function renderOne(api: APIRequestContext) {
  const auth = { authorization: `Bearer ${process.env.RENDER_SECRET}` };
  const claimed = await api.post("/api/worker/claim", { headers: auth });
  expect(claimed.status()).toBe(200);
  const { job } = (await claimed.json()) as { job: Job | null };
  if (!job) return false;
  const pins = Object.fromEntries(Object.keys(job.plan.rooms).map((k, i) => [k, [0.2 + i * 0.05, 0.5]]));
  const res = await api.post(`/api/worker/jobs/${job.id}/result`, {
    headers: {
      ...auth,
      "content-type": "image/png",
      "x-render-token": job.token,
      "x-render-meta": JSON.stringify({ width: 8, height: 6, ...(job.kind === "cutaway" && { pins }) }),
    },
    data: photo("render.png").buffer,
  });
  expect(res.status(), await res.text()).toBe(200);
  return true;
}
