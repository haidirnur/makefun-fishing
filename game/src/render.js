// render.js — painting Ember Tide: sky, water, pier, angler, fish and UI.
// Everything is drawn with canvas paths; there are no image assets at all.

import { WORLD, phaseOf, clockLabel, spotOf, snapLimit } from './engine.js';
import { SPOTS, speciesById, rarityStars } from './species.js';
import { UPGRADES, creelCapacity, creelValue, dayWorth, scoreOf, upgradePrice } from './economy.js';

const W = WORLD.w;
const H = WORLD.h;
const WATER_Y = WORLD.waterY;

// --- small helpers ---------------------------------------------------------

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const SKY_KEYS = [
  { at: 1020, top: '#3a6ea8', mid: '#e8906a', bot: '#ffd9a0', waterTop: '#2e7d8c', waterBot: '#123c4a', hill: '#2c4a5e', sil: '#1d3242' },
  { at: 1100, top: '#2c3e70', mid: '#c65d63', bot: '#f7a56b', waterTop: '#256b7d', waterBot: '#0e2f42', hill: '#22344e', sil: '#16263a' },
  { at: 1180, top: '#131c3f', mid: '#4a3a6b', bot: '#b65c5e', waterTop: '#17465c', waterBot: '#081f30', hill: '#182238', sil: '#0e1728' },
  { at: 1260, top: '#070d24', mid: '#1b2450', bot: '#3d3468', waterTop: '#0f3449', waterBot: '#04141f', hill: '#101830', sil: '#080f1e' },
];

function paletteAt(clockMin) {
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (clockMin >= SKY_KEYS[i].at && clockMin <= SKY_KEYS[i + 1].at) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  }
  const t = Math.max(0, Math.min(1, (clockMin - a.at) / Math.max(1, b.at - a.at)));
  const out = {};
  for (const key of Object.keys(a)) if (key !== 'at') out[key] = mix(a[key], b[key], t);
  out.night = Math.max(0, Math.min(1, (clockMin - 1120) / 140));
  return out;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(10,22,34,0.88)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 18, color = '#f5ead6', align = 'left', weight = 600, font = 'system-ui, sans-serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// --- particles & ripples (view-only state) ---------------------------------

export function createView() {
  return { particles: [], ripples: [] };
}

export function spawnSplash(view, x, y, size = 1) {
  for (let i = 0; i < 26 * size; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
    const sp = (60 + Math.random() * 190) * size;
    view.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0, ttl: 0.45 + Math.random() * 0.5, r: 1.4 + Math.random() * 2.6,
    });
  }
  view.ripples.push({ x, y: y + 4, r: 6, ttl: 1.4, life: 0 });
}

