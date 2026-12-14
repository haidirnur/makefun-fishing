// shots.js — staged screenshots, reached by actually playing the game.
// An autopilot drives the real engine (charge, cast, wait, strike, fight)
// with a sensible policy, so every staged frame is a state real play reaches.

import {
  createGame, tick, startCharge, releaseCast, hookAttempt, dismissCard, chooseSpot,
} from './engine.js';
import { sellCreel, buyUpgrade, creelValue } from './economy.js';

const DT = 1 / 60;

// Fight policy a careful player would use: reel while tension is safe,
// ease off in the red, always lean against the run.
export function fightInput(state) {
  const fish = state.fish;
  if (!fish) return { holding: false, lean: 0 };
  return {
    holding: fish.tension < 62 || fish.mood === 'rest',
    lean: fish.mood === 'run' ? -fish.runDir : 0,
  };
}

// Play one full cast at a chosen power. Returns how it ended.
export function playCast(state, power, { stopAt = null } = {}) {
  if (state.mode === 'caught' || state.mode === 'escaped') dismissCard(state);
  if (state.mode !== 'aim') return 'busy';
  startCharge(state);
  let guard = 0;
  while (state.mode === 'charging' && guard++ < 600) {
    tick(state, DT, { holding: true });
    if (state.power >= power && state.powerDir > 0) break;
  }
  releaseCast(state);
  guard = 0;
  while (guard++ < 60 * 90) {
    if (stopAt && stopAt(state)) return 'stopped';
    if (state.mode === 'bite') {
      hookAttempt(state);
    } else if (state.mode === 'fight') {
      tick(state, DT, fightInput(state));
    } else if (state.mode === 'caught' || state.mode === 'escaped' || state.mode === 'aim') {
      return state.mode;
    } else {
      tick(state, DT, { holding: false });
    }
  }
  return 'timeout';
}

function playUntil(state, condition, powers, maxCasts = 40) {
  let casts = 0;
  while (!condition(state) && casts < maxCasts) {
    playCast(state, powers[casts % powers.length]);
    if (state.mode === 'caught' || state.mode === 'escaped') dismissCard(state);
    if (state.mode === 'dayend') break;
    casts += 1;
  }
  return casts;
}

// Cover: dusk, a good fish leaping on a taut line, log open showing the day.
function stageCover() {
  for (let seed = 11; seed < 400; seed++) {
    const state = createGame(seed);
    chooseSpot(state, 1);
    playUntil(state, (s) => s.creel.length >= 5 && creelValue(s) >= 65, [0.55, 0.8, 0.45, 0.92, 0.65]);
    if (state.creel.length < 5 || state.mode === 'dayend') continue;
    // One more cast, frozen mid-fight with the fish in the air.
    const result = playCast(state, 0.78, {
      stopAt: (s) => s.mode === 'fight' && s.fish.leaping && s.fish.leapT > 0.3 && s.fish.leapT < 0.68 && s.fish.progress > 30,
    });
    if (result === 'stopped' && state.fish && state.fish.kg >= 0.7) {
      state.events.length = 0;
      return { state, panel: 'log' };
    }
  }
  const fallback = createGame(11);
  playUntil(fallback, (s) => s.creel.length >= 4, [0.6, 0.85, 0.5]);
  playCast(fallback, 0.7, { stopAt: (s) => s.mode === 'fight' && s.fish.progress > 45 });
  return { state: fallback, panel: 'log' };
}

// Bite: golden hour, bobber plunged, fish shadow under it, creel already counting.
function stageBite() {
  const state = createGame(23);
  chooseSpot(state, 0);
  playUntil(state, (s) => s.creel.length >= 2, [0.4, 0.55, 0.35]);
  playCast(state, 0.5, { stopAt: (s) => s.mode === 'bite' });
  state.events.length = 0;
  return { state, panel: null };
}

// Catch card: a fish worth framing, with the creel count already incremented.
function stageCatch() {
  for (let seed = 31; seed < 500; seed++) {
    const state = createGame(seed);
    chooseSpot(state, 2);
    playUntil(state, (s) => s.creel.length >= 3, [0.85, 0.95, 0.75]);
    if (state.mode === 'dayend') continue;
    playCast(state, 0.9);
    if (state.mode === 'caught' && state.fish && state.fish.value >= 38) {
      state.events.length = 0;
      return { state, panel: null };
    }
  }
  const fallback = createGame(31);
  playUntil(fallback, (s) => s.mode === 'caught', [0.8, 0.6]);
  return { state: fallback, panel: null };
}

// Shop at lantern night: a full day fished, creel sold, tackle bought,
// line back in the water under the moon.
function stageShop() {
  const state = createGame(47);
  chooseSpot(state, 1);
  playUntil(state, (s) => s.clockMin >= 19 * 60 + 40 || s.mode === 'dayend',
    [0.6, 0.85, 0.45, 0.95, 0.7], 60);
  if (state.mode === 'caught' || state.mode === 'escaped') dismissCard(state);
  sellCreel(state);
  buyUpgrade(state, 'lure');
  buyUpgrade(state, 'line');
  // Fish a little of the night so the creel is counting again.
  if (state.mode === 'aim') {
    playUntil(state, (s) => s.creel.length >= 2 || s.mode === 'dayend', [0.8, 0.65], 8);
  }
  if (state.mode === 'caught' || state.mode === 'escaped') dismissCard(state);
  if (state.mode === 'aim') {
    playCast(state, 0.72, { stopAt: (s) => s.mode === 'waiting' && s.waitT > 1.1 });
  }
  state.events.length = 0;
  return { state, panel: 'shop' };
}

export const SHOT_STAGES = {
  cover: stageCover,
  bite: stageBite,
  catch: stageCatch,
  shop: stageShop,
};

export function stageShot(name) {
  const stage = SHOT_STAGES[name];
  return stage ? stage() : null;
}
