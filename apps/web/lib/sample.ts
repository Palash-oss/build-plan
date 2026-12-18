/**
 * Sample project shown on the landing page and in the demo. Every value here is seed data
 * (sample: true) and is replaced by real project data in Phase 3.
 */
export const SAMPLE = {
  sample: true,
  /** Current build week of the sample flat. */
  week: 14,
  project: { flat: "Flat 1204, Tower B", site: "Skyline Residences, Baner", bhk: 3, carpet: 104.6 },
  /** The two demo people behind the role switch. */
  people: { owner: "S. Kale", builder: "Vikram" },
} as const;
