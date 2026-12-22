import { route } from "@/lib/server/api";

export const GET = route("GET /api/me", async ({ actor }) => ({ me: actor }));
