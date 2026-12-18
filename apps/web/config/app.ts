/** Product identity. "Live home" is a working name: change it here only. */
export const APP = {
  name: "Live home",
  /** No domain yet, so metadata URLs stay unset. */
  url: undefined as string | undefined,
} as const;

/**
 * Demo controls (role switch, dev OTP banner): on unless DEMO=0. Off for real users once sign-in exists.
 * Read on the server at request time, so the same build can run with demo controls on or off.
 */
export const demoMode = (env: Record<string, string | undefined> = process.env) => env.DEMO !== "0";
