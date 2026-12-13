import { arcadeGameInfo, scoreOf, type SimState } from "@dat-poker/arcade";

const VIEW_W = 640;
const VIEW_H = 360;

export interface DrawnRival {
  name: string;
  state: SimState;
  done: boolean;
}

export const SHOWCASE_IDS = new Set(["volt-rail", "nova-break", "ember-run"]);

function cameraX(state: SimState): number {
  if (state.cam !== "scroll") return 0;
  return Math.max(0, Math.min(state.x - 90, Math.max(0, state.worldW - 320)));
}

function world(x: number, camera: number): number {
  return (x - camera) * 2;
}

export function drawShowcase(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  rival: DrawnRival | null,
  youName: string,
): void {
  const info = arcadeGameInfo(state.gameId);
  const camera = cameraX(state);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if (state.gameId === "volt-rail") paintVolt(ctx, state, camera, rival);
  else if (state.gameId === "nova-break") paintNova(ctx, state, rival);
  else paintEmber(ctx, state, camera, rival);
  paintHud(ctx, state, info?.title ?? state.gameId, info?.palette.accent ?? "#fff", rival, youName);
}

function paintHud(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  title: string,
  accent: string,
  rival: DrawnRival | null,
  youName: string,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, 56);
  grad.addColorStop(0, "rgba(0,0,0,0.78)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.font = "600 14px ui-sans-serif, system-ui, sans-serif";
  const seconds = Math.max(0, (750 - state.tick) / 30);
  const you = scoreOf(state);
  const them = rival ? scoreOf(rival.state) : null;
  const verdict =
    them == null ? title : you === them ? "tied" : you > them ? `ahead ${you - them}` : `behind ${them - you}`;
  ctx.fillStyle = "#9af7ff";
  ctx.fillText(`${youName.slice(0, 16)}  ${you}`, 16, 20);
  ctx.fillStyle = "#ffd0e4";
  ctx.fillText(
    `${rival ? rival.name.slice(0, 16) : "Rival"}  ${them ?? "—"}   ${verdict}   ${seconds.toFixed(1)}s`,
    16,
    40,
  );
  if (state.gameId === "volt-rail" || state.gameId === "nova-break") {
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(470, 16, 150, 8);
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillRect(470, 16, Math.max(0, Math.min(100, state.meter)) * 1.5, 8);
    ctx.shadowBlur = 0;
  }
}

