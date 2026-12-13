import { randomBytes, randomUUID } from "node:crypto";
import {
  MAX_TICKS,
  arcadeGameInfo,
  commitSeed,
  isArcadeGameId,
  isPackedFrame,
  mixSeeds,
  replay,
  sampleTape,
  settleRuns,
  type ArcadeGameId,
} from "@dat-poker/arcade";

const MAX_DAT_STAKE = 100_000_000n;
const MAX_XCH_STAKE = 1_000_000_000_000n;
const MAX_MATCHES = 40;

export type StakeAsset = "dat" | "xch";

export class ArcadeRouteError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

interface ArcadeMatch {
  id: string;
  gameId: ArcadeGameId;
  stakeMojos: string;
  asset: StakeAsset;
  playerA: string;
  playerB: string | null;
  commitA: string | null;
  commitB: string | null;
  seedA: string | null;
  seedB: string | null;
  courseSeed: number | null;
  tapeA: number[] | null;
  tapeB: number[] | null;
  scoreA: number | null;
  scoreB: number | null;
  ticksA: number | null;
  ticksB: number | null;
  finishedA: boolean | null;
  finishedB: boolean | null;
  winnerId: string | null;
  reason: "higher-score" | "draw" | null;
  payoutA: string | null;
  payoutB: string | null;
  outcomeHash: string | null;
  lobbyNote: string;
  createdAt: string;
  housePlayerId: string | null;
  houseSeed: string | null;
}

const matches = new Map<string, ArcadeMatch>();
const order: string[] = [];

const LOBBY_NOTE =
  "Settled by the DAT arcade hub replaying both tapes. A chia-gaming hub only relays /ws/hub and /ws/game for Calpoker, Space Poker, and Krunk. These mini games are not Rue validators yet, so the on-chain referee does not enforce the tape.";

function cleanName(raw: unknown): string {
  if (typeof raw !== "string") throw new ArcadeRouteError("Player name is required", 400);
  const name = raw.trim();
  if (name.length < 1 || name.length > 24 || !/^[\w .'-]+$/.test(name)) {
    throw new ArcadeRouteError("Use a name of 1–24 letters, numbers, spaces, or .'-", 400);
  }
  return name;
}

function cleanAsset(raw: unknown): StakeAsset {
  if (raw === "dat" || raw === "xch") return raw;
  throw new ArcadeRouteError("Choose DAT or XCH", 400);
}

function cleanStake(raw: unknown, asset: StakeAsset): string {
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    throw new ArcadeRouteError("stakeMojos must be a whole number of mojos", 400);
  }
  const stake = BigInt(raw);
  const cap = asset === "xch" ? MAX_XCH_STAKE : MAX_DAT_STAKE;
  if (stake > cap) {
    throw new ArcadeRouteError(asset === "xch" ? "XCH stake is above 1 XCH" : "DAT stake is above 100000 DAT", 400);
  }
  return stake.toString();
}

function cleanSeed(raw: unknown): string {
  if (typeof raw !== "string" || !/^[0-9a-f]{32}$/.test(raw)) {
    throw new ArcadeRouteError("Seed must be 32 lowercase hex characters", 400);
  }
  return raw;
}

function requireMatch(id: string): ArcadeMatch {
  const match = matches.get(id);
  if (!match) throw new ArcadeRouteError("Match not found", 404);
  return match;
}

function sideOf(match: ArcadeMatch, playerId: string): "A" | "B" {
  if (playerId === match.playerA) return "A";
  if (playerId === match.playerB) return "B";
  throw new ArcadeRouteError("You are not in this match", 403);
}

function statusOf(match: ArcadeMatch): "seeding" | "playing" | "settled" {
  if (match.outcomeHash) return "settled";
  if (match.courseSeed != null) return "playing";
  return "seeding";
}

function remember(match: ArcadeMatch): void {
  matches.set(match.id, match);
  order.unshift(match.id);
  while (order.length > MAX_MATCHES) {
    const drop = order.pop();
    if (drop) matches.delete(drop);
  }
}

export function viewMatch(match: ArcadeMatch) {
  const info = arcadeGameInfo(match.gameId);
  const status = statusOf(match);
  const summary = {
    id: match.id,
    gameId: match.gameId,
    title: info?.title ?? match.gameId,
    stakeMojos: match.stakeMojos,
    asset: match.asset,
    playerA: match.playerA,
    playerB: match.playerB,
    status,
    createdAt: match.createdAt,
    commitA: Boolean(match.commitA),
    commitB: Boolean(match.commitB),
    revealedA: Boolean(match.seedA),
    revealedB: Boolean(match.seedB),
    courseSeed: match.courseSeed,
    tapeASubmitted: Boolean(match.tapeA),
    tapeBSubmitted: Boolean(match.tapeB),
    house: Boolean(match.housePlayerId),
    lobbyNote: match.lobbyNote,
    scoreA: match.tapeA ? match.scoreA ?? undefined : undefined,
    scoreB: match.tapeB ? match.scoreB ?? undefined : undefined,
  };
  if (status !== "settled") return summary;
  return {
    ...summary,
    scoreA: match.scoreA,
    scoreB: match.scoreB,
    ticksA: match.ticksA,
    ticksB: match.ticksB,
    finishedA: match.finishedA,
    finishedB: match.finishedB,
    tapeA: match.tapeA,
    tapeB: match.tapeB,
    seedA: match.seedA,
    seedB: match.seedB,
    winnerId: match.winnerId,
    reason: match.reason,
    payoutA: match.payoutA,
    payoutB: match.payoutB,
    outcomeHash: match.outcomeHash,
  };
}

