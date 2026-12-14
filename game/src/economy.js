// economy.js — coins, the creel, the day log and the tackle shop.
// Pure functions over the game state; no DOM, no rendering.

export const UPGRADES = [
  {
    id: 'rod', name: 'Longer Rod', max: 3, prices: [60, 140, 280],
    blurb: 'Casts further, deeper.',
    effect: (lvl) => `reach +${lvl * 12}%`,
  },
  {
    id: 'line', name: 'Braided Line', max: 3, prices: [50, 120, 240],
    blurb: 'More tension, no snap.',
    effect: (lvl) => `snap limit ${100 + lvl * 14}`,
  },
  {
    id: 'lure', name: 'Ember Lure', max: 3, prices: [70, 160, 320],
    blurb: 'Faster, rarer bites.',
    effect: (lvl) => `bite +${lvl * 18}% · rare +${lvl * 35}%`,
  },
  {
    id: 'lantern', name: 'Bright Lantern', max: 2, prices: [80, 200],
    blurb: 'Night fish gather here.',
    effect: (lvl) => `night rare +${lvl * 30}%`,
  },
  {
    id: 'creel', name: 'Bigger Creel', max: 3, prices: [45, 110, 220],
    blurb: 'Carry more fish home.',
    effect: (lvl) => `holds ${6 + lvl * 3} fish`,
  },
];

export function creelCapacity(gear) {
  return 6 + gear.creel * 3;
}

export function creelValue(state) {
  return state.creel.reduce((sum, fish) => sum + fish.value, 0);
}

// What today was worth: every kept fish caught today, sold or still swimming
// in the creel. This is the number the log and the day-end card show.
export function dayWorth(state) {
  return state.log
    .filter((entry) => entry.day === state.day && entry.kept)
    .reduce((sum, entry) => sum + entry.value, 0);
}

export function todaysCatch(state) {
  return state.log.filter((entry) => entry.day === state.day);
}

export function scoreOf(state) {
  return state.totalEarned + creelValue(state) + Math.round(state.bestKg * 10);
}

// Sell everything in the creel at the night-market stall.
export function sellCreel(state) {
  const value = creelValue(state);
  const count = state.creel.length;
  if (count === 0) return { ok: false, reason: 'The creel is empty.' };
  state.coins += value;
  state.totalEarned += value;
  for (const fish of state.creel) fish.sold = true;
  state.creel = [];
  state.events.push({ type: 'coins', amount: value });
  return { ok: true, value, count };
}

export function upgradePrice(state, id) {
  const item = UPGRADES.find((u) => u.id === id);
  const lvl = state.gear[id];
  if (!item || lvl >= item.max) return null;
  return item.prices[lvl];
}

export function buyUpgrade(state, id) {
  const item = UPGRADES.find((u) => u.id === id);
  if (!item) return { ok: false, reason: 'No such tackle.' };
  const price = upgradePrice(state, id);
  if (price === null) return { ok: false, reason: `${item.name} is already the best they sell.` };
  if (state.coins < price) return { ok: false, reason: `Need ${price} coins — sell the creel first.` };
  state.coins -= price;
  state.gear[id] += 1;
  state.events.push({ type: 'buy', id });
  return { ok: true, item, level: state.gear[id], price };
}
