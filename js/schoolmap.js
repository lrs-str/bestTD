// Spiel 4: Karte der Schule (Draufsicht), Wege und Hausmeister-Verstecke. Reine Logik.
import { rng, randInt } from './rng.js';

export const R = 22;           // radius of a player figure
const WALL = 8;                // half wall thickness
const CORR = { y0: 420, y1: 580 };
const COLS = [0, 533, 1067, 1600];

const ROOM_DEFS = [
  { id: 'klasse', name: 'Klassenraum', color: '#9fd3ff' },
  { id: 'musik', name: 'Musikraum', color: '#ffd07a' },
  { id: 'medien', name: 'Medienraum', color: '#b9b4ff' },
  { id: 'stellwand', name: 'Stellwandraum', color: '#a8ecc0' },
  { id: 'lehrer', name: 'Lehrerzimmer', color: '#ffb3c9' },
  { id: 'sekretariat', name: 'Sekretariat', color: '#c9f1f5' },
];

const rooms = ROOM_DEFS.map((d, i) => {
  const top = i < 3, c = i % 3;
  const x0 = COLS[c], x1 = COLS[c + 1];
  const y0 = top ? 0 : CORR.y1, y1 = top ? CORR.y0 : 1000;
  const doorX = Math.round((x0 + x1) / 2 + (c === 1 ? 0 : c === 0 ? 60 : -60));
  return {
    ...d, top, x0, x1, y0, y1, doorX,
    walk: { x0: x0 + WALL + R, x1: x1 - WALL - R, y0: y0 + WALL + R, y1: y1 - WALL - R },
    door: { x0: doorX - 60 + R, x1: doorX + 60 - R, y0: top ? y1 - 40 : y0 - 40, y1: top ? y1 + 40 : y0 + 40 },
    doorIn: { x: doorX, y: top ? y1 - WALL - R - 20 : y0 + WALL + R + 20 },
    doorOut: { x: doorX, y: top ? CORR.y0 + WALL + R + 20 : CORR.y1 - WALL - R - 20 },
  };
});

export const MAP = {
  w: 1600, h: 1000, wall: WALL * 2, corridor: { x0: 0, x1: 1600, ...CORR },
  corridorWalk: { x0: WALL + R, x1: 1600 - WALL - R, y0: CORR.y0 + WALL + R, y1: CORR.y1 - WALL - R },
  rooms,
};

const inside = (p, r) => p.x >= r.x0 - 0.01 && p.x <= r.x1 + 0.01 && p.y >= r.y0 - 0.01 && p.y <= r.y1 + 0.01;

// 'flur', a room id, or null (wall / outside)
export function regionOf(p) {
  if (inside(p, MAP.corridorWalk)) return 'flur';
  for (const r of rooms) if (inside(p, r.walk) || inside(p, r.door)) return r.id;
  return null;
}
export const roomById = id => rooms.find(r => r.id === id);
// the room a point is in (for the fog), 'flur' or null
export function visibleRegion(p) { return regionOf(p); }

// list of waypoints from a to b (b last)
export function route(a, b) {
  const ra = regionOf(a), rb = regionOf(b);
  if (!ra || !rb || ra === rb) return [b];
  const pts = [];
  if (ra !== 'flur') { const r = roomById(ra); pts.push(r.doorIn, r.doorOut); }
  if (rb !== 'flur') { const r = roomById(rb); pts.push(r.doorOut, r.doorIn); }
  pts.push(b);
  return pts.map(p => ({ x: p.x, y: p.y }));
}

const clampRect = (p, r) => ({ x: Math.min(r.x1, Math.max(r.x0, p.x)), y: Math.min(r.y1, Math.max(r.y0, p.y)) });
export function clampToWalkable(p) {
  let best = null, bd = Infinity;
  for (const r of [MAP.corridorWalk, ...rooms.map(r => r.walk)]) {
    const q = clampRect(p, r), d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

export function hausmeisterSpot(seed, round) {
  const r = rng(seed * 101 + round * 7919 + 3);
  const room = rooms[randInt(r, 0, rooms.length - 1)];
  for (let i = 0; i < 50; i++) {
    const w = room.walk;
    const p = { x: Math.round(w.x0 + 30 + r() * (w.x1 - w.x0 - 60)), y: Math.round(w.y0 + 30 + r() * (w.y1 - w.y0 - 60)) };
    if (Math.hypot(p.x - room.doorIn.x, p.y - room.doorIn.y) > 150) return p;
  }
  return { x: Math.round((room.walk.x0 + room.walk.x1) / 2), y: Math.round(room.top ? room.walk.y0 + 40 : room.walk.y1 - 40) };
}

export const spawnPoint = i => ({ x: 60 + Math.floor(i / 5) * 44, y: 456 + (i % 5) * 22 });

export const TOUCH_DIST = 2 * R + 6;
export const SPEED = 420;      // map units per second
