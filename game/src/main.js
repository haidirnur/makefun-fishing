// main.js — the browser shell for Ember Tide: input, the frame loop,
// panels, persistence, and wiring engine events to sound and splashes.

import {
  createGame, tick, startCharge, releaseCast, hookAttempt,
  dismissCard, nextDay, chooseSpot,
} from './engine.js';
import { sellCreel, buyUpgrade, dayWorth } from './economy.js';
import { createView, updateView, spawnSplash, drawScene } from './render.js';
import { TideAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new TideAudio();
const view = createView();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let state;
const ui = {
  panel: null,
  paused: false,
  help: false,
  started: false,
  muted: false,
  bestDay: Number(localStorage.getItem('ember-tide-best-day') || 0),
};

const staged = shotName ? stageShot(shotName) : null;
if (staged) {
  state = staged.state;
  ui.panel = staged.panel;
  ui.started = true;
  // A few splashes so the frozen frame still feels wet.
  if (state.fish && state.fish.leaping) spawnSplash(view, state.fish.x, 470, 1.7);
  if (state.bobber.visible) spawnSplash(view, state.bobber.x, state.bobber.y, 1.1);
  updateView(view, 0.16);
} else {
  state = createGame((Date.now() % 100000) + 7);
  ui.help = true;
}

let rects = [];
const keys = new Set();
let pointerHeld = false;
let reelClickT = 0;

function holding() {
  return keys.has(' ') || pointerHeld;
}

function lean() {
  if (keys.has('a') || keys.has('arrowleft')) return -1;
  if (keys.has('d') || keys.has('arrowright')) return 1;
  return 0;
}

function drainEvents() {
  for (const event of state.events.splice(0)) {
    audio.play(event.type);
    if (event.type === 'splash' || event.type === 'bite' || event.type === 'hook' || event.type === 'spook') {
      spawnSplash(view, event.x || state.bobber.x, event.y || state.bobber.y, event.size || 1);
    }
    if (event.type === 'leap') spawnSplash(view, event.x, event.y, 1.5);
    if (event.type === 'dayend') {
      const worth = dayWorth(state);
      if (worth > ui.bestDay) {
        ui.bestDay = worth;
        localStorage.setItem('ember-tide-best-day', String(worth));
      }
    }
  }
}

// The one-button heart of the game: press charges / strikes / dismisses,
// release throws the cast. Holding reels during the fight.
function pressAction() {
  audio.ensure();
  if (ui.help) {
    ui.help = false;
    ui.started = true;
    return;
  }
  if (ui.paused) return;
  if (state.mode === 'aim') startCharge(state);
  else if (state.mode === 'waiting' || state.mode === 'bite') hookAttempt(state);
  else if (state.mode === 'caught' || state.mode === 'escaped') dismissCard(state);
  else if (state.mode === 'dayend') nextDay(state);
}

function releaseAction() {
  if (state.mode === 'charging') releaseCast(state);
}

function togglePanel(name) {
  ui.panel = ui.panel === name ? null : name;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  if (key === ' ') pressAction();
  else if (key === '1' || key === '2' || key === '3') chooseSpot(state, Number(key) - 1);
  else if (key === 'b') { audio.ensure(); togglePanel('shop'); }
  else if (key === 'l') togglePanel('log');
  else if (key === 'p' || key === 'escape') {
    if (ui.panel) ui.panel = null;
    else if (ui.help) ui.help = false;
    else ui.paused = !ui.paused;
  } else if (key === 'h') ui.help = !ui.help;
  else if (key === 'm') {
    ui.muted = !ui.muted;
    audio.setMuted(ui.muted);
  } else if (key === 'r' && event.shiftKey) {
    state = createGame((Date.now() % 100000) + 13);
    ui.panel = null;
    ui.paused = false;
    ui.help = false;
    ui.started = true;
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') releaseAction();
});

function canvasPoint(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * (canvas.width / box.width),
    y: (event.clientY - box.top) * (canvas.height / box.height),
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  const hit = [...rects].reverse().find((r) =>
    point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h);
  audio.ensure();
  if (hit) {
    if (hit.id === 'spot') { chooseSpot(state, hit.index); return; }
    if (hit.id === 'sell') {
      const result = sellCreel(state);
      if (!result.ok) { state.message = result.reason; state.messageT = 2.6; }
      drainEvents();
      return;
    }
    if (hit.id === 'buy') {
      const result = buyUpgrade(state, hit.upgrade);
      state.message = result.ok
        ? `${result.item.name} upgraded to level ${result.level}.`
        : result.reason;
      state.messageT = 2.8;
      drainEvents();
      return;
    }
    if (hit.id === 'dismiss') { dismissCard(state); return; }
    if (hit.id === 'nextday') { nextDay(state); return; }
    if (hit.id === 'start') { ui.help = false; ui.started = true; return; }
  }
  pointerHeld = true;
  pressAction();
});

window.addEventListener('pointerup', () => {
  if (pointerHeld) {
    pointerHeld = false;
    releaseAction();
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ui.paused && !ui.help && !shotName) {
    tick(state, dt, { holding: holding(), lean: lean() });
    if (state.mode === 'fight' && holding()) {
      reelClickT -= dt;
      if (reelClickT <= 0) {
        audio.reelClick();
        reelClickT = 0.09;
      }
    }
    drainEvents();
    updateView(view, dt);
  } else if (shotName) {
    state.time += dt * 0.25;   // staged frames breathe, rules stay frozen
    updateView(view, dt * 0.4);
  }
  rects = drawScene(ctx, state, view, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
