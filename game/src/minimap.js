// minimap.js — the chart in the corner: the whole Reach shrunk to a
// glance, with the Wren, the visible sites and the survey state on it.
// It is the map that rewards going further: the far ring sits there,
// waiting, from the first minute.

import { WORLD_WIDTH, WORLD_HEIGHT } from "./config.js";

export function drawMinimap(ctx, world, ship, width, height) {
  const scaleX = width / WORLD_WIDTH;
  const scaleY = height / WORLD_HEIGHT;
  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  // Ring guides, so the three rings of the route read at a glance.
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  for (const r of [1500, 2800, 4200]) {
    ctx.beginPath();
    ctx.arc(420 * scaleX, 620 * scaleY, r * scaleX, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const s of world.sites) {
    if (s.hidden) continue;
    const x = s.x * scaleX;
    const y = s.y * scaleY;
    ctx.fillStyle = s.found ? "#6ee7b7" : s.color;
    ctx.beginPath();
    ctx.arc(x, y, s.id === "meridian-gate" ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (s.id === "meridian-gate") {
      ctx.strokeStyle = "#7dd3fc";
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // The Wren, with a white ring so she is never lost on the chart.
  const px = ship.x * scaleX;
  const py = ship.y * scaleY;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("CHART — THE VERIDIA REACH", 6, 12);
}
