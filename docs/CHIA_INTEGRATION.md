# Chia Integration

## Official stack

This platform integrates with **[Chia-Network/chia-gaming](https://github.com/Chia-Network/chia-gaming)**:

- **State channels** — Shared on-chain coin; gameplay off-chain via signed messages (potato protocol).
- **Referee puzzles** — Chialisp validators for moves and slashing on dispute.
- **Calpoker** — Reference poker variant with commit-reveal randomness.

Developer guide: [Chia Gaming Developers Guide](https://docs.chia.net/guides/gaming-developers-guide)

## What GitHub says right now

Checked against [Chia-Network/chia-gaming](https://github.com/Chia-Network/chia-gaming) on Dec 5, 2026 (Pacific):

| Fact | Value |
|------|--------|
| Latest release | `0.4.0-beta.3`, published Nov 24, 2026, 3:03 PM PT |
| README on `main` | Still an early-beta warning. Mainnet play works; bugs are expected. |
| `main` after the tag | Commits through Dec 4, 2026, 11:44 AM PT (peer protocol v4, Rue referee and games) |
| Production games in `games/registry.json` | `calpoker`, `spacepoker`, `krunk` |
| Hub | WebSocket relay only: `/ws/hub` and `/ws/game`. It does not hold funds. |

GitHub publishes beta tags as normal releases. That is not a stable graduation. The product name is still beta.

## Running chia-gaming locally (optional)

```bash
git clone https://github.com/Chia-Network/chia-gaming.git
cd chia-gaming
./run-local-demo.sh
# Player http://localhost:3002
# Hub    http://localhost:3003
# Simulator http://localhost:5800
```

Point this monorepo at those services:

```env
CHIA_GAMING_HUB_URL=http://localhost:3003
CHIA_GAMING_GAME_URL=http://localhost:3002
# Older lobby builds only:
CHIA_GAMING_LOBBY_URL=http://localhost:3001
```

To host a chia-gaming hub yourself, unpack the hub archive from the release and run:

```bash
PORT=5801 node service.js --self https://hub.example.com/ --dir .
```

Players paste that URL into the hub picker in the [player app](https://chia-network.github.io/chia-gaming/player/).

> **Beta warning:** Live WalletConnect testing can still strand a channel if both players do not finish shutdown. Prefer the simulator, and keep stakes small.

## DAT Arcade hub

The web app's **Arcade hub** is this site's waiting room for short two-player action games (pool-deck race, hunt, cloud course, and five more). A player opens a seat for **DAT** or **XCH**. The seat stays on the hub until someone sits in the other chair. It is not the chia-gaming WebSocket hub, and these games are not in `games/registry.json`, so the on-chain referee does not enforce them yet.

A wager on this hub works like a state-channel hand, with the API as the replay referee:

1. Each player commits a seed, then both reveal. The course seed is the mix of the two reveals.
2. Each player submits one packed input tape. Scores stay hidden until both tapes are in.
3. The API replays both tapes. The higher score takes the pot. A tie returns both stakes. The outcome hash is `sha256` of the game, seed, asset (DAT or XCH), stake, tapes, and scores.
4. The browser replays the same tapes with `@dat-poker/arcade` and checks the scores.

`GET /v1/arcade/hub` reports the upstream beta snapshot, whether the configured chia-gaming hub answers HTTP, and the arcade catalog. Matches live in memory until the API restarts.

## Integration modes

### Mode A — Native state channel (2 players)

Best for: Calpoker, heads-up NLHE, high-trust P2P stakes.

- Use `ChiaGamingClient.createHeadToHeadRoom()`
- Wallets open/close channel via chia-gaming UI
- Platform records session metadata only

### Mode B — Platform escrow + batch settlement (3–10 players)

Best for: cash games, SNGs.

- Buy-ins tracked in platform treasury service (future Chialisp escrow coins)
- Hand ends → `buildSettlementProof()` → settlement worker submits Chia tx
- Event log + `stateRootHash` enable third-party audit

### Mode C — Tournament pools (100k+ players)

Best for: MTTs.

- Registration opens tournament pool coin on Chia
- Payout table executed after final table settlement
- Off-chain blind/level schedule with on-chain prize pool lock

## Network configuration

| Network | coinset URL |
|---------|-------------|
| mainnet | `https://coinset.org` |
| testnet11 | `https://testnet11.api.coinset.org` |

WalletConnect project ID is required for production wallet flows. See [WALLETCONNECT.md](./WALLETCONNECT.md) for setup and API endpoints.

## Next implementation steps

1. Register an arcade game as a Rue package in chia-gaming when the beta API settles. Until then the DAT hub replays tapes. The old `POST /api/rooms` adapter remains for pre-0.4 lobbies.
2. Add settlement worker service consuming Kafka hand-complete events.
3. Implement Chialisp escrow puzzle templates for ring-game buy-ins.
4. Simulator E2E test harness in CI (Docker compose profile).