function paintVolt(ctx: CanvasRenderingContext2D, state: SimState, camera: number, rival: DrawnRival | null): void {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#12061f");
  sky.addColorStop(0.55, "#07101f");
  sky.addColorStop(1, "#04060d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 18; i++) {
    const depth = 0.25 + (i % 3) * 0.15;
    const bx = ((i * 90 - camera * depth * 2) % (VIEW_W + 80)) - 40;
    const bh = 40 + (i % 5) * 18;
    ctx.fillStyle = i % 2 === 0 ? "#1b1030" : "#101828";
    ctx.fillRect(bx, 210 - bh, 36 + (i % 4) * 10, bh);
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,43,214,0.85)" : "rgba(61,255,242,0.7)";
    ctx.fillRect(bx + 6, 210 - bh + 8, 4, 4);
    ctx.fillRect(bx + 16, 210 - bh + 18, 4, 4);
  }
  ctx.globalAlpha = 1;

  const lanes = [44, 78, 112];
  const colors = ["#ff2bd6", "#3dfff2", "#ffd15c"];
  for (let i = 0; i < lanes.length; i++) {
    const y = (lanes[i] ?? 0) * 2 + 16;
    ctx.strokeStyle = colors[i] ?? "#fff";
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 10;
    ctx.shadowColor = colors[i] ?? "#fff";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  for (const item of state.bodies) {
    if (item.flag && item.kind === "spark") continue;
    const x = world(item.x, camera);
    const y = item.y * 2;
    if (item.kind === "barrier") {
      const glow = ctx.createLinearGradient(x, y, x, y + item.h * 2);
      glow.addColorStop(0, "#ff4d6a");
      glow.addColorStop(1, "#3a1020");
      ctx.fillStyle = glow;
      ctx.shadowColor = "#ff2a4a";
      ctx.shadowBlur = 18;
      roundRect(ctx, x, y, item.w * 2, item.h * 2, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (item.kind === "spark") {
      const orb = ctx.createRadialGradient(x + 12, y + 12, 2, x + 12, y + 12, 18);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.4, "#ffe56a");
      orb.addColorStop(1, "rgba(255,229,106,0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(x + 12, y + 12, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === "finish") {
      ctx.strokeStyle = "#3dfff2";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#3dfff2";
      ctx.shadowBlur = 12;
      ctx.strokeRect(x, y, item.w * 2, item.h * 2);
      ctx.shadowBlur = 0;
    }
  }

  const shift = rival ? bodyShift(state, rival.state) : 0;
  if (rival) paintVoltBike(ctx, rival.state, camera, true, shift);
  paintVoltBike(ctx, state, camera, false, 0);
  if (rival) paintRivalTag(ctx, rival, camera, false, shift);

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const sx = ((state.tick * 18 + i * 80) % (VIEW_W + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(sx, 40 + (i % 4) * 70);
    ctx.lineTo(sx - 28, 40 + (i % 4) * 70);
    ctx.stroke();
  }
}

function paintNova(ctx: CanvasRenderingContext2D, state: SimState, rival: DrawnRival | null): void {
  const sky = ctx.createRadialGradient(320, 180, 40, 320, 180, 420);
  sky.addColorStop(0, "#141833");
  sky.addColorStop(1, "#05060f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 70; i++) {
    const speed = 0.15 + (i % 4) * 0.2;
    const x = ((i * 97 + state.tick * speed * 8) % 320) * 2;
    const y = ((i * 53) % 180) * 2;
    ctx.fillStyle = i % 7 === 0 ? "#fff6c8" : "#d5e4ff";
    ctx.globalAlpha = 0.45 + (i % 5) * 0.1;
    ctx.fillRect(x, y, i % 9 === 0 ? 3 : 2, i % 9 === 0 ? 3 : 2);
  }
  ctx.globalAlpha = 1;

  for (const item of state.bodies) {
    if (item.flag && item.kind !== "bolt") continue;
    if (item.flag && item.kind === "bolt") continue;
    const x = item.x * 2;
    const y = item.y * 2;
    if (item.kind === "crystal") {
      ctx.save();
      ctx.translate(x + item.w, y + item.h);
      ctx.rotate(state.tick * 0.04 + item.id);
      ctx.shadowColor = "#8eb4ff";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#d7e6ff";
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-12, 0);
      ctx.fill();
      ctx.restore();
      ctx.shadowBlur = 0;
    } else if (item.kind === "comet") {
      const orb = ctx.createRadialGradient(x + 16, y + 16, 2, x + 16, y + 16, 26);
      orb.addColorStop(0, "#fff1c9");
      orb.addColorStop(0.45, "#ffb703");
      orb.addColorStop(1, "rgba(255,140,0,0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(x + 16, y + 16, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,183,3,0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 16);
      ctx.lineTo(x + 16 - item.vx * 18, y + 16 - item.vy * 18);
      ctx.stroke();
    } else if (item.kind === "bolt") {
      ctx.strokeStyle = "#f4fbff";
      ctx.shadowColor = "#8eb4ff";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.lineTo(x + item.w * 2, y + 4);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  const shift = rival ? bodyShift(state, rival.state) : 0;
  if (rival) paintNovaShip(ctx, rival.state, true, shift);
  paintNovaShip(ctx, state, false, 0);
  if (rival) paintRivalTag(ctx, rival, 0, true, shift);
}

function paintEmber(ctx: CanvasRenderingContext2D, state: SimState, camera: number, rival: DrawnRival | null): void {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#1a0a18");
  sky.addColorStop(0.45, "#6a1d2a");
  sky.addColorStop(0.72, "#ff6a2a");
  sky.addColorStop(1, "#ffb020");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.fillStyle = "#2a1020";
  ctx.beginPath();
  ctx.moveTo(0, 230);
  for (let i = 0; i <= 8; i++) {
    const x = i * 90;
    const peak = 150 + ((i * 37) % 50);
    ctx.lineTo(x, peak);
    ctx.lineTo(x + 40, 230);
  }
  ctx.lineTo(VIEW_W, 360);
  ctx.lineTo(0, 360);
  ctx.fill();

  const lavaY = 300;
  const lava = ctx.createLinearGradient(0, lavaY, 0, VIEW_H);
  lava.addColorStop(0, "#ffb020");
  lava.addColorStop(0.4, "#ff4d1c");
  lava.addColorStop(1, "#7a1408");
  ctx.fillStyle = lava;
  ctx.fillRect(0, lavaY, VIEW_W, VIEW_H - lavaY);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#ffe08a";
  for (let i = 0; i < 10; i++) {
    const x = (i * 70 + state.tick * 1.4) % (VIEW_W + 30);
    const y = lavaY + 8 + Math.sin(state.tick * 0.08 + i) * 6;
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 16; i++) {
    const x = ((i * 61 - camera) % 360) * 2;
    const y = 40 + ((i * 29 + state.tick) % 140);
    ctx.fillStyle = "rgba(255,176,32,0.75)";
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const item of state.bodies) {
    if (item.flag && item.kind === "cinder") continue;
    const x = world(item.x, camera);
    const y = item.y * 2;
    if (item.kind === "ledge") {
      ctx.fillStyle = "#241018";
      ctx.shadowColor = "#ff6a2a";
      ctx.shadowBlur = 12;
      roundRect(ctx, x, y, item.w * 2, item.h * 2, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffb020";
      ctx.fillRect(x, y, item.w * 2, 4);
    } else if (item.kind === "cinder") {
      const orb = ctx.createRadialGradient(x + 10, y + 10, 1, x + 10, y + 10, 14);
      orb.addColorStop(0, "#fff6d8");
      orb.addColorStop(0.5, "#ffb020");
      orb.addColorStop(1, "rgba(255,77,28,0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(x + 10, y + 10, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === "finish") {
      ctx.strokeStyle = "#ffe7c2";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#ffb020";
      ctx.shadowBlur = 10;
      ctx.strokeRect(x, y, item.w * 2, item.h * 2);
      ctx.shadowBlur = 0;
    }
  }

  const shift = rival ? bodyShift(state, rival.state) : 0;
  if (rival) paintEmberRunner(ctx, rival.state, camera, true, shift);
  paintEmberRunner(ctx, state, camera, false, 0);
  if (rival) paintRivalTag(ctx, rival, camera, false, shift);
}

function bodyShift(player: SimState, rival: SimState): number {
  const sameX = Math.abs(player.x - rival.x) <= player.w + 2;
  const sameY = Math.abs(player.y - rival.y) <= player.h + 2;
  return sameX && sameY ? player.w + 6 : 0;
}

function paintVoltBike(
  ctx: CanvasRenderingContext2D,
  rider: SimState,
  camera: number,
  ghost: boolean,
  shift: number,
): void {
  const px = world(rider.x + shift, camera);
  const py = rider.y * 2;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.9 : 1;
  const trail = ghost ? "#ff5c8a" : "#3dfff2";
  for (let i = 5; i >= 1; i--) {
    ctx.globalAlpha = ghost ? 0.14 : 0.18;
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.ellipse(px - i * 16, py + 16, 18 - i, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = ghost ? 0.92 : 1;
  ctx.shadowColor = trail;
  ctx.shadowBlur = 16;
  ctx.fillStyle = ghost ? "#ffd0e4" : "#f4f7ff";
  roundRect(ctx, px, py, rider.w * 2, rider.h * 2, 8);
  ctx.fill();
  ctx.fillStyle = ghost ? "#ff4d8d" : "#ff2bd6";
  ctx.fillRect(px + 8, py + 8, 14, 6);
  ctx.fillStyle = ghost ? "#fff" : "#9af7ff";
  ctx.beginPath();
  ctx.arc(px + 38, py + 16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintNovaShip(ctx: CanvasRenderingContext2D, rider: SimState, ghost: boolean, shift: number): void {
  const px = (rider.x + shift) * 2;
  const py = rider.y * 2;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.9 : 1;
  ctx.translate(px + rider.w, py + rider.h);
  ctx.scale(rider.facing, 1);
  ctx.shadowColor = ghost ? "#ff5c8a" : "#8eb4ff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = ghost ? "#ffd0e4" : "#e8f6ff";
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-16, -12);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = ghost ? "#ff4d8d" : rider.tick % 4 < 2 ? "#ffb703" : "#ff7a3c";
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-22, 0);
  ctx.lineTo(-10, 4);
  ctx.fill();
  ctx.restore();
}

function paintEmberRunner(
  ctx: CanvasRenderingContext2D,
  rider: SimState,
  camera: number,
  ghost: boolean,
  shift: number,
): void {
  const px = world(rider.x + shift, camera);
  const py = rider.y * 2;
  ctx.save();
  for (let i = 4; i >= 1; i--) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = ghost ? "#ff5c8a" : i % 2 ? "#ff4d1c" : "#ffb020";
    ctx.beginPath();
    ctx.arc(px - i * 10, py + 18, 7 - i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = ghost ? 0.92 : 1;
  ctx.fillStyle = ghost ? "#ffd0e4" : "#ffe7c2";
  roundRect(ctx, px, py + 6, 16, 22, 5);
  ctx.fill();
  ctx.fillStyle = "#2a0d12";
  ctx.fillRect(px + (rider.facing > 0 ? 9 : 2), py + 12, 4, 4);
  ctx.fillStyle = ghost ? "#ff4d8d" : "#ffb020";
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 28);
  ctx.lineTo(px - 6, py + 36);
  ctx.lineTo(px + 12, py + 28);
  ctx.fill();
  ctx.restore();
}

function paintRivalTag(
  ctx: CanvasRenderingContext2D,
  rival: DrawnRival,
  camera: number,
  arena: boolean,
  shift: number,
): void {
  const px = arena ? (rival.state.x + shift) * 2 : world(rival.state.x + shift, camera);
  const py = rival.state.y * 2;
  const name = rival.name.slice(0, 14);
  ctx.save();
  ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
  ctx.shadowBlur = 0;
  if (px < 8 || px > VIEW_W - 8) {
    const left = px < 8;
    const edge = left ? 16 : VIEW_W - 16;
    const y = Math.max(64, Math.min(VIEW_H - 20, py));
    ctx.fillStyle = "#ff4d8d";
    ctx.beginPath();
    if (left) {
      ctx.moveTo(edge, y);
      ctx.lineTo(edge + 12, y - 8);
      ctx.lineTo(edge + 12, y + 8);
    } else {
      ctx.moveTo(edge, y);
      ctx.lineTo(edge - 12, y - 8);
      ctx.lineTo(edge - 12, y + 8);
    }
    ctx.fill();
    ctx.fillStyle = "#ffd0e4";
    ctx.fillText(name, left ? edge + 16 : Math.max(8, edge - 16 - name.length * 7), y + 4);
    ctx.restore();
    return;
  }
  ctx.fillStyle = "#ffd0e4";
  ctx.shadowColor = "#ff4d8d";
  ctx.shadowBlur = 8;
  ctx.fillText(name, px, Math.max(58, py - 8));
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
