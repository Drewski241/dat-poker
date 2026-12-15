import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arcadeGameInfo, commitSeed, replay, sampleTape } from "@dat-poker/arcade";
import { formatStake, type StakeAsset } from "@dat-poker/shared";
import { api, type ArcadeHubInfo, type ArcadeMatch } from "./client.js";
import { PlayField } from "./PlayField.js";
import { SHOWCASE_IDS } from "./draw-showcase.js";

type RoomMode = "hotseat" | "remote" | "sample";

const DAT_STAKES = [
  { mojos: "0", label: "Practice" },
  { mojos: "1000", label: "1 DAT" },
  { mojos: "10000", label: "10 DAT" },
  { mojos: "100000", label: "100 DAT" },
];

const XCH_STAKES = [
  { mojos: "0", label: "Practice" },
  { mojos: "1000000000", label: "0.001 XCH" },
  { mojos: "10000000000", label: "0.01 XCH" },
  { mojos: "100000000000", label: "0.1 XCH" },
];

function randomSeed(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Room = { matchId: string; mode: RoomMode; localIds: string[] };

const ROOM_KEY = "dat-arcade-room";

function loadRoom(): Room | null {
  try {
    const raw = sessionStorage.getItem(ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Room;
    if (!parsed.matchId || !parsed.mode || !Array.isArray(parsed.localIds)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function ensureSeed(store: Record<string, string>, matchId: string, playerId: string): string {
  const key = `dat-arcade-seed:${matchId}:${playerId}`;
  const existing = store[playerId] ?? sessionStorage.getItem(key);
  if (existing) {
    store[playerId] = existing;
    return existing;
  }
  const seed = randomSeed();
  store[playerId] = seed;
  sessionStorage.setItem(key, seed);
  return seed;
}

export function ArcadeHub() {
  const [hub, setHub] = useState<ArcadeHubInfo | null>(null);
  const [matches, setMatches] = useState<ArcadeMatch[]>([]);
  const [offline, setOffline] = useState(false);
  const [gameId, setGameId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(() => loadRoom());
  const settledRoom = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(() => localStorage.getItem("dat-arcade-name") ?? "");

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
    settledRoom.current = false;
  }, [room?.matchId]);

  useEffect(() => {
    if (room) sessionStorage.setItem(ROOM_KEY, JSON.stringify(room));
    else sessionStorage.removeItem(ROOM_KEY);
  }, [room]);

  useEffect(() => {
    return () => {
      if (settledRoom.current) sessionStorage.removeItem(ROOM_KEY);
    };
  }, []);

  useEffect(() => {
    void refresh();
    if (room) return;
    const timer = window.setInterval(() => void refresh(), 2000);
    return () => window.clearInterval(timer);
  }, [refresh, room]);

  const game = hub?.games.find((item) => item.id === gameId) ?? null;

  return (
    <div>
      <header>
        <h1>DAT Arcade</h1>
        <p className="tagline">Waiting room for two-player mini games. Stake DAT or XCH, then take a chair.</p>
      </header>

      {offline && <div className="banner error">API offline. Refresh in a moment.</div>}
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
          onSettled={() => {
            settledRoom.current = true;
          }}
          onExit={() => {
            setRoom(null);
            setGameId(null);
            void refresh();
          }}
        />
      ) : game ? (
        <GameSetup
          game={game}
          name={name}
          onName={setName}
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
          name={name}
          onName={setName}
          onPick={setGameId}
          onJoin={async (match) => {
            const seated = name.trim();
            if (!seated) {
              setError("Put your name in the waiting room before you sit.");
              return;
            }
            setError(null);
            try {
              localStorage.setItem("dat-arcade-name", seated);
              if (match.playerA !== seated) await api.joinArcadeMatch(match.id, seated);
              setRoom({ matchId: match.id, mode: "remote", localIds: [seated] });
            } catch (err) {
              setError((err as Error).message);
            }
          }}
          onCallHouse={async (match) => {
            const seated = name.trim();
            if (seated !== match.playerA) {
              setError("Call the house from the seat you opened.");
              return;
            }
            setError(null);
            try {
              await api.callArcadeHouse(match.id);
              setRoom({ matchId: match.id, mode: "remote", localIds: [seated] });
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
  name: string;
  onName: (name: string) => void;
  onPick: (id: string) => void;
  onJoin: (match: ArcadeMatch) => void;
  onCallHouse: (match: ArcadeMatch) => void;
}) {
  const open = props.matches.filter((match) => match.status !== "settled" && !match.playerB);
  const settled = props.matches.filter((match) => match.status === "settled").slice(0, 6);
  return (
    <>
      <section className="panel">
        <h2>Waiting room</h2>
        <p className="muted">Open seats refresh on their own. Put your name in, then sit.</p>
        <label className="field">
          Your name
          <input
            value={props.name}
            placeholder="Name in the waiting room"
            onChange={(event) => {
              props.onName(event.target.value);
              localStorage.setItem("dat-arcade-name", event.target.value.trim());
            }}
          />
        </label>
        {open.length === 0 && (
          <p className="muted">Both chairs are empty. Pick a game and open a seat, or play the house.</p>
        )}
        {open.map((match) => {
          const mine = props.name.trim() === match.playerA;
          return (
            <div key={match.id} className="seat-row">
              <div>
                <strong>{match.title}</strong>
                <p className="muted small">{formatStake(match.stakeMojos, match.asset)} each</p>
              </div>
              <div className="chairs chairs-compact">
                <div className="chair filled">
                  <span>Seated</span>
                  <strong>{match.playerA}</strong>
                </div>
                <div className="chair empty">
                  <span>Open chair</span>
                  <button type="button" onClick={() => props.onJoin(match)}>
                    {mine ? "Return to your seat" : "Sit down"}
                  </button>
                </div>
              </div>
              {mine && (
                <button type="button" className="secondary" onClick={() => props.onCallHouse(match)}>
                  Call the house
                </button>
              )}
            </div>
          );
        })}
      </section>
      <GameShelf
        title="Showcase"
        note="Fuller picture. Same two-player tape, and the house can play them."
        games={props.games.filter((game) => SHOWCASE_IDS.has(game.id))}
        onPick={props.onPick}
      />
      <GameShelf
        title="Mini games"
        note="The short pixel runs."
        games={props.games.filter((game) => !SHOWCASE_IDS.has(game.id))}
        onPick={props.onPick}
      />
      {settled.length > 0 && (
        <section className="panel">
          <h2>Recent settlements</h2>
          <ul className="players">
            {settled.map((match) => (
              <li key={match.id}>
                <strong>{match.title}</strong> · {match.winnerId ?? "draw"} · {formatStake(match.stakeMojos, match.asset)}{" "}
                stake
                <span className="stack"> {match.outcomeHash?.slice(0, 12)}…</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function GameShelf(props: {
  title: string;
  note: string;
  games: ArcadeHubInfo["games"];
  onPick: (id: string) => void;
}) {
  if (props.games.length === 0) return null;
  return (
    <section className="panel">
      <h2>{props.title}</h2>
      <p className="muted small">{props.note}</p>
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
            <span className="card-keys">{game.controls}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function GameSetup(props: {
  game: ArcadeHubInfo["games"][number];
  name: string;
  onName: (name: string) => void;
  onBack: () => void;
  onError: (message: string | null) => void;
  onStart: (room: { matchId: string; mode: RoomMode; localIds: string[] }) => void;
}) {
  const [rival, setRival] = useState("Bram");
  const [asset, setAsset] = useState<StakeAsset>("dat");
  const [stake, setStake] = useState("1000");
  const [busy, setBusy] = useState(false);
  const stakes = asset === "xch" ? XCH_STAKES : DAT_STAKES;

  const chooseAsset = (next: StakeAsset) => {
    setAsset(next);
    setStake(next === "xch" ? "1000000000" : "1000");
  };

  const start = async (mode: RoomMode | "house") => {
    setBusy(true);
    props.onError(null);
    try {
      const seated = props.name.trim();
      if (mode !== "sample" && !seated) throw new Error("Put your name in before you sit.");
      localStorage.setItem("dat-arcade-name", seated);
      const playerB = mode === "remote" || mode === "house" ? undefined : mode === "sample" ? "Idle" : rival.trim();
      const playerA = mode === "sample" ? "Skilled" : seated;
      const match = await api.createArcadeMatch({
        gameId: props.game.id,
        stakeMojos: stake,
        asset,
        playerA,
        playerB,
      });
      if (mode === "house") await api.callArcadeHouse(match.id);
      const localIds = mode === "remote" || mode === "house" ? [playerA] : [playerA, playerB ?? "Bram"];
      props.onStart({ matchId: match.id, mode: mode === "house" ? "remote" : mode, localIds });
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
        <strong>Keyboard.</strong> {props.game.controls}
      </p>
      <label className="field">
        Your name
        <input
          value={props.name}
          onChange={(event) => {
            props.onName(event.target.value);
            localStorage.setItem("dat-arcade-name", event.target.value.trim());
          }}
        />
      </label>
      <label className="field">
        Hotseat rival
        <input value={rival} onChange={(event) => setRival(event.target.value)} />
      </label>
      <p>
        <strong>Stake in</strong>
      </p>
      <div className="row">
        <button type="button" className={asset === "dat" ? "" : "secondary"} onClick={() => chooseAsset("dat")}>
          DAT
        </button>
        <button type="button" className={asset === "xch" ? "" : "secondary"} onClick={() => chooseAsset("xch")}>
          XCH
        </button>
      </div>
      <div className="row">
        {stakes.map((option) => (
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
        <button type="button" disabled={busy} onClick={() => void start("house")}>
          Play the house
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void start("remote")}>
          Sit in the waiting room
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void start("hotseat")}>
          Play hotseat
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void start("sample")}>
          Settle a sample duel
        </button>
      </div>
      <p className="muted small">
        The house takes the open chair and plays a skilled run, so you can test a match alone. The hub still records the
        stake and does not move DAT or XCH.
      </p>
    </section>
  );
}

function MatchRoom(props: {
  matchId: string;
  mode: RoomMode;
  localIds: string[];
  onExit: () => void;
  onSettled?: () => void;
}) {
  const [match, setMatch] = useState<ArcadeMatch | null>(null);
  const [phase, setPhase] = useState<"sync" | "play" | "between" | "waiting" | "result">("sync");
  const [side, setSide] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [localTapes, setLocalTapes] = useState<Record<string, number[]>>({});
  const [sealedScore, setSealedScore] = useState<number | null>(null);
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
          const seed = ensureSeed(seeds.current, props.matchId, me);
          current = await api.commitArcadeSeed(props.matchId, me, commitSeed(seed));
        }
        if (current.commitA && current.commitB && !mineReveal) {
          const seed = ensureSeed(seeds.current, props.matchId, me);
          current = await api.revealArcadeSeed(props.matchId, me, seed);
        }
      } else if (current.courseSeed == null && current.playerB) {
        const seedA = ensureSeed(seeds.current, props.matchId, props.localIds[0] ?? "");
        const seedB = ensureSeed(seeds.current, props.matchId, props.localIds[1] ?? "");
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
      const message = (err as Error).message;
      if (/not found/i.test(message)) {
        props.onExit();
        return;
      }
      setError(message);
    } finally {
      busy.current = false;
    }
  }, [props.localIds, props.matchId, props.mode, props.onExit]);

  useEffect(() => {
    if (phase === "result") props.onSettled?.();
  }, [phase, props.onSettled]);

  useEffect(() => {
    if (!match || match.status !== "settled" || match.courseSeed == null || !match.tapeA || !match.tapeB) return;
    if (match.scoreA == null || match.scoreB == null) return;
    const localA = replay(match.gameId, match.courseSeed, match.tapeA);
    const localB = replay(match.gameId, match.courseSeed, match.tapeB);
    setVerified(localA.score === match.scoreA && localB.score === match.scoreB);
  }, [match]);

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
    setLocalTapes((prev) => ({ ...prev, [playerId]: tape }));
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
  const youName = playerLabel || match?.playerA || "You";
  const rivalName = match && youName === match.playerA ? match.playerB ?? "Rival" : match?.playerA ?? "Rival";
  const rivalId = match && youName === match.playerA ? match.playerB : match?.playerA ?? null;
  const houseTape = useMemo(() => {
    if (!match?.house || match.courseSeed == null) return null;
    return sampleTape(match.gameId, match.courseSeed, "skilled");
  }, [match?.house, match?.courseSeed, match?.gameId]);
  const playRivalTape = match?.house ? houseTape : rivalId ? localTapes[rivalId] ?? null : null;
  const stakeLabel = match ? formatStake(match.stakeMojos, match.asset) : "";
  const controls = match ? arcadeGameInfo(match.gameId)?.controls : undefined;

  useEffect(() => {
    if (phase !== "play" || props.mode !== "remote" || match?.house) return;
    let stop = false;
    const poll = async () => {
      try {
        const current = await api.arcadeMatch(props.matchId);
        if (stop) return;
        const mine = props.localIds[0] ?? "";
        const score = mine === current.playerA ? current.scoreB : current.scoreA;
        if (typeof score === "number") setSealedScore(score);
      } catch {
        // The run keeps going if a score check misses.
      }
    };
    const timer = window.setInterval(() => void poll(), 1000);
    void poll();
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [phase, props.mode, props.matchId, props.localIds, match?.house]);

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
        <div className="waiting-room">
          <p>
            {match?.playerB
              ? props.localIds[0] === match.playerA
                ? `${match.playerB} sat down. Waiting for both seeds before the run starts.`
                : "Both chairs are filled. Waiting for both seeds before the run starts."
              : "You're seated. The other chair is open in the waiting room."}
          </p>
          <div className="chairs">
            <div className="chair filled">
              <span>Seated</span>
              <strong>{match?.playerA}</strong>
            </div>
            <div className={match?.playerB ? "chair filled" : "chair empty"}>
              <span>{match?.playerB ? "Seated" : "Open chair"}</span>
              <strong>{match?.playerB ?? "Waiting…"}</strong>
            </div>
          </div>
        </div>
      )}
      {phase === "waiting" && match?.courseSeed != null && <p>Tape submitted. Waiting for the other run.</p>}
      {phase === "between" && (
        <div>
          <p>First run is in. Pass the keyboard. Their runner stays on the course.</p>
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
            <strong>{youName}</strong> is the bright runner.{" "}
            {playRivalTape
              ? `${rivalName} is the marked runner on the same course. The board says who is ahead.`
              : sealedScore != null
                ? `${rivalName} has finished. Their score is on the board, and both runs play together when yours is in.`
                : `${rivalName} is still out. Their score lands on the board when their run is in.`}
          </p>
          <PlayField
            gameId={match.gameId}
            seed={match.courseSeed}
            runId={`${match.id}:${youName}`}
            youName={youName}
            rivalName={rivalName}
            rivalTape={playRivalTape}
            sealedScore={sealedScore}
            controls={controls}
            onComplete={(tape) => void onComplete(tape)}
          />
        </div>
      )}
      {phase === "result" && match && (
        <div>
          <div className="banner win">
            {match.winnerId ? (
              <>
                <strong>{match.winnerId}</strong> takes{" "}
                {formatStake(
                  match.payoutA && match.winnerId === match.playerA ? match.payoutA : match.payoutB ?? "0",
                  match.asset,
                )}
              </>
            ) : (
              <>Draw. Each player keeps {stakeLabel}.</>
            )}
          </div>
          {match.courseSeed != null && match.tapeA && match.tapeB && (
            <PlayField
              gameId={match.gameId}
              seed={match.courseSeed}
              runId={`${match.id}:replay`}
              youName={youName === match.playerB ? match.playerB : match.playerA}
              rivalName={youName === match.playerB ? match.playerA : match.playerB ?? "Rival"}
              youTape={youName === match.playerB ? match.tapeB : match.tapeA}
              rivalTape={youName === match.playerB ? match.tapeA : match.tapeB}
              controls={controls}
            />
          )}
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
