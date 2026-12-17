// Spiel 4: Finde den Hausmeister. Draufsicht, alle laufen durch dieselbe Schule.
import { MAP, R, regionOf, route, clampToWalkable, hausmeisterSpot, spawnPoint, TOUCH_DIST, SPEED, roomById } from '../schoolmap.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.appendChild(e);
  return e;
};
export const PLAYER_COLORS = ['#ef3b2c', '#1f6ff0', '#12a65a', '#ff8a00', '#a14bd8', '#ff5fa2', '#00b3b3', '#8b5a2b', '#ffd31a', '#7a8b99', '#2c2c9e', '#6fd13a'];

function furniture(g, r) {
  const w = r.walk, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
  const box = (x, y, wd, ht, fill, rx = 6) => el('rect', { x: x - wd / 2, y: y - ht / 2, width: wd, height: ht, rx, fill, class: 'hm-furn' }, g);
  const dot = (x, y, rr, fill) => el('circle', { cx: x, cy: y, r: rr, fill, class: 'hm-furn' }, g);
  switch (r.id) {
    case 'klasse':
      box(cx, r.top ? w.y0 + 8 : w.y1 - 8, 260, 14, '#2f5d3a', 3);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(cx - 140 + i * 140, cy - 40 + j * 110, 90, 44, '#d9a05b');
      break;
    case 'musik':
      box(w.x0 + 90, w.y0 + 50, 150, 60, '#333');
      for (let i = 0; i < 7; i++) el('rect', { x: w.x0 + 22 + i * 19, y: w.y0 + 58, width: 14, height: 26, fill: '#fff', class: 'hm-furn' }, g);
      dot(w.x1 - 90, cy, 34, '#ef3b2c'); dot(w.x1 - 150, cy + 50, 24, '#ffd31a'); dot(w.x1 - 40, cy + 70, 22, '#ffd31a');
      break;
    case 'medien':
      for (let i = 0; i < 3; i++) { box(cx - 150 + i * 150, cy, 110, 60, '#d9a05b'); box(cx - 150 + i * 150, cy - 14, 60, 18, '#333', 3); }
      dot(w.x0 + 40, w.y1 - 40, 28, '#ef3b2c');
      break;
    case 'stellwand':
      for (let i = 0; i < 4; i++) box(w.x0 + 70 + i * 110, cy, 16, 150, '#c98a4b', 2);
      box(w.x1 - 60, w.y1 - 60, 70, 70, '#9aa3ad');
      break;
    case 'lehrer':
      box(cx, cy, 300, 110, '#d9a05b', 14);
      for (let i = 0; i < 4; i++) { dot(cx - 110 + i * 73, cy - 80, 16, '#1f6ff0'); dot(cx - 110 + i * 73, cy + 80, 16, '#1f6ff0'); }
      box(w.x1 - 40, w.y0 + 60, 40, 90, '#7a8b99');
      break;
    case 'sekretariat': {
      // Theke zur Tür hin, zwei Schreibtische mit Bildschirm, Aktenschränke, Drucker, Pflanze
      const ty = r.top ? w.y1 - 70 : w.y0 + 70;
      box(r.doorX + 150, ty, 180, 34, '#d9a05b', 6);
      for (let i = 0; i < 2; i++) {
        const dx = cx - 120 + i * 200, dy = r.top ? w.y0 + 90 : w.y1 - 90;
        box(dx, dy, 130, 64, '#d9a05b');
        box(dx, dy - 14, 54, 16, '#333', 3);
        dot(dx, dy + (r.top ? 52 : -52), 16, '#1f6ff0');
      }
      for (let i = 0; i < 3; i++) box(w.x1 - 30, w.y0 + 70 + i * 66, 44, 58, '#7a8b99', 3);
      box(w.x0 + 50, r.top ? w.y1 - 50 : w.y0 + 50, 60, 50, '#e9ecef', 6);
      dot(w.x0 + 34, r.top ? w.y0 + 34 : w.y1 - 34, 22, '#12a65a');
      break;
    }
  }
}

