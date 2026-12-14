import type { ArcadeGameId, Body, InputFrame, RunOutcome, SimState } from "./types.js";
import { MAX_TICKS } from "./types.js";
import { isArcadeGameId } from "./types.js";
import { unpackFrame } from "./tape.js";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ri(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function body(partial: Omit<Body, "vx" | "vy" | "flag"> & Partial<Pick<Body, "vx" | "vy" | "flag">>): Body {
  return { vx: 0, vy: 0, flag: 0, ...partial };
}

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function cloneState(state: SimState): SimState {
  return {
    ...state,
    collected: state.collected.slice(),
    bodies: state.bodies.map((item) => ({ ...item })),
  };
}

function base(gameId: ArcadeGameId, extras: Partial<SimState> & Pick<SimState, "x" | "y" | "w" | "h" | "bodies" | "worldW" | "worldH" | "cam">): SimState {
  return {
    gameId,
    tick: 0,
    vx: 0,
    vy: 0,
    grounded: true,
    facing: 1,
    score: 0,
    finished: false,
    failed: false,
    meter: 100,
    cooldown: 0,
    collected: [],
    waterY: -1,
    ...extras,
  };
}

function poolDeck(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  const groundY = 148;
  bodies.push(body({ id: id++, kind: "deck", x: 0, y: groundY, w: 200, h: 28 }));
  let cursor = 200;
  while (cursor < 1500) {
    cursor += ri(rng, 50, 68);
    const w = ri(rng, 120, 180);
    bodies.push(body({ id: id++, kind: "deck", x: cursor, y: groundY, w, h: 28 }));
    if (rng() < 0.5 && w > 90) {
      bodies.push(
        body({
          id: id++,
          kind: "chair",
          x: cursor + ri(rng, 16, Math.max(18, Math.floor(w * 0.42))),
          y: groundY - 16,
          w: 18,
          h: 16,
        }),
      );
    }
    cursor += w;
  }
  bodies.push(body({ id: id++, kind: "finish", x: cursor + 8, y: groundY - 52, w: 22, h: 52 }));
  return base("pool-deck", {
    x: 28,
    y: groundY - 20,
    w: 14,
    h: 20,
    bodies,
    worldW: cursor + 80,
    worldH: 180,
    cam: "scroll",
    waterY: groundY,
  });
}

function nightHunt(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  for (let i = 0; i < 6; i++) {
    bodies.push(
      body({
        id: id++,
        kind: "quarry",
        x: ri(rng, 24, 280),
        y: ri(rng, 18, 146),
        w: 14,
        h: 14,
        vx: rng() < 0.5 ? 1.15 : -1.15,
        vy: rng() < 0.5 ? 0.85 : -0.85,
      }),
    );
  }
  for (let i = 0; i < 3; i++) {
    bodies.push(
      body({
        id: id++,
        kind: "decoy",
        x: ri(rng, 20, 286),
        y: ri(rng, 16, 150),
        w: 12,
        h: 12,
        vx: rng() < 0.5 ? 0.45 : -0.45,
        vy: rng() < 0.5 ? 0.35 : -0.35,
      }),
    );
  }
  return base("night-hunt", {
    x: 150,
    y: 82,
    w: 12,
    h: 12,
    bodies,
    worldW: 320,
    worldH: 180,
    cam: "arena",
    grounded: false,
  });
}

function cloudRun(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 260;
  while (x < 1900) {
    bodies.push(body({ id: id++, kind: "puff", x: x - 40, y: ri(rng, 8, 140), w: ri(rng, 28, 48), h: 14 }));
    const stormTop = rng() < 0.5;
    const stormY = stormTop ? ri(rng, 6, 36) : ri(rng, 108, 132);
    bodies.push(body({ id: id++, kind: "storm", x, y: stormY, w: ri(rng, 36, 54), h: stormTop ? ri(rng, 28, 40) : 36 }));
    const ringY = stormTop ? ri(rng, 96, 140) : ri(rng, 18, 70);
    bodies.push(body({ id: id++, kind: "ring", x: x + 28, y: ringY, w: 14, h: 14 }));
    x += ri(rng, 130, 180);
  }
  bodies.push(body({ id: id++, kind: "finish", x: 2050, y: 16, w: 26, h: 148 }));
  return base("cloud-run", {
    x: 36,
    y: 78,
    vx: 2.15,
    w: 18,
    h: 10,
    bodies,
    worldW: 2160,
    worldH: 180,
    cam: "scroll",
    grounded: false,
  });
}

function canyonDrift(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 240;
  while (x < 1760) {
    const gapY = ri(rng, 24, 108);
    const gapH = ri(rng, 52, 72);
    bodies.push(body({ id: id++, kind: "rock", x, y: 0, w: 26, h: gapY }));
    const below = gapY + gapH;
    bodies.push(body({ id: id++, kind: "rock", x, y: below, w: 26, h: Math.max(8, 180 - below) }));
    bodies.push(body({ id: id++, kind: "gate", x, y: gapY, w: 26, h: gapH }));
    x += ri(rng, 150, 210);
  }
  bodies.push(body({ id: id++, kind: "finish", x: 1880, y: 0, w: 24, h: 180 }));
  return base("canyon-drift", {
    x: 28,
    y: 82,
    w: 12,
    h: 12,
    bodies,
    worldW: 1980,
    worldH: 180,
    cam: "scroll",
    grounded: false,
    meter: 36,
  });
}

function lanternDive(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 180;
  while (x < 1680) {
    bodies.push(body({ id: id++, kind: "lantern", x, y: ri(rng, 22, 142), w: 12, h: 12 }));
    if (rng() < 0.7) {
      bodies.push(body({ id: id++, kind: "bubble", x: x + ri(rng, 16, 48), y: ri(rng, 18, 146), w: 12, h: 12 }));
    }
    if (rng() < 0.55) {
      bodies.push(
        body({
          id: id++,
          kind: "eel",
          x: x + 10,
          y: ri(rng, 24, 140),
          w: 22,
          h: 8,
          vx: rng() < 0.5 ? 1.1 : -1.1,
          vy: rng() < 0.5 ? 0.55 : -0.55,
        }),
      );
    }
    x += ri(rng, 140, 190);
  }
  bodies.push(body({ id: id++, kind: "finish", x: 1820, y: 48, w: 30, h: 84 }));
  return base("lantern-dive", {
    x: 24,
    y: 80,
    w: 14,
    h: 10,
    bodies,
    worldW: 1920,
    worldH: 180,
    cam: "scroll",
    grounded: false,
  });
}

function rooftopDash(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let y = 136;
  bodies.push(body({ id: id++, kind: "roof", x: 0, y, w: 170, h: 14 }));
  let cursor = 170;
  while (cursor < 1460) {
    cursor += ri(rng, 44, 62);
    y = clamp(y + ri(rng, -24, 22), 78, 148);
    const w = ri(rng, 100, 150);
    bodies.push(body({ id: id++, kind: "roof", x: cursor, y, w, h: 14 }));
    if (rng() < 0.65) {
      bodies.push(body({ id: id++, kind: "coin", x: cursor + w * 0.5, y: y - 20, w: 10, h: 10 }));
    }
    cursor += w;
  }
  bodies.push(body({ id: id++, kind: "finish", x: cursor + 6, y: y - 46, w: 18, h: 46 }));
  return base("rooftop-dash", {
    x: 22,
    y: 136 - 20,
    w: 14,
    h: 20,
    bodies,
    worldW: cursor + 70,
    worldH: 210,
    cam: "scroll",
  });
}

function meteorGarden(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  for (let i = 0; i < 5; i++) {
    bodies.push(
      body({
        id: id++,
        kind: "meteor",
        x: 16 + i * 58,
        y: ri(rng, -70, 20),
        w: 14,
        h: 16,
        vx: rng() < 0.5 ? 0.35 : -0.35,
        vy: 1.25 + rng() * 0.7,
      }),
    );
  }
  for (let i = 0; i < 7; i++) {
    let fx = ri(rng, 18, 290);
    let fy = ri(rng, 18, 140);
    if (Math.abs(fx - 154) < 24 && Math.abs(fy - 150) < 24) fy = 28 + i * 8;
    bodies.push(body({ id: id++, kind: "fruit", x: fx, y: fy, w: 12, h: 12 }));
  }
  return base("meteor-garden", {
    x: 154,
    y: 150,
    w: 12,
    h: 12,
    bodies,
    worldW: 320,
    worldH: 180,
    cam: "arena",
    grounded: false,
  });
}

function tideJump(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 0;
  let y = 128;
  for (let i = 0; i < 11; i++) {
    y = clamp(y - ri(rng, 0, 7) + ri(rng, 0, 3), 56, 132);
    const w = ri(rng, 52, 76);
    bodies.push(body({ id: id++, kind: "post", x, y, w, h: 200 }));
    x += w + ri(rng, 42, 64);
  }
  const last = bodies[bodies.length - 1]!;
  bodies.push(body({ id: id++, kind: "finish", x: last.x + 10, y: last.y - 30, w: 16, h: 30 }));
  return base("tide-jump", {
    x: 10,
    y: 128 - 18,
    w: 12,
    h: 18,
    bodies,
    worldW: x + 40,
    worldH: 180,
    cam: "scroll",
    waterY: 176,
  });
}

function voltRail(seed: number): SimState {
  const rng = mulberry32(seed);
  const lanes = [44, 78, 112];
  const bodies: Body[] = [];
  let id = 1;
  let x = 220;
  while (x < 2500) {
    x += ri(rng, 160, 220);
    const lane = rng() < 0.62 ? 1 : ri(rng, 0, 2);
    bodies.push(body({ id: id++, kind: "barrier", x, y: lanes[lane] ?? 78, w: 46, h: 22 }));
    const open = (lane + 1 + (rng() < 0.5 ? 0 : 1)) % 3;
    bodies.push(
      body({
        id: id++,
        kind: "spark",
        x: x + ri(rng, 56, 90),
        y: (lanes[open] ?? 78) + 4,
        w: 12,
        h: 12,
      }),
    );
  }
  bodies.push(body({ id: id++, kind: "finish", x: 2680, y: 36, w: 18, h: 100 }));
  return base("volt-rail", {
    x: 40,
    y: 78,
    w: 26,
    h: 16,
    bodies,
    worldW: 2760,
    worldH: 180,
    cam: "scroll",
    meter: 100,
  });
}

function novaBreak(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  for (let i = 0; i < 6; i++) {
    bodies.push(
      body({
        id: id++,
        kind: "crystal",
        x: ri(rng, 70, 280),
        y: ri(rng, 16, 140),
        w: 14,
        h: 14,
        vx: rng() < 0.5 ? 0.55 : -0.55,
        vy: rng() < 0.5 ? 0.4 : -0.4,
      }),
    );
  }
  for (let i = 0; i < 3; i++) {
    bodies.push(
      body({
        id: id++,
        kind: "comet",
        x: ri(rng, 40, 260),
        y: ri(rng, 12, 140),
        w: 18,
        h: 18,
        vx: rng() < 0.5 ? 1.15 : -1.15,
        vy: rng() < 0.5 ? 0.85 : -0.85,
      }),
    );
  }
  return base("nova-break", {
    x: 24,
    y: 80,
    w: 16,
    h: 12,
    bodies,
    worldW: 320,
    worldH: 180,
    cam: "arena",
    meter: 100,
    facing: 1,
  });
}

function emberRun(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 0;
  let y = 140;
  bodies.push(body({ id: id++, kind: "ledge", x, y, w: 180, h: 16 }));
  x = 180;
  while (x < 1700) {
    x += ri(rng, 40, 48);
    y = clamp(y + ri(rng, -16, 12), 96, 146);
    const w = ri(rng, 110, 160);
    bodies.push(body({ id: id++, kind: "ledge", x, y, w, h: 16 }));
    if (rng() < 0.75) {
      bodies.push(body({ id: id++, kind: "cinder", x: x + ri(rng, 18, Math.max(20, w - 28)), y: y - 18, w: 10, h: 10 }));
    }
    x += w;
  }
  const last = bodies.filter((item) => item.kind === "ledge").at(-1);
  bodies.push(body({ id: id++, kind: "finish", x: (last?.x ?? x) + (last?.w ?? 0) - 8, y: (last?.y ?? 140) - 36, w: 16, h: 36 }));
  return base("ember-run", {
    x: 16,
    y: 140 - 20,
    w: 14,
    h: 20,
    bodies,
    worldW: x + 80,
    worldH: 180,
    cam: "scroll",
  });
}

const CARVE_LANES = [64, 96, 128];

function auroraCarve(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 300;
  let bannerAt = 760;
  while (x < 2300) {
    if (x >= bannerAt) {
      bodies.push(body({ id: id++, kind: "banner", x, y: 48, w: 26, h: 108 }));
      bannerAt += ri(rng, 540, 700);
      x += 170;
      continue;
    }
    const lane = ri(rng, 0, 2);
    bodies.push(body({ id: id++, kind: "pine", x, y: (CARVE_LANES[lane] ?? 96) - 12, w: 18, h: 36 }));
    const open = (lane + 1) % 3;
    bodies.push(body({ id: id++, kind: "mote", x: x + 30, y: (CARVE_LANES[open] ?? 96) + 1, w: 12, h: 12 }));
    x += ri(rng, 190, 250);
  }
  bodies.push(body({ id: id++, kind: "finish", x: 2480, y: 36, w: 16, h: 120 }));
  return base("aurora-carve", {
    x: 48,
    y: 96,
    w: 16,
    h: 14,
    bodies,
    worldW: 2580,
    worldH: 180,
    cam: "scroll",
  });
}

function reefDash(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  let x = 200;
  let y = 84;
  while (x < 1880) {
    y = clamp(y + ri(rng, -26, 26), 30, 136);
    bodies.push(body({ id: id++, kind: "pearl", x, y, w: 12, h: 12 }));
    if (rng() < 0.72) {
      const side = rng() < 0.5 ? -40 : 40;
      bodies.push(
        body({
          id: id++,
          kind: "jelly",
          x: x + ri(rng, 36, 78),
          y: clamp(y + side, 16, 148),
          w: 16,
          h: 18,
          vy: rng() < 0.5 ? 0.65 : -0.65,
        }),
      );
    }
    if (rng() < 0.55) {
      bodies.push(body({ id: id++, kind: "coral", x: x + 16, y: 152, w: ri(rng, 16, 34), h: ri(rng, 14, 26) }));
    }
    x += ri(rng, 140, 180);
  }
  bodies.push(body({ id: id++, kind: "finish", x: 2040, y: 24, w: 18, h: 130 }));
  return base("reef-dash", {
    x: 28,
    y: 80,
    w: 22,
    h: 12,
    bodies,
    worldW: 2140,
    worldH: 180,
    cam: "scroll",
    facing: 1,
    meter: 100,
  });
}

function ringOf(kind: string): number {
  return kind === "prism" || kind === "spike" ? 74 : 50;
}

function placeRing(item: Body): void {
  const radius = ringOf(item.kind);
  item.x = 160 + Math.cos(item.vx) * radius - 6;
  item.y = 90 + Math.sin(item.vx) * radius - 6;
  item.w = 12;
  item.h = 12;
}

function haloSlash(seed: number): SimState {
  const rng = mulberry32(seed);
  const bodies: Body[] = [];
  let id = 1;
  for (let i = 0; i < 5; i++) {
    bodies.push(body({ id: id++, kind: "shard", x: 0, y: 0, w: 12, h: 12, vx: (i / 5) * Math.PI * 2 + 0.5, vy: 0.011 }));
  }
  for (let i = 0; i < 4; i++) {
    bodies.push(body({ id: id++, kind: "prism", x: 0, y: 0, w: 12, h: 12, vx: (i / 4) * Math.PI * 2 + 0.15, vy: -0.013 }));
  }
  for (let i = 0; i < 2; i++) {
    bodies.push(body({ id: id++, kind: "mine", x: 0, y: 0, w: 12, h: 12, vx: rng() * Math.PI * 2, vy: 0.017 }));
  }
  for (let i = 0; i < 2; i++) {
    bodies.push(body({ id: id++, kind: "spike", x: 0, y: 0, w: 12, h: 12, vx: rng() * Math.PI * 2, vy: -0.015 }));
  }
  for (const item of bodies) placeRing(item);
  const angle = -Math.PI / 2;
  return base("halo-slash", {
    x: 160 + Math.cos(angle) * 50 - 7,
    y: 90 + Math.sin(angle) * 50 - 7,
    w: 14,
    h: 14,
    vx: angle,
    bodies,
    worldW: 320,
    worldH: 180,
    cam: "arena",
    meter: 50,
    facing: 1,
  });
}

export function createMatch(gameId: string, seed: number): SimState {
  if (!isArcadeGameId(gameId) || !Number.isFinite(seed)) {
    throw new Error(`Unknown arcade game: ${gameId}`);
  }
  const safeSeed = seed >>> 0;
  switch (gameId) {
    case "volt-rail":
      return voltRail(safeSeed);
    case "nova-break":
      return novaBreak(safeSeed);
    case "ember-run":
      return emberRun(safeSeed);
    case "aurora-carve":
      return auroraCarve(safeSeed);
    case "reef-dash":
      return reefDash(safeSeed);
    case "halo-slash":
      return haloSlash(safeSeed);
    case "pool-deck":
      return poolDeck(safeSeed);
    case "night-hunt":
      return nightHunt(safeSeed);
    case "cloud-run":
      return cloudRun(safeSeed);
    case "canyon-drift":
      return canyonDrift(safeSeed);
    case "lantern-dive":
      return lanternDive(safeSeed);
    case "rooftop-dash":
      return rooftopDash(safeSeed);
    case "meteor-garden":
      return meteorGarden(safeSeed);
    case "tide-jump":
      return tideJump(safeSeed);
  }
}

function takePickup(state: SimState, kinds: Record<string, number>): void {
  for (const item of state.bodies) {
    if (item.flag || !(item.kind in kinds)) continue;
    if (!overlap(state, item)) continue;
    item.flag = 1;
    state.score += kinds[item.kind] ?? 0;
    state.collected.push(item.id);
  }
}

function reachFinish(state: SimState): void {
  for (const item of state.bodies) {
    if (item.kind !== "finish") continue;
    if (overlap(state, item) || state.x >= item.x) state.finished = true;
  }
}

function stepPlatformer(state: SimState, input: InputFrame, failBelow: number, chairs: boolean): SimState {
  const n = cloneState(state);
  n.tick += 1;
  const accel = 0.38;
  const maxVx = 3.25;
  n.vx = clamp(n.vx + input.x * accel, -maxVx, maxVx);
  if (input.x === 0) n.vx *= 0.8;
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.vy += 0.42;
  if (input.action && n.grounded) {
    n.vy = -7.15;
    n.grounded = false;
  }
  n.x += n.vx;
  n.y += n.vy;
  if (n.x < 0) n.x = 0;

  if (chairs) {
    for (const item of n.bodies) {
      if (item.kind !== "chair" || !overlap(n, item)) continue;
      n.vx *= 0.45;
    }
  }

  const prevFeet = n.y + n.h - n.vy;
  const feet = n.y + n.h;
  n.grounded = false;
  if (n.vy >= 0) {
    let landed: Body | null = null;
    for (const item of n.bodies) {
      if (item.kind !== "deck" && item.kind !== "roof" && item.kind !== "post") continue;
      const horiz = n.x + n.w > item.x + 1 && n.x < item.x + item.w - 1;
      if (!horiz) continue;
      if (prevFeet <= item.y + 1 && feet >= item.y - 0.5 && (!landed || item.y < landed.y)) landed = item;
    }
    if (landed) {
      n.y = landed.y - n.h;
      n.vy = 0;
      n.grounded = true;
      if (landed.kind === "post" && !n.collected.includes(landed.id)) n.collected.push(landed.id);
    }
  }

  takePickup(n, { coin: 30 });
  reachFinish(n);
  if (!n.finished && n.y > failBelow) n.failed = true;
  return n;
}

function stepTide(state: SimState, input: InputFrame): SimState {
  const n = stepPlatformer(state, input, 9999, false);
  n.waterY = state.waterY - 0.075;
  if (!n.finished && n.y + n.h > n.waterY) {
    n.failed = true;
    n.finished = false;
  }
  return n;
}

function stepCloud(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.vx = 2.25 + input.x * 0.3;
  n.vy = n.vy * 0.88 + 0.08;
  if (input.action) n.vy -= 0.32;
  n.vy += input.y * 0.14;
  n.vy = clamp(n.vy, -2.2, 2.2);
  n.x += n.vx;
  n.y += n.vy;
  if (n.y < 4 || n.y > 166) n.failed = true;
  takePickup(n, { ring: 50 });
  for (const item of n.bodies) {
    if (item.kind !== "storm") continue;
    const core = { x: item.x + 8, y: item.y + 8, w: Math.max(6, item.w - 16), h: Math.max(6, item.h - 16) };
    if (overlap(n, core)) n.failed = true;
  }
  if (!n.failed) reachFinish(n);
  return n;
}

function bounce(item: Body, worldW: number, worldH: number): void {
  item.x += item.vx;
  item.y += item.vy;
  if (item.x < 4 || item.x > worldW - item.w - 4) item.vx *= -1;
  if (item.y < 4 || item.y > worldH - item.h - 4) item.vy *= -1;
}

function stepHunt(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.x = clamp(n.x + input.x * 2.45, 0, n.worldW - n.w);
  n.y = clamp(n.y + input.y * 2.45, 0, n.worldH - n.h);
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  if (n.cooldown > 0) n.cooldown -= 1;
  for (const item of n.bodies) {
    if (item.flag || (item.kind !== "quarry" && item.kind !== "decoy")) continue;
    bounce(item, n.worldW, n.worldH);
  }
  if (input.action && n.cooldown === 0) {
    n.cooldown = 10;
    const px = n.x + n.w / 2;
    const py = n.y + n.h / 2;
    let best: Body | null = null;
    let bestD = 42 * 42;
    for (const item of n.bodies) {
      if (item.flag || (item.kind !== "quarry" && item.kind !== "decoy")) continue;
      const dx = item.x + item.w / 2 - px;
      const dy = item.y + item.h / 2 - py;
      if (dx * n.facing < 0) continue;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    if (best) {
      best.flag = 1;
      n.score += best.kind === "quarry" ? 100 : -40;
      if (n.score < 0) n.score = 0;
    }
  }
  const quarryLeft = n.bodies.some((item) => item.kind === "quarry" && item.flag === 0);
  if (!quarryLeft) {
    n.finished = true;
    n.score += MAX_TICKS - n.tick;
  } else if (n.tick >= MAX_TICKS) {
    n.finished = true;
  }
  n.meter = n.cooldown === 0 ? 100 : Math.max(0, 100 - n.cooldown * 10);
  return n;
}

function stepCanyon(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.x += 2.15 + (n.meter / 100) * 1.75;
  n.y = clamp(n.y + input.y * 2.7, 2, n.worldH - n.h - 2);
  for (const item of n.bodies) {
    if (item.kind === "rock") {
      const solid =
        item.y === 0
          ? { x: item.x, y: item.y, w: item.w, h: Math.max(0, item.h - 10) }
          : { x: item.x, y: item.y + 10, w: item.w, h: Math.max(0, item.h - 10) };
      if (solid.h > 0 && overlap(n, solid)) n.failed = true;
    }
    if (item.kind === "gate" && item.flag === 0 && n.x > item.x + item.w) {
      item.flag = 1;
      const cy = n.y + n.h / 2;
      const mid = item.y + item.h / 2;
      if (cy >= item.y && cy <= item.y + item.h) {
        if (Math.abs(cy - mid) < item.h * 0.22) {
          n.score += 120;
          n.meter = Math.min(100, n.meter + 16);
        } else {
          n.score += 45;
          n.meter = Math.max(12, n.meter - 8);
        }
      } else {
        n.meter = Math.max(0, n.meter - 30);
        if (n.meter <= 0) n.failed = true;
      }
    }
  }
  if (!n.failed) reachFinish(n);
  if (!n.finished && !n.failed && n.tick >= MAX_TICKS) n.failed = true;
  return n;
}

function stepDive(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.vx = n.vx * 0.86 + input.x * 0.58;
  n.vy = n.vy * 0.86 + input.y * 0.58;
  n.x += n.vx;
  n.y = clamp(n.y + n.vy, 6, n.worldH - n.h - 6);
  if (n.x < 0) n.x = 0;
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.meter -= 0.07;
  for (const item of n.bodies) {
    if (item.kind === "eel") {
      bounce(item, n.worldW, n.worldH);
      if (overlap(n, item)) n.meter -= 0.35;
    }
  }
  for (const item of n.bodies) {
    if (item.flag || (item.kind !== "lantern" && item.kind !== "bubble")) continue;
    if (!overlap(n, item)) continue;
    item.flag = 1;
    if (item.kind === "lantern") n.score += 40;
    else n.meter = Math.min(100, n.meter + 28);
  }
  if (n.meter <= 0) {
    n.meter = 0;
    n.failed = true;
  } else {
    reachFinish(n);
  }
  return n;
}

function stepMeteor(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  if (n.cooldown > 0) n.cooldown -= 1;
  else {
    n.x = clamp(n.x + input.x * 2.35, 0, n.worldW - n.w);
    n.y = clamp(n.y + input.y * 2.35, 0, n.worldH - n.h);
  }
  for (const item of n.bodies) {
    if (item.kind !== "meteor") continue;
    item.x += item.vx;
    item.y += item.vy;
    if (item.x < 0 || item.x > n.worldW - item.w) item.vx *= -1;
    if (item.y > n.worldH + 8) {
      item.y = -18;
      item.x = (item.x + 53) % (n.worldW - item.w);
    }
    if (n.cooldown === 0 && overlap(n, item)) {
      n.score = Math.max(0, n.score - 15);
      n.cooldown = 16;
    }
  }
  takePickup(n, { fruit: 35 });
  const fruitLeft = n.bodies.some((item) => item.kind === "fruit" && item.flag === 0);
  if (!fruitLeft) {
    n.finished = true;
    n.score += MAX_TICKS - n.tick;
  } else if (n.tick >= MAX_TICKS) {
    n.finished = true;
  }
  n.meter = n.cooldown === 0 ? 100 : 30;
  return n;
}

function stepVolt(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.vx = 3.15 + (input.action ? 1.45 : 0) + Math.max(0, input.x) * 0.3;
  n.y = clamp(n.y + input.y * 2.35, 36, 132);
  n.x += n.vx;
  if (n.cooldown > 0) n.cooldown -= 1;
  for (const item of n.bodies) {
    if (item.kind !== "barrier" || n.cooldown > 0 || !overlap(n, item)) continue;
    n.score -= 160;
    n.meter = Math.max(0, n.meter - 26);
    n.cooldown = 22;
  }
  takePickup(n, { spark: 110 });
  reachFinish(n);
  return n;
}

function stepNova(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  n.vx = clamp(n.vx * 0.72 + input.x * 1.05, -2.7, 2.7);
  n.vy = clamp(n.vy * 0.72 + input.y * 1.05, -2.7, 2.7);
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.x = clamp(n.x + n.vx, 2, n.worldW - n.w - 2);
  n.y = clamp(n.y + n.vy, 2, n.worldH - n.h - 2);
  if (n.cooldown > 0) n.cooldown -= 1;
  if (input.action && n.cooldown === 0) {
    n.bodies.push(
      body({
        id: 10000 + n.tick,
        kind: "bolt",
        x: n.facing > 0 ? n.x + n.w : n.x - 12,
        y: n.y + n.h / 2 - 2,
        w: 12,
        h: 4,
        vx: n.facing * 7.2,
        vy: 0,
      }),
    );
    n.cooldown = 7;
  }
  for (const item of n.bodies) {
    if (item.flag) continue;
    if (item.kind === "crystal" || item.kind === "comet") bounce(item, n.worldW, n.worldH);
    if (item.kind === "bolt") {
      item.x += item.vx;
      if (item.x < -16 || item.x > n.worldW + 8) item.flag = 1;
    }
  }
  for (const bolt of n.bodies) {
    if (bolt.kind !== "bolt" || bolt.flag) continue;
    for (const crystal of n.bodies) {
      if (crystal.kind !== "crystal" || crystal.flag || !overlap(bolt, crystal)) continue;
      bolt.flag = 1;
      crystal.flag = 1;
      n.score += 140;
    }
  }
  if (n.cooldown === 0) {
    for (const item of n.bodies) {
      if (item.kind !== "comet" || !overlap(n, item)) continue;
      n.score -= 70;
      n.meter = Math.max(0, n.meter - 22);
      n.cooldown = 16;
      break;
    }
  }
  const crystalsLeft = n.bodies.some((item) => item.kind === "crystal" && item.flag === 0);
  if (!crystalsLeft) {
    n.finished = true;
    n.score += MAX_TICKS - n.tick;
  } else if (n.tick >= MAX_TICKS) {
    n.finished = true;
  }
  return n;
}

function stepAurora(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  if (n.cooldown > 0) n.cooldown -= 1;
  if (input.action && n.vy <= 0 && n.cooldown === 0) n.vy = 16;
  const airborne = n.vy > 0;
  if (n.vy > 0) n.vy -= 1;
  n.y = clamp(n.y + input.y * 2.7, 52, 142);
  n.x += n.cooldown > 0 ? 1.7 : 4.15 + (input.x > 0 ? 0.7 : 0);
  for (const item of n.bodies) {
    if (item.flag || !overlap(n, item)) continue;
    if (item.kind !== "pine" && !(item.kind === "banner" && !airborne)) continue;
    item.flag = 1;
    n.score -= item.kind === "pine" ? 200 : 150;
    n.cooldown = 16;
    n.vy = 0;
  }
  takePickup(n, { mote: 90 });
  reachFinish(n);
  return n;
}

function stepReef(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  if (n.cooldown > 0) n.cooldown -= 1;
  n.meter = Math.min(100, n.meter + 0.55);
  let burst = 0;
  if (input.action && n.cooldown === 0 && n.meter >= 32) {
    n.meter -= 32;
    n.cooldown = 8;
    burst = input.x < 0 ? -5.2 : 5.2;
  }
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.vx = clamp(n.vx * 0.8 + input.x * 0.72 + burst, -2.1, 4.6);
  n.vy = clamp(n.vy * 0.78 + input.y * 0.6, -2.5, 2.5);
  n.x += n.vx;
  if (n.x < 0) n.x = 0;
  n.y = clamp(n.y + n.vy, 8, n.worldH - n.h - 8);
  for (const item of n.bodies) {
    if (item.kind !== "jelly") continue;
    item.y += item.vy;
    if (item.y < 12 || item.y > 150) item.vy *= -1;
  }
  takePickup(n, { pearl: 80 });
  if (n.cooldown === 0) {
    for (const item of n.bodies) {
      if (item.kind !== "jelly" || !overlap(n, item)) continue;
      n.score -= 70;
      n.meter = Math.max(0, n.meter - 18);
      n.cooldown = 14;
      break;
    }
  }
  reachFinish(n);
  return n;
}

function angBetween(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function stepHalo(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  if (n.cooldown > 0) n.cooldown -= 1;
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.vx += input.x * 0.064;
  const targetR = input.y < 0 ? 50 : input.y > 0 ? 74 : n.meter;
  if (n.meter < targetR) n.meter = Math.min(targetR, n.meter + 4.5);
  else if (n.meter > targetR) n.meter = Math.max(targetR, n.meter - 4.5);
  n.x = 160 + Math.cos(n.vx) * n.meter - n.w / 2;
  n.y = 90 + Math.sin(n.vx) * n.meter - n.h / 2;
  for (const item of n.bodies) {
    if (item.kind === "shard" || item.kind === "prism" || item.kind === "mine" || item.kind === "spike") {
      if (!item.flag || item.kind === "mine" || item.kind === "spike") item.vx += item.vy;
      placeRing(item);
    }
  }
  if (input.action && n.cooldown === 0) {
    n.cooldown = 8;
    for (const item of n.bodies) {
      if (item.flag || (item.kind !== "shard" && item.kind !== "prism")) continue;
      if (Math.abs(ringOf(item.kind) - n.meter) > 10) continue;
      if (Math.abs(angBetween(item.vx, n.vx)) > 0.5) continue;
      item.flag = 1;
      n.score += 150;
    }
  }
  if (n.cooldown === 0) {
    for (const item of n.bodies) {
      if (item.flag || (item.kind !== "mine" && item.kind !== "spike") || !overlap(n, item)) continue;
      item.flag = 1;
      n.score -= 80;
      n.cooldown = 10;
      break;
    }
  }
  const left = n.bodies.some((item) => (item.kind === "shard" || item.kind === "prism") && item.flag === 0);
  if (!left) n.finished = true;
  return n;
}

function stepEmber(state: SimState, input: InputFrame): SimState {
  const n = cloneState(state);
  n.tick += 1;
  const accel = 0.42;
  const maxVx = 3.55;
  n.vx = clamp(n.vx + input.x * accel, -maxVx, maxVx);
  if (input.x === 0) n.vx *= 0.78;
  if (input.x !== 0) n.facing = input.x > 0 ? 1 : -1;
  n.vy += 0.4;
  if (input.action && n.grounded) {
    n.vy = -7.35;
    n.grounded = false;
  }
  n.x += n.vx;
  n.y += n.vy;
  if (n.x < 0) n.x = 0;
  const prevFeet = n.y + n.h - n.vy;
  const feet = n.y + n.h;
  n.grounded = false;
  if (n.vy >= 0) {
    let landed: Body | null = null;
    for (const item of n.bodies) {
      if (item.kind !== "ledge") continue;
      const horiz = n.x + n.w > item.x + 1 && n.x < item.x + item.w - 1;
      if (!horiz) continue;
      if (prevFeet <= item.y + 1 && feet >= item.y - 0.5 && (!landed || item.y < landed.y)) landed = item;
    }
    if (landed) {
      n.y = landed.y - n.h;
      n.vy = 0;
      n.grounded = true;
    }
  }
  takePickup(n, { cinder: 45 });
  reachFinish(n);
  if (!n.finished && n.y > 172) n.failed = true;
  return n;
}

export function stepMatch(state: SimState, input: InputFrame): SimState {
  if (state.finished || state.failed) return state;
  switch (state.gameId) {
    case "volt-rail":
      return stepVolt(state, input);
    case "nova-break":
      return stepNova(state, input);
    case "ember-run":
      return stepEmber(state, input);
    case "aurora-carve":
      return stepAurora(state, input);
    case "reef-dash":
      return stepReef(state, input);
    case "halo-slash":
      return stepHalo(state, input);
    case "pool-deck":
      return stepPlatformer(state, input, 176, true);
    case "rooftop-dash":
      return stepPlatformer(state, input, 196, false);
    case "tide-jump":
      return stepTide(state, input);
    case "cloud-run":
      return stepCloud(state, input);
    case "night-hunt":
      return stepHunt(state, input);
    case "canyon-drift":
      return stepCanyon(state, input);
    case "lantern-dive":
      return stepDive(state, input);
    case "meteor-garden":
      return stepMeteor(state, input);
  }
}

export function scoreOf(state: SimState): number {
  const progress = Math.max(0, Math.floor(state.x));
  const timeBonus = MAX_TICKS - state.tick;
  switch (state.gameId) {
    case "volt-rail":
      return (state.finished ? 7000 + timeBonus : Math.max(0, progress - 40)) + state.score;
    case "nova-break":
      return state.score;
    case "ember-run":
      return (state.finished ? 5000 + timeBonus : Math.max(0, progress - 16)) + state.score;
    case "aurora-carve":
      return (state.finished ? 6000 + timeBonus : Math.max(0, progress - 48)) + state.score;
    case "reef-dash":
      return (state.finished ? 5500 + timeBonus : Math.max(0, progress - 28)) + state.score;
    case "halo-slash":
      return state.score + (state.finished ? timeBonus : 0);
    case "pool-deck":
    case "rooftop-dash":
      return (state.finished ? 5000 + timeBonus : progress) + state.score;
    case "cloud-run":
      return (state.finished ? 8000 + timeBonus : progress) + state.score;
    case "canyon-drift":
      return (state.finished ? 5000 + timeBonus : progress) + state.score;
    case "tide-jump":
      return (state.finished ? 4000 + timeBonus : progress) + state.collected.length * 90;
    case "lantern-dive":
      return state.score + (state.finished ? 500 + Math.floor(state.meter) : 0);
    case "night-hunt":
    case "meteor-garden":
      return state.score;
  }
}

export function replay(gameId: string, seed: number, tape: readonly number[]): RunOutcome {
  let state = createMatch(gameId, seed);
  const steps = Math.min(tape.length, MAX_TICKS);
  for (let i = 0; i < steps && !state.finished && !state.failed; i++) {
    state = stepMatch(state, unpackFrame(tape[i] ?? 0));
  }
  return {
    score: scoreOf(state),
    ticks: state.tick,
    finished: state.finished,
    failed: state.failed,
  };
}
