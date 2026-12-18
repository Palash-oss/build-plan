import { MOCKUP, type Pair } from "./compare";

/**
 * Mockup section ↔ app section. Every ticket that builds a screen adds its sections here.
 * The mockup is hash-routed: the landing page is at "/", app screens at "/#overview" and so on.
 */
export const PAIRS: Pair[] = [];

export const mock = (hash = "") => `${MOCKUP}/${hash ? `#${hash}` : ""}`;