export function updateView(view, dt) {
  for (const p of view.particles) {
    p.life += dt;
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  view.particles = view.particles.filter((p) => p.life < p.ttl);
  for (const r of view.ripples) {
    r.life += dt;
    r.r += 46 * dt;
  }
  view.ripples = view.ripples.filter((r) => r.life < r.ttl);
}

// --- the fish themselves ----------------------------------------------------

export function drawFish(ctx, speciesId, golden, x, y, len, angle, wag, alpha = 1) {
  const sp = speciesById(speciesId);
  const body = golden ? '#f2c14e' : sp.body;
  const belly = golden ? '#ffe9a8' : sp.belly;
  const fin = golden ? '#c98a1e' : sp.fin;
  const h = len * (sp.slim || 0.34);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  // tail, wagging
  const wagY = Math.sin(wag) * h * 0.34;
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.62, -h * 0.62 + wagY, -len * 0.58, wagY * 0.4);
  ctx.quadraticCurveTo(-len * 0.62, h * 0.62 + wagY, -len * 0.36, 0);
  ctx.fill();

  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.95, len * 0.22, -h * 0.40);
  ctx.quadraticCurveTo(0, -h * 0.30, -len * 0.18, -h * 0.42);
  ctx.fill();

  // body
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h * 0.58, -len * 0.08, -h * 0.5);
  ctx.quadraticCurveTo(-len * 0.42, -h * 0.34, -len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.42, h * 0.34, -len * 0.08, h * 0.5);
  ctx.quadraticCurveTo(len * 0.28, h * 0.58, len * 0.5, 0);
  ctx.fill();

  // pattern, clipped to the body
  ctx.save();
  ctx.clip();
  if (sp.pattern === 'stripes' || sp.pattern === 'bands') {
    ctx.fillStyle = 'rgba(30,20,16,0.35)';
    const n = sp.pattern === 'bands' ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const bx = len * (0.28 - i * 0.16);
      ctx.fillRect(bx, -h * 0.6, len * 0.055, h * 1.2);
    }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = golden ? 'rgba(160,90,10,0.5)' : 'rgba(24,32,28,0.38)';
    const spots = [[0.26, -0.14], [0.08, 0.1], [-0.08, -0.18], [-0.22, 0.08], [0.16, 0.22], [-0.3, -0.1]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * len, sy * h * 1.6, len * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    if (speciesId === 'lantern-koi' && !golden) {
      ctx.fillStyle = 'rgba(226,84,62,0.85)';
      ctx.beginPath();
      ctx.ellipse(len * 0.18, -h * 0.1, len * 0.13, h * 0.3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-len * 0.16, h * 0.08, len * 0.1, h * 0.26, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'glow') {
    ctx.fillStyle = 'rgba(160,255,230,0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.34 - i * 0.13), Math.sin(i * 1.7) * h * 0.18, len * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // sheen
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(len * 0.08, -h * 0.26, len * 0.3, h * 0.16, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // pectoral fin, gill, eye, mouth
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, h * 0.12);
  ctx.quadraticCurveTo(len * 0.02, h * 0.52, -len * 0.08, h * 0.34);
  ctx.quadraticCurveTo(len * 0.04, h * 0.16, len * 0.16, h * 0.12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,24,0.45)';
  ctx.lineWidth = Math.max(1.4, len * 0.012);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#14202a';
  ctx.beginPath();
  ctx.arc(len * 0.38, -h * 0.14, Math.max(2, len * 0.032), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(len * 0.39, -h * 0.17, Math.max(0.8, len * 0.012), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,24,0.6)';
  ctx.beginPath();
  ctx.arc(len * 0.5, h * 0.06, len * 0.045, 2.6, 4.2);
  ctx.stroke();
  ctx.restore();
}

// --- scene pieces ------------------------------------------------------------

function drawSky(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // stars fade in with the night
  if (pal.night > 0.03) {
    ctx.fillStyle = `rgba(255,250,230,${0.85 * pal.night})`;
    for (let i = 0; i < 110; i++) {
      const sx = (i * 173) % W;
      const sy = (i * 97) % 300;
      const r = (i % 3) * 0.55 + 0.7;
      ctx.globalAlpha = pal.night * (0.4 + ((i * 37) % 60) / 100);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // sun sinking, then the moon taking over
  const dayT = (state.clockMin - 1020) / 240;
  if (dayT < 0.78) {
    const sx = 880 + dayT * 130;
    const sy = 150 + dayT * 330;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
    glow.addColorStop(0, 'rgba(255,214,140,0.85)');
    glow.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = '#ffe3ae';
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pal.night > 0.05) {
    const mx = 1090;
    const my = 96;
    ctx.globalAlpha = pal.night;
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(mx, my, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.arc(mx + 11, my - 6, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // slow clouds, lit from underneath
  ctx.fillStyle = 'rgba(255,220,190,0.20)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + state.time * (3 + i)) % (W + 320)) - 160;
    const cy = 66 + (i % 3) * 52;
    for (const [ox, oy, r] of [[0, 0, 46], [42, 8, 34], [-44, 10, 30], [8, -14, 30]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // birds heading home
  ctx.strokeStyle = 'rgba(24,32,48,0.75)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 211 + state.time * 17) % (W + 120)) - 60;
    const by = 92 + (i % 3) * 30 + Math.sin(state.time * 2 + i) * 5;
    const flap = Math.sin(state.time * 7 + i * 1.6) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }

  // far hills and a mangrove skyline
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.quadraticCurveTo(240, 300, 520, 386);
  ctx.quadraticCurveTo(760, 318, 1010, 392);
  ctx.quadraticCurveTo(1160, 352, W, 398);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.sil;
  for (let i = 0; i < 26; i++) {
    const tx = 330 + i * 38 + ((i * 53) % 17);
    const th = 34 + ((i * 71) % 40);
    ctx.beginPath();
    ctx.ellipse(tx, WATER_Y - th * 0.55, 30, th * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(tx - 2.5, WATER_Y - th * 0.5, 5, th * 0.5);
  }
}

function drawWater(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(1, pal.waterBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // sun / moon glitter path
  const dayT = (state.clockMin - 1020) / 240;
  const gx = dayT < 0.78 ? 880 + dayT * 130 : 1090;
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + i * 6.1;
    const spread = 26 + i * 3.4;
    const wob = Math.sin(state.time * 1.8 + i * 1.37) * spread * 0.55;
    const len = 14 + ((i * 41) % 46);
    ctx.fillStyle = dayT < 0.78
      ? `rgba(255,196,120,${0.34 - i * 0.005})`
      : `rgba(220,232,255,${0.26 - i * 0.004})`;
    ctx.fillRect(gx + wob - len / 2, y, len, 2.4);
  }

  // drifting wave strokes
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    const y = WATER_Y + 18 + ((i * 67) % 240);
    const x = ((i * 197 + state.time * (9 + (i % 5) * 3)) % (W + 140)) - 70;
    const len = 34 + (i % 4) * 22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 3.5, x + len, y);
    ctx.stroke();
  }

  // ambient fish shadows cruising under the surface
  for (let i = 0; i < 7; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const speed = 14 + (i % 3) * 7;
    let x = (i * 229 + state.time * speed * dir) % (W + 240);
    if (x < 0) x += W + 240;
    x -= 120;
    const y = WATER_Y + 66 + ((i * 83) % 168) + Math.sin(state.time * 0.9 + i * 2) * 7;
    const len = 52 + (i % 4) * 17;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(6,26,36,0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 0, len / 2, len * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, 0);
    ctx.lineTo(-len * 0.66, -len * 0.2 + Math.sin(state.time * 5 + i) * 4);
    ctx.lineTo(-len * 0.66, len * 0.2 + Math.sin(state.time * 5 + i) * 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // fireflies once the lanterns come on
  if (pal.night > 0.25) {
    for (let i = 0; i < 22; i++) {
      const fx = 320 + ((i * 149 + Math.sin(state.time * 0.4 + i * 2.4) * 60) % 900);
      const fy = WATER_Y - 16 - ((i * 61) % 90) + Math.cos(state.time * 0.7 + i) * 12;
      const a = pal.night * (0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.6 + i * 1.9)));
      ctx.fillStyle = `rgba(255,226,140,${a})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSpotProps(ctx, state, pal) {
  const spot = spotOf(state);
  // reeds in the shallows (always there, lit when chosen)
  ctx.strokeStyle = spot.id === 'reeds' ? 'rgba(140,220,150,0.95)' : 'rgba(70,130,96,0.8)';
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 16; i++) {
    const x = 356 + i * 13 + ((i * 37) % 8);
    const hgt = 66 + ((i * 53) % 58);
    const sway = Math.sin(state.time * 1.3 + i * 0.8) * 6;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 44);
    ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y + 44 - hgt * 0.6, x + sway, WATER_Y + 44 - hgt);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#6d4c2f';
      ctx.fillRect(x + sway - 3, WATER_Y + 34 - hgt, 6, 17);
    }
  }
  // drowned pilings mid-water
  for (const [px, ph] of [[612, 96], [664, 74], [716, 108]]) {
    ctx.fillStyle = spot.id === 'pilings' ? '#4a3626' : '#33404c';
    ctx.fillRect(px, WATER_Y + 52 - ph, 17, ph + 60);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(px, WATER_Y + 52 - ph, 5, ph + 60);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px + 8, WATER_Y + 54, 30 + Math.sin(state.time * 2 + px) * 4, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // channel buoy, blinking
  const bx = 1046;
  const by = WATER_Y + 118 + Math.sin(state.time * 1.6) * 5;
  ctx.fillStyle = spot.id === 'channel' ? '#d8543e' : '#7a4a42';
  ctx.beginPath();
  ctx.moveTo(bx - 17, by);
  ctx.lineTo(bx + 17, by);
  ctx.lineTo(bx + 8, by - 30);
  ctx.lineTo(bx - 8, by - 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.fillRect(bx - 13, by - 13, 26, 6);
  if (Math.sin(state.time * 2.6) > 0.55) {
    const glow = ctx.createRadialGradient(bx, by - 38, 2, bx, by - 38, 30);
    glow.addColorStop(0, 'rgba(255,120,90,0.9)');
    glow.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bx - 32, by - 70, 64, 64);
  }
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(bx, by - 38, 4.5, 0, Math.PI * 2);
  ctx.fill();
  void pal;
}

function drawPierAndAngler(ctx, state, pal) {
  const deckY = 402;
  // posts into the water
  ctx.fillStyle = '#2c2119';
  for (const px of [26, 118, 208, 286]) ctx.fillRect(px, deckY, 15, 150);
  // deck planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#5a4030' : '#66482f';
    ctx.fillRect(i * 37, deckY - 12, 35, 13);
  }
  ctx.fillStyle = '#3d2b1f';
  ctx.fillRect(0, deckY + 1, 332, 7);

  // creel basket and tackle box on the deck
  ctx.fillStyle = '#8a6a42';
  roundRect(ctx, 56, deckY - 44, 52, 33, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.7)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(56, deckY - 44 + i * 8);
    ctx.lineTo(108, deckY - 44 + i * 8);
    ctx.stroke();
  }
  if (state.creel.length) {
    drawFish(ctx, state.creel[state.creel.length - 1].speciesId, false, 82, deckY - 50, 44, -0.5, state.time * 9);
  }
  ctx.fillStyle = '#37586b';
  roundRect(ctx, 122, deckY - 34, 44, 23, 4);
  ctx.fill();
  ctx.fillStyle = '#f2b25c';
  ctx.fillRect(138, deckY - 40, 12, 7);

  // lantern post — brighter with the lantern upgrade and after dark
  const lx = 292;
  ctx.fillStyle = '#241a12';
  ctx.fillRect(lx, deckY - 118, 7, 118);
  ctx.fillRect(lx - 4, deckY - 124, 34, 6);
  const lampGlow = 0.25 + pal.night * 0.75 + state.gear.lantern * 0.22;
  const glow = ctx.createRadialGradient(lx + 22, deckY - 102, 3, lx + 22, deckY - 102, 96 * lampGlow);
  glow.addColorStop(0, `rgba(255,196,110,${0.55 * lampGlow})`);
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 90, deckY - 210, 220, 220);
  ctx.fillStyle = '#2c2119';
  roundRect(ctx, lx + 12, deckY - 118, 20, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd98c';
  roundRect(ctx, lx + 15, deckY - 114, 14, 22, 3);
  ctx.fill();

  // the angler: straw hat, teal jacket, leaning into the fight
  const lean = state.mode === 'fight' && state.fish
    ? Math.min(1, state.fish.tension / snapLimit(state)) * 0.16
    : state.mode === 'charging' ? -state.power * 0.1 : 0;
  const ax = 196;
  const ay = deckY - 12;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(lean);
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-13, 0); ctx.stroke();   // legs
  ctx.beginPath(); ctx.moveTo(2, -52); ctx.lineTo(17, 0); ctx.stroke();
  ctx.fillStyle = '#2e6f73';                                                // jacket
  roundRect(ctx, -17, -108, 36, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#f2b25c';
  ctx.fillRect(-17, -62, 36, 7);                                            // sash
  ctx.fillStyle = '#e8b08a';                                                // head
  ctx.beginPath();
  ctx.arc(4, -122, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a94f';                                                // straw hat
  ctx.beginPath();
  ctx.ellipse(4, -132, 27, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(4, -138, 15, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e6f73';                                              // arms to the rod
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(8, -96); ctx.lineTo(44, -82); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -84); ctx.lineTo(58, -96); ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(46, -82, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(60, -96, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // rod, bending under tension
  const bend = state.mode === 'fight' && state.fish
    ? Math.min(1, state.fish.tension / snapLimit(state))
    : state.mode === 'charging' ? state.power * 0.55 : 0.06;
  const butt = { x: ax + 42, y: ay - 78 };
  const tip = {
    x: WORLD.rodTip.x + bend * 26,
    y: WORLD.rodTip.y + bend * 52,
  };
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(butt.x, butt.y);
  ctx.quadraticCurveTo(
    butt.x + (tip.x - butt.x) * 0.55,
    butt.y + (tip.y - butt.y) * 0.55 - bend * 22,
    tip.x, tip.y,
  );
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';                                                // reel
  ctx.beginPath();
  ctx.arc(butt.x + 14, butt.y + 9, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a6470';
  ctx.beginPath();
  ctx.arc(butt.x + 14, butt.y + 9, 3.4, 0, Math.PI * 2);
  ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, state, tip) {
  const fighting = state.mode === 'fight' && state.fish;
  if (!state.bobber.visible && !fighting) return;
  const target = fighting
    ? { x: state.fish.x + 30, y: state.fish.y - 4 }
    : { x: state.bobber.x, y: state.bobber.y };
  const tensionFrac = fighting
    ? Math.min(1, state.fish.tension / snapLimit(state))
    : state.mode === 'bite' ? 0.5 : 0.08;
  const sag = (1 - tensionFrac) * 64;
  ctx.strokeStyle = tensionFrac > 0.78
    ? 'rgba(255,96,80,0.95)'
    : `rgba(245,240,225,${0.55 + tensionFrac * 0.45})`;
  ctx.lineWidth = 1.8 + tensionFrac * 1.1;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(
    (tip.x + target.x) / 2,
    (tip.y + target.y) / 2 + sag,
    target.x, target.y,
  );
  ctx.stroke();

  if (fighting) return;
  // bobber: red top, white belly, dips on nibbles, plunges on the bite
  let dip = Math.sin(state.time * 2.4) * 2.4;
  if (state.nibbleFlash > 0) dip += state.nibbleFlash * 7;
  if (state.mode === 'bite') dip += 15;
  const bx = state.bobber.x;
  const by = state.bobber.y + dip;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(bx, state.bobber.y + 5, 17 + Math.sin(state.time * 2.4) * 3, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5f0e0';
  ctx.beginPath();
  ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2543e';
  ctx.beginPath();
  ctx.arc(bx, by, 8.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(bx - 1.6, by - 19, 3.2, 12);
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath();
  ctx.arc(bx, by - 20, 3.4, 0, Math.PI * 2);
  ctx.fill();

  if (state.mode === 'bite') {
    const pulse = 1 + Math.sin(state.time * 16) * 0.12;
    ctx.save();
    ctx.translate(bx, by - 62);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e2543e';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '!', 0, 2, { size: 36, color: '#fff3d6', align: 'center', weight: 900 });
    ctx.restore();
    text(ctx, 'STRIKE!', bx, by - 104, { size: 27, color: '#ffd98c', align: 'center', weight: 900 });
  } else if (state.nibbleFlash > 0.25 && state.mode === 'waiting') {
    text(ctx, '· · ·', bx, by - 38, { size: 24, color: 'rgba(245,234,214,0.9)', align: 'center', weight: 800 });
  }
}

function drawHookedFish(ctx, state) {
  if (state.mode !== 'fight' || !state.fish) return;
  const fish = state.fish;
  const len = 92 + Math.min(120, fish.kg * 26);
  if (!fish.leaping) {
    // a pale ring betrays it under the surface
    ctx.strokeStyle = 'rgba(255,235,190,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(fish.x, Math.max(WATER_Y + 16, fish.y - 34), len * 0.42, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFish(
    ctx, fish.speciesId, fish.golden, fish.x, fish.y, len,
    fish.angle + (fish.runDir < 0 && !fish.leaping ? Math.PI : 0),
    state.time * (fish.mood === 'thrash' ? 22 : 11),
    fish.leaping ? 1 : 0.92,
  );
}

// --- HUD and panels -----------------------------------------------------------

function drawHud(ctx, state, ui) {
  panel(ctx, 12, 10, W - 24, 50, 'rgba(8,18,30,0.78)');
  text(ctx, 'EMBER TIDE', 30, 36, { size: 23, weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  const phase = phaseOf(state);
  text(ctx, `Day ${state.day} · ${clockLabel(state)} ${phase.name}`, 238, 36, { size: 19, color: '#f5ead6' });
  text(ctx, `Coins ${state.coins}`, 560, 36, { size: 19, color: '#ffe9a8', weight: 800 });
  text(ctx, `Creel ${state.creel.length}/${creelCapacity(state.gear)} · ${creelValue(state)}c`,
    716, 36, { size: 19, color: '#bfe6c8', weight: 800 });
  text(ctx, `Score ${scoreOf(state)}`, 962, 36, { size: 19, color: '#f5ead6', weight: 800 });
  text(ctx, ui.muted ? 'M sound off' : 'M sound on', 1246, 36, { size: 15, color: '#9fb4c4', align: 'right' });

  if (state.messageT > 0 && state.message) {
    ctx.font = '600 19px system-ui, sans-serif';
    const areaW = ui.panel ? 860 : W;
    const w = Math.min(areaW - 40, ctx.measureText(state.message).width + 44);
    panel(ctx, (areaW - w) / 2, 70, w, 40, 'rgba(8,18,30,0.72)');
    text(ctx, state.message, areaW / 2, 91, { size: 19, align: 'center' });
  }
}

function drawBottomBar(ctx, state, ui, rects) {
  // spot cards
  SPOTS.forEach((spot, i) => {
    const x = 14 + i * 158;
    const y = 640;
    const active = i === state.spotIndex;
    panel(ctx, x, y, 148, 66, active ? 'rgba(24,44,52,0.94)' : 'rgba(8,18,30,0.78)');
    if (active) {
      ctx.strokeStyle = spot.accent;
      ctx.lineWidth = 2.4;
      roundRect(ctx, x, y, 148, 66, 14);
      ctx.stroke();
    }
    const shortName = ['Reed Shallows', 'Pier Pilings', 'Deep Channel'][i];
    text(ctx, `${i + 1} ${shortName}`, x + 12, y + 20, { size: 16, weight: 800, color: active ? '#ffd98c' : '#d8e2ea' });
    text(ctx, spot.id === 'reeds' ? 'fast · small' : spot.id === 'pilings' ? 'steady · snags' : 'slow · heavy',
      x + 12, y + 44, { size: 14.5, color: '#9fb4c4', weight: 500 });
    rects.push({ id: 'spot', index: i, x, y, w: 148, h: 66 });
  });

  // contextual meter in the middle
  if (state.mode === 'charging') {
    const x = 520;
    const y = 648;
    const w = 380;
    panel(ctx, x - 14, y - 26, w + 28, 78, 'rgba(8,18,30,0.85)');
    text(ctx, `CAST POWER — wind ${state.wind < -0.15 ? '← pushing in' : state.wind > 0.15 ? '→ pushing out' : 'calm'}`,
      x + w / 2, y - 8, { size: 16, align: 'center', weight: 800, color: '#ffd98c' });
    // depth bands behind the bar
    const bands = [[0, 0.38, '#3d7a52', 'NEAR'], [0.38, 0.72, '#2e6f8e', 'MID'], [0.72, 1, '#274b73', 'FAR · DEEP']];
    for (const [a, b, color, label] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(x + a * w, y + 8, (b - a) * w, 20);
      text(ctx, label, x + (a + b) / 2 * w, y + 18, { size: 12.5, align: 'center', weight: 800, color: 'rgba(255,255,255,0.85)' });
    }
    ctx.fillStyle = '#ffd98c';
    ctx.fillRect(x + state.power * w - 3, y + 3, 6, 30);
    text(ctx, 'release to throw', x + w / 2, y + 44, { size: 14.5, align: 'center', color: '#cfe0ea', weight: 500 });
  } else if (state.mode === 'fight' && state.fish) {
    const fish = state.fish;
    const x = 520;
    const y = 640;
    const w = 380;
    panel(ctx, x - 14, y - 8, w + 28, 76, 'rgba(8,18,30,0.88)');
    const moodLabel = fish.mood === 'run'
      ? `IT RUNS ${fish.runDir < 0 ? '◀ LEFT — lean D' : 'RIGHT ▶ — lean A'}`
      : fish.mood === 'thrash' ? 'IT THRASHES — hold steady' : 'IT RESTS — reel now!';
    text(ctx, moodLabel, x + w / 2, y + 8, {
      size: 17, align: 'center', weight: 900,
      color: fish.mood === 'rest' ? '#9fe6a8' : '#ffb59a',
    });
    // tension bar with zones
    const limit = snapLimit(state);
    const frac = Math.min(1, fish.tension / limit);
    ctx.fillStyle = '#2c7a4a'; ctx.fillRect(x, y + 24, w * 0.55, 15);
    ctx.fillStyle = '#c98a1e'; ctx.fillRect(x + w * 0.55, y + 24, w * 0.27, 15);
    ctx.fillStyle = '#c23b2a'; ctx.fillRect(x + w * 0.82, y + 24, w * 0.18, 15);
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(x + frac * w - 3, y + 20, 6, 23);
    text(ctx, 'TENSION', x, y + 52, { size: 13, weight: 800, color: '#9fb4c4' });
    // progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 92, y + 45, w - 92, 13);
    ctx.fillStyle = '#6fc3df';
    ctx.fillRect(x + 92, y + 45, (w - 92) * fish.progress / 100, 13);
    text(ctx, `REEL ${Math.floor(fish.progress)}%`, x + w, y + 52, { size: 13.5, weight: 800, color: '#bfe3f2', align: 'right' });
  } else {
    const hints = {
      aim: 'Hold SPACE / mouse — charge · 1/2/3 spot · B shop · L log',
      flight: '…',
      waiting: 'Nibbles lie. Strike only on the plunge!',
      bite: 'NOW!',
      caught: 'SPACE / click — keep fishing',
      escaped: 'SPACE / click — cast again',
      dayend: 'The lanterns are out.',
    };
    text(ctx, hints[state.mode] || '', 710, 676, { size: 17.5, align: 'center', color: 'rgba(245,234,214,0.92)', weight: 700 });
  }

  text(ctx, 'P pause · H help', 1262, 676, { size: 14.5, color: '#9fb4c4', align: 'right', weight: 500 });
  void ui;
}

function drawLogPanel(ctx, state) {
  const x = 884;
  const y = 64;
  const w = 382;
  const h = 560;
  panel(ctx, x, y, w, h, 'rgba(8,18,30,0.93)');
  text(ctx, `Catch Log — Day ${state.day}`, x + 22, y + 32, { size: 23, weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  text(ctx, `${state.catches} caught · ${state.misses} missed · ${state.escapes} escaped`,
    x + 22, y + 60, { size: 15.5, color: '#9fb4c4', weight: 500 });
  const rows = state.log.slice(-8).reverse();
  if (!rows.length) {
    text(ctx, 'Nothing yet. The first cast is free.', x + 22, y + 110, { size: 17, color: '#cfe0ea' });
  }
  rows.forEach((entry, i) => {
    const ry = y + 96 + i * 44;
    drawFish(ctx, entry.speciesId, entry.golden, x + 44, ry + 4, 58, 0, state.time * 6 + i);
    text(ctx, entry.name, x + 86, ry - 4, { size: 17, weight: 800, color: entry.kept ? '#f5ead6' : '#8a9aa8' });
    text(ctx, `${entry.kg.toFixed(2)} kg · ${entry.cm} cm · ${entry.spot}`,
      x + 86, ry + 16, { size: 13.5, color: '#9fb4c4', weight: 500 });
    text(ctx, entry.kept ? `${entry.value}c` : 'released', x + w - 20, ry + 4,
      { size: 17, weight: 800, align: 'right', color: entry.kept ? '#ffe9a8' : '#8a9aa8' });
  });
  const ty = y + h - 104;
  ctx.strokeStyle = 'rgba(255,205,140,0.35)';
  ctx.beginPath(); ctx.moveTo(x + 20, ty - 16); ctx.lineTo(x + w - 20, ty - 16); ctx.stroke();
  text(ctx, 'Today was worth', x + 22, ty + 6, { size: 18, weight: 700 });
  text(ctx, `${dayWorth(state)} coins`, x + w - 20, ty + 6, { size: 21, weight: 900, align: 'right', color: '#ffe9a8' });
  text(ctx, `In creel ${creelValue(state)}c · earned ${state.totalEarned}c`, x + 22, ty + 34, { size: 15, color: '#9fb4c4', weight: 500 });
  text(ctx, state.bestName ? `Best: ${state.bestName} ${state.bestKg.toFixed(2)} kg` : 'Best: —',
    x + 22, ty + 58, { size: 15, color: '#9fb4c4', weight: 500 });
  text(ctx, 'L close', x + w - 20, ty + 58, { size: 14, align: 'right', color: '#9fb4c4', weight: 500 });
}

function drawShopPanel(ctx, state, rects) {
  const x = 884;
  const y = 64;
  const w = 382;
  const h = 560;
  panel(ctx, x, y, w, h, 'rgba(10,20,32,0.94)');
  text(ctx, 'Night-Market Tackle', x + 22, y + 32, { size: 23, weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  text(ctx, `Coins ${state.coins} · creel worth ${creelValue(state)}c`,
    x + 22, y + 60, { size: 16, color: '#ffe9a8', weight: 700 });

  // sell button
  const sellY = y + 80;
  const canSell = state.creel.length > 0;
  roundRect(ctx, x + 20, sellY, w - 40, 46, 10);
  ctx.fillStyle = canSell ? '#2c7a4a' : 'rgba(90,110,125,0.5)';
  ctx.fill();
  text(ctx, canSell
    ? `Sell creel — ${state.creel.length} fish for ${creelValue(state)} coins`
    : 'Creel empty — go catch something',
  x + w / 2, sellY + 24, { size: 17.5, align: 'center', weight: 900, color: '#fff6e0' });
  rects.push({ id: 'sell', x: x + 20, y: sellY, w: w - 40, h: 46 });

  UPGRADES.forEach((item, i) => {
    const ry = y + 146 + i * 74;
    const lvl = state.gear[item.id];
    const price = upgradePrice(state, item.id);
    const afford = price !== null && state.coins >= price;
    roundRect(ctx, x + 20, ry, w - 40, 64, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fill();
    ctx.strokeStyle = afford ? 'rgba(159,230,168,0.55)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, item.name, x + 34, ry + 19, { size: 17.5, weight: 800 });
    // level pips
    for (let p = 0; p < item.max; p++) {
      ctx.fillStyle = p < lvl ? '#ffd98c' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(x + 38 + p * 17, ry + 44, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, item.blurb, x + 34 + item.max * 17 + 12, ry + 44, { size: 13, color: '#9fb4c4', weight: 500 });
    text(ctx, price === null ? 'MAX' : `${price}c`, x + w - 36, ry + 24,
      { size: 18, weight: 900, align: 'right', color: price === null ? '#9fe6a8' : afford ? '#ffe9a8' : '#7d8f9e' });
    text(ctx, item.effect(lvl), x + w - 36, ry + 46, { size: 12.5, align: 'right', color: '#9fb4c4', weight: 500 });
    rects.push({ id: 'buy', upgrade: item.id, x: x + 20, y: ry, w: w - 40, h: 64 });
  });

  text(ctx, `Today was worth ${dayWorth(state)} coins · B close`,
    x + w / 2, y + h - 24, { size: 15.5, align: 'center', color: '#cfe0ea', weight: 600 });
}

function drawCatchCard(ctx, state, rects) {
  const fish = state.fish;
  if (!fish) return;
  const x = 330;
  const y = 128;
  const w = 620;
  const h = 400;
  panel(ctx, x, y, w, h, 'rgba(8,18,30,0.94)');
  text(ctx, 'CAUGHT!', x + w / 2, y + 44, { size: 34, align: 'center', weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  // a pool of water for the portrait
  const pool = ctx.createRadialGradient(x + w / 2, y + 178, 20, x + w / 2, y + 178, 250);
  pool.addColorStop(0, 'rgba(80,170,190,0.5)');
  pool.addColorStop(1, 'rgba(20,60,80,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x + 30, y + 70, w - 60, 220);
  const len = 230 + Math.min(190, fish.kg * 42);
  drawFish(ctx, fish.speciesId, fish.golden, x + w / 2, y + 182, len, -0.06, state.time * 10);
  text(ctx, fish.name, x + w / 2, y + 282, { size: 30, align: 'center', weight: 900 });
  text(ctx, rarityStars(fish.rarity), x + w / 2, y + 312, { size: 21, align: 'center', color: '#ffd98c', weight: 800 });
  text(ctx, `${fish.kg.toFixed(2)} kg · ${fish.cm} cm · worth ${fish.value} coins`,
    x + w / 2, y + 342, { size: 20, align: 'center', weight: 800, color: '#bfe6c8' });
  text(ctx, fish.entry && !fish.entry.kept
    ? 'Creel was full — released. Sell or upgrade!'
    : `Creel now ${state.creel.length}/${creelCapacity(state.gear)} · today worth ${dayWorth(state)}c · SPACE to fish on`,
  x + w / 2, y + 372, { size: 16, align: 'center', color: '#cfe0ea', weight: 600 });
  rects.push({ id: 'dismiss', x, y, w, h });
}

function drawDayEndCard(ctx, state, ui, rects) {
  const x = 340;
  const y = 118;
  const w = 600;
  const h = 430;
  panel(ctx, x, y, w, h, 'rgba(8,16,32,0.95)');
  text(ctx, `Day ${state.day} — the lanterns go out`, x + w / 2, y + 48,
    { size: 29, align: 'center', weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  const rows = [
    ['Fish caught', `${state.log.filter((e) => e.day === state.day && e.kept).length}`],
    ['Today was worth', `${dayWorth(state)} coins`],
    ['Still in creel', `${creelValue(state)} coins (sell tomorrow)`],
    ['Coins in pocket', `${state.coins}`],
    ['Best fish ever', state.bestName ? `${state.bestName} · ${state.bestKg.toFixed(2)} kg` : '—'],
    ['Score', `${scoreOf(state)}`],
    ['Best day worth', `${Math.max(ui.bestDay || 0, dayWorth(state))} coins`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 104 + i * 36;
    text(ctx, label, x + 70, ry, { size: 18, color: '#9fb4c4', weight: 600 });
    text(ctx, value, x + w - 70, ry, { size: 18.5, align: 'right', weight: 800 });
  });
  roundRect(ctx, x + w / 2 - 150, y + h - 72, 300, 48, 12);
  ctx.fillStyle = '#2c7a4a';
  ctx.fill();
  text(ctx, 'Sleep → fish Day ' + (state.day + 1), x + w / 2, y + h - 47,
    { size: 19, align: 'center', weight: 900, color: '#fff6e0' });
  rects.push({ id: 'nextday', x: x + w / 2 - 150, y: y + h - 72, w: 300, h: 48 });
}

function drawHelpOverlay(ctx, state, ui, rects) {
  ctx.fillStyle = 'rgba(4,10,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 300;
  const y = 92;
  const w = 680;
  const h = 500;
  panel(ctx, x, y, w, h, 'rgba(8,18,30,0.96)');
  text(ctx, 'EMBER TIDE', x + w / 2, y + 52, { size: 42, align: 'center', weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
  text(ctx, 'One evening at the estuary, 17:00 to 21:00.', x + w / 2, y + 92,
    { size: 18, align: 'center', color: '#cfe0ea', weight: 600 });
  const lines = [
    '1 · Pick a spot (1/2/3): reeds, pilings or the deep channel.',
    '2 · Hold SPACE / mouse to charge, release to cast. Far = deep fish.',
    '3 · Nibbles lie. Strike (SPACE / click) only when the bobber plunges!',
    '4 · Fight: hold to reel, ease off when it runs, lean A/D against the run.',
    '     Red tension snaps the line. Resting fish are your moment.',
    '5 · Sell the creel (B), buy tackle. Log (L) shows the day\'s worth.',
    'Golden hour, dusk and lantern night each bring different fish.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, x + 56, y + 142 + i * 34, { size: 17.5, color: '#f5ead6', weight: 600 });
  });
  roundRect(ctx, x + w / 2 - 170, y + h - 84, 340, 52, 12);
  ctx.fillStyle = '#c96a2e';
  ctx.fill();
  text(ctx, ui.started ? 'Back to the water (H)' : 'Start fishing — SPACE / click',
    x + w / 2, y + h - 57, { size: 19, align: 'center', weight: 900, color: '#fff6e0' });
  rects.push({ id: 'start', x: x + w / 2 - 170, y: y + h - 84, w: 340, h: 52 });
  void state;
}

// --- the whole frame ------------------------------------------------------------

export function drawScene(ctx, state, view, ui) {
  const rects = [];
  const pal = paletteAt(state.clockMin);
  drawSky(ctx, state, pal);
  drawWater(ctx, state, pal);
  drawSpotProps(ctx, state, pal);

  // target rings while aiming: near / mid / far bands
  if (state.mode === 'aim' || state.mode === 'charging') {
    for (const [dist, label] of [[0.2, 'NEAR'], [0.55, 'MID'], [0.88, 'FAR']]) {
      const rx = 430 + dist * 720;
      const ry = WATER_Y + 26 + dist * 150;
      ctx.strokeStyle = 'rgba(255,230,180,0.4)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.ellipse(rx, ry, 52, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, label, rx, ry + 26, { size: 13, align: 'center', weight: 800, color: 'rgba(255,230,180,0.75)' });
    }
  }

  const tip = drawPierAndAngler(ctx, state, pal);
  drawHookedFish(ctx, state);
  drawLineAndBobber(ctx, state, tip);

  // ripples and splash droplets
  for (const r of view.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - r.life / r.ttl)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(230,246,255,0.9)';
  for (const p of view.particles) {
    ctx.globalAlpha = 1 - p.life / p.ttl;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, state, ui);
  drawBottomBar(ctx, state, ui, rects);
  if (ui.panel === 'log') drawLogPanel(ctx, state);
  if (ui.panel === 'shop') drawShopPanel(ctx, state, rects);
  if (state.mode === 'caught') drawCatchCard(ctx, state, rects);
  if (state.mode === 'dayend') drawDayEndCard(ctx, state, ui, rects);
  if (ui.help) drawHelpOverlay(ctx, state, ui, rects);
  if (ui.paused && !ui.help) {
    ctx.fillStyle = 'rgba(4,10,18,0.5)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 16, { size: 46, align: 'center', weight: 900, color: '#ffd98c', font: 'Georgia, serif' });
    text(ctx, 'P to resume · Shift+R restart the evening', W / 2, H / 2 + 30,
      { size: 18, align: 'center', color: '#f5ead6', weight: 600 });
  }
  return rects;
}
