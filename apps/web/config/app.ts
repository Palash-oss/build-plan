/** Product identity. "Live home" is a working name: change it here only. */
export const APP = {
  name: "Live home",
  /** No domain yet, so metadata URLs stay unset. */
  url: undefined as string | undefined,
  /** Demo controls (role switch, dev OTP banner). Off for real users once sign-in exists. */
  demo: process.env.NEXT_PUBLIC_DEMO !== "0",
} as const;
