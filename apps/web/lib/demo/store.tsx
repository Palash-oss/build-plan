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
import type { Role, View } from "@/lib/nav";
import { seal } from "./chain";
import { initialState, nextToSeal, reduce, type Action, type DemoState } from "./state";

/** Demo state lives in this tab only (sessionStorage), like the mockup's in-memory data. */
const KEY = "lh-demo-v1";

type Demo = {
  state: DemoState;
  dispatch: (a: Action) => void;
  notify: (to: Role, t: string, link: View) => void;
};

const Ctx = createContext<Demo | null>(null);

export const clock = () =>
  new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

export function DemoProvider({ children }: { children: ReactNode }) {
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

  // Seal new signed records into the chain, one at a time, oldest first.
  const toSeal = nextToSeal(state);
  const sealRec = toSeal === null ? null : state.records[toSeal];
  useEffect(() => {
    if (toSeal === null || !sealRec) return;
    let live = true;
    void seal(sealRec, state.records[toSeal - 1]).then((l) => {
      if (live) dispatch({ type: "seal", index: toSeal, ...l });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the record being sealed
  }, [toSeal, sealRec]);

  const notify = useCallback(
    (to: Role, t: string, link: View) => dispatch({ type: "notify", to, t, link, time: clock() }),
    [],
  );
  const value = useMemo(() => ({ state, dispatch, notify }), [state, notify]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo(): Demo {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDemo needs <DemoProvider>");
  return d;
}
