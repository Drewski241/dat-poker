/**
 * Snapshot of Chia-Network/chia-gaming checked against GitHub on Dec 5, 2026.
 * The tagged release is still a beta. GitHub publishes that tag as a normal
 * release; the README on main still calls the project early beta.
 */
export const CHIA_GAMING_UPSTREAM = {
  repoUrl: "https://github.com/Chia-Network/chia-gaming",
  playerAppUrl: "https://chia-network.github.io/chia-gaming/player/",
  homepageUrl: "https://chia-network.github.io/chia-gaming/",
  docsUrl: "https://docs.chia.net/guides/gaming/",
  release: "0.4.0-beta.3",
  releasePublishedAt: "2026-11-24T22:03:43Z",
  mainCommitAt: "2026-12-04T18:44:50Z",
  stage: "early-beta" as const,
  productionGames: ["calpoker", "spacepoker", "krunk"] as const,
  hubSockets: ["/ws/hub", "/ws/game"] as const,
  localDemo: {
    playerUrl: "http://localhost:3002",
    hubUrl: "http://localhost:3003",
    simulatorUrl: "http://localhost:5800",
  },
  note:
    "Chia Gaming has not left early beta. Release 0.4.0-beta.3 (Nov 24, 2026) rewrote the referee and the three reference games in Rue and bumped the peer protocol to v4. A hub only relays WebSocket messages. It does not custody funds. DAT Arcade matches use the same two-player shape — shared seed, one tape each, one settlement — and this API replays the tapes. They are not registered Rue validators, so the on-chain referee does not enforce them yet.",
};
