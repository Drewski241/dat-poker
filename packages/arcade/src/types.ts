export const ARCADE_GAME_IDS = [
  "volt-rail",
  "nova-break",
  "ember-run",
  "aurora-carve",
  "reef-dash",
  "halo-slash",
  "pool-deck",
  "night-hunt",
  "cloud-run",
  "canyon-drift",
  "lantern-dive",
  "rooftop-dash",
  "meteor-garden",
  "tide-jump",
] as const;

export type ArcadeGameId = (typeof ARCADE_GAME_IDS)[number];

export const TICK_HZ = 30;
/** A run lasts at most 25 seconds. Mini games stay short enough for a hotseat wager. */
export const MAX_TICKS = TICK_HZ * 25;

export interface InputFrame {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
  action: 0 | 1;
}

export interface Body {
  id: number;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  flag: number;
}

export interface SimState {
  gameId: ArcadeGameId;
  tick: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
  facing: 1 | -1;
  score: number;
  finished: boolean;
  failed: boolean;
  meter: number;
  cooldown: number;
  collected: number[];
  bodies: Body[];
  worldW: number;
  worldH: number;
  waterY: number;
  cam: "scroll" | "arena";
}

export interface RunOutcome {
  score: number;
  ticks: number;
  finished: boolean;
  failed: boolean;
}

export interface ArcadeGameInfo {
  id: ArcadeGameId;
  title: string;
  blurb: string;
  how: string;
  controls: string;
  palette: {
    sky: string;
    accent: string;
    player: string;
    wash: string;
  };
}

export function isArcadeGameId(value: string): value is ArcadeGameId {
  return (ARCADE_GAME_IDS as readonly string[]).includes(value);
}
