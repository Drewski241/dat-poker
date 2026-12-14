import { afterAll, describe, expect, it } from "vitest";
import Fastify from "fastify";
import { commitSeed, replay, sampleTape } from "@dat-poker/arcade";
import { ChiaGamingClient } from "@dat-poker/chia-bridge";
import { registerArcadeRoutes } from "./routes/arcade.js";

function arcadeApp() {
  const app = Fastify();
  const chia = new ChiaGamingClient({
    network: "mainnet",
    lobbyUrl: "http://127.0.0.1:9",
    gameUrl: "http://127.0.0.1:9",
    coinsetUrl: "https://coinset.org",
    hubUrl: "http://127.0.0.1:9",
  });
  registerArcadeRoutes(app, chia);
  return app;
}

describe("arcade hub", () => {
  const app = arcadeApp();

  afterAll(async () => {
    await app.close();
  });

  it("rejects a reveal until both seeds are committed, then settles the higher tape", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/v1/arcade/matches",
      payload: { gameId: "pool-deck", stakeMojos: "1000", asset: "dat", playerA: "Ada", playerB: "Bram" },
    });
    expect(created.statusCode).toBe(200);
    const match = created.json() as { id: string; status: string };
    expect(match.status).toBe("seeding");

    const seedA = "ab".repeat(16);
    const seedB = "cd".repeat(16);
    const early = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/reveal`,
      payload: { playerId: "Ada", seed: seedA },
    });
    expect(early.statusCode).toBe(400);

    await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/commit`,
      payload: { playerId: "Ada", commit: commitSeed(seedA) },
    });
    await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/commit`,
      payload: { playerId: "Bram", commit: commitSeed(seedB) },
    });
    const revealed = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/reveal`,
      payload: { playerId: "Ada", seed: seedA },
    });
    expect(revealed.statusCode).toBe(200);
    expect(revealed.json().courseSeed).toBeNull();

    const locked = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/reveal`,
      payload: { playerId: "Bram", seed: seedB },
    });
    const courseSeed = locked.json().courseSeed as number;
    expect(typeof courseSeed).toBe("number");
    expect(locked.json().scoreA).toBeUndefined();

    const tapeA = sampleTape("pool-deck", courseSeed, "skilled");
    const tapeB = sampleTape("pool-deck", courseSeed, "idle");
    const localA = replay("pool-deck", courseSeed, tapeA);
    const localB = replay("pool-deck", courseSeed, tapeB);

    await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/tape`,
      payload: { playerId: "Ada", tape: tapeA },
    });
    const hidden = await app.inject({ method: "GET", url: `/v1/arcade/matches/${match.id}` });
    expect(hidden.json().scoreA).toBe(localA.score);
    expect(hidden.json().scoreB).toBeUndefined();
    expect(hidden.json().tapeA).toBeUndefined();
    expect(hidden.json().tapeASubmitted).toBe(true);

    const settled = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/tape`,
      payload: { playerId: "Bram", tape: tapeB },
    });
    const body = settled.json();
    expect(settled.statusCode).toBe(200);
    expect(body.status).toBe("settled");
    expect(body.scoreA).toBe(localA.score);
    expect(body.scoreB).toBe(localB.score);
    expect(body.winnerId).toBe("Ada");
    expect(body.payoutA).toBe("2000");
    expect(body.payoutB).toBe("0");
    expect(body.outcomeHash).toHaveLength(64);
  });

  it("opens an XCH seat in the waiting room and lets a second player sit", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/v1/arcade/matches",
      payload: { gameId: "night-hunt", stakeMojos: "10000000000", asset: "xch", playerA: "Ada" },
    });
    expect(created.statusCode).toBe(200);
    const seat = created.json() as { id: string; asset: string; playerB: string | null; stakeMojos: string };
    expect(seat.asset).toBe("xch");
    expect(seat.playerB).toBeNull();
    expect(seat.stakeMojos).toBe("10000000000");

    const listed = await app.inject({ method: "GET", url: "/v1/arcade/matches" });
    const open = (listed.json().matches as { id: string; playerB: string | null }[]).find((match) => match.id === seat.id);
    expect(open?.playerB).toBeNull();

    const joined = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${seat.id}/join`,
      payload: { playerId: "Bram" },
    });
    expect(joined.statusCode).toBe(200);
    expect(joined.json().playerB).toBe("Bram");

    const rejected = await app.inject({
      method: "POST",
      url: "/v1/arcade/matches",
      payload: { gameId: "cloud-run", stakeMojos: "1000", playerA: "Ada" },
    });
    expect(rejected.statusCode).toBe(400);
  });

  it("seats the house in the open chair and plays its tape after the course locks", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/v1/arcade/matches",
      payload: { gameId: "night-hunt", stakeMojos: "0", asset: "dat", playerA: "Ada" },
    });
    const match = created.json() as { id: string };
    const called = await app.inject({ method: "POST", url: `/v1/arcade/matches/${match.id}/house` });
    expect(called.statusCode).toBe(200);
    expect(called.json().playerB).toBe("House");
    expect(called.json().house).toBe(true);
    expect(called.json().commitB).toBe(true);
    expect(called.json().courseSeed).toBeNull();

    const blocked = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/commit`,
      payload: { playerId: "House", commit: "ab".repeat(32) },
    });
    expect(blocked.statusCode).toBe(403);

    const seedA = "12".repeat(16);
    await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/commit`,
      payload: { playerId: "Ada", commit: commitSeed(seedA) },
    });
    const revealed = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/reveal`,
      payload: { playerId: "Ada", seed: seedA },
    });
    expect(revealed.statusCode).toBe(200);
    const locked = revealed.json() as { courseSeed: number; tapeBSubmitted: boolean; scoreB?: number; tapeB?: number[] };
    expect(typeof locked.courseSeed).toBe("number");
    expect(locked.tapeBSubmitted).toBe(true);
    expect(locked.tapeB).toBeUndefined();
    expect(locked.scoreB).toBe(replay("night-hunt", locked.courseSeed, sampleTape("night-hunt", locked.courseSeed, "skilled")).score);

    const tapeA = sampleTape("night-hunt", locked.courseSeed, "idle");
    const settled = await app.inject({
      method: "POST",
      url: `/v1/arcade/matches/${match.id}/tape`,
      payload: { playerId: "Ada", tape: tapeA },
    });
    expect(settled.statusCode).toBe(200);
    const body = settled.json() as { status: string; playerB: string; winnerId: string | null; outcomeHash: string };
    expect(body.status).toBe("settled");
    expect(body.playerB).toBe("House");
    expect(body.outcomeHash).toHaveLength(64);

    const taken = await app.inject({
      method: "POST",
      url: "/v1/arcade/matches",
      payload: { gameId: "cloud-run", stakeMojos: "0", asset: "dat", playerA: "Ada", playerB: "Bram" },
    });
    const full = await app.inject({ method: "POST", url: `/v1/arcade/matches/${taken.json().id}/house` });
    expect(full.statusCode).toBe(409);
  });

  it("describes the upstream chia-gaming beta on the hub", async () => {
    const res = await app.inject({ method: "GET", url: "/v1/arcade/hub" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.upstream.release).toBe("0.4.0-beta.3");
    expect(body.upstream.stage).toBe("early-beta");
    expect(body.upstream.productionGames).toEqual(["calpoker", "spacepoker", "krunk"]);
    expect(body.games.map((game: { id: string }) => game.id)).toEqual([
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
    ]);
  });
});
