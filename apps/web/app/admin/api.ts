/** The admin page's calls to the server. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      ...(body && {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      }),
    });
  } catch {
    throw new Refused(0, "");
  }
  const out = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || !out) throw new Refused(res.status, out?.message ?? "");
  return out;
}
