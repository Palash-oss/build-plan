import { route } from "@/lib/server/api";
import { notificationsOf } from "@/lib/server/view";

export const GET = route("GET /api/notifications", async ({ db, actor }) => ({
  notifications: await notificationsOf(db, actor),
}));
