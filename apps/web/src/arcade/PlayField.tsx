import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  MAX_TICKS,
  createMatch,
  packFrame,
  replay,
  scoreOf,
  stepMatch,
  unpackFrame,
  type InputFrame,
  type RunOutcome,
  type SimState,
} from "@dat-poker/arcade";
import { drawScene } from "./draw.js";
import { SHOWCASE_IDS, type DrawnRival } from "./draw-showcase.js";

function readKeys(keys: Set<string>): InputFrame {
  const left = keys.has("arrowleft") || keys.has("a");
  const right = keys.has("arrowright") || keys.has("d");
  const up = keys.has("arrowup") || keys.has("w");
  const down = keys.has("arrowdown") || keys.has("s");
  const action = keys.has(" ") || keys.has("j");
  const x = right && !left ? 1 : left && !right ? -1 : 0;
  const y = down && !up ? 1 : up && !down ? -1 : 0;
  return { x, y, action: action ? 1 : 0 };
}

function takeInput(keys: Set<string>, latch: InputFrame): InputFrame {
  const held = readKeys(keys);
  const input: InputFrame = {
    x: held.x !== 0 ? held.x : latch.x,
    y: held.y !== 0 ? held.y : latch.y,
    action: held.action || latch.action ? 1 : 0,
  };
  latch.x = 0;
  latch.y = 0;
  latch.action = 0;
  return input;
}

function stillRunning(state: SimState, index: number, tapeLength: number | null): boolean {
  if (state.finished || state.failed || state.tick >= MAX_TICKS) return false;
  if (tapeLength == null) return true;
  return index < tapeLength;
}

