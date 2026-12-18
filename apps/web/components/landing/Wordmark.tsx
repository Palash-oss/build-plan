import Link from "next/link";
import { APP } from "@/config/app";

/** House mark and product name. */
export function Wordmark({ href = "/", hideNameOnPhone }: { href?: string; hideNameOnPhone?: boolean }) {
  return (
    <Link className="word" href={href}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path d="M2 10.5 11 3l9 7.5V20H2Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 20v-6h6v6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      {hideNameOnPhone ? <span>{APP.name}</span> : APP.name}
    </Link>
  );
}
