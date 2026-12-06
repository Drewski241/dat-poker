import { useCallback, useEffect, useRef, useState } from "react";
import { commitSeed, replay, sampleTape } from "@dat-poker/arcade";
import { formatDatMojos } from "@dat-poker/shared";
import { api, type ArcadeHubInfo, type ArcadeMatch } from "../api.js";
import { PlayField } from "./PlayField.js";

type RoomMode = "hotseat" | "remote" | "sample";

const STAKES = [
  { mojos: "0", label: "Practice" },
  { mojos: "1000", label: "1 DAT" },
  { mojos: "10000", label: "10 DAT" },
  { mojos: "100000", label: "100 DAT" },
];

function randomSeed(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function ensureSeed(store: Record<string, string>, playerId: string): string {
  const existing = store[playerId];
  if (existing) return existing;
  const seed = randomSeed();
  store[playerId] = seed;
  return seed;
}

export function ArcadeHub() {
  const [hub, setHub] = useState<ArcadeHubInfo | null>(null);
  const [matches, setMatches] = useState<ArcadeMatch[]>([]);
  const [offline, setOffline] = useState(false);
  const [gameId, setGameId] = useState<string | null>(null);
  const [room, setRoom] = useState<{ matchId: string; mode: RoomMode; localIds: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [nextHub, nextMatches] = await Promise.all([api.arcadeHub(), api.arcadeMatches()]);
      setHub(nextHub);
      setMatches(nextMatches.matches);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const game = hub?.games.find((item) => item.id === gameId) ?? null;

  return (
    <div>
      <header>
        <h1>DAT Arcade</h1>
        <p className="tagline">Two-player mini games. Same course, two tapes, one stake.</p>
      </header>

      {offline && <div className="banner error">API offline. Run pnpm dev:api, then refresh.</div>}
      {error && <div className="banner error">{error}</div>}

      {hub && (
        <section className="panel beta-panel">
          <h2>Chia Gaming hub</h2>
          <p>
            Upstream is still <strong>{hub.upstream.stage}</strong>, release{" "}
            <strong>{hub.upstream.release}</strong>. Registered games: {hub.upstream.productionGames.join(", ")}.
            This site is the hub for the arcade. A chia-gaming hub relays {hub.upstream.hubSockets.join(" and ")} and
            does not keep the stake.
          </p>
          <p className="muted small">{hub.upstream.note}</p>
          <p className="mono small">
            Configured hub {hub.configuredHubUrl} · {hub.upstreamHubReachable ? "reachable" : "not running"} · player{" "}
            {hub.configuredPlayerUrl}
          </p>
          <p className="small">
            <a href={hub.upstream.playerAppUrl}>Chia player app</a>
            {" · "}
            <a href={hub.upstream.repoUrl}>GitHub</a>
            {" · "}
            local demo hub {hub.upstream.localDemo.hubUrl}
          </p>
        </section>
      )}

      {room ? (
        <MatchRoom
          matchId={room.matchId}
          mode={room.mode}
          localIds={room.localIds}
          onExit={() => {
            setRoom(null);
            setGameId(null);
            void refresh();
          }}
        />
      ) : game ? (
        <GameSetup
          game={game}
          onBack={() => setGameId(null)}
          onError={setError}
          onStart={(next) => {
            setError(null);
            setRoom(next);
          }}
        />
      ) : (
        <Board
          games={hub?.games ?? []}
          matches={matches}
          onPick={setGameId}
          onJoin={async (match, name) => {
            setError(null);
            try {
              await api.joinArcadeMatch(match.id, name);
              setRoom({ matchId: match.id, mode: "remote", localIds: [name] });
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        />
      )}
    </div>
  );
}

function Board(props: {
  games: ArcadeHubInfo["games"];
  matches: ArcadeMatch[];
  onPick: (id: string) => void;
  onJoin: (match: ArcadeMatch, name: string) => void;
}) {
  const open = props.matches.filter((match) => match.status !== "settled" && !match.playerB);
  const settled = props.matches.filter((match) => match.status === "settled").slice(0, 6);
  return (
    <>
      <section className="panel">
        <h2>Games</h2>
        <div className="game-grid">
          {props.games.map((game) => (
            <button
              key={game.id}
              type="button"
              className="game-card"
              style={{ borderTopColor: game.palette.accent }}
              onClick={() => props.onPick(game.id)}
            >
              <strong>{game.title}</strong>
              <span>{game.blurb}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Open challenges</h2>
        {open.length === 0 && <p className="muted">No one is waiting. Open a game and post a challenge.</p>}
        {open.map((match) => (
          <ChallengeRow key={match.id} match={match} onJoin={props.onJoin} />
        ))}
      </section>
      {settled.length > 0 && (
        <section className="panel">
          <h2>Recent settlements</h2>
          <ul className="players">
            {settled.map((match) => (
              <li key={match.id}>
                <strong>{match.title}</strong> · {match.winnerId ?? "draw"} · {formatDatMojos(match.stakeMojos)} stake
                <span className="stack"> {match.outcomeHash?.slice(0, 12)}…</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ChallengeRow(props: { match: ArcadeMatch; onJoin: (match: ArcadeMatch, name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="challenge">
      <div>
        <strong>{props.match.title}</strong>
        <p className="muted small">
          {props.match.playerA} · {formatDatMojos(props.match.stakeMojos)} each
        </p>
      </div>
      <input value={name} placeholder="Your name" onChange={(event) => setName(event.target.value)} />
      <button type="button" disabled={!name.trim()} onClick={() => props.onJoin(props.match, name.trim())}>
        Join
      </button>
    </div>
  );
}

function GameSetup(props: {
  game: ArcadeHubInfo["games"][number];
  onBack: () => void;
  onError: (message: string | null) => void;
  onStart: (room: { matchId: string; mode: RoomMode; localIds: string[] }) => void;
}) {
  const [name, setName] = useState(() => localStorage.getItem("dat-arcade-name") ?? "Ada");
  const [rival, setRival] = useState("Bram");
  const [stake, setStake] = useState("1000");
  const [busy, setBusy] = useState(false);

  const start = async (mode: RoomMode) => {
    setBusy(true);
    props.onError(null);
    try {
      localStorage.setItem("dat-arcade-name", name.trim());
      const playerB = mode === "remote" ? undefined : mode === "sample" ? "Idle" : rival.trim();
      const playerA = mode === "sample" ? "Skilled" : name.trim();
      const match = await api.createArcadeMatch({
        gameId: props.game.id,
        stakeMojos: stake,
        playerA,
        playerB,
      });
      const localIds = mode === "remote" ? [playerA] : [playerA, playerB ?? "Bram"];
      props.onStart({ matchId: match.id, mode, localIds });
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <button type="button" className="secondary" onClick={props.onBack}>
        All games
      </button>
      <h2>{props.game.title}</h2>
      <p>{props.game.blurb}</p>
      <p className="muted">{props.game.how}</p>
      <p>
        <strong>Controls.</strong> {props.game.controls}
      </p>
      <label className="field">
        Your name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        Hotseat rival
        <input value={rival} onChange={(event) => setRival(event.target.value)} />
      </label>
      <div className="row">
        {STAKES.map((option) => (
          <button
            key={option.mojos}
            type="button"
            className={stake === option.mojos ? "" : "secondary"}
            onClick={() => setStake(option.mojos)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" disabled={busy} onClick={() => void start("hotseat")}>
          Play hotseat
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void start("remote")}>
          Post a challenge
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void start("sample")}>
          Settle a sample duel
        </button>
      </div>
    </section>
  );
}

function MatchRoom(props: {
  matchId: string;
  mode: RoomMode;
  localIds: string[];
  onExit: () => void;
}) {
  const [match, setMatch] = useState<ArcadeMatch | null>(null);
  const [phase, setPhase] = useState<"sync" | "play" | "between" | "waiting" | "result">("sync");
  const [side, setSide] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const seeds = useRef<Record<string, string>>({});
  const busy = useRef(false);
  const sent = useRef<Set<string>>(new Set());

  const tick = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      let current = await api.arcadeMatch(props.matchId);
      if (props.mode === "remote") {
        const me = props.localIds[0] ?? "";
        const mineCommit = me === current.playerA ? current.commitA : current.commitB;
        const mineReveal = me === current.playerA ? current.revealedA : current.revealedB;
        if (!mineCommit) {
          const seed = ensureSeed(seeds.current, me);
          current = await api.commitArcadeSeed(props.matchId, me, commitSeed(seed));
        }
        if (current.commitA && current.commitB && !mineReveal) {
          const seed = ensureSeed(seeds.current, me);
          current = await api.revealArcadeSeed(props.matchId, me, seed);
        }
      } else if (current.courseSeed == null && current.playerB) {
        const seedA = ensureSeed(seeds.current, props.localIds[0] ?? "");
        const seedB = ensureSeed(seeds.current, props.localIds[1] ?? "");
        await api.commitArcadeSeed(props.matchId, props.localIds[0] ?? "", commitSeed(seedA));
        await api.commitArcadeSeed(props.matchId, props.localIds[1] ?? "", commitSeed(seedB));
        await api.revealArcadeSeed(props.matchId, props.localIds[0] ?? "", seedA);
        current = await api.revealArcadeSeed(props.matchId, props.localIds[1] ?? "", seedB);
      }
      if (props.mode === "sample" && current.courseSeed != null && current.status !== "settled") {
        const tapeA = sampleTape(current.gameId, current.courseSeed, "skilled");
        const tapeB = sampleTape(current.gameId, current.courseSeed, "idle");
        await api.submitArcadeTape(props.matchId, current.playerA, tapeA);
        current = await api.submitArcadeTape(props.matchId, current.playerB ?? "Idle", tapeB);
      }
      setMatch(current);
      if (current.status === "settled" && current.courseSeed != null && current.tapeA && current.tapeB && current.scoreA != null && current.scoreB != null) {
        const localA = replay(current.gameId, current.courseSeed, current.tapeA);
        const localB = replay(current.gameId, current.courseSeed, current.tapeB);
        setVerified(localA.score === current.scoreA && localB.score === current.scoreB);
      }
      setPhase((currentPhase) => {
        if (current.status === "settled") return "result";
        if (currentPhase === "play" || currentPhase === "between" || currentPhase === "result") return currentPhase;
        if (props.mode === "sample") return "sync";
        if (current.courseSeed == null) return props.mode === "remote" ? "waiting" : "sync";
        if (props.mode === "remote") {
          const me = props.localIds[0] ?? "";
          const done = me === current.playerA ? current.tapeASubmitted : current.tapeBSubmitted;
          return done ? "waiting" : "play";
        }
        return "play";
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      busy.current = false;
    }
  }, [props.localIds, props.matchId, props.mode]);

  useEffect(() => {
    if (phase === "play" || phase === "between" || phase === "result") return;
    const timer = window.setInterval(() => void tick(), 900);
    void tick();
    return () => window.clearInterval(timer);
  }, [phase, tick]);

  const onComplete = async (tape: number[]) => {
    const playerId = props.mode === "remote" ? props.localIds[0] ?? "" : props.localIds[side] ?? "";
    if (sent.current.has(playerId)) return;
    sent.current.add(playerId);
    try {
      const next = await api.submitArcadeTape(props.matchId, playerId, tape);
      setMatch(next);
      if (next.status === "settled") setPhase("result");
      else if (props.mode === "hotseat" && side === 0) setPhase("between");
      else setPhase("waiting");
    } catch (err) {
      sent.current.delete(playerId);
      setError((err as Error).message);
    }
  };

  const playerLabel = props.mode === "remote" ? props.localIds[0] : props.localIds[side];
  const stakeLabel = match ? formatDatMojos(match.stakeMojos) : "";

  return (
    <section className="panel">
      <button type="button" className="secondary" onClick={props.onExit}>
        Back to hub
      </button>
      <h2>{match?.title ?? "Match"}</h2>
      {error && <div className="banner error">{error}</div>}
      {match && (
        <p className="muted">
          {match.playerA} vs {match.playerB ?? "waiting"} · {stakeLabel} each · {match.status}
        </p>
      )}
      {phase === "sync" && (
        <p>{props.mode === "sample" ? "Replaying the sample duel on the hub…" : "Locking both seeds…"}</p>
      )}
      {phase === "waiting" && props.mode === "remote" && match?.courseSeed == null && (
        <p>Challenge {match?.id}. Share that id. The course locks after the other player joins and both seeds are in.</p>
      )}
      {phase === "waiting" && match?.courseSeed != null && <p>Tape submitted. Waiting for the other run.</p>}
      {phase === "between" && (
        <div>
          <p>First run is in. Pass the keyboard.</p>
          <button
            type="button"
            onClick={() => {
              setSide(1);
              setPhase("play");
            }}
          >
            {props.localIds[1]} ready
          </button>
        </div>
      )}
      {phase === "play" && match?.courseSeed != null && (
        <div>
          <p>
            <strong>{playerLabel}</strong> · {match.gameId === "pool-deck" ? "Run the deck." : "Your run."} The other tape stays hidden until both are in.
          </p>
          <PlayField
            gameId={match.gameId}
            seed={match.courseSeed}
            runId={`${match.id}:${playerLabel}`}
            onComplete={(tape) => void onComplete(tape)}
          />
        </div>
      )}
      {phase === "result" && match && (
        <div>
          <div className="banner win">
            {match.winnerId ? (
              <>
                <strong>{match.winnerId}</strong> takes {formatDatMojos(match.payoutA && match.winnerId === match.playerA ? match.payoutA : match.payoutB ?? "0")}
              </>
            ) : (
              <>Draw. Each player keeps {stakeLabel}.</>
            )}
          </div>
          <p>
            {match.playerA} {match.scoreA} · {match.playerB} {match.scoreB}
          </p>
          <p className="mono small">outcome {match.outcomeHash}</p>
          <p className={verified ? "ok-text" : "muted"}>
            {verified ? "Replayed on this machine. Scores match the hub." : "Checking the local replay…"}
          </p>
          <p className="muted small">{match.lobbyNote}</p>
        </div>
      )}
    </section>
  );
}
