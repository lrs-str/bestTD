// Puzzle generators and checks. Pure logic, no DOM.
import { rng, randInt, shuffle, pick } from './rng.js';

/* ---------- Spiel 1: Verkabeln ---------- */
export const KINDS = {
  xlr:    { label: 'XLR',    color: '#2b6de8' },
  klinke: { label: 'Klinke', color: '#1aa36b' },
  hdmi:   { label: 'HDMI',   color: '#8a3fd1' },
  strom:  { label: 'Strom',  color: '#e04a2f' },
};

// Device sizes in the 1000 x 620 playing field. Ports are relative (dx, dy).
const DEVICE_DEFS = {
  mic:     { w: 76,  h: 150, label: 'Mikrofon' },
  mixer:   { w: 200, h: 150, label: 'Mischpult' },
  speaker: { w: 120, h: 170, label: 'Lautsprecher' },
  laptop:  { w: 170, h: 130, label: 'Laptop' },
  beamer:  { w: 160, h: 110, label: 'Beamer' },
  strip:   { w: 200, h: 90,  label: 'Steckdosenleiste' },
};

const SLOTS = [];
for (const y of [160, 455]) for (const x of [100, 300, 500, 700, 900]) SLOTS.push({ x, y });

export function genCabling(seed) {
  const r = rng(seed * 7 + 1);
  const mics = randInt(r, 2, 4);
  const speakers = randInt(r, 1, 2);
  const beamer = r() < 0.6;
  const list = [];
  for (let i = 1; i <= mics; i++) list.push({ type: 'mic', n: i });
  for (let i = 1; i <= speakers; i++) list.push({ type: 'speaker', n: i });
  list.push({ type: 'mixer' }, { type: 'laptop' }, { type: 'strip' });
  if (beamer) list.push({ type: 'beamer' });

  const slots = shuffle(r, SLOTS);
  const powerCount = 1 + speakers + 1 + (beamer ? 1 : 0);
  const devices = list.map((d, i) => {
    const def = DEVICE_DEFS[d.type];
    const id = d.type + (d.n || '');
    const label = def.label + (d.n && (d.type === 'mic' ? mics : speakers) > 1 ? ' ' + d.n : '');
    const s = slots[i];
    const dev = { id, type: d.type, label, x: s.x - def.w / 2, y: s.y - def.h / 2, w: def.w, h: def.h, ports: [] };
    const P = (key, kind, role, label, dx, dy) =>
      dev.ports.push({ id: id + '.' + key, dev: id, kind, role, label, x: dev.x + dx, y: dev.y + dy });
    switch (d.type) {
      case 'mic': P('out', 'xlr', 'micOut', 'XLR', 38, 138); break;
      case 'speaker': P('in', 'xlr', 'spkIn', 'XLR', 40, 150); P('pwr', 'strom', 'power', 'Strom', 84, 150); break;
      case 'mixer':
        for (let k = 1; k <= 4; k++) P('in' + k, 'xlr', 'micIn', 'Mic ' + k, 22 + (k - 1) * 38, 28);
        P('line', 'klinke', 'lineIn', 'Line', 176, 28);
        P('outL', 'xlr', 'mainOut', 'Out L', 40, 132);
        P('outR', 'xlr', 'mainOut', 'Out R', 90, 132);
        P('pwr', 'strom', 'power', 'Strom', 166, 132);
        break;
      case 'laptop':
        P('hdmi', 'hdmi', 'laptopHdmi', 'HDMI', 30, 118);
        P('phone', 'klinke', 'laptopOut', 'Kopfh.', 85, 118);
        P('pwr', 'strom', 'power', 'Strom', 140, 118);
        break;
      case 'beamer': P('hdmi', 'hdmi', 'beamerIn', 'HDMI', 45, 98); P('pwr', 'strom', 'power', 'Strom', 115, 98); break;
      case 'strip': {
        const n = powerCount + 1;
        const gap = 180 / n;
        for (let k = 0; k < n; k++) P('s' + k, 'strom', 'socket', '', 10 + gap / 2 + k * gap, 50);
        break;
      }
    }
    return dev;
  });

  const ports = devices.flatMap(d => d.ports);
  const byRole = role => ports.filter(p => p.role === role).map(p => p.id);
  const tasks = [];
  for (const p of byRole('micOut')) tasks.push({ from: [p], to: byRole('micIn') });
  for (const p of byRole('spkIn')) tasks.push({ from: byRole('mainOut'), to: [p] });
  tasks.push({ from: byRole('laptopOut'), to: byRole('lineIn') });
  if (beamer) tasks.push({ from: byRole('laptopHdmi'), to: byRole('beamerIn') });
  for (const p of byRole('power')) tasks.push({ from: [p], to: byRole('socket') });

  const instructions = [
    { kind: 'xlr', text: (mics > 1 ? 'Mikrofone' : 'Mikrofon') + ' → Mischpult (Mic-Eingänge)' },
    { kind: 'xlr', text: 'Mischpult (Out) → ' + (speakers > 1 ? 'Lautsprecher 1 und 2' : 'Lautsprecher') },
    { kind: 'klinke', text: 'Laptop (Kopfhörer) → Mischpult (Line)' },
  ];
  if (beamer) instructions.push({ kind: 'hdmi', text: 'Laptop → Beamer' });
  instructions.push({ kind: 'strom', text: 'Alle Geräte → Steckdosenleiste' });

  return { devices, ports, tasks, instructions };
}

