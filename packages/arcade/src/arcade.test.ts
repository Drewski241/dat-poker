import { describe, expect, it } from "vitest";
import { ARCADE_CATALOG } from "./catalog.js";
import { sampleTape } from "./bots.js";
import { createMatch, replay, scoreOf, stepMatch } from "./sim.js";
import { commitSeed, mixSeeds, settleRuns } from "./settle.js";
import { sha256Hex } from "./sha256.js";
import { packFrame, unpackFrame } from "./tape.js";
import { ARCADE_GAME_IDS } from "./types.js";

describe("sha256", () => {
  it("matches the empty-string and abc vectors", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("tapes", () => {
  it("packs all 18 frames without loss", () => {
    const xs = [-1, 0, 1] as const;
    const ys = [-1, 0, 1] as const;
    const actions = [0, 1] as const;
    for (const x of xs) {
      for (const y of ys) {
        for (const action of actions) {
          expect(unpackFrame(packFrame({ x, y, action }))).toEqual({ x, y, action });
        }
      }
    }
  });
});

describe("course seeds", () => {
  it("mixes both players into a stable seed", () => {
    const seed = "ab".repeat(16);
    expect(commitSeed(seed)).toHaveLength(64);
    expect(mixSeeds("aaaa", "bbbb")).toBe(mixSeeds("aaaa", "bbbb"));
    expect(mixSeeds("aaaa", "bbbb")).not.toBe(mixSeeds("bbbb", "aaaa"));
  });
});

describe("arcade games", () => {
  it("lists the showcase runs and the mini games", () => {
    expect(ARCADE_CATALOG.map((game) => game.id)).toEqual([...ARCADE_GAME_IDS]);
  });

  it("replays a recorded tape to the same score", () => {
    for (const gameId of ARCADE_GAME_IDS) {
      const tape = sampleTape(gameId, 3, "skilled");
      const live = replay(gameId, 3, tape);
      const again = replay(gameId, 3, tape);
      expect(again).toEqual(live);
      expect(tape.length).toBeGreaterThan(0);
    }
  });

  it("does not mutate the previous state", () => {
    const state = createMatch("pool-deck", 1);
    const x = state.x;
    stepMatch(state, { x: 1, y: 0, action: 1 });
    expect(state.x).toBe(x);
    expect(scoreOf(state)).toBeGreaterThan(0);
  });

  it("lets the halo skater clear shards", () => {
    for (const seed of [1, 4, 7, 11, 18, 21, 33, 40]) {
      const skilled = replay("halo-slash", seed, sampleTape("halo-slash", seed, "skilled"));
      expect(skilled.score, String(seed)).toBeGreaterThan(300);
    }
  });

  it("gives a skilled run a better score than standing still", () => {
    const seeds = [1, 4, 7, 11, 18];
    for (const gameId of ARCADE_GAME_IDS) {
      let wins = 0;
      for (const seed of seeds) {
        const skilled = replay(gameId, seed, sampleTape(gameId, seed, "skilled"));
        const idle = replay(gameId, seed, sampleTape(gameId, seed, "idle"));
        if (skilled.score > idle.score) wins += 1;
      }
      expect(wins, gameId).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("settlement", () => {
  it("pays the higher score and splits a draw", () => {
    const win = settleRuns({
      gameId: "pool-deck",
      courseSeed: 5,
      stakeMojos: 1000n,
      asset: "dat",
      playerA: "Ada",
      playerB: "Bram",
      tapeA: [1],
      tapeB: [2],
      a: { score: 10, ticks: 1, finished: false, failed: false },
      b: { score: 4, ticks: 1, finished: false, failed: false },
    });
    expect(win.winnerId).toBe("Ada");
    expect(win.payoutA).toBe(2000n);
    expect(win.payoutB).toBe(0n);

    const draw = settleRuns({
      gameId: "pool-deck",
      courseSeed: 5,
      stakeMojos: 1000n,
      asset: "xch",
      playerA: "Ada",
      playerB: "Bram",
      tapeA: [1],
      tapeB: [1],
      a: { score: 4, ticks: 1, finished: false, failed: false },
      b: { score: 4, ticks: 1, finished: false, failed: false },
    });
    expect(draw.winnerId).toBeNull();
    expect(draw.reason).toBe("draw");
    expect(draw.payoutA).toBe(1000n);
    expect(draw.payoutB).toBe(1000n);
    expect(draw.outcomeHash).not.toBe(win.outcomeHash);
  });
});
