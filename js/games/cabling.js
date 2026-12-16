// Spiel 1: Verkabeln. Drag from one socket to the matching socket.
import { KINDS, canConnect } from '../puzzles.js';
import { deviceArt } from '../icons.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.appendChild(e);
  return e;
};
const curve = (a, b) => {
  const sag = Math.min(160, 50 + Math.abs(a.x - b.x) * 0.25);
  return `M${a.x} ${a.y} C${a.x} ${a.y + sag} ${b.x} ${b.y + sag} ${b.x} ${b.y}`;
};

export function mount(root, lvl, { onPenalty, onDone, onProgress }) {
  root.innerHTML = `
    <div class="rotate-hint">Tipp: iPad quer halten – dann sind die Geräte größer.</div>
    <div class="cab-tasks">${lvl.instructions.map(i =>
      `<div class="cab-task"><span class="kind-dot" style="background:${KINDS[i.kind].color}"></span><b>${KINDS[i.kind].label}</b> ${i.text}</div>`).join('')}
    </div>
    <div class="cab-legend">Ziehe mit dem Finger von Buchse zu Buchse. Tippe auf ein Kabel, um es abzuziehen.</div>`;
  const svg = el('svg', { viewBox: '0 0 1000 620', class: 'cab-field', preserveAspectRatio: 'xMidYMid meet' });
  root.appendChild(svg);
  const gDev = el('g', {}, svg), gCab = el('g', {}, svg), gPort = el('g', {}, svg), gDrag = el('g', {}, svg);

  const portById = Object.fromEntries(lvl.ports.map(p => [p.id, p]));
  const used = new Set();
  const cables = []; // {a, b, path}
  const portEls = {};

  for (const d of lvl.devices) {
    const g = el('g', { transform: `translate(${d.x} ${d.y})`, class: 'dev', id: 'dev-' + d.id }, gDev);
    g.innerHTML = deviceArt(d);
    const t = el('text', { x: d.w / 2, y: -10, 'text-anchor': 'middle', class: 'dev-label' }, g);
    t.textContent = d.label;
  }
  for (const p of lvl.ports) {
    const g = el('g', { class: 'port', transform: `translate(${p.x} ${p.y})` }, gPort);
    el('circle', { r: 19, class: 'ring' }, g);
    el('circle', { r: 15, fill: '#fff', stroke: KINDS[p.kind].color, 'stroke-width': 6 }, g);
    el('circle', { r: 5, fill: KINDS[p.kind].color }, g);
    if (p.label) { const t = el('text', { y: 30, 'text-anchor': 'middle', class: 'port-label' + (p.role === 'micIn' || p.role === 'lineIn' ? ' on-dark' : '') }, g); t.textContent = p.label; }
    portEls[p.id] = g;
  }

  const toSvg = ev => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  const nearest = (pt, max = 42) => {
    let best = null, bd = max;
    for (const p of lvl.ports) { const d = Math.hypot(p.x - pt.x, p.y - pt.y); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const flash = (ids, cls) => ids.forEach(id => {
    const g = portEls[id]; if (!g) return;
    g.classList.remove(cls); void g.getBBox(); g.classList.add(cls);
    setTimeout(() => g.classList.remove(cls), 700);
  });

  function removeCable(c) {
    cables.splice(cables.indexOf(c), 1);
    c.path.remove(); c.hit.remove(); c.outline.remove();
    used.delete(c.a); used.delete(c.b);
    portEls[c.a].classList.remove('used'); portEls[c.b].classList.remove('used');
    onProgress?.(cables.length, lvl.tasks.length);
  }
  function addCable(a, b) {
    const pa = portById[a], pb = portById[b];
    const d = curve(pa, pb);
    const outline = el('path', { d, class: 'cable-outline' }, gCab);
    const path = el('path', { d, class: 'cable', stroke: KINDS[pa.kind].color }, gCab);
    const hit = el('path', { d, class: 'cable-hit' }, gCab);
    const c = { a, b, path, hit, outline };
    hit.addEventListener('pointerdown', e => {
      if (drag || finished || nearest(toSvg(e), 34)) return; // touching a socket: start a new cable instead
      e.stopPropagation(); removeCable(c);
    });
    cables.push(c);
    used.add(a); used.add(b);
    portEls[a].classList.add('used'); portEls[b].classList.add('used');
    onProgress?.(cables.length, lvl.tasks.length);
    if (cables.length === lvl.tasks.length) { finished = true; setTimeout(onDone, 250); }
  }

  let drag = null, finished = false;
  svg.addEventListener('pointerdown', e => {
    if (finished || drag) return;
    const pt = toSvg(e);
    const p = nearest(pt, 34);
    if (!p) return;
    if (used.has(p.id)) { const c = cables.find(c => c.a === p.id || c.b === p.id); if (c) removeCable(c); return; }
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    drag = { from: p, id: e.pointerId, path: el('path', { class: 'cable dragging', stroke: KINDS[p.kind].color, d: curve(p, pt) }, gDrag) };
    portEls[p.id].classList.add('active');
  });
  svg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const pt = toSvg(e);
    const target = nearest(pt);
    drag.path.setAttribute('d', curve(drag.from, target && target !== drag.from ? target : pt));
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const from = drag.from;
    drag.path.remove(); portEls[from.id].classList.remove('active');
    drag = null;
    if (e.type === 'pointercancel') return;
    const to = nearest(toSvg(e));
    if (!to || to === from) return;           // let go in empty space: no penalty
    if (canConnect(lvl, used, from.id, to.id)) { addCable(from.id, to.id); return; }
    flash([from.id, to.id], 'wrong');
    onPenalty(5, used.has(to.id) ? 'Buchse schon belegt' : 'Passt nicht zusammen');
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  onProgress?.(0, lvl.tasks.length);
  return { destroy() { root.innerHTML = ''; } };
}
