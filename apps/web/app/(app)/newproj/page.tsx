import { NewProject } from "./NewProject";

/** /newproj?walk=1 opens the sample flat from the inside (the tour's "Walk it freely in 3D"). */
export default async function Page({ searchParams }: { searchParams: Promise<{ walk?: string }> }) {
  const walk = (await searchParams).walk === "1";
  // Keyed: following the walk link while already here starts again with the flat.
  return <NewProject key={String(walk)} walk={walk} />;
}
