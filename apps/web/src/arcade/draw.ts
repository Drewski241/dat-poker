import { arcadeGameInfo, scoreOf, type SimState } from "@dat-poker/arcade";
import { SHOWCASE_IDS, drawShowcase } from "./draw-showcase.js";

const VIEW_W = 320;
const VIEW_H = 180;

function camX(state: SimState): number {
  if (state.cam !== "scroll") return 0;
  return Math.max(0, Math.min(state.x - 90, Math.max(0, state.worldW - VIEW_W)));
}

export function drawScene(ctx: CanvasRenderingContext2D, state: SimState): void {
  if (SHOWCASE_IDS.has(state.gameId)) {
    drawShowcase(ctx, state);
    return;
  }
  const info = arcadeGameInfo(state.gameId);
  const sky = info?.palette.sky ?? "#123";
  const accent = info?.palette.accent ?? "#fff";
  const player = info?.palette.player ?? "#fff";
  const wash = info?.palette.wash ?? "#234";
  const camera = camX(state);

  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(-camera, 0);
  paintWorld(ctx, state, wash, accent);
  paintActor(ctx, state, player, accent);
  ctx.restore();

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, VIEW_W, 16);
  ctx.fillStyle = "#f4f7fb";
  ctx.font = "10px ui-monospace, monospace";
  const seconds = Math.max(0, (750 - state.tick) / 30);
  ctx.fillText(`${info?.title ?? state.gameId}  ${scoreOf(state)}  ${seconds.toFixed(1)}s`, 6, 11);
  if (state.gameId === "lantern-dive" || state.gameId === "tide-jump" || state.gameId === "canyon-drift") {
    ctx.fillStyle = accent;
    ctx.fillRect(210, 4, Math.max(0, Math.min(100, state.meter)) * 1.02, 8);
  }
}

function paintWorld(ctx: CanvasRenderingContext2D, state: SimState, wash: string, accent: string): void {
  if (state.gameId === "pool-deck" && state.waterY >= 0) {
    ctx.fillStyle = wash;
    ctx.fillRect(0, state.waterY, state.worldW, state.worldH - state.waterY);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    for (let x = 0; x < state.worldW; x += 18) ctx.fillRect(x, state.waterY + 8, 8, 2);
  }
  if (state.gameId === "tide-jump" && state.waterY >= 0) {
    ctx.fillStyle = wash;
    ctx.fillRect(0, state.waterY, state.worldW, state.worldH);
  }
  if (state.gameId === "night-hunt" || state.gameId === "meteor-garden") {
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, state.worldW, state.worldH);
  }
  if (state.gameId === "rooftop-dash") {
    ctx.fillStyle = "#12182e";
    ctx.fillRect(0, 150, state.worldW, 60);
  }

  for (const item of state.bodies) {
    if (item.flag && (item.kind === "coin" || item.kind === "ring" || item.kind === "fruit" || item.kind === "lantern" || item.kind === "bubble" || item.kind === "quarry" || item.kind === "decoy")) {
      continue;
    }
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    switch (item.kind) {
      case "deck":
        ctx.fillStyle = "#e7c48a";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#c9a066";
        for (let line = x; line < x + item.w; line += 14) ctx.fillRect(line, y, 2, item.h);
        break;
      case "chair":
        ctx.fillStyle = "#c46a3a";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillRect(x + 2, y - 8, 4, 8);
        break;
      case "roof":
        ctx.fillStyle = "#343c55";
        ctx.fillRect(x, y, item.w, 48);
        ctx.fillStyle = accent;
        ctx.fillRect(x, y, item.w, 3);
        ctx.fillStyle = "#8fd4ff";
        ctx.fillRect(x + 8, y + 10, 6, 8);
        ctx.fillRect(x + item.w - 18, y + 10, 6, 8);
        break;
      case "post":
        ctx.fillStyle = "#c9854a";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#8d5a2b";
        ctx.fillRect(x, y, 3, item.h);
        break;
      case "rock":
        ctx.fillStyle = "#8d6a55";
        ctx.fillRect(x, y, item.w, item.h);
        break;
      case "gate":
        ctx.strokeStyle = accent;
        ctx.strokeRect(x + 0.5, y + 0.5, item.w - 1, item.h - 1);
        break;
      case "storm":
        ctx.fillStyle = "#5c6b86";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#2d3648";
        ctx.fillRect(x + 8, y + 8, Math.max(4, item.w - 16), Math.max(4, item.h - 16));
        break;
      case "puff":
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillRect(x, y, item.w, item.h);
        break;
      case "ring":
        ctx.strokeStyle = accent;
        ctx.strokeRect(x, y, item.w, item.h);
        break;
      case "quarry":
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x + item.w / 2, y);
        ctx.lineTo(x + item.w, y + item.h / 2);
        ctx.lineTo(x + item.w / 2, y + item.h);
        ctx.lineTo(x, y + item.h / 2);
        ctx.fill();
        break;
      case "decoy":
        ctx.fillStyle = "#7a5cff";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#fff";
        ctx.fillRect(x + 3, y + 3, 2, 2);
        ctx.fillRect(x + 7, y + 3, 2, 2);
        break;
      case "lantern":
        ctx.fillStyle = accent;
        ctx.fillRect(x, y, item.w, item.h);
        break;
      case "bubble":
        ctx.strokeStyle = "#d7f6ff";
        ctx.strokeRect(x, y, item.w, item.h);
        break;
      case "eel":
        ctx.fillStyle = "#39d98a";
        ctx.fillRect(x, y, item.w, item.h);
        break;
      case "coin":
      case "fruit":
        ctx.fillStyle = item.kind === "coin" ? accent : "#ff4d8d";
        ctx.fillRect(x, y, item.w, item.h);
        break;
      case "meteor":
        ctx.fillStyle = "#ff6b3d";
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#ffd0a8";
        ctx.fillRect(x + 3, y - 6, 4, 6);
        break;
      case "finish":
        ctx.fillStyle = accent;
        ctx.fillRect(x, y, item.w, item.h);
        ctx.fillStyle = "#111";
        ctx.fillRect(x, y, item.w / 2, item.h / 2);
        ctx.fillRect(x + item.w / 2, y + item.h / 2, item.w / 2, item.h / 2);
        break;
      default:
        break;
    }
  }
}

function paintActor(ctx: CanvasRenderingContext2D, state: SimState, color: string, accent: string): void {
  const x = Math.round(state.x);
  const y = Math.round(state.y);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, state.w, state.h);
  ctx.fillStyle = "#fff";
  const eye = state.facing > 0 ? x + state.w - 4 : x + 1;
  ctx.fillRect(eye, y + 3, 3, 3);
  if (state.gameId === "cloud-run") {
    ctx.fillStyle = accent;
    ctx.fillRect(x - 4, y + 3, 4, 3);
  }
  if (state.gameId === "night-hunt" && state.cooldown > 6) {
    ctx.fillStyle = accent;
    const muzzle = state.facing > 0 ? x + state.w : x - 18;
    ctx.fillRect(muzzle, y + 4, 18, 2);
  }
}
