import type { ChiaBridgeConfig, LobbyRoom, StateChannelSession } from "./types.js";

/**
 * Adapter for Chia-Network/chia-gaming.
 * Current hubs are WebSocket relays (`/ws/hub`, `/ws/game`). The REST
 * `/api/rooms` call remains for older lobby builds.
 * @see https://github.com/Chia-Network/chia-gaming
 */
export class ChiaGamingClient {
  constructor(private readonly config: ChiaBridgeConfig) {}

  get lobbyBaseUrl(): string {
    return this.config.lobbyUrl.replace(/\/$/, "");
  }

  get hubBaseUrl(): string {
    return (this.config.hubUrl ?? this.config.lobbyUrl).replace(/\/$/, "");
  }

  get gameBaseUrl(): string {
    return this.config.gameUrl.replace(/\/$/, "");
  }

  /** Reachability of the configured hub. A 200 from `/` or `/health` counts. */
  async pingHub(): Promise<boolean> {
    return pingHttp(this.hubBaseUrl);
  }

  /** Reachability of the legacy lobby URL. */
  async pingLobby(): Promise<boolean> {
    return pingHttp(this.lobbyBaseUrl);
  }

  /**
   * Create a head-to-head room on a legacy lobby that still exposes REST.
   * chia-gaming 0.4 hubs do not. DAT Arcade matches are opened on this API instead.
   */
  async createHeadToHeadRoom(params: {
    variant: string;
    stakeMojos: bigint;
  }): Promise<LobbyRoom> {
    const res = await fetch(`${this.lobbyBaseUrl}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        variant: params.variant,
        stake_mojos: params.stakeMojos.toString(),
        network: this.config.network,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      throw new Error(`Lobby create room failed: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as { room_id: string; invite_url: string };
    return {
      roomId: data.room_id,
      inviteUrl: data.invite_url,
      variant: params.variant,
      createdAt: new Date().toISOString(),
    };
  }

  /** Track an active state channel session (platform-side metadata). */
  createSessionRecord(room: LobbyRoom, playerA: string, playerB: string, stakeMojos: bigint): StateChannelSession {
    return {
      sessionId: `sc_${room.roomId}`,
      playerA,
      playerB,
      stakeMojos,
      lobbyRoomId: room.roomId,
      status: "opening",
      openedAt: new Date().toISOString(),
    };
  }
}

async function pingHttp(base: string): Promise<boolean> {
  for (const path of ["/", "/health"]) {
    try {
      const res = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(800) });
      if (res.ok) return true;
    } catch {
      /* try the other path */
    }
  }
  return false;
}
