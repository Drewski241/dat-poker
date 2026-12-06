# Architecture

## Design principles

1. **Off-chain speed, on-chain trust** — Betting actions run on authoritative game servers (single-digit ms). Value custody, session open/close, and disputes use Chia.
2. **Event-sourced hands** — Every action is an append-only event with monotonic `seq` for replay, audit, and settlement proofs.
3. **Hybrid Chia modes** — Head-to-head (2-player) uses [chia-gaming](https://github.com/Chia-Network/chia-gaming) state channels; ring games and MTTs batch settlement to chain.
4. **Regional scale-out** — Game shards per geography; global control plane for identity, lobby, and treasury.

## Logical components

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[Web / Desktop]
    Mobile[Mobile]
  end

  subgraph edge [Edge]
    CDN[CDN + WAF]
    GW[Realtime Gateway]
    API[API Gateway]
  end

  subgraph realtime [Realtime Layer]
    Router[Session Router]
    Shard1[Game Shard NA]
    Shard2[Game Shard EU]
    Shard3[Game Shard APAC]
  end

  subgraph platform [Platform Services]
    Lobby[Lobby / Matchmaking]
    Identity[Identity + KYC]
    Wallet[Wallet / Treasury]
    Fraud[Fraud + Collusion]
    Audit[Audit + Compliance]
  end

  subgraph chia [Chia Layer]
    Bridge[Chia Bridge]
    Gaming[chia-gaming Lobby/Game]
    Settlement[Settlement Worker]
  end

  subgraph data [Data]
    PG[(Postgres)]
    Redis[(Redis)]
    Kafka[(Event Bus)]
  end

  Web --> CDN
  Mobile --> CDN
  CDN --> GW
  CDN --> API
  GW --> Router
  API --> Lobby
  Router --> Shard1
  Router --> Shard2
  Router --> Shard3
  Shard1 --> Kafka
  Lobby --> Wallet
  Wallet --> Bridge
  Bridge --> Gaming
  Bridge --> Settlement
  Settlement --> PG
  Shard1 --> Redis
  Fraud --> Kafka
```

## Game loop (ring / MTT)

1. Player joins table via API; buy-in reserved in platform ledger (future: on-chain escrow).
2. Hand starts → server publishes `commitHash` before deal.
3. Players submit entropy seeds → server reveals seed, shuffles, deals.
4. Actions validated by `game-engine`; events broadcast via gateway.
5. Showdown → engine computes winners; settlement worker builds `SettlementProof` and optionally anchors on Chia.

## Game loop (head-to-head / Calpoker)

1. For Calpoker, Space Poker, and Krunk, players meet on a chia-gaming hub (WebSocket relay) and open a channel from the player app.
2. DAT Arcade matches are hosted on this API: commit-reveal course seed, one input tape each, replayed settlement.
3. Moves for registered Rue games travel off-chain (potato protocol). Arcade tapes are replayed by `@dat-poker/arcade` until a game is added to `games/registry.json`.
4. Session close for a chia-gaming channel is a single on-chain payout. Arcade outcome hashes are the settlement fact the hub stores.

## Trust model

| Concern | Mechanism |
|---------|-----------|
| Deck fairness | Commit-reveal + player seeds + deterministic shuffle |
| Action integrity | Server-authoritative with signed client intents (future) |
| Payout correctness | Settlement proofs + optional on-chain referee (chia-gaming) |
| Collusion | Behavioral ML, device graph, table isolation (planned) |

## Repository mapping (current vs planned)

| Component | Status |
|-----------|--------|
| `packages/game-engine` | MVP NLHE + evaluator |
| `packages/chia-bridge` | Lobby HTTP adapter + settlement hashes |
| `services/api` | Table CRUD, variants |
| `services/gateway` | WS scaffold |
| Postgres / Redis / Kafka | Planned |
| Mobile / Web UI | Planned |
| KYC / AML | Planned |
