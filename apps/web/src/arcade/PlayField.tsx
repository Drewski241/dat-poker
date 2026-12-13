import { useEffect, useRef, useState } from "react";
import {
  MAX_TICKS,
  createMatch,
  packFrame,
  replay,
  stepMatch,
  type InputFrame,
  type RunOutcome,
} from "@dat-poker/arcade";
import { drawScene } from "./draw.js";
import { SHOWCASE_IDS } from "./draw-showcase.js";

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

export function PlayField(props: {
  gameId: string;
  seed: number;
  runId: string;
  onComplete: (tape: number[], outcome: RunOutcome) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(props.onComplete);
  onCompleteRef.current = props.onComplete;
  const stopRef = useRef(false);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    setArmed(false);
    stopRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawScene(ctx, createMatch(props.gameId, props.seed));
  }, [props.gameId, props.seed, props.runId]);

  useEffect(() => {
    if (!armed) return;
    stopRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let state = createMatch(props.gameId, props.seed);
    const tape: number[] = [];
    const keys = new Set<string>();
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    let sent = false;
    const finish = () => {
      if (sent) return;
      sent = true;
      onCompleteRef.current(tape.slice(), replay(props.gameId, props.seed, tape));
    };
    const down = (event: KeyboardEvent) => {
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
      keys.add(event.key.toLowerCase());
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const loop = (now: number) => {
      acc += Math.min(80, now - last);
      last = now;
      while (acc >= 1000 / 30 && !state.finished && !state.failed && state.tick < MAX_TICKS && !stopRef.current) {
        acc -= 1000 / 30;
        const input = readKeys(keys);
        tape.push(packFrame(input));
        state = stepMatch(state, input);
      }
      drawScene(ctx, state);
      if (state.finished || state.failed || state.tick >= MAX_TICKS || stopRef.current) finish();
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [armed, props.gameId, props.seed, props.runId]);

  return (
    <div className="stage-wrap">
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className={SHOWCASE_IDS.has(props.gameId) ? "stage smooth" : "stage"}
      />
      <div className="row">
        {armed ? (
          <button type="button" className="secondary" onClick={() => { stopRef.current = true; }}>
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
