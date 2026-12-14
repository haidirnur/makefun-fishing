// engine.js — Ember Tide's rules, with no DOM in sight.
// Cast, wait, read the bite, fight the tension, land the fish, sell the day.
// The browser shell and the headless simulation both drive this same code.

import { SPOTS, SPECIES, phaseAt, speciesWeight } from './species.js';
import { creelCapacity } from './economy.js';

export const WORLD = { w: 1280, h: 720, waterY: 438, pierX: 238, rodTip: { x: 318, y: 252 } };
export const DAY_START = 17 * 60;      // 17:00, golden hour
export const DAY_END = 21 * 60;        // 21:00, lanterns out

// Small deterministic RNG so a seed always fishes the same evening.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 1) {
  return {
    seed,
    rng: makeRng(seed),
    day: 1,
    clockMin: DAY_START,
    coins: 25,
    totalEarned: 0,
    gear: { rod: 0, line: 0, lure: 0, lantern: 0, creel: 0 },
    spotIndex: 1,
    mode: 'aim',           // aim|charging|flight|waiting|bite|fight|caught|escaped|dayend
    power: 0,
    powerDir: 1,
    wind: 0,               // -1..1, pushes the cast sideways
    castDist: 0,           // 0..1 of the water's width
    depthBand: 'mid',
    bobber: { x: 0, y: 0, visible: false },
    flightT: 0,
    flightFrom: { x: 0, y: 0 },
    flightTo: { x: 0, y: 0 },
    waitT: 0,
    biteAt: 0,
    biteWindow: 0,
    nibbles: [],
    nibbleFlash: 0,
    fish: null,            // the hooked fish while fighting / on the card
    creel: [],
    log: [],
    casts: 0,
    catches: 0,
    misses: 0,
    escapes: 0,
    bestKg: 0,
    bestName: '',
    message: 'Hold SPACE (or the mouse) to charge a cast, release to throw.',
    messageT: 6,
    events: [],            // drained by the shell for sound and splashes
    time: 0,
  };
}

export function spotOf(state) {
  return SPOTS[state.spotIndex];
}

export function phaseOf(state) {
  return phaseAt(state.clockMin);
}

