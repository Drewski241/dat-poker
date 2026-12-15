const apiBase = import.meta.env.VITE_API_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(body.error ?? res.statusText);
  }
  return body;
}

export interface ArcadeGameCard {
  id: string;
  title: string;
  blurb: string;
  how: string;
  controls: string;
  palette: { sky: string; ground: string; accent: string; player: string };
}

export interface ArcadeHubInfo {
  name: string;
  upstream: {
    stage: string;
    release: string;
    productionGames: string[];
    hubSockets: string[];
    note: string;
    playerAppUrl: string;
    repoUrl: string;
    localDemo: { hubUrl: string };
  };
  configuredHubUrl: string;
  configuredPlayerUrl: string;
  upstreamHubReachable: boolean;
  legacyLobbyReachable: boolean;
  openChallenges: number;
  games: ArcadeGameCard[];
}

export interface ArcadeMatch {
  id: string;
  gameId: string;
  title: string;
  stakeMojos: string;
  asset: "dat" | "xch";
  playerA: string;
  playerB: string | null;
  status: "seeding" | "playing" | "settled";
  createdAt: string;
  commitA: boolean;
  commitB: boolean;
  revealedA: boolean;
  revealedB: boolean;
  courseSeed: number | null;
  tapeASubmitted: boolean;
  tapeBSubmitted: boolean;
  house?: boolean;
  lobbyNote: string;
  scoreA?: number;
  scoreB?: number;
  ticksA?: number;
  ticksB?: number;
  tapeA?: number[];
  tapeB?: number[];
  winnerId?: string | null;
  reason?: "higher-score" | "draw";
  payoutA?: string;
  payoutB?: string;
  outcomeHash?: string;
}

export const api = {
  arcadeHub: () => request<ArcadeHubInfo>("/v1/arcade/hub"),
  arcadeMatches: () => request<{ matches: ArcadeMatch[] }>("/v1/arcade/matches"),
  arcadeMatch: (matchId: string) => request<ArcadeMatch>(`/v1/arcade/matches/${matchId}`),
  createArcadeMatch: (body: {
    gameId: string;
    stakeMojos: string;
    asset: "dat" | "xch";
    playerA: string;
    playerB?: string;
  }) => request<ArcadeMatch>("/v1/arcade/matches", { method: "POST", body: JSON.stringify(body) }),
  callArcadeHouse: (matchId: string) =>
    request<ArcadeMatch>(`/v1/arcade/matches/${matchId}/house`, { method: "POST", body: "{}" }),
  joinArcadeMatch: (matchId: string, playerId: string) =>
    request<ArcadeMatch>(`/v1/arcade/matches/${matchId}/join`, {
      method: "POST",
      body: JSON.stringify({ playerId }),
    }),
  commitArcadeSeed: (matchId: string, playerId: string, commit: string) =>
    request<ArcadeMatch>(`/v1/arcade/matches/${matchId}/commit`, {
      method: "POST",
      body: JSON.stringify({ playerId, commit }),
    }),
  revealArcadeSeed: (matchId: string, playerId: string, seed: string) =>
    request<ArcadeMatch>(`/v1/arcade/matches/${matchId}/reveal`, {
      method: "POST",
      body: JSON.stringify({ playerId, seed }),
    }),
  submitArcadeTape: (matchId: string, playerId: string, tape: number[]) =>
    request<ArcadeMatch>(`/v1/arcade/matches/${matchId}/tape`, {
      method: "POST",
      body: JSON.stringify({ playerId, tape }),
    }),
};