function hausmeisterArt(g) {
  el('circle', { r: 30, fill: '#3b6fd8', class: 'hm-outline' }, g);
  el('rect', { x: -22, y: -6, width: 44, height: 10, fill: '#ffd31a', class: 'hm-outline-thin' }, g);
  el('circle', { r: 17, fill: '#f2c39b', class: 'hm-outline' }, g);
  el('path', { d: 'M-17 -4 A17 17 0 0 1 17 -4 L22 -2 L-17 -2 Z', fill: '#ff8a00', class: 'hm-outline-thin' }, g);
  el('path', { d: 'M-9 8 Q0 2 9 8', fill: 'none', stroke: '#5a3a1a', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
  const key = el('g', { transform: 'translate(30 18) rotate(30)' }, g);
  el('rect', { x: -3, y: -16, width: 6, height: 26, fill: '#9aa3ad', class: 'hm-outline-thin' }, key);
  el('circle', { cy: -18, r: 7, fill: '#9aa3ad', class: 'hm-outline-thin' }, key);
}

function figure(parent, name, color) {
  const g = el('g', { class: 'hm-fig' }, parent);
  el('circle', { r: R, fill: color, class: 'hm-outline' }, g);
  const eyes = el('g', {}, g);
  el('circle', { cx: 7, cy: -7, r: 6, fill: '#fff', class: 'hm-outline-thin' }, eyes);
  el('circle', { cx: 7, cy: 7, r: 6, fill: '#fff', class: 'hm-outline-thin' }, eyes);
  el('circle', { cx: 10, cy: -7, r: 2.5, fill: '#111' }, eyes);
  el('circle', { cx: 10, cy: 7, r: 2.5, fill: '#111' }, eyes);
  const t = el('text', { y: -R - 10, 'text-anchor': 'middle', class: 'hm-name' }, g);
  t.textContent = name;
  return { g, eyes, x: 0, y: 0, dir: 0 };
}
const place = (f, x, y) => { f.x = x; f.y = y; f.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
const face = (f, dx, dy) => { if (Math.abs(dx) + Math.abs(dy) < 0.5) return; f.dir = Math.atan2(dy, dx) * 180 / Math.PI; f.eyes.setAttribute('transform', `rotate(${f.dir.toFixed(0)})`); };

/**
 * opts: { seed, round, me: {name, color, index} | null, spectator }
 * cbs:  { onFound(), onMove(x, y) }
 */
export function mount(root, opts, cbs = {}) {
  root.innerHTML = '';
  const wrap = document.createElement('div'); wrap.className = 'hm-wrap'; root.appendChild(wrap);
  const svg = el('svg', { viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: 'hm-field', preserveAspectRatio: 'xMidYMid meet' });
  wrap.appendChild(svg);
  const banner = document.createElement('div'); banner.className = 'hm-banner'; wrap.appendChild(banner);

  // defs: fog hatch
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id: 'hm-hatch', width: 18, height: 18, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('rect', { width: 18, height: 18, fill: '#2b2f45' }, pat);
  el('rect', { width: 7, height: 18, fill: '#363b57' }, pat);

  const gFloor = el('g', {}, svg), gFurn = el('g', {}, svg), gHm = el('g', {}, svg), gOthers = el('g', {}, svg);
  const gWalls = el('g', {}, svg), gFog = el('g', {}, svg), gLabels = el('g', {}, svg), gMe = el('g', {}, svg), gUi = el('g', {}, svg);

  // floor
  el('rect', { x: 0, y: MAP.corridor.y0, width: MAP.w, height: MAP.corridor.y1 - MAP.corridor.y0, fill: '#f3e6c8' }, gFloor);
  for (let x = 0; x < MAP.w; x += 80) el('line', { x1: x, y1: MAP.corridor.y0, x2: x, y2: MAP.corridor.y1, stroke: '#e2d2ac', 'stroke-width': 3 }, gFloor);
  for (const r of MAP.rooms) {
    el('rect', { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, fill: r.color }, gFloor);
    furniture(gFurn, r);
  }
  // walls (black, with door gaps)
  const wall = (x1, y1, x2, y2) => el('line', { x1, y1, x2, y2, class: 'hm-wall' }, gWalls);
  wall(0, 0, MAP.w, 0); wall(0, MAP.h, MAP.w, MAP.h); wall(0, 0, 0, MAP.h); wall(MAP.w, 0, MAP.w, MAP.h);
  for (const r of MAP.rooms) {
    if (r.x0 > 0) wall(r.x0, r.y0, r.x0, r.y1);
    const wy = r.top ? r.y1 : r.y0;
    wall(r.x0, wy, r.doorX - 60, wy); wall(r.doorX + 60, wy, r.x1, wy);
  }
  // fog + labels
  const fog = {};
  for (const r of MAP.rooms) {
    const f = el('g', { class: 'hm-fog' }, gFog);
    el('rect', { x: r.x0 + 6, y: r.y0 + 6, width: r.x1 - r.x0 - 12, height: r.y1 - r.y0 - 12, fill: 'url(#hm-hatch)' }, f);
    const q = el('text', { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 + 40, 'text-anchor': 'middle', class: 'hm-q' }, f); q.textContent = '?';
    fog[r.id] = f;
    const lx = (r.x0 + r.x1) / 2, ly = r.top ? r.y0 + 52 : r.y1 - 26;
    const t = el('text', { x: lx, y: ly, 'text-anchor': 'middle', class: 'hm-room' }, gLabels); t.textContent = r.name;
  }

  // hausmeister
  const hmPos = hausmeisterSpot(opts.seed, opts.round);
  const hmRoom = regionOf(hmPos);
  const hmG = el('g', { transform: `translate(${hmPos.x} ${hmPos.y})`, class: 'hm-hausmeister' }, gHm);
  hausmeisterArt(hmG);
  const hmLabel = el('text', { y: -44, 'text-anchor': 'middle', class: 'hm-name' }, hmG); hmLabel.textContent = 'Hausmeister';
  if (opts.hideHausmeister) hmG.style.display = 'none';

  // me
  let me = null, path = [], frozen = false, found = false, target = null;
  const marker = el('g', { class: 'hm-target', style: 'display:none' }, gUi);
  el('path', { d: 'M-14 -14 L14 14 M14 -14 L-14 14', stroke: '#111', 'stroke-width': 10, 'stroke-linecap': 'round' }, marker);
  el('path', { d: 'M-14 -14 L14 14 M14 -14 L-14 14', stroke: '#ffd31a', 'stroke-width': 5, 'stroke-linecap': 'round' }, marker);
  if (opts.me) {
    me = figure(gMe, opts.me.name, opts.me.color);
    me.g.classList.add('me');
    const s = spawnPoint(opts.me.index || 0);
    place(me, s.x, s.y);
  }

  // others
  const others = new Map(); // id -> {fig, tx, ty, name}
  function setOthers(list) {
    const seen = new Set();
    for (const o of list) {
      seen.add(o.id);
      let e = others.get(o.id);
      if (!e) { e = { fig: figure(gOthers, o.name, o.color), tx: o.x, ty: o.y }; place(e.fig, o.x, o.y); others.set(o.id, e); }
      e.tx = o.x; e.ty = o.y;
    }
    for (const [id, e] of others) if (!seen.has(id)) { e.fig.g.remove(); others.delete(id); }
  }

  // input: tap or hold-and-drag
  const toSvg = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  let pid = null;
  function aim(ev) {
    if (!me || frozen) return; // may aim during the countdown, walking starts with the round
    target = clampToWalkable(toSvg(ev));
    path = route({ x: me.x, y: me.y }, target);
    marker.style.display = ''; marker.setAttribute('transform', `translate(${target.x} ${target.y})`);
  }
  svg.addEventListener('pointerdown', e => { if (!me || frozen) return; e.preventDefault(); pid = e.pointerId; svg.setPointerCapture(pid); aim(e); });
  svg.addEventListener('pointermove', e => { if (e.pointerId === pid) aim(e); });
  const up = e => { if (e.pointerId === pid) pid = null; };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);

  // loop
  let last = performance.now(), lastSend = 0, sentX = null, sentY = null, raf = 0, myRegion = 'flur';
  let waiting = !!opts.startAt;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (waiting) {
      const rest = Math.ceil((opts.startAt - Date.now()) / 1000);
      if (rest > 0) { banner.innerHTML = `${opts.title || ''}<small>Gleich geht's los … ${rest}</small>`; banner.classList.add('show'); }
      else { waiting = false; if (!frozen) banner.classList.remove('show'); opts.onStart?.(); }
    }
    const locked = frozen || waiting;
    if (me && !locked && path.length) {
      let step = SPEED * dt;
      while (step > 0 && path.length) {
        const p = path[0], dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy);
        face(me, dx, dy);
        if (d <= step) { place(me, p.x, p.y); path.shift(); step -= d; }
        else { place(me, me.x + dx / d * step, me.y + dy / d * step); step = 0; }
      }
      if (!path.length) marker.style.display = 'none';
    }
    // fog
    if (opts.spectator) { myRegion = '*'; }
    else if (me) myRegion = regionOf(me) || myRegion;
    for (const r of MAP.rooms) fog[r.id].style.display = (opts.spectator || myRegion === r.id) ? 'none' : '';
    // others: smooth + visibility
    const k = 1 - Math.exp(-dt * 12);
    for (const e of others.values()) {
      const dx = e.tx - e.fig.x, dy = e.ty - e.fig.y;
      face(e.fig, dx, dy);
      place(e.fig, e.fig.x + dx * k, e.fig.y + dy * k);
      const reg = regionOf(e.fig) || 'flur';
      e.fig.g.style.display = (opts.spectator || reg === 'flur' || reg === myRegion) ? '' : 'none';
    }
    // send my position (10 per second)
    if (me && cbs.onMove && now - lastSend > 100 && (me.x !== sentX || me.y !== sentY)) {
      lastSend = now; sentX = me.x; sentY = me.y; cbs.onMove(Math.round(me.x), Math.round(me.y));
    }
    // found?
    if (me && !locked && !found && myRegion === hmRoom && Math.hypot(me.x - hmPos.x, me.y - hmPos.y) < TOUCH_DIST) {
      found = true; frozen = true; path = []; marker.style.display = 'none';
      cbs.onFound?.();
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    setOthers,
    freeze(text, reveal = true) {
      frozen = true; path = []; marker.style.display = 'none';
      if (reveal) { opts.spectator = true; hmG.style.display = ''; hmG.classList.add('reveal'); }
      banner.innerHTML = text; banner.classList.toggle('show', !!text);
    },
    hausmeister: () => ({ ...hmPos, room: roomById(hmRoom)?.name }),
    destroy() { cancelAnimationFrame(raf); root.innerHTML = ''; },
  };
}