export function PlayField(props: {
  gameId: string;
  seed: number;
  runId: string;
  youName: string;
  rivalName: string;
  rivalTape?: number[] | null;
  youTape?: number[] | null;
  sealedScore?: number | null;
  controls?: string;
  onComplete?: (tape: number[], outcome: RunOutcome) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(props.onComplete);
  onCompleteRef.current = props.onComplete;
  const sealedRef = useRef(props.sealedScore);
  sealedRef.current = props.sealedScore;
  const stopRef = useRef(false);
  const keysRef = useRef(new Set<string>());
  const latchRef = useRef<InputFrame>({ x: 0, y: 0, action: 0 });
  const youScoreRef = useRef<HTMLElement>(null);
  const rivalScoreRef = useRef<HTMLElement>(null);
  const deltaRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLElement>(null);
  const watch = Boolean(props.youTape);
  const [armed, setArmed] = useState(watch);
  const [board, setBoard] = useState<{ you: number; rival: number | null; rivalDone: boolean }>({
    you: 0,
    rival: null,
    rivalDone: false,
  });

  useEffect(() => {
    setArmed(watch);
    stopRef.current = false;
  }, [props.gameId, props.seed, props.runId, watch]);

  useEffect(() => {
    if (armed) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const state = createMatch(props.gameId, props.seed);
    const rivalState = props.rivalTape ? createMatch(props.gameId, props.seed) : null;
    drawScene(
      ctx,
      state,
      rivalState ? { name: props.rivalName, state: rivalState, done: false } : null,
      props.youName,
    );
    setBoard({
      you: scoreOf(state),
      rival: rivalState ? scoreOf(rivalState) : typeof props.sealedScore === "number" ? props.sealedScore : null,
      rivalDone: !rivalState && typeof props.sealedScore === "number",
    });
  }, [armed, props.gameId, props.seed, props.runId, props.rivalTape, props.rivalName, props.youName, props.sealedScore]);

  const writeBoard = (you: number, rival: number | null, rivalDone: boolean) => {
    if (youScoreRef.current) youScoreRef.current.textContent = String(you);
    if (rivalScoreRef.current) rivalScoreRef.current.textContent = rival == null ? "—" : String(rival);
    if (doneRef.current) doneRef.current.hidden = !rivalDone;
    const delta = rival == null ? null : you - rival;
    const tone = delta == null ? "wait" : delta > 0 ? "ahead" : delta < 0 ? "behind" : "tied";
    const verdict =
      delta == null ? (rivalDone ? "finished" : "waiting") : delta === 0 ? "tied" : delta > 0 ? `ahead ${delta}` : `behind ${-delta}`;
    if (deltaRef.current) {
      deltaRef.current.className = `delta ${tone}`;
      deltaRef.current.textContent = verdict;
    }
  };

  useEffect(() => {
    if (!armed) return;
    stopRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let state = createMatch(props.gameId, props.seed);
    let rival: SimState | null = props.rivalTape ? createMatch(props.gameId, props.seed) : null;
    const youTape = props.youTape ?? null;
    const rivalTape = props.rivalTape ?? [];
    const tape: number[] = [];
    let youIndex = 0;
    let rivalIndex = 0;
    const keys = keysRef.current;
    const latch = latchRef.current;
    keys.clear();
    latch.x = 0;
    latch.y = 0;
    latch.action = 0;
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    let sent = false;
    const finish = () => {
      if (sent || youTape) return;
      sent = true;
      onCompleteRef.current?.(tape.slice(), replay(props.gameId, props.seed, tape));
    };
    const remember = () => {
      const frame = readKeys(keys);
      if (frame.x) latch.x = frame.x;
      if (frame.y) latch.y = frame.y;
      if (frame.action) latch.action = 1;
    };
    const down = (event: KeyboardEvent) => {
      if (youTape) return;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
      keys.add(event.key.toLowerCase());
      remember();
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    if (!youTape) {
      window.addEventListener("keydown", down);
      window.addEventListener("keyup", up);
    }
    const loop = (now: number) => {
      acc += Math.min(80, now - last);
      last = now;
      let guard = 0;
      while (acc >= 1000 / 30 && guard < 4) {
        const youRunning = stillRunning(state, youIndex, youTape ? youTape.length : null) && !stopRef.current;
        const rivalRunning = rival != null && stillRunning(rival, rivalIndex, rivalTape.length);
        if (!youRunning && (!youTape || !rivalRunning)) break;
        guard += 1;
        acc -= 1000 / 30;
        if (youRunning) {
          const input = youTape ? unpackFrame(youTape[youIndex] ?? 0) : takeInput(keys, latch);
          if (!youTape) tape.push(packFrame(input));
          youIndex += 1;
          state = stepMatch(state, input);
        }
        if (rivalRunning && rival) {
          rival = stepMatch(rival, unpackFrame(rivalTape[rivalIndex] ?? 0));
          rivalIndex += 1;
        }
      }
      const rivalView: DrawnRival | null = rival
        ? { name: props.rivalName, state: rival, done: !stillRunning(rival, rivalIndex, rivalTape.length) }
        : null;
      drawScene(ctx, state, rivalView, props.youName);
      const rivalScore = rival
        ? scoreOf(rival)
        : typeof sealedRef.current === "number"
          ? sealedRef.current
          : null;
      const youScore = scoreOf(state);
      const rivalDone = rival
        ? !stillRunning(rival, rivalIndex, rivalTape.length)
        : typeof sealedRef.current === "number";
      writeBoard(youScore, rivalScore, rivalDone);
      const youDone = !stillRunning(state, youIndex, youTape ? youTape.length : null) || stopRef.current;
      const rivalDoneNow = rival == null || !stillRunning(rival, rivalIndex, rivalTape.length);
      if (youTape ? youDone && rivalDoneNow : youDone) finish();
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [armed, props.gameId, props.seed, props.runId, props.rivalTape, props.youTape, props.rivalName, props.youName]);

  const delta = board.rival == null ? null : board.you - board.rival;
  const tone = delta == null ? "wait" : delta > 0 ? "ahead" : delta < 0 ? "behind" : "tied";
  const verdict =
    delta == null ? (board.rivalDone ? "finished" : "waiting") : delta === 0 ? "tied" : delta > 0 ? `ahead ${delta}` : `behind ${-delta}`;

  return (
    <div className="stage-wrap">
      {props.controls && (
        <p className="controls-bar">
          <strong>Keyboard</strong>
          <span>{props.controls}</span>
        </p>
      )}
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className={SHOWCASE_IDS.has(props.gameId) ? "stage smooth" : "stage"}
      />
      <div className="race-board" aria-live="polite">
        <div className="you">
          <span>You</span>
          <strong>{props.youName}</strong>
          <em ref={youScoreRef}>{board.you}</em>
        </div>
        <div ref={deltaRef} className={`delta ${tone}`}>{verdict}</div>
        <div className="rival">
          <span>Against</span>
          <strong>{props.rivalName}</strong>
          <em ref={rivalScoreRef}>{board.rival ?? "—"}</em>
          <span ref={doneRef} className="done" hidden={!board.rivalDone}>
            finished
          </span>
        </div>
      </div>
      {armed && !watch && (
        <div className="touch-controls" aria-label="On-screen controls">
          {(
            [
              ["arrowleft", "Left"],
              ["arrowright", "Right"],
              ["arrowup", "Up"],
              ["arrowdown", "Down"],
              [" ", "Action"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={label}
              type="button"
              onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                keysRef.current.add(key);
                const frame = readKeys(keysRef.current);
                if (frame.x) latchRef.current.x = frame.x;
                if (frame.y) latchRef.current.y = frame.y;
                if (frame.action) latchRef.current.action = 1;
              }}
              onPointerUp={() => keysRef.current.delete(key)}
              onPointerCancel={() => keysRef.current.delete(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="row">
        {watch ? (
          <p className="muted">Both runs, on the same course.</p>
        ) : armed ? (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              stopRef.current = true;
            }}
          >
            End run
          </button>
        ) : (
          <button type="button" onClick={() => setArmed(true)}>
            Start run
          </button>
        )}
      </div>
    </div>
  );
}
