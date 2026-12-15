// Spiel 3: Aufräumen. Drag each item to the right room.
import { ROOMS } from '../puzzles.js';
import { itemIcon, doorArt } from '../icons.js';
import { rng } from '../rng.js';

export function mount(root, { items, seed }, { onPenalty, onDone, onProgress }) {
  let left = items.length, finished = false;
  root.innerHTML = `
    <div class="cl-doors">${ROOMS.map(r => `
      <div class="cl-door" data-room="${r.id}" style="--c:${r.color}">${doorArt(r.color)}<span class="cl-doorname">${r.name}</span><span class="cl-count">0</span></div>`).join('')}
    </div>
    <div class="cl-pile"></div>`;
  const pile = root.querySelector('.cl-pile');
  // scattered but non-overlapping: 6 x 2 grid with jitter
  const r = rng(seed * 3 + 2);
  items.forEach((it, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const card = document.createElement('div');
    card.className = 'cl-item';
    card.dataset.room = it.room;
    card.style.left = (1.5 + col * 16.4 + r() * 2) + '%';
    card.style.top = (4 + row * 50 + r() * 8) + '%';
    card.style.setProperty('--rot', (r() * 16 - 8).toFixed(1) + 'deg');
    card.innerHTML = `<div class="cl-icon">${itemIcon(it.icon)}</div><div class="cl-name">${it.name}</div>`;
    pile.appendChild(card);
  });
  const counts = Object.fromEntries(ROOMS.map(r => [r.id, 0]));

  let drag = null;
  pile.addEventListener('pointerdown', e => {
    const card = e.target.closest('.cl-item');
    if (!card || drag || finished || card.classList.contains('gone')) return;
    e.preventDefault();
    card.setPointerCapture(e.pointerId);
    const b = card.getBoundingClientRect();
    drag = { card, id: e.pointerId, dx: e.clientX - b.left, dy: e.clientY - b.top, sx: e.clientX, sy: e.clientY };
    card.classList.add('dragging');
  });
  const doorAt = e => [...root.querySelectorAll('.cl-door')].find(d => {
    const b = d.getBoundingClientRect();
    return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom + 20;
  });
  pile.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.card.style.transform = `translate(${e.clientX - drag.sx}px, ${e.clientY - drag.sy}px) scale(1.1)`;
    root.querySelectorAll('.cl-door').forEach(d => d.classList.remove('hover'));
    doorAt(e)?.classList.add('hover');
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { card } = drag; drag = null;
    card.classList.remove('dragging');
    root.querySelectorAll('.cl-door').forEach(d => d.classList.remove('hover'));
    const door = e.type === 'pointerup' ? doorAt(e) : null;
    if (!door) { card.style.transform = ''; return; }
    if (door.dataset.room === card.dataset.room) {
      card.classList.add('gone');
      counts[door.dataset.room]++;
      door.querySelector('.cl-count').textContent = counts[door.dataset.room];
      door.classList.add('ok'); setTimeout(() => door.classList.remove('ok'), 500);
      left--;
      onProgress?.(items.length - left, items.length);
      if (!left) { finished = true; setTimeout(onDone, 300); }
    } else {
      card.classList.add('back'); card.style.transform = '';
      setTimeout(() => card.classList.remove('back'), 400);
      door.classList.add('wrong'); setTimeout(() => door.classList.remove('wrong'), 600);
      onPenalty(3, 'Falscher Raum');
    }
  };
  pile.addEventListener('pointerup', end);
  pile.addEventListener('pointercancel', end);
  onProgress?.(0, items.length);
  return { destroy() { root.innerHTML = ''; } };
}