export function listArcadeMatches() {
  advanceListedHouses();
  return order
    .map((id) => matches.get(id))
    .filter((match): match is ArcadeMatch => Boolean(match))
    .map((match) => viewMatch(match));
}

export function getArcadeMatch(id: string) {
  const match = requireMatch(id);
  advanceHouse(match);
  return viewMatch(match);
}

export function createArcadeMatch(body: {
  gameId?: unknown;
  stakeMojos?: unknown;
  asset?: unknown;
  playerA?: unknown;
  playerB?: unknown;
}) {
  if (typeof body.gameId !== "string" || !isArcadeGameId(body.gameId)) {
    throw new ArcadeRouteError("Unknown arcade game", 400);
  }
  const asset = cleanAsset(body.asset);
  const playerA = cleanName(body.playerA);
  const playerB = body.playerB == null || body.playerB === "" ? null : cleanName(body.playerB);
  if (playerB && playerB === playerA) throw new ArcadeRouteError("The two players need different names", 400);
  const match: ArcadeMatch = {
    id: randomUUID(),
    gameId: body.gameId,
    stakeMojos: cleanStake(body.stakeMojos, asset),
    asset,
    playerA,
    playerB,
    commitA: null,
    commitB: null,
    seedA: null,
    seedB: null,
    courseSeed: null,
    tapeA: null,
    tapeB: null,
    scoreA: null,
    scoreB: null,
    ticksA: null,
    ticksB: null,
    finishedA: null,
    finishedB: null,
    winnerId: null,
    reason: null,
    payoutA: null,
    payoutB: null,
    outcomeHash: null,
    lobbyNote: LOBBY_NOTE,
    createdAt: new Date().toISOString(),
    housePlayerId: null,
    houseSeed: null,
  };
  remember(match);
  return viewMatch(match);
}

function houseSeatName(playerA: string): string {
  return playerA === "House" ? "House Bot" : "House";
}

function assertHumanSeat(match: ArcadeMatch, playerId: string): void {
  if (match.housePlayerId && playerId === match.housePlayerId) {
    throw new ArcadeRouteError("The house plays that seat", 403);
  }
}

function settleIfReady(match: ArcadeMatch): void {
  if (
    match.tapeA &&
    match.tapeB &&
    match.outcomeHash == null &&
    match.scoreA != null &&
    match.scoreB != null &&
    match.playerB &&
    match.courseSeed != null
  ) {
    const settlement = settleRuns({
      gameId: match.gameId,
      courseSeed: match.courseSeed,
      stakeMojos: BigInt(match.stakeMojos),
      asset: match.asset,
      playerA: match.playerA,
      playerB: match.playerB,
      tapeA: match.tapeA,
      tapeB: match.tapeB,
      a: {
        score: match.scoreA,
        ticks: match.ticksA ?? 0,
        finished: Boolean(match.finishedA),
        failed: false,
      },
      b: {
        score: match.scoreB,
        ticks: match.ticksB ?? 0,
        finished: Boolean(match.finishedB),
        failed: false,
      },
    });
    match.winnerId = settlement.winnerId;
    match.reason = settlement.reason;
    match.payoutA = settlement.payoutA.toString();
    match.payoutB = settlement.payoutB.toString();
    match.outcomeHash = settlement.outcomeHash;
  }
}

function recordTape(match: ArcadeMatch, side: "A" | "B", tape: number[]): void {
  if (match.courseSeed == null) return;
  const existing = side === "A" ? match.tapeA : match.tapeB;
  if (existing) return;
  const outcome = replay(match.gameId, match.courseSeed, tape);
  if (side === "A") {
    match.tapeA = tape.slice();
    match.scoreA = outcome.score;
    match.ticksA = outcome.ticks;
    match.finishedA = outcome.finished;
  } else {
    match.tapeB = tape.slice();
    match.scoreB = outcome.score;
    match.ticksB = outcome.ticks;
    match.finishedB = outcome.finished;
  }
  settleIfReady(match);
}

