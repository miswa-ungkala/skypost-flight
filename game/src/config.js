// SKYPOST tuning constants and the shared bright-day palette.
// One place for every number the flight model, renderer and HUD agree on.

export const WORLD = {
  seaLevel: 0,
  islandCount: 15,
  worldRadius: 5200, // metres from origin; past this the mail route turns you back
  cloudCount: 46,
  balloonCount: 7,
  birdFlocks: 5,
};

export const PLANE = {
  maxSpeed: 78, // m/s at full throttle, level (≈ 281 km/h)
  stallSpeed: 21, // m/s; below this the wing gives up
  cruiseSpeed: 46,
  maxRoll: 0.96, // rad ≈ 55°
  maxPitch: 0.49, // rad ≈ 28°
  turnGravity: 9.81,
  fuelCapacity: 100,
  fuelBurnPerSecond: 0.55, // at full throttle; a tank is roughly one long sortie
  gearHeight: 2.2, // metres from belly to ground contact
};

export const SCORE = {
  ringDelivery: 1200,
  runwayLanding: 900,
  lowPass: 800,
  smoothLandingBonus: 600,
  comboWindowSeconds: 26,
  comboStep: 0.5, // each chained delivery adds ×0.5, capped in missions.js
  comboCap: 4,
};

export const UPGRADES = [
  { id: 'engine', name: 'Bigger Engine', blurb: '+12% top speed, climbs harder', costs: [3, 5, 8] },
  { id: 'tank', name: 'Long-Range Tank', blurb: '+35% fuel per level', costs: [3, 5, 8] },
  { id: 'hull', name: 'Reinforced Hull', blurb: 'storms and rough landings hurt less', costs: [2, 4, 7] },
  { id: 'magnet', name: 'Wide Delivery Ring', blurb: 'rings catch your parcel from farther', costs: [2, 4, 7] },
];

// Bright archipelago palette: cream panels, deep navy ink, teal sea,
// warm orange accents. The cover must stay readable shrunk to 768px,
// so panels are light and numbers are dark and large.
export const PALETTE = {
  ink: '#14324a',
  inkSoft: '#3d5a70',
  panel: 'rgba(255,250,238,0.93)',
  panelEdge: 'rgba(20,50,74,0.18)',
  teal: '#0e7c86',
  tealBright: '#17a2b0',
  orange: '#f2762e',
  amber: '#f5a623',
  red: '#d64541',
  green: '#2e9e5b',
  cream: '#fff6e3',
  skyTop: '#4fb3e8',
  skyMid: '#8fd4f2',
  skyLow: '#dff4fb',
  seaDeep: '#0d6e8c',
  seaShallow: '#2fa8b8',
  sand: '#f2ddae',
  grass: '#69b96a',
  forest: '#3d8a52',
  rock: '#9a8f7d',
};

export const FONT = {
  number: (px) => `800 ${px}px "Segoe UI", system-ui, sans-serif`,
  label: (px) => `700 ${px}px "Segoe UI", system-ui, sans-serif`,
  body: (px) => `600 ${px}px "Segoe UI", system-ui, sans-serif`,
};
