import en from "@/messages/en.json";
import { MOCKUP, type Pair } from "./compare";

/** Screens where the mockup shows sample people and amounts without saying so; the app adds the line. */
const NO_SAMPLE_LINE = ["site-week", "site-req", "site-pay", "post", "portfolio"];
const SHELL_PREVIEWS = [".side .foot label.f:has(#langSel)"];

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
  // App shell. Removed from the mockup first: its language picker (a Phase 8 preview; English only
  // until then).
  {
    name: "app-sidebar",
    only: "visual-desktop",
    // Tall enough for the whole sidebar: at 900 px the mockup's foot hangs below the sticky sidebar
    // (a mockup bug the app fixes by scrolling the menu; tested in app-shell.spec.ts).
    viewport: { width: 1440, height: 1100 },
    mockup: { url: mock("overview"), selector: "aside.side", strip: SHELL_PREVIEWS },
    app: { url: "/overview", selector: "aside.side" },
  },
  // Phone top bar: the layout deliberately differs. The mockup squeezes the menu to 0 px and squashes
  // the bell and home button to fit one row (see the ticket 8 PR), so only the role select, which
  // keeps its fixed size there, is compared. The bell is compared unsquashed in app-sidebar.
  {
    name: "app-topbar-role",
    only: "visual-phone",
    mockup: { url: mock("overview"), selector: ".side .foot", strip: SHELL_PREVIEWS },
    app: { url: "/overview", selector: ".side .foot" },
  },
  // App screens: the page area (the sidebar is compared above).
  ...(
    [
      "overview",
      "studio",
      "tour",
      "decisions",
      "payments",
      "loan",
      "schedule",
      "specs",
      "records",
      "site-week",
      "site-req",
      "site-pay",
      "post",
      "portfolio",
      "snags",
      "docs",
      "messages",
      "boq",
      "interiors",
      "newproj",
    ] as const
  ).map((v) => ({
    name: `app-${v}`,
    mockup: {
      url: mock(v),
      selector: "#view",
      // On phones the mockup's two columns push the page wider than the screen (fixed in the app).
      ...(NO_SAMPLE_LINE.includes(v) && { sampleLine: en.app.sample }),
      ...(v === "specs" && {
        css: "@media(max-width:700px){#view .grid{grid-template-columns:minmax(0,1fr)!important}}",
      }),
    },
    app: { url: `/${v}`, selector: "#view" },
  })),
];
