/**
 * App menus per role, from mockup/features.js (NAVO, NAVB) and section 5c of the build prompt.
 * "builder" is the site engineer's menu until Phase 3 adds architect and admin.
 */
export type Role = "owner" | "builder";
export const ROLES: Role[] = ["owner", "builder"];

export const VIEWS = [
  "overview",
  "studio",
  "tour",
  "decisions",
  "schedule",
  "payments",
  "loan",
  "snags",
  "docs",
  "records",
  "messages",
  "boq",
  "interiors",
  "specs",
  "newproj",
  "portfolio",
  "site-week",
  "post",
  "site-req",
  "site-pay",
] as const;
export type View = (typeof VIEWS)[number];

export type Group = "money" | "handover" | "more";
export type NavEntry = { view: View } | { group: Group };

const v = (...views: View[]): NavEntry[] => views.map((view) => ({ view }));
const g = (group: Group): NavEntry => ({ group });

export const NAV: Record<Role, NavEntry[]> = {
  owner: [
    ...v("overview", "studio", "tour", "decisions", "schedule"),
    g("money"),
    ...v("payments", "loan"),
    g("handover"),
    ...v("snags", "docs", "records"),
    g("more"),
    ...v("messages", "boq", "interiors", "specs", "newproj"),
  ],
  builder: [
    ...v("portfolio", "site-week", "post", "studio", "site-req", "site-pay"),
    g("handover"),
    ...v("snags", "docs", "records"),
    g("more"),
    ...v("messages", "boq", "newproj"),
  ],
};

export const isView = (s: string | undefined): s is View => VIEWS.includes(s as View);

export const menuHas = (role: Role, view: View) => NAV[role].some((e) => "view" in e && e.view === view);

/** The first screen of a role's menu. */
export const homeOf = (role: Role): View => (NAV[role].find((e) => "view" in e) as { view: View }).view;

/**
 * The role a page is shown as: the current one when its menu has the page, otherwise the other one
 * (the mockup's route() does the same, so a link to an owner-only page switches to the owner).
 */
export const roleFor = (current: Role, view: View | undefined): Role =>
  !view || menuHas(current, view) ? current : current === "owner" ? "builder" : "owner";

export const parseRole = (s: string | undefined): Role => (s === "builder" ? "builder" : "owner");

/** Cookie that keeps the demo role between visits. */
export const ROLE_COOKIE = "lh-role";
