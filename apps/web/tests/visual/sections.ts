import { MOCKUP, type Pair } from "./compare";

export const mock = (hash = "") => `${MOCKUP}/${hash ? `#${hash}` : ""}`;

/**
 * Mockup section ↔ app section. Every ticket that builds a screen adds its sections here.
 * The mockup is hash-routed: the landing page is at "/", app screens at "/#overview" and so on.
 */
export const PAIRS: Pair[] = [
  // Landing (the site nav sits over the hero, so it is part of this section)
  { name: "landing-hero", mockup: { url: mock(), selector: "#nowl" }, app: { url: "/", selector: "#nowl" } },
  // Live 3D: the model itself is masked (WebGL is off in the visual projects).
  {
    name: "landing-live3d",
    mockup: { url: mock(), selector: "#live3d" },
    app: { url: "/", selector: "#live3d" },
  },
  // The rest of the landing page, section by section.
  ...(
    [
      ["landing-tour", "#tourl"],
      ["landing-studio", "#studiol"],
      ["landing-any", "#anyl"],
      ["landing-decide", "#decide"],
      ["landing-builders", "#builders"],
      ["landing-cta", "section.cta"],
      ["landing-footer", "footer.lfoot"],
    ] as const
  ).map(([name, selector]) => ({
    name,
    mockup: { url: mock(), selector },
    app: { url: "/", selector },
  })),
];
