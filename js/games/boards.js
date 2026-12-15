// Spiel 2: Pinnwände aufbauen. Drag legs (B) and walls (W) into rows.
import { checkBoards } from '../puzzles.js';
import { itemIcon } from '../icons.js';

const ROWS = 6;

export function mount(root, mat, { onPenalty, onDone }) {
  const rows = Array.from({ length: ROWS }, () => []);
  let finished = false;
  root.innerHTML = `
    <div class="bd-top">
      <div class="bd-rule"><b>Regel:</b> Eine Pinnwand hängt zwischen zwei Beinen. Nebeneinander teilen sich Wände ein Bein. <b>Alles muss verbaut werden!</b></div>
    </div>
    <div class="bd-rows"></div>
    <div class="bd-bottom">
      <div class="bd-stock" data-t="B">${itemIcon('leg')}<div><span class="bd-name">Bein</span><span class="bd-count"></span></div></div>
      <div class="bd-stock" data-t="W">${itemIcon('board')}<div><span class="bd-name">Pinnwand</span><span class="bd-count"></span></div></div>
      <button class="btn big bd-check">Fertig!</button>
    </div>
    <div class="bd-msg"></div>`;
  const rowsEl = root.querySelector('.bd-rows');
  const msg = root.querySelector('.bd-msg');
  const left = () => {
    const c = checkBoards(rows, mat);
    return { B: mat.legs - c.usedLegs, W: mat.walls - c.usedWalls };
  };

  function render() {
    const l = left();
    root.querySelectorAll('.bd-stock').forEach(s => {
      s.querySelector('.bd-count').textContent = '× ' + l[s.dataset.t];
      s.classList.toggle('empty', l[s.dataset.t] === 0);
    });
    rowsEl.innerHTML = rows.map((r, i) => `
      <div class="bd-row" data-row="${i}"><span class="bd-rownum">${i + 1}</span>
        ${r.map((t, k) => `<div class="piece ${t === 'B' ? 'leg' : 'wall'}" data-k="${k}"></div>`).join('')}
        ${r.length ? '' : '<span class="bd-hint">hierher ziehen</span>'}
      </div>`).join('');
  }

  // tap a piece in a row -> back to stock
  rowsEl.addEventListener('click', e => {
    if (finished) return;
    const p = e.target.closest('.piece'); if (!p) return;
    const r = +p.closest('.bd-row').dataset.row;
    rows[r].splice(+p.dataset.k, 1);
    msg.textContent = '';
    render();
  });

  // drag from stock
  let ghost = null;
  root.querySelectorAll('.bd-stock').forEach(s => s.addEventListener('pointerdown', e => {
    if (finished || ghost) return;
    const t = s.dataset.t;
    if (left()[t] <= 0) return;
    e.preventDefault();
    ghost = document.createElement('div');
    ghost.className = 'piece ghost ' + (t === 'B' ? 'leg' : 'wall');
    ghost.dataset.t = t; ghost.dataset.pid = e.pointerId;
    document.body.appendChild(ghost);
    moveGhost(e);
  }));
  const moveGhost = e => {
    ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
    rowsEl.querySelectorAll('.bd-row').forEach(r => r.classList.remove('hover'));
    rowAt(e)?.classList.add('hover');
  };
  const rowAt = e => {
    for (const r of rowsEl.querySelectorAll('.bd-row')) {
      const b = r.getBoundingClientRect();
      if (e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6 && e.clientX >= b.left - 30 && e.clientX <= b.right + 30) return r;
    }
    return null;
  };
  const onMove = e => { if (ghost && String(e.pointerId) === ghost.dataset.pid) moveGhost(e); };
  const onUp = e => {
    if (!ghost || String(e.pointerId) !== ghost.dataset.pid) return;
    const r = e.type === 'pointerup' ? rowAt(e) : null;
    if (r) { rows[+r.dataset.row].push(ghost.dataset.t); msg.textContent = ''; }
    ghost.remove(); ghost = null;
    render();
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  root.querySelector('.bd-check').addEventListener('click', () => {
    if (finished) return;
    const c = checkBoards(rows, mat);
    if (c.ok) { finished = true; msg.textContent = 'Super, alles richtig aufgebaut!'; msg.className = 'bd-msg ok'; setTimeout(onDone, 300); return; }
    render();
    c.badRows.forEach(i => rowsEl.querySelector(`[data-row="${i}"]`).classList.add('bad'));
    const l = left();
    const parts = [];
    if (c.badRows.length) parts.push(c.badRows.length === 1 ? `Reihe ${c.badRows[0] + 1} hält so nicht.` : `Reihen ${c.badRows.map(i => i + 1).join(', ')} halten so nicht.`);
    if (l.B || l.W) parts.push(`Noch nicht verbaut: ${l.B} Bein${l.B === 1 ? '' : 'e'}, ${l.W} Pinnw${l.W === 1 ? 'and' : 'ände'}.`);
    msg.textContent = parts.join(' '); msg.className = 'bd-msg bad';
    onPenalty(5, 'Noch nicht richtig');
  });

  render();
  return { destroy() { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); ghost?.remove(); root.innerHTML = ''; } };
}