export function clockLabel(state) {
  const h = Math.floor(state.clockMin / 60);
  const m = Math.floor(state.clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function say(state, text, seconds = 3.2) {
  state.message = text;
  state.messageT = seconds;
}

function advanceClock(state, minutes) {
  state.clockMin = Math.min(DAY_END, state.clockMin + minutes);
}

export function chooseSpot(state, index) {
  if (state.mode !== 'aim') return false;
  state.spotIndex = Math.max(0, Math.min(SPOTS.length - 1, index));
  say(state, `${spotOf(state).name} — ${spotOf(state).blurb}`, 2.6);
  return true;
}

export function startCharge(state) {
  if (state.mode !== 'aim') return false;
  state.mode = 'charging';
  state.power = 0;
  state.powerDir = 1;
  state.wind = (state.rng() * 2 - 1) * 0.8;
  return true;
}

export function depthBandFor(dist) {
  if (dist < 0.38) return 'near';
  if (dist < 0.72) return 'mid';
  return 'far';
}

// Release the cast: power and wind decide where the bobber lands,
// and the landing band decides which fish can even see it.
export function releaseCast(state) {
  if (state.mode !== 'charging') return false;
  const reach = 0.72 + state.gear.rod * 0.12;
  const dist = Math.max(0.08, Math.min(1, state.power * reach + state.wind * 0.05));
  state.castDist = dist;
  state.depthBand = depthBandFor(dist);
  state.casts += 1;
  state.flightFrom = { ...WORLD.rodTip };
  state.flightTo = {
    x: 430 + dist * 720,
    y: WORLD.waterY + 26 + dist * 150,
  };
  state.flightT = 0;
  state.mode = 'flight';
  state.events.push({ type: 'cast' });
  return true;
}

function landBobber(state) {
  state.bobber = { x: state.flightTo.x, y: state.flightTo.y, visible: true };
  state.mode = 'waiting';
  state.waitT = 0;
  const spot = spotOf(state);
  const lureBoost = 1 + state.gear.lure * 0.18;
  const base = 2.6 + state.rng() * 4.6;
  state.biteAt = base / (spot.biteSpeed * lureBoost);
  // Nibbles telegraph the bite: little dips that are NOT the moment.
  state.nibbles = [];
  const nibbleCount = 1 + Math.floor(state.rng() * 3);
  for (let i = 0; i < nibbleCount; i++) {
    state.nibbles.push(state.biteAt * (0.3 + 0.55 * state.rng()));
  }
  state.nibbles.sort((a, b) => a - b);
  advanceClock(state, 6);
  state.events.push({ type: 'splash', x: state.bobber.x, y: state.bobber.y, size: 1 });
  say(state, 'Watch the bobber. Nibbles lie — strike on the plunge.', 2.8);
}

function pickSpecies(state) {
  const spot = spotOf(state);
  const phase = phaseOf(state);
  let total = 0;
  const weights = SPECIES.map((s) => {
    const w = speciesWeight(s, spot.id, state.depthBand, phase.id, state.gear);
    total += w;
    return w;
  });
  let roll = state.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function rollFish(state) {
  const species = pickSpecies(state);
  const spot = spotOf(state);
  const skew = Math.pow(state.rng(), 1.6);           // most fish are modest
  const [lo, hi] = species.kg;
  const kg = Math.round((lo + (hi - lo) * skew * spot.sizeBias) * 100) / 100;
  const cm = Math.round(species.cmAtKg * Math.cbrt(kg) * (0.92 + state.rng() * 0.16));
  const golden = state.rng() < 0.04 + state.gear.lure * 0.01;
  const value = Math.max(2, Math.round(species.coinsPerKg * Math.pow(kg, 0.92) * (golden ? 3 : 1)));
  return {
    speciesId: species.id,
    name: golden ? `Golden ${species.name}` : species.name,
    rarity: golden ? Math.min(5, species.rarity + 1) : species.rarity,
    fight: Math.min(1, species.fight * (0.75 + kg / hi * 0.55)),
    kg, cm, value, golden,
    note: species.note,
    progress: 0,          // 0..100 reeled in
    tension: 18,
    mood: 'run',          // run | rest | thrash
    moodT: 0,
    moodFor: 1.4,
    runDir: state.rng() < 0.5 ? -1 : 1,
    x: state.bobber.x,
    y: state.bobber.y + 46,
    angle: 0,
    leaping: false,
    leapT: 0,
  };
}

// Strike! Only the plunge counts; striking at a nibble spooks the fish.
export function hookAttempt(state) {
  if (state.mode === 'waiting') {
    state.misses += 1;
    state.mode = 'aim';
    state.bobber.visible = false;
    advanceClock(state, 3);
    state.events.push({ type: 'spook', x: state.bobber.x, y: state.bobber.y });
    say(state, 'Too soon — that was only a nibble. The fish is gone.');
    return 'spooked';
  }
  if (state.mode !== 'bite') return null;
  state.fish = rollFish(state);
  state.mode = 'fight';
  state.events.push({ type: 'hook', x: state.bobber.x, y: state.bobber.y });
  say(state, 'Hooked! Hold to reel, ease off when it runs, lean A/D against it.', 3.6);
  return 'hooked';
}

export function snapLimit(state) {
  return 100 + state.gear.line * 14;
}

function nextMood(state, fish) {
  const r = state.rng();
  if (fish.mood === 'rest') {
    fish.mood = r < 0.72 ? 'run' : 'thrash';
  } else if (fish.mood === 'run') {
    fish.mood = r < 0.62 ? 'rest' : 'thrash';
  } else {
    fish.mood = r < 0.55 ? 'rest' : 'run';
  }
  if (fish.mood === 'run') fish.runDir = state.rng() < 0.5 ? -1 : 1;
  const energy = 1 - fish.progress / 160;   // a tired fish rests longer
  fish.moodFor = fish.mood === 'rest'
    ? (0.9 + state.rng() * 0.9) / Math.max(0.45, energy)
    : (1.0 + state.rng() * 1.3) * (0.6 + fish.fight * 0.7);
  fish.moodT = 0;
  if (fish.mood === 'thrash' && fish.progress > 38 && !fish.leaping) {
    fish.leaping = true;
    fish.leapT = 0;
    state.events.push({ type: 'leap', x: fish.x, y: WORLD.waterY + 30 });
  }
}

function landFish(state) {
  const fish = state.fish;
  const kept = state.creel.length < creelCapacity(state.gear);
  const entry = {
    day: state.day,
    speciesId: fish.speciesId,
    name: fish.name,
    rarity: fish.rarity,
    kg: fish.kg,
    cm: fish.cm,
    value: fish.value,
    golden: fish.golden,
    kept,
    sold: false,
    spot: spotOf(state).name,
    phase: phaseOf(state).name,
    clock: clockLabel(state),
  };
  state.log.push(entry);
  if (kept) state.creel.push(entry);
  state.catches += 1;
  if (fish.kg > state.bestKg) {
    state.bestKg = fish.kg;
    state.bestName = fish.name;
  }
  fish.entry = entry;
  state.mode = 'caught';
  advanceClock(state, 11);
  state.events.push({ type: 'catch', value: fish.value });
  say(state, kept
    ? `${fish.name} in the creel — worth ${fish.value} coins.`
    : 'Creel full! You let it go. Sell, or buy a bigger creel.', 4);
}

function loseFish(state, why) {
  state.escapes += 1;
  state.mode = 'escaped';
  state.escapeWhy = why;
  advanceClock(state, 6);
  state.events.push({ type: why === 'snap' ? 'snap' : 'escape', x: state.fish?.x, y: state.fish?.y });
  say(state, why === 'snap'
    ? 'The line sang, then snapped. Ease off when it runs.'
    : 'It shook the hook and melted into the green.', 3.6);
}

// Dismiss the catch / escape card and cast again — or end the day.
export function dismissCard(state) {
  if (state.mode !== 'caught' && state.mode !== 'escaped') return false;
  state.fish = null;
  state.bobber.visible = false;
  if (state.clockMin >= DAY_END) {
    state.mode = 'dayend';
    state.events.push({ type: 'dayend' });
  } else {
    state.mode = 'aim';
    say(state, 'Cast again. The light is changing — so are the fish.', 2.6);
  }
  return true;
}

export function nextDay(state) {
  if (state.mode !== 'dayend') return false;
  state.day += 1;
  state.clockMin = DAY_START;
  state.mode = 'aim';
  state.fish = null;
  state.bobber.visible = false;
  say(state, `Day ${state.day}. Golden hour again — the estuary resets its mood.`, 3.4);
  return true;
}

// One simulation step. input: { holding: boolean, lean: -1|0|1 }
export function tick(state, dt, input = {}) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.nibbleFlash > 0) state.nibbleFlash -= dt * 2.4;

  if (state.mode === 'charging') {
    state.power += state.powerDir * dt * 1.35;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    return;
  }

  if (state.mode === 'flight') {
    state.flightT += dt / 0.72;
    const t = Math.min(1, state.flightT);
    const arc = Math.sin(t * Math.PI) * 190;
    state.bobber.x = state.flightFrom.x + (state.flightTo.x - state.flightFrom.x) * t;
    state.bobber.y = state.flightFrom.y + (state.flightTo.y - state.flightFrom.y) * t - arc;
    state.bobber.visible = true;
    if (t >= 1) landBobber(state);
    return;
  }

  if (state.mode === 'waiting') {
    state.waitT += dt;
    while (state.nibbles.length && state.waitT >= state.nibbles[0]) {
      state.nibbles.shift();
      state.nibbleFlash = 1;
      state.events.push({ type: 'nibble', x: state.bobber.x, y: state.bobber.y });
    }
    if (state.waitT >= state.biteAt) {
      state.mode = 'bite';
      state.biteWindow = 0.85 + state.gear.lure * 0.08;
      state.events.push({ type: 'bite', x: state.bobber.x, y: state.bobber.y });
      say(state, 'NOW! Strike!', 1);
    }
    return;
  }

  if (state.mode === 'bite') {
    state.biteWindow -= dt;
    if (state.biteWindow <= 0) {
      state.misses += 1;
      state.mode = 'aim';
      state.bobber.visible = false;
      advanceClock(state, 5);
      say(state, 'It spat the lure and left. Strike on the plunge.');
    }
    return;
  }

  if (state.mode === 'fight' && state.fish) {
    const fish = state.fish;
    fish.moodT += dt;
    if (fish.moodT >= fish.moodFor) nextMood(state, fish);

    const holding = !!input.holding;
    const lean = input.lean || 0;
    const pull = 0.55 + fish.fight;                 // how hard this fish argues
    let tensionRate;
    if (holding) {
      const base = fish.mood === 'run' ? 21 : fish.mood === 'thrash' ? 16 : 6;
      tensionRate = base * pull;
      if (fish.mood === 'run' && lean === -fish.runDir) tensionRate *= 0.45;
      if (fish.mood === 'run' && lean === fish.runDir) tensionRate *= 1.5;
      const reelRate = (fish.mood === 'rest' ? 18 : fish.mood === 'thrash' ? 9 : 6.5)
        * (1.25 - fish.fight * 0.55);
      fish.progress += reelRate * dt;
    } else {
      tensionRate = fish.mood === 'run' ? -16 : -34;
      fish.progress -= (fish.mood === 'run' ? 3.2 * pull : 0.7) * dt;
    }
    fish.tension = Math.max(0, fish.tension + tensionRate * dt);
    fish.progress = Math.max(0, Math.min(100, fish.progress));

    // Where the fish is in the water: drawn toward the pier as you win line.
    const homeX = 330;
    fish.x = state.bobber.x - (state.bobber.x - homeX) * (fish.progress / 100)
      + (fish.mood === 'run' ? fish.runDir * 26 : Math.sin(state.time * 2.1) * 10);
    const depth = 58 + (1 - fish.progress / 100) * 90;
    if (fish.leaping) {
      fish.leapT += dt / 0.85;
      const lt = Math.min(1, fish.leapT);
      fish.y = WORLD.waterY + 26 - Math.sin(lt * Math.PI) * 128;
      fish.angle = (lt - 0.5) * 1.5 * (fish.runDir || 1);
      if (lt >= 1) {
        fish.leaping = false;
        state.events.push({ type: 'splash', x: fish.x, y: WORLD.waterY + 34, size: 1.6 });
      }
    } else {
      fish.y = WORLD.waterY + depth + Math.sin(state.time * 1.7) * 9;
      fish.angle = Math.sin(state.time * 2.3) * 0.16;
    }

    if (fish.tension >= snapLimit(state)) return loseFish(state, 'snap');
    if (fish.progress >= 100) return landFish(state);
    // A long fight tires the hook's hold: rare shake-off at high tension.
    if (fish.tension > snapLimit(state) * 0.88 && state.rng() < dt * 0.10) {
      return loseFish(state, 'shake');
    }
  }
}
