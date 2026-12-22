import { describe, expect, it } from "vitest";
import { edit, moveRoom, newEditor, rectOf, resizeRoom, snap, type EditAction } from "@/lib/plans/edit";
import type { Room } from "@/lib/three/plan";

const room = (x0: number, y0: number, x1: number, y1: number): Room => ({ n: "Room", x0, y0, x1, y1 });
const plot: [number, number] = [12, 14];
const run = (...as: EditAction[]) => as.reduce(edit, newEditor("house"));

describe("plan editor", () => {
  it("snaps to half a metre", () => {
    expect([0.2, 0.25, 0.7, 3.74, 3.76].map(snap)).toEqual([0, 0.5, 0.5, 3.5, 4]);
  });

  it("moving keeps the size and stays inside the plot", () => {
    expect(moveRoom(room(0, 0, 3, 4), 2, 1.5, plot)).toEqual(room(2, 1.5, 5, 5.5));
    expect(moveRoom(room(0, 0, 3, 4), 99, -5, plot)).toEqual(room(9, 0, 12, 4));
  });

  it("resizing holds the opposite corner, with sides of 1 m or more, inside the plot", () => {
    const r = room(2, 2, 6, 6);
    expect(resizeRoom(r, "ne", [8, 7], plot)).toEqual(room(2, 2, 8, 7));
    expect(resizeRoom(r, "sw", [1, 0.5], plot)).toEqual(room(1, 0.5, 6, 6));
    expect(resizeRoom(r, "nw", [9, 1], plot)).toEqual(room(5, 2, 6, 3));
    expect(resizeRoom(r, "se", [99, -9], plot)).toEqual(room(2, 0, 12, 6));
    expect(rectOf([5, 9], [2, -3], plot)).toEqual({ x0: 2, y0: 0, x1: 5, y1: 9 });
  });

  it("undo and redo bring back sizes, deletions and new rooms", () => {
    const start = newEditor("house");
    const living = start.plan.floors[0]![0]!;
    let e = edit(start, { type: "place", i: 0, r: { ...living, x1: 7 } });
    e = edit(e, { type: "remove", i: 1 });
    e = edit(e, { type: "draw", r: room(0, 10, 3, 13) });
    expect(e.plan.floors[0]).toHaveLength(8);
    expect(e.plan.sel).toBe(7);
    for (let i = 0; i < 3; i++) e = edit(e, { type: "undo" });
    expect(e.plan.floors).toEqual(start.plan.floors);
    expect(edit(e, { type: "undo" })).toBe(e);
    for (let i = 0; i < 3; i++) e = edit(e, { type: "redo" });
    expect(e.plan.floors[0]![0]!.x1).toBe(7);
    expect(e.plan.floors[0]).toHaveLength(8);
  });

  it("a new change drops redo; a drag that ends where it began is no step; 60 steps are kept", () => {
    const living = newEditor("house").plan.floors[0]![0]!;
    expect(run({ type: "place", i: 0, r: { ...living } }).undo).toHaveLength(0);
    expect(run({ type: "remove", i: 0 }, { type: "undo" }, { type: "remove", i: 1 }).redo).toHaveLength(0);
    const steps = Array.from({ length: 70 }, (_, i) => ({
      type: "nudge" as const,
      dx: 0,
      dy: i % 2 ? -0.5 : 0.5,
    }));
    expect(run({ type: "select", i: 0 }, ...steps).undo).toHaveLength(60);
  });

  it("nudging against the plot's edge does nothing", () => {
    const e = run({ type: "select", i: 0 });
    expect(edit(e, { type: "nudge", dx: -0.5, dy: 0 })).toBe(e);
    expect(edit(e, { type: "nudge", dx: 0.5, dy: 0 }).plan.floors[0]![0]).toMatchObject({ x0: 0.5, x1: 6.5 });
  });

  it("only houses get more floors, three at most; undo returns to the floor below", () => {
    const three = run({ type: "addFloor" });
    expect(three.plan.floors).toHaveLength(3);
    expect(three.plan.f).toBe(2);
    expect(edit(three, { type: "addFloor" })).toBe(three);
    expect(edit(three, { type: "undo" }).plan).toMatchObject({ f: 0 });
    const flat = newEditor("flat");
    expect(edit(flat, { type: "addFloor" })).toBe(flat);
    // Editing the copy leaves the floor it came from alone.
    const cut = edit(three, { type: "remove", i: 0 });
    expect(cut.plan.floors.map((f) => f.length)).toEqual([8, 7, 6]);
  });

  it("changing building type starts a new history", () => {
    const e = run({ type: "remove", i: 0 }, { type: "load", t: "shop" });
    expect(e.undo).toHaveLength(0);
    expect(e.plan.t).toBe("shop");
  });
});
