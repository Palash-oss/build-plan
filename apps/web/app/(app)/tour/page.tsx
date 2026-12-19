import { tourRoom } from "@/lib/plans/flat";
import { Tour } from "./Tour";

/** /tour?room=kitchen opens the tour in that room (landing pins, Overview, Specifications, Decisions). */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[] }>;
}) {
  const { room } = await searchParams;
  return <Tour initial={tourRoom(typeof room === "string" ? room : undefined)} />;
}
