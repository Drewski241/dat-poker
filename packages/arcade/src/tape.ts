import type { InputFrame } from "./types.js";

export const NEUTRAL_INPUT: InputFrame = { x: 0, y: 0, action: 0 };

/** 3 x 3 x 2 = 18 legal frames, packed into one integer for the wire. */
export function packFrame(frame: InputFrame): number {
  const x = frame.x < 0 ? 0 : frame.x > 0 ? 2 : 1;
  const y = frame.y < 0 ? 0 : frame.y > 0 ? 2 : 1;
  return x * 6 + y * 2 + (frame.action ? 1 : 0);
}

export function unpackFrame(packed: number): InputFrame {
  const v = Math.max(0, Math.min(17, packed | 0));
  const action = (v % 2) as 0 | 1;
  const y = ((Math.floor(v / 2) % 3) - 1) as -1 | 0 | 1;
  const x = ((Math.floor(v / 6) % 3) - 1) as -1 | 0 | 1;
  return { x, y, action };
}

export function isPackedFrame(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 17;
}
