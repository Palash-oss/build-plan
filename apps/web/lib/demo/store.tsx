"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import type { Role, View } from "@/lib/nav";
import { load, refusal, run, signIn, type Command, type Loaded, type Refusal } from "./remote";
import { initialState, reduce, type Action, type DemoState } from "./state";

/**
 * What this tab remembers (sessionStorage): the screens that aren't on the server yet. Decisions,
 * payments, updates and records are kept too, only so a reload doesn't flash the seed data.
 */
const KEY = "lh-demo-v1";

type Demo = {
  state: DemoState;
  dispatch: (a: Action) => void;
  notify: (to: Role, t: string, link: View) => void;
  /** Make a change on the server, then show the result. Null when it worked, otherwise why not. */
  send: (c: Command) => Promise<Refusal | null>;
  /** Sign in to the demo as this role. */
  setRole: (r: Role) => void;
};

const Ctx = createContext<Demo | null>(null);

export const clock = () =>
  new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

export function DemoProvider({ demo, children }: { demo: boolean; children: ReactNode }) {
  // Seed state on the server and on first render, so the HTML matches; this tab's saved state
  // (if any) is loaded right after.
  const [state, dispatch] = useReducer(
    (s: DemoState, a: Action | { type: "load"; s: DemoState }) => (a.type === "load" ? a.s : reduce(s, a)),
    undefined,
    initialState,
  );
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      // Fields added since the tab saved its state start from the seed.
      if (saved)
        dispatch({ type: "load", s: { ...initialState(), ...(JSON.parse(saved) as Partial<DemoState>) } });
    } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

  /**
   * The server. Everything goes through one queue: signing in, then each change, then reading the flat
   * again, so a change made while the page is still signing in waits instead of failing.
   */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const now = useRef<{ role: Role; flat: Loaded["flat"] | null }>({ role: "owner", flat: null });
  const inTurn = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const p = queue.current.then(fn);
    queue.current = p.catch(() => {});
    return p;
  }, []);
  const refresh = useCallback(async () => {
    const { role } = now.current;
    if (demo) await signIn(role);
    const from = await load(role);
    now.current.flat = from.flat;
    dispatch({ type: "loaded", from });
  }, [demo]);
  const setRole = useCallback(
    (role: Role) => {
      now.current = { role, flat: null };
      // Not signed in, or no connection: the page keeps showing the sample data it came with, and any
      // change says why it can't be made.
      if (demo) void inTurn(refresh).catch(refusal);
    },
    [demo, inTurn, refresh],
  );
  const send = useCallback(
    (c: Command) => {
      // Sent as whoever made it, even if the role is switched while it waits its turn.
      const { role } = now.current;
      return inTurn(async () => {
        try {
          // Another tab may have switched the shared session to the other role.
          if (demo) await signIn(role);
          await run(c, now.current.flat ?? (await load(role)).flat);
        } catch (e) {
          return refusal(e);
        }
        // Done; failing to read it back is not a failure of the change.
        await refresh().catch(refusal);
        return null;
      });
    },
    [demo, inTurn, refresh],
  );
  // What the other side did shows up on coming back to the page, and every 20 s while it's open.
  useEffect(() => {
    if (!demo) return;
    const again = () => {
      if (document.visibilityState === "visible") void inTurn(refresh).catch(refusal);
    };
    const id = setInterval(again, 20_000);
    window.addEventListener("focus", again);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", again);
    };
  }, [demo, inTurn, refresh]);

  const notify = useCallback(
    (to: Role, t: string, link: View) => dispatch({ type: "notify", to, t, link, time: clock() }),
    [],
  );
  const value = useMemo(() => ({ state, dispatch, notify, send, setRole }), [state, notify, send, setRole]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo(): Demo {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDemo needs <DemoProvider>");
  return d;
}

/** What to tell the person when the server refused a change. */
export function useProblem() {
  const t = useTranslations("app.problem");
  return (r: Refusal) => (r.rule === "offline" ? t("offline") : r.message || t("other"));
}
