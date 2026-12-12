import type { FastifyInstance } from "fastify";
import { ARCADE_CATALOG } from "@dat-poker/arcade";
import { CHIA_GAMING_UPSTREAM, type ChiaGamingClient } from "@dat-poker/chia-bridge";
import {
  ArcadeRouteError,
  callArcadeHouse,
  commitArcadeSeed,
  createArcadeMatch,
  getArcadeMatch,
  joinArcadeMatch,
  listArcadeMatches,
  openChallengeCount,
  revealArcadeSeed,
  submitArcadeTape,
} from "../arcade-store.js";

function sendError(error: unknown): { statusCode: number; body: { error: string } } | null {
  if (error instanceof ArcadeRouteError) {
    return { statusCode: error.statusCode, body: { error: error.message } };
  }
  return null;
}

export function registerArcadeRoutes(app: FastifyInstance, chia: ChiaGamingClient): void {
  app.get("/v1/arcade/hub", async () => {
    const [hubUp, lobbyUp] = await Promise.all([chia.pingHub(), chia.pingLobby()]);
    return {
      name: "DAT Poker Arcade Hub",
      upstream: CHIA_GAMING_UPSTREAM,
      configuredHubUrl: chia.hubBaseUrl,
      configuredPlayerUrl: chia.gameBaseUrl,
      configuredLegacyLobbyUrl: chia.lobbyBaseUrl,
      upstreamHubReachable: hubUp,
      legacyLobbyReachable: lobbyUp,
      openChallenges: openChallengeCount(),
      games: ARCADE_CATALOG,
    };
  });

  app.get("/v1/arcade/catalog", async () => ({ games: ARCADE_CATALOG }));

  app.get("/v1/arcade/matches", async () => ({ matches: listArcadeMatches() }));

  app.get<{ Params: { matchId: string } }>("/v1/arcade/matches/:matchId", async (req, reply) => {
    try {
      return getArcadeMatch(req.params.matchId);
    } catch (error) {
      const http = sendError(error);
      if (http) return reply.status(http.statusCode).send(http.body);
      throw error;
    }
  });

  app.post<{ Body: { gameId?: string; stakeMojos?: string; asset?: string; playerA?: string; playerB?: string } }>(
    "/v1/arcade/matches",
    async (req, reply) => {
      try {
        return createArcadeMatch(req.body ?? {});
      } catch (error) {
        const http = sendError(error);
        if (http) return reply.status(http.statusCode).send(http.body);
        throw error;
      }
    },
  );

  app.post<{ Params: { matchId: string } }>("/v1/arcade/matches/:matchId/house", async (req, reply) => {
    try {
      return callArcadeHouse(req.params.matchId);
    } catch (error) {
      const http = sendError(error);
      if (http) return reply.status(http.statusCode).send(http.body);
      throw error;
    }
  });

  app.post<{ Params: { matchId: string }; Body: { playerId?: string } }>(
    "/v1/arcade/matches/:matchId/join",
    async (req, reply) => {
      try {
        return joinArcadeMatch(req.params.matchId, req.body?.playerId);
      } catch (error) {
        const http = sendError(error);
        if (http) return reply.status(http.statusCode).send(http.body);
        throw error;
      }
    },
  );

  app.post<{ Params: { matchId: string }; Body: { playerId?: string; commit?: string } }>(
    "/v1/arcade/matches/:matchId/commit",
    async (req, reply) => {
      try {
        return commitArcadeSeed(req.params.matchId, req.body?.playerId, req.body?.commit);
      } catch (error) {
        const http = sendError(error);
        if (http) return reply.status(http.statusCode).send(http.body);
        throw error;
      }
    },
  );

  app.post<{ Params: { matchId: string }; Body: { playerId?: string; seed?: string } }>(
    "/v1/arcade/matches/:matchId/reveal",
    async (req, reply) => {
      try {
        return revealArcadeSeed(req.params.matchId, req.body?.playerId, req.body?.seed);
      } catch (error) {
        const http = sendError(error);
        if (http) return reply.status(http.statusCode).send(http.body);
        throw error;
      }
    },
  );

  app.post<{ Params: { matchId: string }; Body: { playerId?: string; tape?: number[] } }>(
    "/v1/arcade/matches/:matchId/tape",
    async (req, reply) => {
      try {
        return submitArcadeTape(req.params.matchId, req.body?.playerId, req.body?.tape);
      } catch (error) {
        const http = sendError(error);
        if (http) return reply.status(http.statusCode).send(http.body);
        throw error;
      }
    },
  );
}
