import { sha256Hex } from "./sha256.js";
import type { RunOutcome } from "./types.js";

export function commitSeed(seed: string): string {
  return sha256Hex(`dat-arcade-v1:${seed}`);
}

export function mixSeeds(seedA: string, seedB: string): number {
  const hex = sha256Hex(`dat-arcade-course:${seedA}|${seedB}`);
  return Number.parseInt(hex.slice(0, 8), 16);
}

export function hashTape(tape: readonly number[]): string {
  return sha256Hex(tape.join(","));
}

export interface Settlement {
  winnerId: string | null;
  reason: "higher-score" | "draw";
  payoutA: bigint;
  payoutB: bigint;
  outcomeHash: string;
}

export function settleRuns(params: {
  gameId: string;
  courseSeed: number;
  stakeMojos: bigint;
  asset: "dat" | "xch";
  playerA: string;
  playerB: string;
  tapeA: readonly number[];
  tapeB: readonly number[];
  a: RunOutcome;
  b: RunOutcome;
}): Settlement {
  let winnerId: string | null = null;
  if (params.a.score > params.b.score) winnerId = params.playerA;
  else if (params.b.score > params.a.score) winnerId = params.playerB;
  const stake = params.stakeMojos;
  const pot = stake * 2n;
  const payoutA = winnerId === null ? stake : winnerId === params.playerA ? pot : 0n;
  const payoutB = winnerId === null ? stake : winnerId === params.playerB ? pot : 0n;
  const canonical = [
    params.gameId,
    params.courseSeed.toString(),
    params.asset,
    stake.toString(),
    params.playerA,
    params.playerB,
    params.a.score.toString(),
    params.b.score.toString(),
    hashTape(params.tapeA),
    hashTape(params.tapeB),
    winnerId ?? "draw",
  ].join("|");
  return {
    winnerId,
    reason: winnerId ? "higher-score" : "draw",
    payoutA,
    payoutB,
    outcomeHash: sha256Hex(`dat-arcade-outcome:${canonical}`),
  };
}