export function canConnect(lvl, used, a, b) {
  if (a === b || used.has(a) || used.has(b)) return false;
  return lvl.tasks.some(t => (t.from.includes(a) && t.to.includes(b)) || (t.from.includes(b) && t.to.includes(a)));
}

/* ---------- Spiel 2: Pinnwände ---------- */
export function genBoards(seed) {
  const r = rng(seed * 13 + 5);
  const walls = randInt(r, 2, 6);
  const legs = randInt(r, walls + 1, 2 * walls);
  return { walls, legs };
}

// rows: arrays of 'B' (Bein) and 'W' (Wand). Valid row: B W B (W B)*
export function checkBoards(rows, mat) {
  let walls = 0, legs = 0;
  const badRows = [];
  rows.forEach((row, i) => {
    for (const t of row) t === 'W' ? walls++ : legs++;
    if (!row.length) return;
    const ok = row.length >= 3 && row.length % 2 === 1 && row.every((t, k) => t === (k % 2 === 0 ? 'B' : 'W'));
    if (!ok) badRows.push(i);
  });
  const leftover = walls !== mat.walls || legs !== mat.legs;
  return { ok: !badRows.length && !leftover, badRows, leftover, usedWalls: walls, usedLegs: legs };
}

/* ---------- Spiel 3: Aufräumen ---------- */
export const ROOMS = [
  { id: 'musik', name: 'Musikraum', color: '#e8a21b' },
  { id: 'medien', name: 'Medienraum', color: '#2b6de8' },
  { id: 'stellwand', name: 'Stellwandraum', color: '#1aa36b' },
];

export const ITEMS = [
  { name: 'Gitarre', room: 'musik', icon: '🎸' },
  { name: 'Trommel', room: 'musik', icon: '🥁' },
  { name: 'Keyboard', room: 'musik', icon: '🎹' },
  { name: 'Geige', room: 'musik', icon: '🎻' },
  { name: 'Trompete', room: 'musik', icon: '🎺' },
  { name: 'Saxophon', room: 'musik', icon: '🎷' },
  { name: 'Banjo', room: 'musik', icon: '🪕' },
  { name: 'Akkordeon', room: 'musik', icon: '🪗' },
  { name: 'XLR-Kabel', room: 'medien', icon: 'cable:xlr' },
  { name: 'HDMI-Kabel', room: 'medien', icon: 'cable:hdmi' },
  { name: 'Klinkenkabel', room: 'medien', icon: 'cable:klinke' },
  { name: 'Verlängerungskabel', room: 'medien', icon: 'cable:strom' },
  { name: 'Kabeltrommel', room: 'medien', icon: 'reel' },
  { name: 'Mehrfachsteckdose', room: 'medien', icon: 'strip' },
  { name: 'Pinnwand', room: 'stellwand', icon: 'board' },
  { name: 'Pinnwandbein', room: 'stellwand', icon: 'leg' },
  { name: 'Stellwandfuß', room: 'stellwand', icon: 'foot' },
  { name: 'Verbindungsklemme', room: 'stellwand', icon: 'clamp' },
];

export function genCleanup(seed) {
  const r = rng(seed * 31 + 9);
  const chosen = [];
  for (const room of ROOMS) chosen.push(...pick(r, ITEMS.filter(i => i.room === room.id), 3));
  chosen.push(...pick(r, ITEMS.filter(i => !chosen.includes(i)), 3));
  return shuffle(r, chosen).map((it, i) => ({ id: 'i' + i, ...it }));
}
