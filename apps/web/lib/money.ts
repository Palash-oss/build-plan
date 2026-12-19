/**
 * Money is held as integer paise everywhere (build prompt, Phase 6: "money totals in paise").
 * These format it the way the mockup shows it.
 */
export type Paise = number;

/** ₹ amount with Indian digit grouping, whole rupees: 4880000 paise → "₹48,800". */
export const inr = (p: Paise) => "₹" + Math.round(p / 100).toLocaleString("en-IN");

/** ₹ in lakh, one decimal unless whole: 1480000000 paise → "₹148 L", 74000000 → "₹7.4 L". */
export function lakh(p: Paise) {
  const rupees = p / 100;
  return "₹" + (rupees / 100000).toFixed(rupees % 100000 ? 1 : 0) + " L";
}

/** Rupees (as the mockup writes them) to paise. */
export const rs = (rupees: number): Paise => Math.round(rupees * 100);
