import Link from "next/link";

/** A page that exists so links work, saying plainly what isn't built yet. */
export function Placeholder({ title, body, back }: { title: string; body: string; back: string }) {
  return (
    <main style={{ padding: "clamp(24px,6vw,80px)", display: "grid", gap: 16, maxWidth: 720 }}>
      <h1>{title}</h1>
      <p className="ink2">{body}</p>
      <p>
        <Link className="btn" href="/">
          {back}
        </Link>
      </p>
    </main>
  );
}
