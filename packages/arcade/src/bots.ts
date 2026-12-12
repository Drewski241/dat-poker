import { createMatch, stepMatch } from "./sim.js";
import { NEUTRAL_INPUT, packFrame } from "./tape.js";
import type { ArcadeGameId, Body, InputFrame, SimState } from "./types.js";
import { MAX_TICKS, isArcadeGameId } from "./types.js";

function nearest(state: SimState, kind: string): Body | null {
  let best: Body | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  const px = state.x + state.w / 2;
  const py = state.y + state.h / 2;
  for (const item of state.bodies) {
    if (item.kind !== kind || item.flag) continue;
    const dx = item.x + item.w / 2 - px;
    const dy = item.y + item.h / 2 - py;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

function toward(from: number, to: number, dead: number): -1 | 0 | 1 {
  if (to > from + dead) return 1;
  if (to < from - dead) return -1;
  return 0;
}

function jumpAtEdge(state: SimState, leadPx: number): InputFrame {
  const feet = state.y + state.h;
  const platforms = state.bodies.filter(
    (item) =>
      (item.kind === "deck" || item.kind === "roof" || item.kind === "post") &&
      state.x + state.w > item.x + 2 &&
      state.x < item.x + item.w - 2 &&
      Math.abs(feet - item.y) < 10,
  );
  const current = platforms.sort((a, b) => a.y - b.y)[0];
  let action: 0 | 1 = 0;
  if (state.grounded && current) {
    const lead = current.x + current.w - (state.x + state.w);
    if (lead < leadPx) action = 1;
  }
  return { x: 1, y: 0, action };
}

function skilled(state: SimState): InputFrame {
  switch (state.gameId) {
    case "pool-deck":
      return jumpAtEdge(state, 30);
    case "rooftop-dash":
      return jumpAtEdge(state, 28);
    case "tide-jump":
      return jumpAtEdge(state, 26);
    case "canyon-drift": {
      const gate = state.bodies
        .filter((item) => item.kind === "gate" && item.x + item.w > state.x)
        .sort((a, b) => a.x - b.x)[0];
      if (!gate) return NEUTRAL_INPUT;
      const cy = state.y + state.h / 2;
      const gy = gate.y + gate.h / 2;
      return { x: 0, y: toward(cy, gy, 2), action: 0 };
    }
    case "cloud-run": {
      let bestY = 84;
      let bestClear = -1;
      for (let y = 28; y <= 136; y += 6) {
        let clear = 360;
        for (const item of state.bodies) {
          if (item.kind !== "storm" || item.x + item.w < state.x + 8 || item.x > state.x + 280) continue;
          const coreTop = item.y + 6;
          const coreBottom = item.y + item.h - 6;
          if (y + state.h > coreTop && y < coreBottom) clear = Math.min(clear, item.x - state.x);
        }
        const preference = clear - Math.abs(y - state.y) * 0.15;
        if (preference > bestClear) {
          bestClear = preference;
          bestY = y;
        }
      }
      const dy = bestY - state.y;
      let y: -1 | 0 | 1 = 0;
      let action: 0 | 1 = 0;
      if (dy < -10 || state.vy > 0.65) {
        y = -1;
        action = 1;
      } else if (dy > 10 || state.vy < -0.65) {
        y = 1;
      } else if (state.vy > 0.2) {
        action = 1;
      }
      return { x: 1, y, action };
    }
    case "night-hunt": {
      const quarry = nearest(state, "quarry");
      if (!quarry) return NEUTRAL_INPUT;
      const px = state.x + state.w / 2;
      const py = state.y + state.h / 2;
      const qx = quarry.x + quarry.w / 2;
      const qy = quarry.y + quarry.h / 2;
      const dx = qx - px;
      const want = (dx >= 0 ? 1 : -1) as 1 | -1;
      if (state.facing !== want) return { x: want, y: toward(py, qy, 6), action: 0 };
      const dist = dx * dx + (qy - py) * (qy - py);
      return {
        x: toward(px, qx, 12),
        y: toward(py, qy, 8),
        action: dist < 40 * 40 ? 1 : 0,
      };
    }
    case "meteor-garden": {
      const fruit = nearest(state, "fruit");
      if (!fruit) return NEUTRAL_INPUT;
      return {
        x: toward(state.x, fruit.x, 3),
        y: toward(state.y, fruit.y, 3),
        action: 0,
      };
    }
    case "lantern-dive": {
      let target = state.bodies.find((item) => item.kind === "finish") ?? null;
      if (state.meter < 60) {
        const bubble = nearest(state, "bubble");
        if (bubble && bubble.x < state.x + 240) target = bubble;
      }
      const eel = state.bodies.find(
        (item) => item.kind === "eel" && Math.abs(item.x - state.x) < 40 && Math.abs(item.y - state.y) < 28,
      );
      const y = eel ? (state.y > eel.y ? 1 : -1) : target ? toward(state.y, target.y, 8) : 0;
      return { x: 1, y, action: 0 };
    }
  }
}

export function sampleTape(gameId: string, seed: number, style: "skilled" | "idle"): number[] {
  if (!isArcadeGameId(gameId)) throw new Error(`Unknown arcade game: ${gameId}`);
  let state = createMatch(gameId, seed);
  const tape: number[] = [];
  while (!state.finished && !state.failed && tape.length < MAX_TICKS) {
    const input = style === "idle" ? NEUTRAL_INPUT : skilled(state);
    tape.push(packFrame(input));
    state = stepMatch(state, input);
  }
  return tape;
}

export function samplePolicy(gameId: ArcadeGameId, state: SimState): InputFrame {
  if (state.gameId !== gameId) return NEUTRAL_INPUT;
  return skilled(state);
}
