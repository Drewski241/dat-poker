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
      (item.kind === "deck" || item.kind === "roof" || item.kind === "post" || item.kind === "ledge") &&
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

const VOLT_LANES = [44, 78, 112];

function nearestLane(y: number): number {
  let best = VOLT_LANES[0] ?? 78;
  let bestD = Infinity;
  for (const lane of VOLT_LANES) {
    const d = Math.abs(lane - y);
    if (d < bestD) {
      bestD = d;
      best = lane;
    }
  }
  return best;
}

function steerVolt(state: SimState): InputFrame {
  const lane = nearestLane(state.y);
  const ahead = state.bodies.filter(
    (item) => item.kind === "barrier" && item.x > state.x - 8 && item.x < state.x + 150,
  );
  const blocked = ahead.some((item) => Math.abs(item.y - lane) < 18);
  let target = lane;
  if (blocked) {
    const open = VOLT_LANES.find(
      (candidate) => !ahead.some((item) => Math.abs(item.y - candidate) < 18),
    );
    target = open ?? lane;
  }
  return { x: 1, y: toward(state.y, target, 4), action: 1 };
}

function flyNova(state: SimState): InputFrame {
  const comet = state.bodies.find(
    (item) => item.kind === "comet" && !item.flag && Math.hypot(item.x - state.x, item.y - state.y) < 42,
  );
  if (comet) {
    return {
      x: state.x > comet.x ? 1 : -1,
      y: state.y > comet.y ? 1 : -1,
      action: 0,
    };
  }
  const crystal = nearest(state, "crystal");
  if (!crystal) return { x: 0, y: 0, action: 0 };
  const aligned = Math.abs(crystal.y + crystal.h / 2 - (state.y + state.h / 2)) < 12;
  const inFront = crystal.x > state.x;
  return {
    x: toward(state.x, crystal.x, 8),
    y: toward(state.y, crystal.y, 6),
    action: aligned && inFront ? 1 : 0,
  };
}

const CARVE_LANES = [64, 96, 128];

function carveLane(y: number): number {
  let best: number = CARVE_LANES[1] ?? 96;
  let bestD = Infinity;
  for (const lane of CARVE_LANES) {
    const d = Math.abs(lane - y);
    if (d < bestD) {
      bestD = d;
      best = lane;
    }
  }
  return best;
}

function carveAurora(state: SimState): InputFrame {
  const lane = carveLane(state.y);
  const ahead = state.bodies.filter((item) => item.x > state.x - 8 && item.x < state.x + 150 && !item.flag);
  const banner = ahead.find((item) => item.kind === "banner" && item.x < state.x + 58);
  const blocked = ahead.some((item) => item.kind === "pine" && Math.abs(item.y + 12 - lane) < 20);
  let target = lane;
  if (blocked) {
    const open = CARVE_LANES.find(
      (candidate) => !ahead.some((item) => item.kind === "pine" && Math.abs(item.y + 12 - candidate) < 20),
    );
    target = open ?? lane;
  }
  const action = banner && state.vy <= 0 && state.cooldown === 0 ? 1 : 0;
  return { x: 1, y: toward(state.y, target, 5), action };
}

function swimReef(state: SimState): InputFrame {
  const pearls = state.bodies.filter((item) => item.kind === "pearl" && !item.flag && item.x > state.x - 8);
  const pearl = pearls.sort((a, b) => a.x - b.x)[0];
  const finish = state.bodies.find((item) => item.kind === "finish");
  const target = pearl ?? finish;
  const jelly = state.bodies.find(
    (item) => item.kind === "jelly" && item.x > state.x - 10 && item.x < state.x + 70 && Math.abs(item.y - state.y) < 26,
  );
  const y = jelly ? (state.y >= jelly.y ? 1 : -1) : target ? toward(state.y + 4, target.y, 8) : 0;
  const dash = state.meter > 55 && pearl != null && pearl.x - state.x < 90 && pearl.x > state.x ? 1 : 0;
  return { x: 1, y, action: dash };
}

function angDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function slashHalo(state: SimState): InputFrame {
  const myRing = state.meter >= 62 ? 74 : 50;
  const targets = state.bodies.filter((item) => (item.kind === "shard" || item.kind === "prism") && item.flag === 0);
  if (targets.length === 0) return { x: 1, y: 0, action: 0 };
  let best = targets[0]!;
  let bestCost = Infinity;
  for (const item of targets) {
    const ring = item.kind === "prism" ? 74 : 50;
    const cost = Math.abs(angDelta(state.vx, item.vx)) + (ring === myRing ? 0 : 1.6);
    if (cost < bestCost) {
      bestCost = cost;
      best = item;
    }
  }
  const ring = best.kind === "prism" ? 74 : 50;
  const delta = angDelta(state.vx, best.vx);
  if (Math.abs(state.meter - ring) > 8) {
    return { x: delta > 0.15 ? 1 : delta < -0.15 ? -1 : 0, y: ring > state.meter ? 1 : -1, action: 0 };
  }
  const x = delta > 0.06 ? 1 : delta < -0.06 ? -1 : 0;
  return { x, y: 0, action: Math.abs(delta) < 0.5 ? 1 : 0 };
}

function skilled(state: SimState): InputFrame {
  switch (state.gameId) {
    case "aurora-carve":
      return carveAurora(state);
    case "reef-dash":
      return swimReef(state);
    case "halo-slash":
      return slashHalo(state);
    case "ember-run":
      return jumpAtEdge(state, 36);
    case "volt-rail":
      return steerVolt(state);
    case "nova-break":
      return flyNova(state);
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
