// species.js — the estuary's fish, spots and times of day for Ember Tide.
// Every species is invented for this game: names, colours, habits and prices.

export const SPOTS = [
  {
    id: 'reeds',
    name: 'Reed Shallows',
    blurb: 'Warm, weedy, generous. Small fish, quick bites.',
    depth: 'shallow',
    biteSpeed: 1.25,
    sizeBias: 0.85,
    accent: '#7fd08a',
  },
  {
    id: 'pilings',
    name: 'Old Pier Pilings',
    blurb: 'Shade and snags. Patient fish with opinions.',
    depth: 'mid',
    biteSpeed: 1.0,
    sizeBias: 1.05,
    accent: '#f2b25c',
  },
  {
    id: 'channel',
    name: 'Deep Channel',
    blurb: 'Cold green water. Slow bites, serious weight.',
    depth: 'deep',
    biteSpeed: 0.72,
    sizeBias: 1.3,
    accent: '#6fc3df',
  },
];

export const PHASES = [
  { id: 'golden', name: 'Golden Hour', from: 17 * 60, icon: 'sun' },
  { id: 'dusk', name: 'Dusk', from: 18 * 60 + 20, icon: 'dusk' },
  { id: 'night', name: 'Lantern Night', from: 19 * 60 + 40, icon: 'moon' },
];

export function phaseAt(clockMin) {
  let current = PHASES[0];
  for (const phase of PHASES) if (clockMin >= phase.from) current = phase;
  return current;
}

// pattern: 'plain' | 'stripes' | 'spots' | 'bands' | 'glow'
// fight: 0..1, how hard it pulls. rarity: 1 common .. 5 legendary.
export const SPECIES = [
  {
    id: 'reed-minnow', name: 'Reed Minnow', rarity: 1, fight: 0.12,
    kg: [0.08, 0.45], cmAtKg: 24, coinsPerKg: 7, slim: 0.3,
    body: '#b9d98a', belly: '#eef3d2', fin: '#7fae56', pattern: 'plain',
    spots: { reeds: 10, pilings: 3, channel: 0.4 },
    depths: { near: 8, mid: 4, far: 1 },
    phases: { golden: 8, dusk: 5, night: 2 },
    note: 'Bold for its size. The reeds are full of them.',
  },
  {
    id: 'ember-perch', name: 'Ember Perch', rarity: 2, fight: 0.34,
    kg: [0.3, 1.6], cmAtKg: 32, coinsPerKg: 13, slim: 0.38,
    body: '#e8833a', belly: '#ffd9a0', fin: '#b34a1e', pattern: 'stripes',
    spots: { reeds: 6, pilings: 7, channel: 2 },
    depths: { near: 4, mid: 7, far: 3 },
    phases: { golden: 9, dusk: 6, night: 2 },
    note: 'Copper flanks that catch the last of the sun.',
  },
  {
    id: 'pearl-mullet', name: 'Pearl Mullet', rarity: 2, fight: 0.42,
    kg: [0.4, 2.1], cmAtKg: 38, coinsPerKg: 15, slim: 0.3,
    body: '#cfd8dc', belly: '#ffffff', fin: '#8fa6ad', pattern: 'plain',
    spots: { reeds: 4, pilings: 5, channel: 6 },
    depths: { near: 2, mid: 6, far: 7 },
    phases: { golden: 6, dusk: 8, night: 4 },
    note: 'Leaps first, thinks later. Hold on when it jumps.',
  },
  {
    id: 'copper-bream', name: 'Copper Bream', rarity: 3, fight: 0.5,
    kg: [0.6, 2.8], cmAtKg: 34, coinsPerKg: 19, slim: 0.44,
    body: '#b87333', belly: '#f0c297', fin: '#7c4a21', pattern: 'spots',
    spots: { reeds: 2, pilings: 9, channel: 4 },
    depths: { near: 3, mid: 8, far: 4 },
    phases: { golden: 5, dusk: 9, night: 5 },
    note: 'Lives under the pier and resents visitors.',
  },
  {
    id: 'dusk-pike', name: 'Dusk Pike', rarity: 3, fight: 0.66,
    kg: [0.8, 4.2], cmAtKg: 48, coinsPerKg: 24, slim: 0.22,
    body: '#4e7a5a', belly: '#d7e6c3', fin: '#2f4f3a', pattern: 'spots',
    spots: { reeds: 3, pilings: 6, channel: 7 },
    depths: { near: 1, mid: 5, far: 8 },
    phases: { golden: 3, dusk: 10, night: 6 },
    note: 'All teeth and bad temper once the light goes.',
  },
  {
    id: 'glass-eel', name: 'Glass Eel', rarity: 4, fight: 0.58,
    kg: [0.25, 1.1], cmAtKg: 85, coinsPerKg: 60, slim: 0.16,
    body: '#a8d8d0', belly: '#e8fbf6', fin: '#5e9c94', pattern: 'glow',
    spots: { reeds: 1, pilings: 4, channel: 8 },
    depths: { near: 0.5, mid: 4, far: 9 },
    phases: { golden: 0.6, dusk: 4, night: 10 },
    note: 'Nearly transparent, faintly lit. Worth a fortune.',
  },
  {
    id: 'silt-sturgeon', name: 'Silt Sturgeon', rarity: 4, fight: 0.85,
    kg: [2.5, 9.5], cmAtKg: 55, coinsPerKg: 27, slim: 0.27,
    body: '#6b6f7a', belly: '#c9ccd4', fin: '#454a55', pattern: 'bands',
    spots: { reeds: 0.2, pilings: 2, channel: 9 },
    depths: { near: 0.2, mid: 2, far: 10 },
    phases: { golden: 2, dusk: 5, night: 8 },
    note: 'An armoured old river king. Ease off when it runs.',
  },
  {
    id: 'lantern-koi', name: 'Lantern Koi', rarity: 5, fight: 0.72,
    kg: [1.2, 5.0], cmAtKg: 42, coinsPerKg: 74, slim: 0.36,
    body: '#f4f1e6', belly: '#fffaf0', fin: '#e2543e', pattern: 'spots',
    spots: { reeds: 2, pilings: 5, channel: 5 },
    depths: { near: 2, mid: 6, far: 6 },
    phases: { golden: 1, dusk: 3, night: 9 },
    note: 'White and ember-red. The night market pays dearly.',
  },
  {
    id: 'grumpy-mudskipper', name: 'Grumpy Mudskipper', rarity: 3, fight: 0.3,
    kg: [0.15, 0.7], cmAtKg: 30, coinsPerKg: 43, slim: 0.34,
    body: '#8a7a5c', belly: '#e3d7b8', fin: '#5f5138', pattern: 'spots',
    spots: { reeds: 7, pilings: 2, channel: 0.3 },
    depths: { near: 9, mid: 3, far: 0.5 },
    phases: { golden: 7, dusk: 6, night: 3 },
    note: 'It glares at you. Collectors love the glare.',
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// Weight of a species for one cast: spot x depth band x time of day,
// with gear nudging the rare end of the table.
export function speciesWeight(species, spotId, depthBand, phaseId, gear) {
  let w = (species.spots[spotId] || 0.1)
    * (species.depths[depthBand] || 0.1)
    * (species.phases[phaseId] || 0.1);
  if (species.rarity >= 4) w *= 1 + gear.lure * 0.35;
  if (phaseId === 'night' && species.rarity >= 3) w *= 1 + gear.lantern * 0.3;
  return w;
}

export function rarityStars(rarity) {
  return '★'.repeat(rarity) + '☆'.repeat(5 - rarity);
}
