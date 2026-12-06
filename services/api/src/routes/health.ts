import type { FastifyInstance } from "fastify";
import { CHIA_GAMING_UPSTREAM, type ChiaGamingClient } from "@dat-poker/chia-bridge";

export function registerHealthRoutes(app: FastifyInstance, chia: ChiaGamingClient): void {
  app.get("/health", async () => ({ status: "ok", service: "dat-poker-api" }));

  app.get("/health/chia-gaming", async () => {
    const [hubOk, lobbyOk] = await Promise.all([chia.pingHub(), chia.pingLobby()]);
    return {
      lobby: lobbyOk ? "up" : "down",
      hub: hubOk ? "up" : "down",
      lobbyUrl: chia.lobbyBaseUrl,
      hubUrl: chia.hubBaseUrl,
      gameUrl: chia.gameBaseUrl,
      playerUrl: chia.gameBaseUrl,
      stage: CHIA_GAMING_UPSTREAM.stage,
      upstreamRelease: CHIA_GAMING_UPSTREAM.release,
      playerAppUrl: CHIA_GAMING_UPSTREAM.playerAppUrl,
      productionGames: CHIA_GAMING_UPSTREAM.productionGames,
      note: CHIA_GAMING_UPSTREAM.note,
    };
  });
}