function advanceHouse(match: ArcadeMatch): void {
  if (!match.housePlayerId || match.outcomeHash) return;
  const side = match.housePlayerId === match.playerA ? "A" : "B";
  const committed = side === "A" ? match.commitA : match.commitB;
  if (!committed) {
    const seed = randomBytes(16).toString("hex");
    match.houseSeed = seed;
    const commit = commitSeed(seed);
    if (side === "A") match.commitA = commit;
    else match.commitB = commit;
  }
  const revealed = side === "A" ? match.seedA : match.seedB;
  if (match.commitA && match.commitB && !revealed && match.houseSeed) {
    if (commitSeed(match.houseSeed) !== (side === "A" ? match.commitA : match.commitB)) return;
    if (side === "A") match.seedA = match.houseSeed;
    else match.seedB = match.houseSeed;
    if (match.seedA && match.seedB && match.courseSeed == null) {
      match.courseSeed = mixSeeds(match.seedA, match.seedB);
    }
  }
  const taped = side === "A" ? match.tapeA : match.tapeB;
  if (match.courseSeed != null && match.playerB && !taped) {
    recordTape(match, side, sampleTape(match.gameId, match.courseSeed, "skilled"));
  }
}

function advanceListedHouses(): void {
  for (const match of matches.values()) advanceHouse(match);
}

export function callArcadeHouse(id: string) {
  const match = requireMatch(id);
  if (match.outcomeHash) throw new ArcadeRouteError("This match is already settled", 409);
  if (match.courseSeed != null) throw new ArcadeRouteError("This match already locked its course", 409);
  if (match.playerB && match.housePlayerId !== match.playerB) {
    throw new ArcadeRouteError("This match already has two players", 409);
  }
  if (!match.housePlayerId) {
    const name = houseSeatName(match.playerA);
    if (!match.playerB) match.playerB = name;
    if (match.playerB !== name) throw new ArcadeRouteError("This match already has two players", 409);
    match.housePlayerId = name;
  }
  advanceHouse(match);
  return viewMatch(match);
}

export function joinArcadeMatch(id: string, playerIdRaw: unknown) {
  const match = requireMatch(id);
  const playerId = cleanName(playerIdRaw);
  assertHumanSeat(match, playerId);
  if (match.playerB && match.playerB !== playerId && playerId !== match.playerA) {
    throw new ArcadeRouteError("This match already has two players", 409);
  }
  if (playerId === match.playerA) return viewMatch(match);
  if (match.playerB === playerId) return viewMatch(match);
  if (match.courseSeed != null) throw new ArcadeRouteError("This match already locked its course", 409);
  match.playerB = playerId;
  return viewMatch(match);
}

export function commitArcadeSeed(id: string, playerIdRaw: unknown, commitRaw: unknown) {
  const match = requireMatch(id);
  const playerId = cleanName(playerIdRaw);
  assertHumanSeat(match, playerId);
  const side = sideOf(match, playerId);
  if (typeof commitRaw !== "string" || !/^[0-9a-f]{64}$/.test(commitRaw)) {
    throw new ArcadeRouteError("Commit must be a 64-character sha256 hex", 400);
  }
  const current = side === "A" ? match.commitA : match.commitB;
  if (current && current !== commitRaw) throw new ArcadeRouteError("Seed commit already locked", 409);
  if (side === "A") match.commitA = commitRaw;
  else match.commitB = commitRaw;
  advanceHouse(match);
  return viewMatch(match);
}

export function revealArcadeSeed(id: string, playerIdRaw: unknown, seedRaw: unknown) {
  const match = requireMatch(id);
  const playerId = cleanName(playerIdRaw);
  assertHumanSeat(match, playerId);
  const side = sideOf(match, playerId);
  if (!match.commitA || !match.commitB) {
    throw new ArcadeRouteError("Both players commit a seed before either reveal", 400);
  }
  const seed = cleanSeed(seedRaw);
  const commit = side === "A" ? match.commitA : match.commitB;
  if (commitSeed(seed) !== commit) throw new ArcadeRouteError("Reveal does not match the commit", 400);
  if (side === "A") match.seedA = seed;
  else match.seedB = seed;
  if (match.seedA && match.seedB && match.courseSeed == null) {
    match.courseSeed = mixSeeds(match.seedA, match.seedB);
  }
  advanceHouse(match);
  return viewMatch(match);
}

export function submitArcadeTape(id: string, playerIdRaw: unknown, tapeRaw: unknown) {
  const match = requireMatch(id);
  if (match.courseSeed == null || !match.playerB) {
    throw new ArcadeRouteError("The course is not locked yet", 400);
  }
  if (match.outcomeHash) throw new ArcadeRouteError("This match is already settled", 409);
  const playerId = cleanName(playerIdRaw);
  assertHumanSeat(match, playerId);
  const side = sideOf(match, playerId);
  if (!Array.isArray(tapeRaw) || tapeRaw.length < 1 || tapeRaw.length > MAX_TICKS || !tapeRaw.every(isPackedFrame)) {
    throw new ArcadeRouteError(`Tape must be 1–${MAX_TICKS} packed frames`, 400);
  }
  recordTape(match, side, tapeRaw);
  return viewMatch(match);
}

export function openChallengeCount(): number {
  let count = 0;
  for (const match of matches.values()) {
    if (!match.playerB && !match.outcomeHash) count += 1;
  }
  return count;
}
