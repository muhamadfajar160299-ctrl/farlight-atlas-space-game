// Farlight Atlas v2 — the interface: HUD numbers, the ship's log, the
// minimap chart, banners, and the title / end screens. The game canvas
// draws the world; this file draws everything around it.
import { CFG, DATA_TARGET } from './config.js';
import { surveyables, surveyPercent } from './world.js';
import { costFor } from './survey.js';
import { dist } from './world.js';

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `T-${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function bindHud() {
  const $ = (id) => document.getElementById(id);
  return {
    fuelBar: $('fuel-bar'),
    fuelNum: $('fuel-num'),
    timeNum: $('time-num'),
    salvageNum: $('salvage-num'),
    dataNum: $('data-num'),
    surveyNum: $('survey-num'),
    speedNum: $('speed-num'),
    rangeNum: $('range-num'),
    costLine: $('cost-line'),
    logList: $('log-list'),
    minimap: $('minimap'),
    banner: $('banner'),
    titleScreen: $('title-screen'),
    endScreen: $('end-screen'),
    startBtn: $('start-btn'),
    againBtn: $('again-btn'),
    endTitle: $('end-title'),
    endStats: $('end-stats'),
    endAtlas: $('end-atlas'),
  };
}

// One log line, stamped with the sol clock.
export function logAdd(state, text) {
  state.logLines.push({ t: fmtTime(state.timeLeft), text });
  if (state.logLines.length > 40) state.logLines.shift();
  state.logDirty = true;
}

export function showBanner(state, text, kind) {
  state.bannerShown = { text, kind: kind || 'info', until: state.elapsed + 4.5 };
}

// Refresh every HUD number. Called every frame; cheap DOM writes only
// when a value actually changed.
export function updateHud(ui, state, ship, hover) {
  const fuelPct = Math.round((ship.fuel / CFG.fuelMax) * 100);
  ui.fuelBar.style.width = `${fuelPct}%`;
  ui.fuelBar.className = ship.fuel < 25 ? 'low' : '';
  setText(ui.fuelNum, `${Math.floor(ship.fuel)} / ${CFG.fuelMax}`);
  setText(ui.timeNum, fmtTime(state.timeLeft));
  setText(ui.salvageNum, String(state.salvage));
  setText(ui.dataNum, `${state.data} / ${DATA_TARGET}`);
  setText(ui.surveyNum, `${surveyPercent(state)}%`);
  setText(ui.speedNum, `${Math.round(Math.hypot(ship.vx, ship.vz))} u/s`);
  setText(ui.rangeNum, `${Math.round(ship.fuel * CFG.rangePerFuel)} u`);

  // The cost readout: the hovered world, else the course target, else a
  // hint that fuel is the route budget.
  let cost = null;
  if (hover && hover.revealed) cost = { place: hover, ...costFor(ship, hover) };
  else if (ship.course && ship.course.place) {
    cost = { place: ship.course.place, ...costFor(ship, ship.course.place) };
  }
  if (cost) {
    const ok = cost.within;
    ui.costLine.innerHTML =
      `<b>${escapeHtml(cost.place.name)}</b> — ${cost.distance} u · ~${cost.fuel} fuel` +
      (ok ? ' · <span class="ok">in range</span>' : ' · <span class="bad">out of range</span>');
  } else {
    ui.costLine.textContent = 'Fuel is your route budget — the gold ring shows how far it reaches.';
  }

  // Banner: visible while its timer runs, or while the Maw drinks fuel.
  const showMaw = state.mawActive;
  if (showMaw) {
    ui.banner.textContent = 'WARNING — The Maw is drinking your fuel';
    ui.banner.className = 'show warn';
  } else if (state.bannerShown && state.elapsed < state.bannerShown.until) {
    ui.banner.textContent = state.bannerShown.text;
    ui.banner.className = `show ${state.bannerShown.kind}`;
  } else {
    ui.banner.className = '';
  }

  // Log: re-render only when it grew.
  if (state.logDirty) {
    state.logDirty = false;
    ui.logList.innerHTML = state.logLines.slice(-8).map(
      (e) => `<div><span>${e.t}</span> ${escapeHtml(e.text)}</div>`,
    ).join('');
  }

  drawMinimap(ui.minimap, state, ship);
}

function setText(el, text) {
  if (el._v !== text) { el._v = text; el.textContent = text; }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// The CHART minimap: top-down, north up. Worlds as dots, the ship as a
// triangle, the gold range circle, the course line, the Maw in violet.
function drawMinimap(canvas, state, ship) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2;
  const scale = (W / 2 - 8) / 1500;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(6,10,22,0.85)';
  ctx.fillRect(0, 0, W, H);
  const px = (x) => cx + x * scale;
  const py = (z) => cy + z * scale;
  // Range circle.
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.z), ship.fuel * CFG.rangePerFuel * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Course line.
  if (ship.course) {
    ctx.strokeStyle = 'rgba(255,217,77,0.8)';
    ctx.beginPath();
    ctx.moveTo(px(ship.x), py(ship.z));
    ctx.lineTo(px(ship.course.x), py(ship.course.z));
    ctx.stroke();
  }
  // The Maw.
  ctx.fillStyle = '#b45aff';
  ctx.beginPath();
  ctx.arc(px(state.maw.x), py(state.maw.z), 5, 0, Math.PI * 2);
  ctx.fill();
  // Meridian Gate.
  ctx.strokeStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(px(state.gate.x), py(state.gate.z), 5, 0, Math.PI * 2);
  ctx.stroke();
  // Worlds.
  for (const w of state.worlds) {
    if (!w.revealed) continue;
    ctx.fillStyle = w.charted ? '#8fe6b0' : w.color;
    ctx.beginPath();
    ctx.arc(px(w.x), py(w.z), w.charted ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.cache.revealed) {
    ctx.fillStyle = state.cache.charted ? '#8fe6b0' : '#ffd94d';
    ctx.fillRect(px(state.cache.x) - 3, py(state.cache.z) - 3, 6, 6);
  }
  // The ship.
  ctx.save();
  ctx.translate(px(ship.x), py(ship.z));
  ctx.rotate(ship.heading);
  ctx.fillStyle = '#e8eef8';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The end screen: the completed atlas as a visual list — every world and
// the cache with its name, its CHARTED mark and what it paid — beside the
// final numbers. No text piled over planet art.
export function showEnd(ui, state, outcome) {
  const done = outcome === 'complete';
  ui.endTitle.textContent = done ? 'ATLAS COMPLETE' : 'SOL COMPLETE';
  ui.endTitle.className = done ? 'done' : 'partial';
  ui.endStats.innerHTML =
    `<div><b>${surveyPercent(state)}%</b><span>SURVEY</span></div>` +
    `<div><b>${state.data} / ${DATA_TARGET}</b><span>DATA</span></div>` +
    `<div><b>${state.salvage}</b><span>SALVAGE</span></div>` +
    `<div><b>${fmtTime(state.timeLeft)}</b><span>TIME LEFT</span></div>`;
  ui.endAtlas.innerHTML = surveyables(state).map((p) => {
    const mark = p.charted ? 'CHARTED' : (p.revealed ? 'UNCHARTED' : 'UNDISCOVERED');
    const cls = p.charted ? 'done' : (p.revealed ? 'open' : 'hidden');
    return `<div class="atlas-row ${cls}">
      <span class="dot" style="background:${p.color}"></span>
      <span class="name">${escapeHtml(p.name)}</span>
      <span class="mark">${mark}</span>
      <span class="pay">${p.charted ? `+${p.data} data · +${p.salvage} salvage` : ''}</span>
    </div>`;
  }).join('');
  ui.endScreen.classList.add('show');
  ui.titleScreen.classList.remove('show');
}

export function showTitle(ui) {
  ui.titleScreen.classList.add('show');
  ui.endScreen.classList.remove('show');
}
